'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('../../../shared/tools/node_modules/playwright-core');
const {join}=require('node:path');
const {homedir}=require('node:os');
const {pathToFileURL}=require('node:url');
const {readFileSync}=require('node:fs');
const exe=process.env.CHROME_PATH||join(homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
const url=pathToFileURL(join(__dirname,'../Web/index.html')).href;
(async()=>{
  const browser=await chromium.launch({executablePath:exe,headless:true});
  try {
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
    const errors=[];
    page.on('pageerror',e=>{console.error(e.message); errors.push(e.message);});
    page.setDefaultTimeout(3500);
    await page.addInitScript(()=>sessionStorage.setItem('rb-entered','1'));
    await page.goto(url);
    const tap=async(cmd,i)=>page.tap(`[data-r="${cmd}"]${i==null?'':`[data-i="${i}"]`}`);
    const shot=async name=>page.screenshot({path:join(__dirname,'../.build/shots/'+name+'.png'),animations:'disabled'});
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('one-more-v1')).s);
    await page.tap('[data-act=rhythm]');
    assert.equal(await page.locator('[data-r=part]:enabled').count(),1);
    assert.ok(await page.isDisabled('[data-r=song][data-i="1"]'));
    await tap('start');
    // Use the live clock for one touch before exercising exact timing boundaries.
    const first=await page.locator('[data-pad="2"]').boundingBox();
    await page.waitForFunction(()=>window.rhythmAudio.time()>=-.055);
    await page.touchscreen.tap(first.x+first.width/2,first.y+first.height/2);
    assert.equal(await page.innerText('#r-combo'),'1 콤보');
    await tap('pause');
    const time=await page.evaluate(()=>window.rhythmAudio.time());
    await page.waitForTimeout(210);
    assert.equal(await page.evaluate(()=>window.rhythmAudio.time()),time);
    await tap('resume');
    await page.evaluate(()=>window.dispatchEvent(new Event('bandpause')));
    assert.ok(await page.isVisible('#r-pause'));
    await page.evaluate(()=>window.dispatchEvent(new Event('bandresume')));
    await tap('menu');
    await tap('close');
    await page.evaluate(()=>{
      window.dispatchEvent(new Event('pagehide'));
      localStorage.setItem('one-more-v1',JSON.stringify({s:{members:6,xp:18000,shows:[3,4,5,7,1]},muted:false,at:Date.now()}));
    });
    await page.reload();
    // Expose the production note list only in this test page to drive precise timestamps.
    const source=readFileSync(join(__dirname,'../Web/rhythm.js'),'utf8');
    await page.evaluate(src=>{
      (0,eval)(src.replace('window.createRhythm =','window.testChart=chart; window.unusedFactory ='));
      window.testTime=-2;
      window.rhythmAudio.time=()=>window.testTime;
    },source);
    await page.tap('[data-act=rhythm]');
    await shot('rhythm-menu');
    for (const song of [0,1]) {
      await page.setViewportSize(song?{width:320,height:560}:{width:390,height:844});
      await tap('song',song);
      for(let role=0;role<6;role++){
        await tap('part',role);
        await page.evaluate(()=>window.testTime=-2);
        await tap('start');
        await page.evaluate(()=>window.testTime=-.32);
        await page.waitForTimeout(95);
        if (!song) await shot('rhythm-'+role);
        const overflow=await page.evaluate(()=>{
          const el=document.querySelector('#rhythm');
          return [el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight];
        });
        assert.ok(overflow.every(n=>n<=1),`role ${role} overflow ${overflow}`);
        await page.evaluate(([role,song])=>{
          const events=window.testChart(role,song);
          for(const [i,n] of events.entries()) {
            const pad=document.querySelector(`[data-pad="${n.lane}"]`);
            const init={pointerId:i+1,button:0,bubbles:true};
            window.testTime=n.at;
            pad.dispatchEvent(new PointerEvent('pointerdown',init));
            window.testTime+=n.length;
            pad.dispatchEvent(new PointerEvent('pointerup',init));
          }
          window.testTime=16.01;
        },[role,song]);
        await page.waitForSelector('.r-result');
        assert.equal(await page.innerText('.r-result strong'),'100점',`role ${role}`);
        assert.equal((await read()).rhythmBest[song][role],100);
        if (!song && role===2) await shot('rhythm-result');
        await tap('menu');
      }
    }
    await page.evaluate(()=>window.testTime=-2);
    await tap('start');
    await page.evaluate(()=>window.testTime=16.2);
    await page.waitForSelector('.r-result');
    assert.equal(await page.innerText('.r-result strong'),'0점');
    assert.equal(await page.innerText('.r-result b'),'+0 XP');
    await tap('menu');
    await tap('part',3);
    await page.evaluate(()=>window.testTime=-2);
    await tap('start');
    const vocal=async (type,t)=>page.evaluate(([type,t])=>{
      window.testTime=t;
      document.querySelector('[data-pad]').dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:42}));
    },[type,t]);
    await vocal('pointerdown',0);
    await tap('pause');
    await tap('resume');
    assert.equal(await page.innerText('#judge'),'다시 누르기');
    await vocal('pointerdown',.25);
    await vocal('pointerup',.75);
    assert.equal(await page.innerText('#judge'),'Perfect');
    await vocal('pointerdown',1.125);
    await vocal('pointerup',1.2);
    assert.equal(await page.innerText('#judge'),'Miss');
    await vocal('pointerdown',2.12);
    await vocal('pointerup',3.4);
    assert.equal(await page.innerText('#judge'),'Good');
    await page.evaluate(()=>window.testTime=16.1);
    await page.waitForSelector('.r-result');
    assert.equal(await page.innerText('.r-result strong'),'14점');
    assert.equal((await read()).rhythmBest[1][3],100);
    await tap('close');
    await page.reload();
    assert.equal((await read()).taps,0);
    assert.deepEqual((await read()).rhythmBest,[Array(6).fill(100),Array(6).fill(100)]);
    assert.deepEqual(errors,[]);
    console.log('PASS 6 roles × 2 songs, scores, XP, pause/resume, mobile layout, no play, save and unlocks');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
