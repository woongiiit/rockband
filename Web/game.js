(() => {
  'use strict';
  const R = window.Rules, audio = window.bandAudio;
  const $ = id => document.getElementById(id);
  const png = name => `art/${name}.png`;
  const fmt = n => n.toLocaleString('ko-KR');
  const short = n => n < 100000 ? fmt(n) : n < 1e8 ? `${Math.floor(n / 1000) / 10}만` : `${Math.floor(n / 1e7) / 10}억`;
  const players = ['jin','yuna','taeo','ruby','sion'];
  const venues = ['street','club','hall','festival','stadium'];
  const items = ['guitar','amp','pedal','mic'];
  const storage = 'one-more-v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storage)) || {}; } catch {}
  const s = R.create(saved.s);
  let muted = saved.muted === true;
  let last = performance.now(), lastSave = last, pausedAt = null;
  let live = null, panel = '', result = null, toastTimer, storageError = false;
  let currentLevel = 0, currentScene = '', currentGoal = '';
  let backgrounded = false;

  function toast(message, duration=1800) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, duration);
  }
  function save() {
    // An interrupted show resumes from its remaining on-screen time. Offline time only adds XP.
    const record = { s, at:pausedAt ?? Date.now(), muted, live };
    try { localStorage.setItem(storage, JSON.stringify(record)); }
    catch {
      if (!storageError) toast('기기에 저장할 수 없어요. 저장 공간을 확인해 주세요.', 4500);
      storageError = true;
    }
    lastSave = performance.now();
  }
  function offline(at) {
    if (!Number.isFinite(at)) return;
    const seconds = (Date.now() - at) / 1000;
    const gain = R.advance(s, seconds, true);
    if (seconds >= 15) toast(`쉬는 동안 자동 연습 +${fmt(Math.floor(gain))} XP`, 2900);
  }
  function sound() {
    $('sound').classList.toggle('off', muted);
    $('sound').setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
    audio.set({members:s.members, live:!!live, muted});
  }
  function spark(tip) {
    const el = document.createElement('span');
    el.className = 'spark';
    el.style.left = `${27 + Math.random() * 46}%`;
    el.style.top = `${34 + Math.random() * 30}%`;
    el.style.color = live ? '#ff91bc' : '#ffe577';
    el.textContent = tip;
    $('sparks').append(el);
    el.addEventListener('animationend', () => el.remove(), {once:true});
  }

  // Center X, foot line, height and depth for each part of the lineup.
  const positions = [
    [[50,80,49,1]],
    [[30,80,44,2],[71,78,43,1]],
    [[24,82,40,2],[76,82,40,2],[50,62,36,1]],
    [[19,79,34,3],[81,79,34,2],[50,58,32,1],[50,85,37,4]],
    [[18,81,32,3],[82,81,32,3],[33,58,31,1],[50,85,35,4],[67,58,30,1]]
  ];
  function setScene() {
    const stage = live ? live.i : panel === 'result' ? result.i : -1;
    const key = `${stage}-${s.members}`;
    if (key === currentScene) return;
    currentScene = key;
    $('backdrop').src = png(stage < 0 ? 'room' : venues[stage]);
    $('location').textContent = stage < 0 ? '지하 합주실' : R.venues[stage].name;
    $('jam').setAttribute('aria-label', live ? '밴드를 눌러 응원하기' : '밴드를 눌러 연습하기');
    $('lineup').innerHTML = positions[s.members-1].map(([x,y,h,z],i) =>
      `<span class="player" style="left:${x}%;bottom:${100-y}%;height:${h}%;max-width:${h*1.08}%;z-index:${z}"><img src="${png(players[i])}" alt="${R.members[i].role} ${R.members[i].name}"></span>`
    ).join('');
  }
  function goal() {
    const ready = R.missions(s).find(m => m.ready);
    const next = s.shows.findIndex(n => n === 0);
    const hire = R.members[s.members];
    if (ready) return ['missions','mission','미션 완료', ready.title, `+${fmt(ready.gold)}G 받기`,true];
    if (next === -1) return ['stages','stadium','투어 완주','스타디움 앙코르','다시 공연',true];
    if (hire && s.gold >= hire.cost && next >= s.members)
      return ['band',players[s.members],'새 멤버',`${hire.role} ${hire.name}`,`${fmt(hire.cost)}G 영입`,true];
    if (s.members === 2 && !s.gear.some(Boolean) && s.gold >= R.cost(s,0))
      return ['gear','guitar','첫 장비','기타 구매하기','80G',true];
    const v = R.venues[next], ok = R.canPlay(s,next);
    if (s.members < v.members && hire) return ['stages', players[s.members], '공연으로 영입비 모으기', `${hire.role} ${hire.name}`,`${short(s.gold)} / ${fmt(hire.cost)}G`,false];
    return ['stages',venues[next],`다음 무대  ·  0${next+1}`,v.name,ok ? '공연 가능' : `실력 ${R.stats(s).power} / ${v.power}`,ok];
  }
  function paint() {
    const t = R.stats(s);
    $('money').textContent = short(s.gold);
    $('wallet').textContent = fmt(s.gold);
    $('fans').textContent = short(t.fans);
    $('gold').parentNode.classList.toggle('compact', short(s.gold).length+short(t.fans).length>5);
    setScene();
    $('home').hidden = !!live;
    $('live').hidden = !live;
    if (live) {
      paintShow();
    } else {
      $('level').textContent = `Lv. ${t.level}`;
      $('power').textContent = fmt(t.power);
      $('tap').textContent = `+${t.tap} XP`;
      $('auto').textContent = `+${t.auto} XP`;
      $('progress').textContent = `${fmt(t.progress)} / ${fmt(t.needed)} XP`;
      $('fill').style.width = `${100*t.progress/t.needed}%`;
      const [act,art,label,title,info,ready] = goal();
      if (currentGoal !== art) $('goalArt').src = png(art);
      currentGoal = art;
      $('goal').dataset.act = act;
      $('goal').classList.toggle('ready', ready);
      $('goalLabel').textContent = label;
      $('goalName').textContent = title;
      $('goalInfo').textContent = info;
      const dots = { missions:R.missions(s).some(m => m.ready),
        stages:R.venues.some((_,i) => !s.shows[i] && R.canPlay(s,i)),
        band:R.members[s.members]?.cost <= s.gold, gear:act === 'gear' };
      for (const b of document.querySelectorAll('nav button')) b.classList.toggle('dot', dots[b.dataset.act]);
      if (currentLevel && t.level > currentLevel && !panel && !pausedAt) toast(`레벨 업!  Lv. ${t.level}   ·   실력 ${fmt(t.power)}`, 1250);
    }
    if (panel && currentLevel !== t.level && ['stages','missions'].includes(panel)) fillSheet(true);
    currentLevel = t.level;
  }
  function paintShow() {
    const {i,tips,left} = live;
    $('stageName').textContent = R.venues[i].name;
    $('clock').textContent = `${Math.ceil(left)}초`;
    $('timeFill').style.width = `${100*left/R.SHOW_SECONDS}%`;
    $('amount').textContent = `${fmt(R.reward(s,i,tips))} G`;
    $('bonus').textContent = `응원 +${tips*2}%`;
    $('cheerLabel').textContent = tips < R.TIP_CAP ? '응원하기' : '응원 최고조!';
    for (const [n,bar] of [...$('crowd').children].entries()) bar.classList.toggle('lit', n < tips);
  }
  function start(i) {
    if (!R.canPlay(s,i)) return;
    live = {i, tips:0, left:R.SHOW_SECONDS};
    closeSheet();
    $('toast').hidden = true;
    sound();
    audio.hit('go');
    save();
  }
  function finish() {
    const {i,tips} = live;
    const first = s.shows[i] === 0;
    const gold = R.finish(s,i,tips);
    result = {i,tips,first,gold};
    live = null;
    save();
    sound();
    audio.hit('win');
    openSheet('result');
    paint();
  }
  function action(act,label,alt=false,i=0) {
    return `<button class="action${alt?' alt':''}" data-act="${act}" data-i="${i}">${label}</button>`;
  }
  function buy(act,i,label,price) {
    return `<button class="buy" data-act="${act}" data-i="${i}" ${price>s.gold?'disabled':''}>${label}<b>${fmt(price)}G</b></button>`;
  }
  function status(text, ok=false) {
    return `<span class="state${ok?' ok':''}">${text}</span>`;
  }
  function bandSheet() {
    return `<p>${s.members} / 5인조 · 영입할 때마다 곡에 새 파트가 더해져요.</p>`+
      R.members.map((m,i) => {
        const joined = i<s.members, next = i===s.members;
        return `<div class="row ${joined?'done':next?'active':''}">
          <img alt="" src="${png(players[i])}">
          <div><strong>${m.name} <span>${m.role}</span></strong><small>${m.desc}</small></div>
          ${joined?status(i?'합류 완료':'리더',true):next?buy('hire',i,'영입',m.cost):status(`${R.members[i-1].name} 합류 후<br>${fmt(m.cost)}G`)}
          </div>`;
      }).join('');
  }
  function gearSheet() {
    return '<p>장비 효과는 한 단계마다 더해져요. 최대 5단계까지 강화할 수 있어요.</p>'+
      R.gear.map((m,i) => `<div class="row">
        <img alt="" src="${png(items[i])}">
        <div><strong>${m.name} <span>${s.gear[i]}단계</span></strong><small>${m.desc}</small></div>
        ${s.gear[i]===R.MAX_GEAR?status('최대 강화',true):buy('buy',i,s.gear[i]?'강화':'구매',R.cost(s,i))}
        </div>`).join('');
  }
  function stageSheet() {
    const power = R.stats(s).power;
    return `<p>실력 ${fmt(power)} · ${s.members}인조 · 한 무대당 ${R.SHOW_SECONDS}초</p>`+
      R.venues.map((v,i) => {
        const ok = R.canPlay(s,i);
        const req = [s.members<v.members?`${v.members}명`:'',power<v.power?`실력 ${v.power}`:''].filter(Boolean).join(' · ');
        const hint = i && !s.shows[i-1] ? '이전 무대 완료 후' : `${req} 필요`;
        return `<div class="row ${ok&&!s.shows[i]?'active':''}">
          <img class="venue ${ok?'':'dim'}" alt="" src="${png(venues[i])}">
          <div><strong>${v.name}</strong>
          <small>${fmt(R.reward(s,i))}G · 팬 +${fmt(v.fans)}명<br><em>${ok?(s.shows[i]?`공연 ${fmt(s.shows[i])}회`:'첫 공연 가능'):hint}</em></small></div>
          ${ok?`<button class="buy" data-act="play" data-i="${i}">공연</button>`:status('잠김')}</div>`;
      }).join('');
  }
  function missionSheet() {
    const score = m => m.claimed?2:m.ready?0:1;
    const list = R.missions(s).sort((a,b) => score(a)-score(b));
    return `<p>보상 수령 ${s.claimed.length} / ${list.length} · 미션마다 한 번씩 받을 수 있어요.</p>`+
      list.map(m => `<div class="row ${m.ready?'active':m.claimed?'done':''}">
        <div><strong>${m.title}</strong>
        <div class="progress"><i style="width:${Math.min(m.value/m.target,1)*100}%"></i></div>
        <small>${fmt(Math.min(m.value,m.target))} / ${fmt(m.target)} · ${fmt(m.gold)}G</small></div>
        ${m.claimed?status('수령 완료',true):`<button class="buy" data-act="claim" data-i="${m.id}" ${m.ready?'':'disabled'}>${m.ready?'받기':'진행 중'}</button>`}
        </div>`).join('');
  }
  function resultSheet() {
    const {i,tips,first,gold} = result;
    const lastStage = i === R.venues.length-1;
    const m = R.missions(s).find(m => m.ready);
    const member = R.members[s.members];
    const hireNext = member?.cost <= s.gold;
    return `<div class="receipt">
      <h3>${lastStage && first?'첫 스타디움 투어 완주!':R.venues[i].name+' 공연 성공!'}</h3>
      <p>${lastStage && first?'다섯 명의 소리가 스타디움을 가득 채웠어요.':`출연료 ${fmt(R.reward(s,i))}G · 응원 ${tips}회로 +${tips*2}%`}</p>
      <div class="totals"><b><img src="${png('coin')}" alt="골드">+${fmt(gold)}G</b><b><img src="${png('heart')}" alt="팬">+${fmt(R.venues[i].fans)}명</b></div>
      </div>`+
      (m?action('missions',`미션 보상 받으러 가기  +${fmt(m.gold)}G`):hireNext?action('band',`${member.role} ${member.name} 만나기`):action('close','합주실로 돌아가기'))+
      action('play','같은 무대에서 다시 공연',true,i);
  }
  function fillSheet(keep=false) {
    const scroll = keep ? $('body').scrollTop : 0;
    $('heading').textContent = {stages:'공연장 선택',band:'멤버 영입',gear:'장비 상점',missions:'미션',result:'공연 결과'}[panel];
    $('body').innerHTML = {stages:stageSheet,band:bandSheet,gear:gearSheet,missions:missionSheet,result:resultSheet}[panel]();
    $('body').scrollTop = scroll;
  }
  function openSheet(name) {
    panel = name;
    $('cover').hidden = false;
    $('scene').inert = $('console').inert = true;
    setScene();
    fillSheet();
  }
  function closeSheet() {
    panel = '';
    $('cover').hidden = true;
    $('scene').inert = $('console').inert = false;
    $('body').replaceChildren();
    paint();
  }
  window.bandBack = () => {
    if (!panel) return false;
    closeSheet();
    return true;
  };
  window.addEventListener('keydown', e => { if (e.key === 'Escape') window.bandBack(); });
  function transact(act,i) {
    let text = '';
    if (act === 'hire' && s.members===i && R.hire(s)) {
      text = `${R.members[i].name} 합류!  ${R.members[i].role} 파트 추가`;
      sound();
    } else if (act === 'buy' && R.buy(s,i)) {
      text = `${R.gear[i].name} ${s.gear[i]}단계  ·  ${R.gear[i].desc}`;
    } else if (act === 'claim' && R.claim(s,i)) {
      text = `미션 보상 +${fmt(R.missions(s)[i].gold)}G`;
    } else return;
    audio.hit('buy');
    toast(text);
    save();
    paint();
    fillSheet(act!=='claim');
  }
  // Hold for a steady quarter-note pulse. A short press remains a single tap.
  let repeat = 0;
  function stopHold() {
    clearInterval(repeat);
    repeat = 0;
  }
  const pad = document.querySelector('[data-act="practice"]');
  pad.addEventListener('pointerdown',e => {
    if (!e.isPrimary || e.button!==0 || panel || live || pausedAt!==null) return;
    stopHold();
    pad.setPointerCapture(e.pointerId);
    repeat = setInterval(() => {
      if (panel || live || pausedAt!==null) return stopHold();
      pad.click();
    }, 500);
  });
  pad.addEventListener('lostpointercapture',stopHold);
  pad.addEventListener('contextmenu',e => e.preventDefault());
  window.addEventListener('blur',stopHold);
  document.addEventListener('click',e => {
    if (pausedAt!==null) return;
    if (e.target === $('cover')) return closeSheet();
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    const i = Number(button.dataset.i);
    let act = button.dataset.act;
    const inShow = !!live;
    tick();
    if (inShow && !live) return;
    if (act !== 'sound') audio.unlock();
    if (act === 'jam') act = live?'cheer':'practice';
    if (act === 'sound') {
      muted = !muted;
      sound();
      save();
    } else if (act === 'cheer' && live) {
      live.tips = Math.min(R.TIP_CAP,live.tips+1);
      spark(live.tips===R.TIP_CAP?'MAX!':'+2%');
      audio.hit('tap');
      paintShow();
    } else if (live) return;
    else if (act === 'practice') {
      spark(`+${R.practice(s)} XP`);
      if (s.taps === 1) toast('연습하기를 꾹 누르면 초당 2번 연습해요.',2200);
      audio.hit('practice');
      paint();
      save();
    } else if (act === 'close') closeSheet();
    else if (act === 'play') start(i);
    else if (['hire','buy','claim'].includes(act)) transact(act,i);
    else if (['gear','band','missions','stages'].includes(act)) {
      audio.hit('tap');
      openSheet(act);
    }
  });

  function tick() {
    if (pausedAt !== null) return;
    const now = performance.now(), elapsed = (now-last)/1000;
    last = now;
    const old = Math.floor(s.xp);
    R.advance(s,elapsed);
    if (live) {
      live.left = Math.max(0,live.left-elapsed);
      if (live.left <= 0) finish();
      else paintShow();
    } else if (Math.floor(s.xp)!==old) paint();
    if (now-lastSave >= 3000) save();
  }
  function pause() {
    if (pausedAt!==null) return;
    stopHold();
    tick();
    pausedAt = Date.now();
    save();
  }
  function resume() {
    if (pausedAt===null || backgrounded || document.hidden) return;
    offline(pausedAt);
    last = performance.now();
    paint();
    pausedAt = null;
    save();
  }
  document.addEventListener('visibilitychange',() => document.hidden ? pause() : resume());
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',resume);
  window.addEventListener('bandpause',() => {backgrounded = true; pause();});
  window.addEventListener('bandresume',() => {backgrounded = false; resume();});
  $('crowd').innerHTML = '<i></i>'.repeat(R.TIP_CAP);
  offline(saved.at);
  if (saved.live && R.canPlay(s,saved.live.i) && Number.isFinite(saved.live.left) && saved.live.left>0) {
    live = {i:saved.live.i, left:Math.min(R.SHOW_SECONDS,saved.live.left),
      tips:Number.isInteger(saved.live.tips)?Math.max(0,Math.min(R.TIP_CAP,saved.live.tips)):0};
  }
  sound();
  paint();
  save();
  setInterval(tick,100);
})();
