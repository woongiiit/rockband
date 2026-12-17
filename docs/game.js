(() => {
  'use strict';
  const R = window.Rules, audio = window.bandAudio;
  const $ = id => document.getElementById(id);
  const png = name => `art/${name}.png`;
  const fmt = n => n.toLocaleString('ko-KR');
  const short = n => n < 100000 ? fmt(n) : n < 1e8 ? `${Math.floor(n / 1000) / 10}만` : `${Math.floor(n / 1e7) / 10}억`;
  const players = ['na','sumin','yujin','bom','seohyun','taewon'];
  const roles = ['guitar','bass','drums','vocal','guitar2','keys'];
  // Add member IDs here once art/<id>_2.png 2nd-frame sprites are added (zero 404 probes).
  const pose2 = new Set([]);
  let beatFlip = 0, jamTimer = 0, combo = 0, comboTimer = 0;
  const venues = ['street','club','hall','festival','stadium'];
  const items = ['guitar','amp','pedal','mic'];
  const storage = 'one-more-v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storage)) || {}; } catch {}
  const s = R.create(saved.s);
  let muted = saved.muted === true;
  let last = performance.now(), lastSave = last, pausedAt = null;
  let live = null, panel = '', result = null, toastTimer, storageError = false;
  let currentLevel = 0, currentScene = '', currentGoal = '', currentProps = '', currentTier = -1;
  let backgrounded = false, resetArmed = false;
  let splashTimers = [];

  const homeNames = [
    '월세 35만 원 원룸',
    '자취방 구석',
    '계란판 지하 합주실',
    '인디 밴드 합주실',
    '전용 밴드 스튜디오',
    '월드 투어 백스테이지'
  ];
  const chapters = [
    { tag: 'Ch.1', title: '텅 빈 원룸, 낡은 기타 한 대', line: '월세 35, 잔고 0원… 컵라면 옆 중고 기타로 록스타 도전!', unlocked: () => true },
    { tag: 'Ch.2', title: '대학가 골목의 첫 60G', line: '취객이 "잘한다!"며 던져준 60G! 오늘 저녁은 삼각김밥 두 개!', unlocked: () => s.shows[0] > 0 || s.gear.some(Boolean) },
    { tag: 'Ch.3', title: '원룸 탈출 · 계란판 합주실', line: '전공 째고 온 수민이와 합주실 월세 반띵! 방에 장비가 늘기 시작했다.', unlocked: () => s.members >= 2 || s.shows[1] > 0 },
    { tag: 'Ch.4', title: '윗집 항의 탈출 · 드럼 유진 합류', line: '드러머 유진 합류! 이제 동네가 아니라 콘서트홀을 울린다.', unlocked: () => s.members >= 3 || s.shows[2] > 0 },
    { tag: 'Ch.5', title: '보컬 봄 · 세컨기타 서현 합류', line: '봄의 떼창과 서현의 트윈 기타까지! 록 페스티벌이 우리 무대다!', unlocked: () => s.members >= 4 || s.shows[3] > 0 },
    { tag: 'Ch.6', title: '6인조 완성 · 월드 락 페스티벌', line: '건반 태원까지 6인조 완성! 컵라면 원룸에서 세계 최대 락페까지!', unlocked: () => s.members >= 6 || s.shows[4] > 0 }
  ];
  function visualTier() {
    if (s.members >= 6 || s.shows[4] > 0) return 5;
    if (s.members >= 4 || s.shows[3] > 0) return 4;
    if (s.members >= 3 || s.shows[2] > 0) return 3;
    if (s.members >= 2 || s.shows[1] > 0) return 2;
    if (s.gear.some(Boolean) || s.shows[0] > 0) return 1;
    return 0;
  }
  function currentChapter() {
    let cur = chapters[0];
    for (const c of chapters) if (c.unlocked()) cur = c;
    return cur;
  }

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

  // Center X, foot line, height and depth for each part of the lineup (1 to 6 members).
  const positions = [
    [[50,80,48,1]],
    [[30,80,44,2],[71,78,43,1]],
    [[24,82,40,2],[76,82,40,2],[50,62,36,1]],
    [[19,79,34,3],[81,79,34,2],[50,58,32,1],[50,85,37,4]],
    [[18,81,32,3],[82,81,32,3],[33,58,31,1],[50,85,36,4],[67,58,31,1]],
    [[18,82,32,4],[50,60,30,1],[26,59,30,2],[50,86,35,5],[82,82,32,4],[75,59,30,2]]
  ];
  function setScene() {
    const stage = live ? live.i : panel === 'result' ? result.i : -1;
    const tier = visualTier();
    $('game').dataset.tier = String(tier);
    if (currentTier >= 0 && tier > currentTier && !pausedAt) {
      const upgrades = ['', '첫 걸음! 방 분위기가 조금 따뜻해졌어요.', '원룸 탈출! 계란판 지하 합주실 입성!', '밴드 스케일 업! 콘서트홀이 보인다!', '록 페스티벌 모드 ON! 무대 조명이 켜졌어요!', '월드 락 페스티벌 피날레 모드 ON!'];
      if (upgrades[tier]) toast(upgrades[tier], 2600);
    }
    currentTier = tier;

    const ch = currentChapter();
    if ($('storyTag')) $('storyTag').textContent = ch.tag;
    if ($('storyText')) $('storyText').textContent = ch.line;
    if ($('storyBar')) $('storyBar').hidden = !!live;

    const key = `${stage}-${s.members}-${tier}`;
    if (key !== currentScene) {
      currentScene = key;
      const homeBg = tier <= 1 ? 'oneroom' : 'room';
      $('backdrop').src = png(stage < 0 ? homeBg : venues[stage]);
      $('location').textContent = stage < 0 ? homeNames[tier] : R.venues[stage].name;
      $('jam').setAttribute('aria-label', live ? '밴드를 눌러 응원하기' : '밴드를 눌러 연습하기');
      $('lineup').innerHTML = positions[s.members-1].map(([x,y,h,z],i) =>
        `<span class="player role-${roles[i]}" data-id="${players[i]}" style="left:${x}%;bottom:${100-y}%;height:${h}%;max-width:${h*1.08}%;z-index:${z}"><img src="${png(players[i])}" alt="${R.members[i].role} ${R.members[i].name}"></span>`
      ).join('');
    }

    const propKey = stage < 0 ? s.gear.join(',') : 'live';
    if (propKey !== currentProps && $('props')) {
      currentProps = propKey;
      if (stage >= 0) {
        $('props').innerHTML = '';
      } else {
        const list = [];
        if (s.gear[1] > 0) list.push(['amp', 15, 25, 22, 1, s.gear[1]]);
        if (s.gear[1] >= 3) list.push(['amp', 85, 25, 22, 1, s.gear[1]]);
        if (s.gear[0] > 0) list.push(['guitar', 12, 11, 17, 3, s.gear[0]]);
        if (s.gear[2] > 0) list.push(['pedal', 50, 7, 11, 5, s.gear[2]]);
        if (s.gear[3] > 0) list.push(['mic', 88, 12, 15, 3, s.gear[3]]);
        $('props').innerHTML = list.map(([art,x,y,h,z,lv]) =>
          `<span class="prop" data-lv="${lv}" style="left:${x}%;bottom:${y}%;height:${h}%;z-index:${z}"><img src="${png(art)}" alt=""></span>`
        ).join('');
      }
    }
  }
  function goal() {
    const ready = R.missions(s).find(m => m.ready);
    const next = s.shows.findIndex(n => n === 0);
    const hire = R.members[s.members];
    if (ready) return ['missions','mission','미션 완료', ready.title, `+${fmt(ready.gold)}G 받기`,true];
    if (next === -1) return ['stages','stadium','월드 투어 완주','월드 락 페스티벌 앙코르','다시 공연',true];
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
    const hasPatchBtn = $('patchBtn') && !$('patchBtn').hidden;
    $('gold').parentNode.classList.toggle('compact', hasPatchBtn || short(s.gold).length+short(t.fans).length>4);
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
  function updateComboUI(energy) {
    const badge = $('comboBadge');
    if (!badge) return;
    if (combo < 3) {
      badge.hidden = true;
      badge.dataset.energy = '';
      return;
    }
    badge.hidden = false;
    badge.dataset.energy = energy;
    badge.textContent = energy === 'fever'
      ? `⚡ ROCK FEVER · ${combo} COMBO`
      : energy === 'groove'
        ? `🔥 몸 풀렸다! · ${combo} COMBO`
        : `${combo} COMBO · 뚝딱뚝딱`;
  }
  function animateBand() {
    beatFlip = beatFlip ? 0 : 1;
    combo++;
    const energy = combo >= 25 ? 'fever' : combo >= 10 ? 'groove' : 'robot';
    const phase = beatFlip ? 'up' : 'down';
    clearTimeout(jamTimer);
    clearTimeout(comboTimer);
    updateComboUI(energy);
    if (combo === 10 && !live) spark('몸 풀렸다!');
    else if (combo === 25 && !live) spark('⚡ FEVER!');
    for (const el of $('lineup').children) {
      const id = el.dataset.id;
      const img = el.querySelector('img');
      if (img && pose2.has(id)) {
        img.src = beatFlip ? `art/${id}_2.png` : png(id);
      }
      el.dataset.energy = energy;
      el.classList.remove('hit-up', 'hit-down');
      void el.offsetWidth;
      el.classList.add(beatFlip ? 'hit-up' : 'hit-down');
      el.dataset.phase = phase;
    }
    jamTimer = setTimeout(() => {
      for (const el of $('lineup').children) {
        el.classList.remove('hit-up', 'hit-down');
      }
    }, energy === 'robot' ? 170 : 250);
    comboTimer = setTimeout(() => {
      combo = 0;
      updateComboUI('');
      for (const el of $('lineup').children) el.dataset.energy = '';
    }, 1250);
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
    return `<p>${s.members} / ${R.members.length}인조 · 영입할 때마다 곡에 새 파트가 더해져요.</p>`+
      R.members.map((m,i) => {
        const joined = i<s.members, next = i===s.members;
        return `<div class="row ${joined?'done':next?'active':''}">
          <img alt="" src="${png(players[i])}">
          <div><strong>${m.name} <span>${m.role}</span></strong><small>${m.desc}<br><em>${m.bio}</em></small></div>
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
  function storySheet() {
    const tier = visualTier();
    return `<p>월세 35만 원 원룸에서 월드 락 페스티벌까지 · 현재 ${homeNames[tier]}</p>` +
      chapters.map(c => {
        const open = c.unlocked();
        return `<div class="row ${open?'done':''}">
          <div><strong>${c.tag} · ${open ? c.title : '???'}</strong>
          <small>${open ? c.line : '밴드를 더 키우면 다음 이야기가 열립니다.'}</small></div>
          ${status(open ? '달성' : '잠김', open)}
        </div>`;
      }).join('');
  }
  function resultSheet() {
    const {i,tips,first,gold} = result;
    const lastStage = i === R.venues.length-1;
    const m = R.missions(s).find(m => m.ready);
    const member = R.members[s.members];
    const hireNext = member?.cost <= s.gold;
    const storyLine = first && R.venues[i].story ? `<p class="story-note">${R.venues[i].story}</p>` : '';
    return `<div class="receipt">
      <h3>${lastStage && first?'월드 락 페스티벌 정복!':R.venues[i].name+' 공연 성공!'}</h3>
      ${storyLine}
      <p>${lastStage && first?'컵라면 먹던 원룸에서 세계 최대 무대까지 완주했어요!':`출연료 ${fmt(R.reward(s,i))}G · 응원 ${tips}회로 +${tips*2}%`}</p>
      <div class="totals"><b><img src="${png('coin')}" alt="골드">+${fmt(gold)}G</b><b><img src="${png('heart')}" alt="팬">+${fmt(R.venues[i].fans)}명</b></div>
      </div>`+
      (m?action('missions',`미션 보상 받으러 가기  +${fmt(m.gold)}G`):hireNext?action('band',`${member.role} ${member.name} 만나기`):action('close',`${homeNames[visualTier()]}로 돌아가기`))+
      action('play','같은 무대에서 다시 공연',true,i);
  }
  function fillSheet(keep=false) {
    const scroll = keep ? $('body').scrollTop : 0;
    $('heading').textContent = {stages:'공연장 선택',band:'멤버 영입',gear:'장비 상점',missions:'미션',result:'공연 결과',story:'밴드 성장 일기'}[panel];
    $('body').innerHTML = {stages:stageSheet,band:bandSheet,gear:gearSheet,missions:missionSheet,result:resultSheet,story:storySheet}[panel]();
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
    if (e.target.closest('#splash')) return finishSplash();
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    const i = Number(button.dataset.i);
    let act = button.dataset.act;
    const inShow = !!live;
    tick();
    if (inShow && !live) return;
    if (act !== 'sound') audio.unlock();
    if (act === 'jam') act = live?'cheer':'practice';
    if (act === 'enter') {
      const ts = $('titleScreen');
      if (ts && !ts.hidden) {
        try { sessionStorage.setItem('rb-entered', '1'); } catch {}
        ts.classList.add('leaving');
        audio.hit('go');
        setTimeout(() => { ts.hidden = true; ts.classList.remove('leaving'); }, 210);
      }
    } else if (act === 'reset') {
      const btn = $('resetGame');
      if (!resetArmed) {
        resetArmed = true;
        if (btn) { btn.textContent = '정말 초기화할까요? 한 번 더 터치'; btn.classList.add('confirm'); }
        return;
      }
      try { localStorage.removeItem(storage); sessionStorage.removeItem('rb-entered'); } catch {}
      location.reload();
    } else if (act === 'sound') {
      muted = !muted;
      sound();
      save();
    } else if (act === 'cheer' && live) {
      live.tips = Math.min(R.TIP_CAP,live.tips+1);
      animateBand();
      spark(live.tips===R.TIP_CAP?'MAX!':'+2%');
      audio.hit('tap');
      paintShow();
    } else if (live) return;
    else if (act === 'practice') {
      animateBand();
      spark(`+${R.practice(s)} XP`);
      if (s.taps === 1) toast('연습하기를 꾹 누르면 초당 2번 연습해요.',2200);
      audio.hit('practice');
      paint();
      save();
    } else if (act === 'close') closeSheet();
    else if (act === 'play') start(i);
    else if (['hire','buy','claim'].includes(act)) transact(act,i);
    else if (['gear','band','missions','stages','story'].includes(act)) {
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
  function finishSplash() {
    for (const id of splashTimers) clearTimeout(id);
    splashTimers = [];
    const sp = $('splash'), ts = $('titleScreen');
    if (ts && !ts.hidden) ts.classList.add('reveal');
    if (!sp || sp.hidden) return;
    sp.classList.add('leaving');
    setTimeout(() => { sp.hidden = true; sp.classList.remove('leaving'); }, 320);
  }
  function runSplash() {
    const sp = $('splash'), img = $('splashImg'), sub = $('splashSub'), ts = $('titleScreen');
    if (!sp || !img || !sub) { if (ts) ts.classList.add('reveal'); return; }
    if (ts) ts.classList.remove('reveal');
    sp.hidden = false;
    sp.classList.remove('leaving');
    img.classList.remove('show');
    sub.classList.remove('show');
    img.src = png('studio-logo');
    sub.textContent = '뚝앤딱스 컴퍼니';
    const at = (ms, fn) => splashTimers.push(setTimeout(fn, ms));
    at(60, () => { img.classList.add('show'); sub.classList.add('show'); });
    at(1350, () => { img.classList.remove('show'); sub.classList.remove('show'); });
    at(1850, finishSplash);
  }
  function setupTitle() {
    const ts = $('titleScreen');
    if (!ts) return;
    let entered = false;
    try { entered = sessionStorage.getItem('rb-entered') === '1'; } catch {}
    if (entered) { ts.hidden = true; return; }
    const t = R.stats(s);
    const tier = visualTier();
    const hasProgress = s.xp > 0 || s.gold > 0 || s.members > 1 || s.shows.some(Boolean) || s.gear.some(Boolean);
    $('titleBg').src = png(tier <= 1 ? 'oneroom' : tier >= 5 ? 'stadium' : 'room');
    const previewMembers = players.slice(0, Math.min(s.members, 3));
    $('titleCast').innerHTML = previewMembers.map(id => `<img src="${png(id)}" alt="">`).join('');
    $('titleSummary').textContent = hasProgress
      ? `Lv. ${t.level} · ${s.members}인조 밴드 · 팬 ${fmt(t.fans)}명`
      : '보증금 500에 월세 35, 남은 건 낡은 기타 한 대뿐!';
    $('enterGame').textContent = hasProgress ? `${homeNames[tier]}로 이어하기` : '기타 집어 들기';
    $('resetGame').hidden = !hasProgress;
    ts.hidden = false;
    runSplash();
  }
  sound();
  paint();
  setupTitle();
  save();
  setInterval(tick,100);
})();
