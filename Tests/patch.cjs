'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync, existsSync } = require('node:fs');
const { tmpdir, homedir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../shared/tools/node_modules/playwright-core');
const { buildManifest, diffManifests, writePatchBundle } = require('../Tools/build-patch.cjs');

const exe = process.env.CHROME_PATH || join(
  homedir(),
  'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe'
);
const webUrl = pathToFileURL(join(__dirname, '../Web/index.html')).href;

test('only public account configuration may ship in a patch', () => {
  const {validAccountConfig}=require('../Tools/build-patch.cjs');
  const url='https://abcdefghijklmnopqrst.supabase.co';
  const publishableKey='sb_publishable_abcdefghijklmnopqrst';
  assert.ok(validAccountConfig({url,publishableKey}));
  assert.ok(validAccountConfig({url:'',publishableKey:''}));
  assert.ok(!validAccountConfig({url,publishableKey,secret:'secret'}));
  assert.ok(!validAccountConfig({url,publishableKey:'sb_secret_abcdefghijklmnopqrst'}));
  assert.ok(!validAccountConfig({url:url+'.example.com',publishableKey}));
});

test('build-patch generates valid SHA-256 manifest and differential diff', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rockband-patch-'));
  try {
    const { manifest, manifestPath } = writePatchBundle({
      outDir: dir,
      version: '0.2.1',
      notes: '밸런스 조정',
    });
    assert.equal(manifest.version, '0.2.1');
    assert.equal(manifest.notes, '밸런스 조정');
    assert.equal(manifest.minNativeVersionCode,3);
    assert.ok(existsSync(manifestPath));
    assert.ok(manifest.files['index.html']);
    assert.ok(manifest.files['patch.js']);
    assert.match(manifest.files['game.js'].sha256, /^[0-9a-f]{64}$/);
    assert.ok(existsSync(join(dir, 'game.js')));

    const saved = JSON.parse(readFileSync(manifestPath, 'utf8'));
    assert.equal(saved.version, '0.2.1');

    const local = buildManifest({ version: '0.2.0' });
    const remote = structuredClone(local);
    remote.version = '0.2.1';
    remote.files['game.js'].sha256 = '0'.repeat(64);
    const diff = diffManifests(local, remote);
    assert.deepEqual(diff.changed, ['game.js']);
    assert.equal(diff.downloadBytes, remote.files['game.js'].size);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('in-app OTA UI prompts on update, shows progress, handles retry, and reloads on ready', async () => {
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });

    await page.addInitScript(() => {
      sessionStorage.setItem('rb-entered','1');
      window.__calls = [];
      let baseUrl = 'https://example.com/rockband-patch';
      window.BandUpdater = {
        getInfo() {
          return JSON.stringify({ currentVersion: '0.2.0', nativeVersionCode: 3, patchBaseUrl: baseUrl, busy: false });
        },
        setBaseUrl(url) {
          window.__calls.push(['setBaseUrl', url]);
          if (url && !url.startsWith('https://')) {
            return JSON.stringify({ ok: false, error: 'https:// 로 시작하는 올바른 주소를 입력해 주세요.' });
          }
          baseUrl = url.replace(/\/+$/, '');
          return JSON.stringify({ ok: true, patchBaseUrl: baseUrl });
        },
        checkForUpdate(manual) {
          window.__calls.push(['checkForUpdate', !!manual]);
        },
        startPatch() {
          window.__calls.push(['startPatch']);
        },
        reloadApp() {
          window.__calls.push(['reloadApp']);
        },
      };
    });

    await page.goto(webUrl);
    await page.waitForTimeout(800);

    // Settings is the only control in the header.
    await page.setViewportSize({ width: 360, height: 740 });
    await page.evaluate(() => {
      document.getElementById('money').textContent = '13.1만';
      document.getElementById('fans').textContent = '6,865';
    });
    const headerCheck = await page.evaluate(() => {
      const gameRect = document.getElementById('game').getBoundingClientRect();
      const items = ['gold', 'settingsBtn'].map(id => {
        const el = document.getElementById(id);
        const r = el.getBoundingClientRect();
        return { id, right: r.right, overflow: el.scrollWidth > el.clientWidth + 1 };
      });
      return { gameRight: gameRect.right, items };
    });
    for (const item of headerCheck.items) {
      assert.ok(item.right <= headerCheck.gameRight + 1, `${item.id} clipped right edge: ${item.right} > ${headerCheck.gameRight}`);
      assert.equal(item.overflow, false, `${item.id} text overflowed box`);
    }
    await page.setViewportSize({ width: 390, height: 844 });

    assert.equal(await page.locator('header button').count(),1);
    assert.equal(await page.isVisible('#patchBtn'),false);
    assert.equal(await page.locator('#storyBar,#titleBadge,#patchUrlInput').count(),0);
    const autoCalls = await page.evaluate(() => window.__calls);
    assert.ok(autoCalls.some(c => c[0] === 'checkForUpdate' && c[1] === false));

    await page.tap('#settingsBtn');
    assert.equal(await page.innerText('#heading'),'설정');
    assert.equal(await page.innerText('#settingsVersion'),await page.textContent('#titleVer'));
    assert.equal(await page.isVisible('#settingsBody #patchBtn'),true);
    await page.screenshot({path:join(__dirname,'../.build/shots/settings-apk.png'),animations:'disabled'});
    await page.tap('#patchBtn');
    assert.equal(await page.isDisabled('#patchBtn'),true);
    await page.evaluate(()=>window.__bandPatchEvent({type:'up_to_date',manual:true}));
    assert.match(await page.innerText('#patchStatus'),/최신 버전/);
    await page.tap('#patchBtn');
    await page.evaluate(()=>window.__bandPatchEvent({type:'error',manual:true}));
    assert.equal(await page.locator('#patchSettingsBtn,input').count(),0);
    await page.tap('#patchRetryBtn');
    assert.equal(await page.evaluate(()=>window.__calls.filter(c=>c[0]==='checkForUpdate'&&c[1]).length),3);
    await page.evaluate(()=>window.__bandPatchEvent({type:'up_to_date',manual:true}));
    await page.tap('[data-act=close]');

    // Simulate update available
    await page.evaluate(() => {
      window.__bandPatchEvent({
        type: 'available',
        currentVersion: '0.2.0',
        latestVersion: '0.2.1',
        notes: '신규 공연 보상 상향',
        changedCount: 2,
        totalFiles: 28,
        downloadBytes: 24576,
      });
    });
    assert.equal(await page.isVisible('#patchCover'), true);
    assert.match(await page.textContent('#patchBody'), /v0\.2\.1/);
    assert.match(await page.textContent('#patchBody'), /24\.0 KB/);

    await page.tap('#patchLaterBtn');
    assert.ok(await page.isVisible('#settingsBtn.dot'));
    await page.tap('#settingsBtn');
    await page.tap('#patchBtn');
    assert.ok(await page.isVisible('#patchStartBtn'));
    // Tap "패치 진행"
    await page.click('#patchStartBtn');
    const afterStart = await page.evaluate(() => window.__calls);
    assert.ok(afterStart.some(c => c[0] === 'startPatch'));

    // Simulate download progress
    await page.evaluate(() => {
      window.__bandPatchEvent({
        type: 'progress',
        doneFiles: 1,
        totalFiles: 2,
        downloadedBytes: 12288,
        totalBytes: 24576,
        currentFile: 'game.js',
      });
    });
    assert.match(await page.textContent('#patchBody'), /50%/);
    assert.match(await page.textContent('#patchBody'), /game\.js/);

    // Simulate error -> retry
    await page.evaluate(() => {
      window.__bandPatchEvent({ type: 'error', manual: true, message: '일시적 네트워크 오류' });
    });
    assert.equal(await page.isVisible('#patchRetryBtn'), true);
    await page.click('#patchRetryBtn');

    // Simulate ready -> reloadApp called
    await page.evaluate(() => {
      window.__bandPatchEvent({ type: 'ready', version: '0.2.1', downloadedFiles: 2 });
    });
    await page.waitForTimeout(500);
    const finalCalls = await page.evaluate(() => window.__calls);
    assert.ok(!finalCalls.some(c=>c[0]==='setBaseUrl'));
    assert.ok(finalCalls.some(c => c[0] === 'reloadApp'));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
