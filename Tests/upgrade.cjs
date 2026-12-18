'use strict';
const assert = require('node:assert/strict');
const {chromium} = require('../../../shared/tools/node_modules/playwright-core');
const {join} = require('node:path');
const {homedir} = require('node:os');
const {pathToFileURL} = require('node:url');
const {readFileSync} = require('node:fs');
const R = require('../Web/rules.js');
const exe = process.env.CHROME_PATH || join(homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
const url = pathToFileURL(join(__dirname,'../Web/index.html')).href;
const key = 'one-more-v1';
const s = R.create({gold:5000000});
assert.equal(R.equip(s,1,0),false);
assert.equal(R.equip(R.create(),0,0),false);
assert.deepEqual(R.create({collection:[[1,1,34],[0]],equipped:[0,0]}).equipped,[-1,-1,-1,-1,-1,-1]);
for (const [i,row] of R.catalog.entries()) {
  if (i) R.hire(s);
  for (const [j,item] of row.entries()) {
    const before = s.gold;
    assert.ok(R.equip(s,i,j));
    assert.equal(s.gold,before-item.price);
    assert.equal(R.equip(s,i,j),false);
    assert.equal(s.gold,before-item.price);
  }
  const before = s.gold;
  assert.ok(R.equip(s,i,0));
  assert.equal(s.gold,before);
}
assert.equal(s.collection.flat().length,60);
assert.deepEqual(R.create(JSON.parse(JSON.stringify(s))),s);
assert.equal(R.stats(s).tap,15);
assert.equal(R.stats(s).power,246);
assert.equal(R.reward(s,4),9152);
const solo = R.create({gold:120});
assert.ok(R.equip(solo,0,5));
assert.equal(R.advance(solo,100,true),100);
assert.deepEqual([9,10,24,25,49,50,99,100,101].map(n=>R.practice(solo,n)),[4,4.8,4.8,6,6,8,8,28,8]);
console.log('PASS all 60 purchases, equipment effects, save validation and combo XP');

(async()=>{
  const browser = await chromium.launch({headless:true,executablePath:exe});
  try {
    const pg = await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:360,height:740},locale:'ko-KR'});
    const errors = [];
    pg.on('pageerror',e=>errors.push(e.message));
    pg.on('requestfailed',r=>errors.push(r.url()));
    pg.setDefaultTimeout(4500);
    const read = () => pg.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
    const click = (act,i) => pg.locator(`button[data-act="${act}"]:not(#goal)${i==null?'':`[data-i="${i}"]`}`).first().tap();
    const shot = name => pg.screenshot({path:join(__dirname,'../.build/shots/'+name+'.png')});
    const seed = async (members,gold,extra={},live=null)=>{
      const old = {members,gold,shows:[1,3,6,10,0],xp:22000,gear:[2,2,2,2],claimed:[0,1,2,3,4,5,6,7,8,9,10,11],...extra};
      await pg.evaluate(([k,s,live])=>{
        window.dispatchEvent(new Event('pagehide'));
        localStorage.setItem(k,JSON.stringify({s,live,at:Date.now(),muted:false}));
        sessionStorage.setItem('rb-entered','1');
      },[key,old,live]);
      await pg.reload();
    };
    await pg.goto(url);
    await seed(2,0,{shows:[1,0,0,0,0],gear:[],xp:80,taps:5});
    await click('stages');
    const club = pg.locator('[data-stage="1"]');
    assert.equal(await club.locator('.met').count(),2);
    assert.match(await club.innerText(),/실력 45\/75/);
    assert.equal(await club.locator('button').count(),0);
    const hall = pg.locator('[data-stage="2"]');
    assert.match(await hall.innerText(),/이전 무대 미완료/);
    assert.match(await hall.innerText(),/멤버 2\/3명/);
    assert.match(await hall.innerText(),/실력 45\/215/);
    await pg.waitForTimeout(220);
    await shot('stage-conditions');
    await seed(6,0,{shows:[1,1,1,1,1],gear:[],xp:5*62*65,claimed:Array.from({length:14},(_,i)=>i)});
    assert.equal(await pg.innerText('#goalInfo'),'실력 850 / 860');
    await pg.tap('#goal');
    assert.equal(await pg.locator('[data-stage="4"] button').count(),0);
    console.log('PASS full stage conditions and replay after power loss');
    await seed(4,9500,{shows:[1,1,1,0,0]});
    assert.equal(await pg.locator('#storyBar,[data-act=story]').count(),0);
    await click('stages');
    assert.ok(await pg.locator('[data-act=song][data-i="1"]').isDisabled());
    await click('close');
    await seed(5,23999);
    assert.equal(await pg.getAttribute('#goal','data-act'),'stages');
    await click('jam');
    await pg.waitForTimeout(800);
    await seed(5,24000);
    assert.equal(await pg.getAttribute('#goal','data-act'),'band');
    await pg.tap('#goal');
    await click('hire',5);
    assert.equal((await read()).s.members,6);
    assert.equal(await pg.locator('#storyText').count(),0);
    await click('close');
    await pg.waitForTimeout(800);
    assert.deepEqual(errors,[]);
    console.log('PASS legacy save, chapter removal, song lock and 24,000G recruitment');
    await seed(2,180,{gear:[0,0,0,0]});
    await click('training');
    assert.match(await pg.locator('.training-value').first().innerText(),/5 → 7 XP/);
    await click('buy',0);
    assert.equal((await read()).s.gold,100);
    assert.ok(await pg.locator('[data-act=buy][data-i="0"]').isDisabled());
    await click('buy',2);
    await click('close');
    assert.equal(await pg.innerText('#tap'),'+7 XP');
    assert.equal(await pg.innerText('#auto'),'+4 XP');
    await pg.reload();
    await click('gear');
    assert.deepEqual((await read()).s.gear,[1,0,1,0]);
    assert.match(await pg.innerText('#body'),/320G/);
    await seed(6,100000,{gear:[5,0,5,0]});
    await click('training');
    assert.equal(await pg.locator('.training .state').count(),2);
    assert.equal(await pg.locator('.training button').count(),0);
    console.log('PASS shared upgrades, affordability, persistence and caps');
    await seed(6,100000);
    await click('gear');
    await click('tab',1);
    await click('equip',0);
    await click('piece',5);
    await click('equip',5);
    await click('piece',0);
    await click('equip',0);
    assert.equal((await read()).s.gold,99760);
    for (const [width,height] of [[320,560],[360,740],[412,915]]) {
      await pg.setViewportSize({width,height});
      for (let i=0;i<6;i++){
        await click('musician',i);
        await click('piece',7);
        const over = await pg.evaluate(()=>[...document.querySelectorAll('#body button,#body,.row,.loadout')].filter(el=>el.scrollWidth>el.clientWidth+2).map(e=>e.outerHTML.slice(0,80)));
        assert.deepEqual(over,[]);
      }
      await shot('collection'+width);
    }
    await pg.reload();
    assert.deepEqual((await read()).s.collection[0],[0,5]);
    assert.equal((await read()).s.equipped[0],0);
    await pg.setViewportSize({width:390,height:844});
    await click('jam');
    const press = (act,n) => pg.evaluate(([act,n])=>{
      const pad = document.querySelector(`[data-act="${act}"]`);
      for(let i=0;i<n;i++) pad.click();
      return document.getElementById('comboBadge').innerText;
    },[act,n]);
    assert.match(await press('jam',8),/^9 /);
    assert.match(await press('jam',1),/1\.2/);
    assert.match(await press('jam',15),/1\.5/);
    await pg.waitForTimeout(650);
    await press('jam',2);
    assert.equal(await pg.locator('.alternate:visible').count(),6);
    await shot('combo050');
    await pg.waitForTimeout(1300);
    assert.ok(await pg.isHidden('#comboBadge'));
    await press('jam',25);
    await click('stages');
    await click('song',1);
    await click('play',4);
    assert.ok(await pg.isHidden('#comboBadge'));
    await press('cheer',24);
    assert.equal((await read()).live.tips,12);
    await pg.waitForSelector('.fever',{timeout:8000});
    await shot('ending050');
    await pg.waitForSelector('.receipt');
    const paid = await read();
    assert.equal(paid.s.gold,99760+R.reward(paid.s,4,12));
    assert.equal(paid.s.shows[4],1);
    assert.equal(paid.s.song,1);
    await pg.reload();
    assert.equal((await read()).live,null);
    assert.equal((await read()).s.shows[4],1);
    console.log('PASS collection layout, swapping, poses, combo reset, capped ending and payout');
    for (const tips of [0,11]) {
      await seed(5,100,{}, {i:3,tips,left:1.4});
      if (tips) {
        await click('cheer');
        await pg.waitForSelector('.fever');
        assert.equal((await read()).live.finale,true);
        await pg.reload();
        await pg.waitForSelector('.fever');
      }
      await pg.waitForSelector('.receipt');
      const {s,live} = await read();
      assert.equal(live,null);
      assert.equal(s.gold,100+R.reward(s,3,tips?12:0));
      assert.equal(s.shows[3],11);
      assert.equal(s.fivePlayed,true);
    }
    console.log('PASS zero cheers, late final cheer and reload during ending');
    const src = readFileSync(join(__dirname,'../Web/music.js'),'utf8');
    const results = await pg.evaluate(async src=>{
      const check = `window.renderBar = async (n,song) => {
        audio = new OfflineAudioContext(2,33*24000,24000);
        wire();
        set({members:n,song,live:true});
        for (let i=0;i<steps;i++){
          set({finale:i>=240,combo:i<128?0:50});
          schedule(i,i*stepTime);
        }
        const data=(await audio.startRendering()).getChannelData(0);
        return data.every(Number.isFinite) && data.some(v=>Math.abs(v)>.1) && data.slice(31*24000).some(v=>Math.abs(v)>.01);
      };`;
      (0,eval)(src.replace('window.bandAudio = {unlock, set, hit};',check));
      const results=[];
      for (const song of [0,1]) for (let n=1;n<=6;n++) results.push(await window.renderBar(n,song));
      return results;
    },src);
    assert.deepEqual(results,Array(12).fill(true));
    assert.deepEqual(errors,[]);
    console.log('PASS Web Audio render 2 songs x 6 lineups x 256 steps');
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
