'use strict';
// Run with node Tests/play.cjs from games/RockBand. A disposable mobile profile never sees a real save.
const assert = require('node:assert/strict');
const { readdirSync } = require('node:fs');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('../../../shared/tools/node_modules/playwright-core');
const R = require('../Web/rules.js');

const executablePath = process.env.CHROME_PATH || join(
  require('node:os').homedir(), 'AppData', 'Local', 'ms-playwright', 'chromium_headless_shell-1228',
  'chrome-headless-shell-win64', 'chrome-headless-shell.exe'
);
const url = pathToFileURL(join(__dirname, '../Web/index.html')).href;
const key = 'one-more-v1';

async function play(browser) {
  const page = await browser.newPage({
    viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true,
    offline: true, locale: 'ko-KR'
  });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('request', request => {
    if (/^https?:/i.test(request.url())) errors.push('Network request ' + request.url());
  });
  page.on('websocket', ws => errors.push('WebSocket ' + ws.url()));
  page.on('requestfailed', request => {
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') errors.push(request.url());
  });

  const button = (act, i) => page.locator('[data-act="' + act + '"]:not(#goal)' +
    (i == null ? '' : '[data-i="' + i + '"]') + ':visible:not(:disabled)').first();
  const tap = (act, i) => button(act, i).tap();
  const closed = () => button('close').waitFor({ state: 'hidden' });
  const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  async function saved(check, label) {
    let data;
    const end = Date.now() + 4500;
    do {
      data = await read();
      if (data?.s && check(data)) return data;
      await page.waitForTimeout(50);
    } while (Date.now() < end);
    assert.fail(label + ' — ' + JSON.stringify(data) + ' ' + errors.join('\n'));
  }
  async function images() {
    const broken = await page.evaluate(async () => {
      const all = [...document.images].filter(img => img.getAttribute('src'));
      await Promise.all(all.map(img => img.decode().catch(() => {})));
      return all.filter(img => img.isConnected && !img.naturalWidth).map(img => img.src);
    });
    assert.deepEqual(broken, []);
    assert.deepEqual(errors, []);
  }

  await page.goto(url);
  await page.locator('#splash').waitFor();
  await page.locator('#splash').tap();
  await page.locator('#splash').waitFor({ state: 'hidden' });
  await page.waitForTimeout(800);
  await button('enter').waitFor();
  await images();
  await tap('enter');
  await page.locator('#titleScreen').waitFor({ state: 'hidden' });
  await button('jam').waitFor();
  await closed();
  assert.equal(await page.locator('[data-act=training].dot').count(),0);
  await images();
  for (let i = 0; i < 5; i++) await tap('jam');
  const start = await saved(d => d.s.taps === 5, 'five practice taps');
  assert.equal(start.s.members, 1);
  assert.ok(R.canPlay(start.s, 0));
  await tap('stages');
  await images();
  await tap('play', 0);
  await button('cheer').waitFor();
  await images();
  for (let i = 0; i < 3; i++) await tap('cheer');
  await button('cheer').waitFor({ state: 'hidden', timeout: R.SHOW_SECONDS * 1000 + 4000 });
  await tap('close');
  const paid = await saved(d => d.s.shows[0] === 1, 'first concert');
  assert.equal(paid.s.gold, R.reward(start.s, 0, 3));
  console.log('PASS solo training, first concert and three cheers');

  await tap('missions');
  await tap('claim', 0);
  await saved(d => d.s.claimed.includes(0), 'first mission');
  await page.keyboard.press('Escape');
  await closed();
  await tap('band');
  await images();
  await tap('hire');
  await saved(d => d.s.members === 2, 'bass player');
  await tap('close');
  await tap('missions');
  await tap('claim', 1);
  await tap('close');
  await tap('gear');
  await images();
  await tap('buy', 0);
  const gear = await saved(d => d.s.gear[0] === 1, 'first guitar upgrade');
  assert.equal(gear.s.gold, paid.s.gold + 40 - 100 + 80 - 80);
  assert.equal(R.stats(gear.s).tap, 7);
  assert.equal(await page.evaluate(() => window.bandBack()), true);
  await closed();
  await tap('settings');
  await tap('numbers');
  await tap('sound');
  await tap('close');
  const muted = await saved(d => d.muted === true, 'audio muted');
  await page.reload();
  await button('jam').waitFor();
  await tap('jam');
  const restored = await saved(d => d.s.taps === 6, 'reload then practice');
  assert.equal(restored.muted, true);
  assert.equal(restored.numbers,false);
  assert.equal(await page.locator('#sparks span').count(),0);
  assert.ok(restored.s.xp >= muted.s.xp + 7);
  for (const field of ['members', 'gear', 'shows', 'claimed', 'gold']) {
    assert.deepEqual(restored.s[field], muted.s[field], field);
  }
  console.log('PASS mission rewards, hiring, equipment, back controls and saved audio setting');

  // Adjust the timestamp after the old page has finished any pagehide save.
  await page.addInitScript(k => {
    if (sessionStorage.getItem('offline-baseline')) return;
    const data = JSON.parse(localStorage.getItem(k));
    sessionStorage.setItem('offline-baseline', JSON.stringify({ s: data.s, now: Date.now() }));
    data.at = Date.now() - 8 * 3600 * 1000;
    localStorage.setItem(k, JSON.stringify(data));
  }, key);
  await page.reload();
  const before = await page.evaluate(() => JSON.parse(sessionStorage.getItem('offline-baseline')));
  const auto = R.stats(before.s).auto;
  const expected = before.s.xp + 4 * 3600 * 0.5 * auto;
  async function checkReturn() {
    const after = await saved(d => d.s.xp >= expected - 1 && d.at >= before.now, 'offline award');
    const elapsed = (Date.now() - before.now) / 1000;
    assert.ok(after.s.xp <= expected + auto * (elapsed + 1), 'offline reward too high or repeated');
    assert.equal(after.s.gold, before.s.gold);
    assert.deepEqual(after.s.shows, before.s.shows);
    await images();
  }
  await checkReturn();
  await page.reload();
  await checkReturn();
  // Decode every shipped PNG, including stages beyond this short playthrough.
  const files = readdirSync(join(__dirname, '../Web/art')).filter(f => f.endsWith('.png'));
  await page.evaluate(files => Promise.all(files.map(async file => {
    const img = new Image();
    img.src = 'art/' + file;
    await img.decode();
  })), files);
  assert.deepEqual(errors, []);
  console.log('PASS four-hour offline cap, no duplicate rewards, no network, image or JS errors');

  await page.evaluate(()=>{
    sessionStorage.removeItem('rb-entered');
    localStorage.setItem('unrelated','keep');
  });
  await page.reload();
  await page.tap('#splash');
  await tap('reset');
  assert.equal((await read()).s.members,2);
  const dialog = page.getByRole('dialog',{name:'정말 초기화할까요?'});
  assert.ok(await dialog.isVisible());
  assert.equal(await page.innerText('#resetGame'),'처음부터 다시하기');
  assert.deepEqual(await dialog.locator('button').allTextContents(),['아니요','예']);
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.act),'resetCancel');
  await page.screenshot({path:join(__dirname,'../.build/shots/reset-dialog.png'),animations:'disabled'});
  // Tapping the old reset link's location again must not confirm.
  const link = await page.locator('#resetGame').boundingBox();
  await page.touchscreen.tap(link.x+link.width/2,link.y+link.height/2);
  assert.ok(await dialog.isVisible());
  await tap('resetCancel');
  assert.ok(await dialog.isHidden());
  assert.equal((await read()).s.members,2);
  assert.equal(await page.innerText('#enterGame'),'이어하기');
  await tap('reset');
  assert.equal(await page.evaluate(()=>window.bandBack()),true);
  assert.ok(await dialog.isHidden());
  await tap('reset');
  await page.evaluate(()=>window.dispatchEvent(new Event('bandpatchopen')));
  assert.ok(await dialog.isHidden());
  assert.equal((await read()).s.members,2);
  await page.setViewportSize({width:320,height:560});
  await tap('reset');
  await page.screenshot({path:join(__dirname,'../.build/shots/reset-dialog320.png'),animations:'disabled'});
  await Promise.all([page.waitForEvent('load'),tap('resetConfirm')]);
  const fresh = await read();
  assert.deepEqual({...fresh.s,xp:0},R.create());
  assert.ok(fresh.s.xp < 20);
  assert.equal(fresh.live,null);
  assert.ok(await page.isHidden('#resetGame'));
  assert.equal(await page.innerText('#enterGame'),'시작하기');
  assert.equal(await page.evaluate(()=>localStorage.getItem('unrelated')),'keep');
  await page.reload();
  assert.equal((await read()).s.members,1);
  assert.equal((await read()).s.gold,0);
  assert.deepEqual(errors,[]);
  console.log('PASS reset dialog, cancel, back, patch interruption, confirmation and second reload');
}

(async () => {
  const browser = await chromium.launch({ executablePath, headless: true });
  try { await play(browser); }
  finally { await browser.close(); }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
