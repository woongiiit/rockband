'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('../../../shared/tools/node_modules/playwright-core');
const {join}=require('node:path');
const {homedir}=require('node:os');
const {pathToFileURL}=require('node:url');
const start=require('./ranking-db.cjs');
const exe=process.env.CHROME_PATH||join(homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
const url=pathToFileURL(join(__dirname,'../Web/index.html')).href;
(async()=>{
  const {db,rpc,user}=await start();
  const browser=await chromium.launch({executablePath:exe,headless:true});
  try {
    const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:390,height:844},offline:true});
    const errors=[],calls=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url())});
    page.setDefaultTimeout(5000);
    await page.addInitScript(()=>{
      sessionStorage.setItem('rb-entered','1');
      if(!localStorage.getItem('one-more-v1')) localStorage.setItem('one-more-v1',JSON.stringify({s:{
        xp:6800,members:4,shows:[4,3,2,0,0],rhythmBest:[[80,91,57,72]],gold:220
      },at:Date.now()}));
    });
    const open=()=>page.tap('#rankingBtn');
    const tap=act=>page.locator(`[data-rank="${act}"]`).first().tap();
    const shot=async name=>{
      await page.evaluate(()=>Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode())));
      await page.screenshot({path:join(__dirname,'../.build/shots/'+name+'.png'),animations:'disabled'});
    };
    const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('one-more-v1')).s);
    const name=async n=>{
      await page.fill('#ranking input',n);
      await page.tap('#ranking form button');
    };
    await page.goto(url);
    await shot('rank-home');
    await open();
    await tap('edit');
    await name('<xx>');
    assert.ok(await page.isVisible('#ranking input'));
    await name('앰프12');
    assert.equal((await read()).nickname,'앰프12');
    await page.reload();
    await open();
    assert.equal(await page.innerText('.rk-profile strong'),'앰프12');
    await tap('edit');
    await page.evaluate(()=>{
      window.normalSave=Storage.prototype.setItem;
      Storage.prototype.setItem=()=>{throw new Error('quota')};
    });
    await name('세이브');
    assert.match(await page.innerText('.rk-alert'),/저장 공간/);
    await page.evaluate(()=>Storage.prototype.setItem=window.normalSave);
    await name('앰프12');
    await shot('rank-offline');
    assert.equal(await page.locator('.rk-row').count(),0);
    await tap('sample');
    await shot('rank-sample');
    await tap('near');
    await tap('power');
    assert.ok(await page.isVisible('.rk-row.mine'));
    await tap('compare');
    await shot('rank-vs');
    await page.evaluate(()=>window.bandBack());
    assert.ok(await page.isVisible('.rk-demo'));
    await tap('exit');
    await tap('back');
    await page.setViewportSize({width:320,height:560});
    await open();
    await shot('rank-small');
    await tap('back');
    // Native login is simulated. All ranking calls run against the actual migration in PostgreSQL.
    await user(2);
    await rpc('submit',{p_name:'잔향',p_xp:7000,p_members:3,p_amp:0,p_equipped:Array(6).fill(-1),
      p_shows:[5,7,2,0,0],p_scores:Array(12).fill(0)});
    await user(1);
    await page.exposeFunction('testRank',async(action,data)=>{
      calls.push(action);
      if(['login','logout'].includes(action)) return {action:action==='login'?'exchange':action};
      try { return {action,data:await rpc(action,data)}; }
      catch(e){return {action,error:e.message};}
    });
    await page.addInitScript(()=>{
      let signed=false;
      window.BandAccount={status:()=>JSON.stringify({ready:true,signed}),request(action,json) {
        window.testRank(action,JSON.parse(json)).then(detail=>{
          if(action==='login')signed=true;
          if(action==='logout')signed=false;
          window.dispatchEvent(new CustomEvent('bandaccount',{detail}));
        });
        return true;
      }};
    });
    await page.reload();
    await open();
    await tap('login');
    await page.waitForSelector('[data-rank=publish]');
    assert.deepEqual(calls,['login','board']);
    await tap('edit');
    await name('잔향');
    await tap('publish');
    await tap('submit');
    await page.waitForSelector('.rk-alert');
    assert.match(await page.innerText('.rk-alert'),/이미 등록/);
    await tap('edit');
    await name('인디밴드123456');
    await tap('publish');
    await tap('submit');
    await page.waitForSelector('.rk-row.mine');
    await shot('rank-small-online');
    await tap('near');
    await tap('jam');
    await page.waitForSelector('.rk-row.mine');
    assert.match(await page.innerText('.rk-place'),/1위/);
    await tap('fans');
    await page.waitForSelector('.rk-row.mine');
    assert.match(await page.innerText('.rk-place'),/2위/);
    await tap('compare');
    assert.equal(await page.locator('.rk-diff').count(),7);
    await tap('back');
    await tap('remove');
    await tap('leave');
    await page.waitForSelector('[data-rank=publish]');
    assert.equal(await page.locator('.rk-row.mine').count(),0);
    await tap('logout');
    await page.waitForSelector('[data-rank=login]');
    assert.equal((await read()).taps,0);
    assert.equal((await read()).gold,220);
    await tap('back');
    await page.evaluate(()=>sessionStorage.removeItem('rb-entered'));
    await page.reload();
    await open();
    await page.evaluate(()=>window.dispatchEvent(new Event('bandpatchopen')));
    assert.ok(await page.isHidden('#ranking'));
    assert.deepEqual(errors,[]);
    console.log('PASS offline names, preview, SQL-backed mobile comparison, nickname collision, consent, deletion, logout');
  }finally{await browser.close();await db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
