const {chromium}=require('../../../shared/tools/node_modules/playwright-core');
const {join}=require('node:path');
const {pathToFileURL}=require('node:url');
const {mkdirSync}=require('node:fs');
const assert=require('node:assert/strict');
const {homedir}=require('node:os');
const R=require('../Web/rules.js');
const dir=join(__dirname,'../.build/shots');
const exe=process.env.CHROME_PATH||join(homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
const url=pathToFileURL(join(__dirname,'../Web/index.html')).href;
(async()=>{
  mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({headless:true,executablePath:exe});
  try{
    const errors=[];
    const pg=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},deviceScaleFactor:1,locale:'ko-KR'});
    pg.on('pageerror',e=>errors.push(e.message));
    pg.setDefaultTimeout(3500);
    const click=async (a,i)=>pg.locator(`button[data-act="${a}"]:not(#goal)${i!=null?`[data-i="${i}"]`:''}`).first().tap();
    const snap=async name=>{
      await pg.waitForTimeout(245);
      const dims=await pg.evaluate(async()=>{
        await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));
        return [...document.querySelectorAll('.row,button,#goal,nav,header,#sheetHead,.stats')].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+4).map(e=>[e.id,e.className,e.textContent.trim().slice(0,100),e.clientWidth,e.scrollWidth]);
      });
      if(dims.length)errors.push([name,dims]);
      await pg.screenshot({path:join(dir,name+'.png')});
    };
    await pg.goto(url);
    await pg.waitForTimeout(550);
    await snap('splash');
    await pg.locator('#splash').tap();
    await pg.waitForSelector('#splash',{state:'hidden'});
    await pg.waitForTimeout(900);
    await snap('title');
    await click('enter');
    await pg.waitForSelector('#titleScreen',{state:'hidden'});
    await snap('home');
    await click('band');await snap('members');await click('close');
    await click('stages');await snap('stages');await click('close');
    for(let i=0;i<5;i++)await click('jam');
    await click('stages');await click('play',0);
    for(let i=0;i<5;i++)await click('cheer');
    await snap('street');
    await pg.evaluate(()=>window.dispatchEvent(new Event('bandpause')));
    const read=()=>pg.evaluate(()=>JSON.parse(localStorage.getItem('one-more-v1')));
    const left=(await read()).live.left;
    await pg.waitForTimeout(600);
    await pg.evaluate(()=>window.dispatchEvent(new Event('bandresume')));
    assert.ok(Math.abs((await read()).live.left-left)<.01);
    await pg.reload();
    assert.equal((await read()).live.tips,5);
    console.log('Live pause, resume and reload OK');
    const seed=async n=>{
      const s=R.create({members:n,xp:[0,220,1550,7200,12000,16500][n-1],gold:[0,659,2798,12013,48000,131256][n-1],
        shows:[4,5,6,8,0].map((c,i)=>i<Math.min(n-1,4)?c:0),gear:[3,3,3,3],claimed:[0,1,2,3,4,5]});
      await pg.evaluate(s=>{window.dispatchEvent(new Event('pagehide'));localStorage.setItem('one-more-v1',JSON.stringify({at:Date.now(),s,muted:true}))},s);
      await pg.reload();
    };
    for(let n=2;n<=6;n++){
      await seed(n);await snap(`band${n}`);
    }
    for(const a of ['gear','missions','stages']){
      await click(a);await snap('full-'+a);await click('close');
    }
    await click('stages');await click('play',4);
    for(let i=0;i<12;i++)await click('cheer');
    await click('settings');
    const stopped=(await read()).live.left;
    await pg.waitForTimeout(550);
    await click('close');
    await pg.evaluate(()=>window.dispatchEvent(new Event('bandpause')));
    assert.ok(Math.abs((await read()).live.left-stopped)<0.3);
    await pg.evaluate(()=>window.dispatchEvent(new Event('bandresume')));
    await pg.waitForTimeout(800);await snap('stadium');
    await pg.waitForSelector('#sheet:not([hidden]) #body .receipt',{timeout:10000});
    await snap('result');
    assert.equal((await read()).s.shows[4],1);
    await pg.reload();
    assert.equal((await read()).s.shows[4],1);
    assert.equal((await read()).live,null);
    const pad=await pg.locator('#jam').boundingBox();
    const old=(await read()).s.taps;
    await pg.mouse.move(pad.x+10,pad.y+10);
    await pg.mouse.down();
    await pg.waitForTimeout(1250);
    await pg.mouse.up();
    await pg.waitForTimeout(170);
    const held=(await read()).s.taps;
    assert.ok(held>=old+2);
    await pg.waitForTimeout(600);
    assert.equal((await read()).s.taps,held);
    console.log('Held practice repeats, then stops on release');
    for(const [width,height] of [[320,560],[360,740],[412,915]]){
      await pg.setViewportSize({width,height});
      await snap('home'+width);
      for(const a of ['band','gear','missions','stages','settings','training']){
        await click(a);await snap(a+width);await click('close');
      }
    }
    console.log(errors);
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
