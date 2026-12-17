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
    assert.ok(manifest.minNativeVersionCode >= 3);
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

    // Verify narrow-screen (360px) header fits all 5 items (title, gold, fans, sound, patchBtn) without clipping or overflow
    await page.setViewportSize({ width: 360, height: 740 });
    await page.evaluate(() => {
      document.getElementById('money').textContent = '13.1만';
      document.getElementById('fans').textContent = '6,865';
    });
    const headerCheck = await page.evaluate(() => {
      const gameRect = document.getElementById('game').getBoundingClientRect();
      const items = ['gold', 'sound', 'patchBtn'].map(id => {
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

    // Patch button visible and auto-check triggered
    assert.equal(await page.isVisible('#patchBtn'), true);
    const autoCalls = await page.evaluate(() => window.__calls);
    assert.ok(autoCalls.some(c => c[0] === 'checkForUpdate' && c[1] === false));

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
    assert.ok(finalCalls.some(c => c[0] === 'reloadApp'));
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
