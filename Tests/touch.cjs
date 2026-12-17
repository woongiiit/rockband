'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('../../../shared/tools/node_modules/playwright-core');
const {join} = require('node:path');
const {homedir} = require('node:os');
const {pathToFileURL} = require('node:url');
const R = require('../Web/rules.js');
const exe = process.env.CHROME_PATH || join(homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
const url = pathToFileURL(join(__dirname,'../Web/index.html')).href;

(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:exe});
  try {
    const page = await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
    const errors = [];
    page.on('pageerror',e=>errors.push(e.message));
    page.setDefaultTimeout(3500);
    // Separate browser touch delivery from wall-clock delays on a busy build machine.
    const now = new Date('2026-01-01T00:00:00Z');
    await page.clock.install({time:now});
    await page.clock.pauseAt(new Date(now.getTime()+60000));
    await page.addInitScript(()=>{
      sessionStorage.setItem('rb-entered','1');
      window.BandUpdater = {getInfo:()=>({}),checkForUpdate(){}};
    });
    await page.goto(url);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const left = {id:1,x:85,y:320}, right = {id:2,x:294,y:345};
    const saved = ()=>page.evaluate(()=>JSON.parse(localStorage.getItem('one-more-v1')).s);
    const count = ()=>page.evaluate(()=>window.gains.length);
    const tap = (x,y)=>page.touchscreen.tap(x,y);
    // Observe real rule calls independently of the animation and storage cadence.
    await page.evaluate(()=>{
      window.gains=[];
      const original=window.Rules.practice;
      window.Rules.practice=(s,n)=>{
        const before=s.xp, gain=original(s,n);
        window.gains.push([n,gain,s.xp-before]);
        return gain;
      };
    });
    assert.equal(await page.locator('button[data-act=practice]').count(),0);
    await touch('touchStart',left);
    assert.equal(await count(),1,'credited before lift');
    await touch('touchMove',{...left,x:200,y:500});
    await touch('touchEnd');
    assert.equal(await count(),1,'drag and generated click must not double count');
    for (const selector of ['h1','#gold','#fans','#level','#progress','#tap','#power']) {
      const box = await page.locator(selector).boundingBox();
      await tap(box.x+box.width/2,box.y+box.height/2);
    }
    assert.equal(await count(),8);
    await page.clock.runFor(20);
    assert.ok(await page.isHidden('#touchHint'));
    for (let i=0;i<20;i++) {
      await touch('touchStart',left,right);
      await touch('touchEnd');
    }
    assert.equal(await count(),48);
    await touch('touchStart',left);
    for (let i=0;i<5;i++) {
      await touch('touchStart',left,right);
      await touch('touchEnd',left);
    }
    await touch('touchEnd');
    assert.equal(await count(),54);
    await page.clock.runFor(170);
    assert.equal((await saved()).taps,54);
    console.log('PASS real Chromium touch input, drag, simultaneous and overlapping fingers');

    await page.clock.runFor(1300);
    const before = await saved();
    const gains = await page.evaluate(()=>{
      const pad=document.getElementById('jam');
      for (let j=0;j<200;j++) {
        const init = {pointerId:100+j, pointerType:'touch', button:0, bubbles:true,clientX:175,clientY:280};
        pad.dispatchEvent(new PointerEvent('pointerdown',init));
        pad.dispatchEvent(new PointerEvent('pointerup',init));
      }
      return window.gains.slice(-200);
    });
    const ref = R.create();
    gains.forEach(([combo,reported,actual],k)=>{
      assert.equal(combo,k+1);
      assert.equal(reported,R.practice(ref,k+1));
      assert.ok(Math.abs(reported-actual)<1e-6);
    });
    await page.clock.runFor(180);
    const after = await saved();
    assert.equal(after.taps-before.taps,200);
    assert.ok(after.xp-before.xp>=ref.xp-1e-5);
    assert.match(await page.innerText('#comboBadge'),/^200 /);
    console.log('PASS 200-contact burst, exact per-tap XP, multiplier and saved total');

    await touch('touchStart',left,right);
    await page.clock.runFor(600);
    assert.equal(await count(),258);
    await touch('touchEnd',left);
    await page.clock.runFor(530);
    assert.equal(await count(),259);
    await touch('touchCancel');
    await page.clock.runFor(580);
    assert.equal(await count(),259,'cancel must stop repeats');
    await page.clock.resume();
    await page.tap('#settingsBtn');
    await page.tap('#numbers');
    await page.tap('[data-act=close]');
    await page.tap('#goal');
    await page.tap('[data-act=close]');
    await page.tap('nav [data-act=gear]');
    await page.tap('[data-act=close]');
    assert.equal(await count(),259,'controls and sheets do not practice');
    await page.clock.pauseAt(new Date(now.getTime()+120000));
    await touch('touchStart',left);
    await page.evaluate(()=>window.__bandPatchEvent({type:'available',latestVersion:'test',changedCount:1}));
    await page.clock.runFor(600);
    await touch('touchEnd');
    await page.clock.resume();
    await page.tap('#patchLaterBtn');
    assert.equal(await count(),260,'update prompt must stop repeats');
    await page.clock.pauseAt(new Date(now.getTime()+180000));
    await touch('touchStart',right);
    await page.evaluate(()=>window.dispatchEvent(new Event('bandpause')));
    await touch('touchEnd');
    await page.clock.runFor(550);
    await page.evaluate(()=>window.dispatchEvent(new Event('bandresume')));
    await page.clock.runFor(550);
    assert.equal(await count(),261);
    assert.equal((await saved()).taps,261);
    await page.reload();
    assert.equal((await saved()).taps,261);
    for (const [width,height] of [[320,560],[360,740],[390,844],[412,915]]) {
      await page.setViewportSize({width,height});
      const nav = await page.locator('nav').boundingBox();
      const rem = await page.evaluate(()=>parseFloat(getComputedStyle(document.documentElement).fontSize));
      await tap(width/2,nav.y-5.7*rem);
      assert.ok(await page.isHidden('#cover'),'old practice position must not open a menu');
    }
    await page.clock.runFor(170);
    assert.equal((await saved()).taps,265);
    assert.deepEqual(errors,[]);
    console.log('PASS independent holds, cancel, menus, update overlay, pause and reload');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
