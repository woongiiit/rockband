(() => {
  'use strict';
  const R = window.Rules, audio = window.bandAudio;
  const $ = id => document.getElementById(id);
  const png = name => `art/${name}.png`;
  const fmt = new Intl.NumberFormat('ko-KR').format;
  const short = n => n < 100000 ? fmt(n) : n < 1e8 ? `${Math.floor(n / 1000) / 10}만` : `${Math.floor(n / 1e7) / 10}억`;
  const players = ['na','sumin','yujin','bom','seohyun','taewon'];
  const roles = ['guitar','bass','drums','vocal','guitar2','keys'];
  let practiceFrame = 0, practiceSave = 0;
  let beatFlip = 0, jamTimer = 0, combo = 0, comboTimer = 0;
  const venues = ['street','club','hall','festival','stadium'];
  const items = ['guitar','amp','pedal','mic'];
  const storage = 'one-more-v1';
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(storage)) || {}; } catch {}
  const s = R.create(saved.s);
  if (R.stats(s).fans < R.SONG_FANS) s.song = 0;
  let muted = saved.muted === true, numbers = saved.numbers !== false;
  let last = performance.now(), lastSave = last, pausedAt = null;
  let live = null, panel = '', result = null, toastTimer, storageError = false;
  let currentLevel = 0, currentScene = '', currentGoal = '', currentProps = '';
  let backgrounded = false, resetting = false;
  const resetDialog = $('resetDialog');
  let splashTimers = [];

  const homeNames = [
    '월세 35만 원 원룸',
    '자취방 구석',
    '계란판 지하 합주실',
    '인디 밴드 합주실',
    '전용 밴드 스튜디오',
    '밴드 스튜디오'
  ];
  function visualTier() {
    if (s.members >= 6 || s.shows[4] > 0) return 5;
    if (s.members >= 4 || s.shows[3] > 0) return 4;
    if (s.members >= 3 || s.shows[2] > 0) return 3;
    if (s.members >= 2 || s.shows[1] > 0) return 2;
    if (s.gear.some(Boolean) || s.shows[0] > 0) return 1;
    return 0;
  }
  function toast(message, duration=1800) {
    clearTimeout(toastTimer);
    $('toast').textContent = message;
    $('toast').hidden = false;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, duration);
  }
  function save() {
    // A reload fires pagehide and visibilitychange on the outgoing game.
    if (resetting) return;
    clearTimeout(practiceSave);
    practiceSave = 0;
    // An interrupted show resumes from its remaining on-screen time. Offline time only adds XP.
    const record = { s, at:pausedAt ?? Date.now(), muted, numbers, live };
    try {
      localStorage.setItem(storage, JSON.stringify(record));
      storageError = false;
    }
    catch {
      if (!storageError) toast('기기에 저장할 수 없어요. 저장 공간을 확인해 주세요.', 4500);
      storageError = true;
    }
    lastSave = performance.now();
    return !storageError;
  }
  function offline(at) {
    if (!Number.isFinite(at)) return;
    const seconds = (Date.now() - at) / 1000;
    const gain = R.advance(s, seconds, true);
    if (seconds >= 15) toast(`쉬는 동안 자동 연습 +${fmt(Math.floor(gain))} XP`, 2900);
  }
  function sound() {
    $('sound').setAttribute('aria-checked', String(!muted));
    audio.set({members:s.members, live:!!live, muted:muted || (!!live && panel === 'settings'), song:s.song, finale:!!live?.finale});
  }
  function spark(tip, point) {
    if (!numbers) return;
    const el = document.createElement('span');
    el.className = 'spark';
    if (point) {
      el.classList.add('at-touch');
      el.style.setProperty('--x', point.x+'px');
      el.style.setProperty('--y', point.y+'px');
      el.style.setProperty('--drift', ((combo % 3) - 1)*1.45+'rem');
    } else {
      el.style.left = (30 + Math.random()*40)+'%';
      el.style.top = (26 + Math.random()*16)+'%';
    }
    if ($('sparks').childElementCount >= 32) $('sparks').firstChild.remove();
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

    const key = `${stage}-${s.members}-${tier}`;
    if (key !== currentScene) {
      currentScene = key;
      const homeBg = tier <= 1 ? 'oneroom' : 'room';
      $('backdrop').src = png(stage < 0 ? homeBg : venues[stage]);
      $('location').textContent = stage < 0 ? homeNames[tier] : R.venues[stage].name;
      $('jam').setAttribute('aria-label', live ? '밴드를 눌러 응원하기' : '밴드를 눌러 연습하기');
      $('lineup').innerHTML = positions[s.members-1].map(([x,y,h,z],i) =>
        `<span class="player role-${roles[i]}" data-id="${players[i]}" style="left:${x}%;bottom:${100-y}%;height:${h}%;max-width:${h*1.08}%;z-index:${z}"><img src="${png(players[i])}" alt="${R.members[i].role} ${R.members[i].name}"><img class="alternate" src="${png(players[i]+'_2')}" alt=""></span>`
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
    if (next === -1) {
      const last = R.venues.length - 1;
      const ok = R.canPlay(s,last);
      return ['stages',venues[last],'다시 공연',R.venues[last].name,
        ok ? '공연 가능' : `실력 ${R.stats(s).power} / ${R.venues[last].power}`,ok];
    }
    if (hire && s.gold >= hire.cost && s.members < R.venues[next].members)
      return ['band',players[s.members],'새 멤버',`${hire.role} ${hire.name}`,`${fmt(hire.cost)}G 영입`,true];
    if (s.members === 5 && next === 4 && !s.fivePlayed && R.canPlay(s,3))
      return ['stages','festival','5인조 첫 공연',R.venues[3].name,'공연하기',true];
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
    $('gold').parentNode.classList.toggle('compact', short(s.gold).length+short(t.fans).length>4);
    setScene();
    $('home').hidden = !!live;
    $('rankingBtn').hidden = !!live;
    $('live').hidden = !live;
    $('rate').hidden = !!live;
    $('tempo').hidden = !live;
    $('touchHint').hidden = !!live || s.taps > 0;
    if (live) {
      paintShow();
    } else {
      $('level').textContent = `Lv. ${t.level}`;
      $('power').textContent = fmt(t.power);
      $('tap').textContent = `+${fmt(t.tap * R.multiplier(combo))} XP`;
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
        band:R.members[s.members]?.cost <= s.gold, gear:act === 'gear',
        training: [0,2].some(i => R.cost(s,i) <= s.gold) };
      for (const b of document.querySelectorAll('nav button')) b.classList.toggle('dot', !!dots[b.dataset.act]);
      if (currentLevel && t.level > currentLevel && !rhythm.active() && !$('ranking').open && !panel && !pausedAt && combo < 3) toast(`Lv. ${t.level}   ·   실력 ${fmt(t.power)}`, 1250);
    }
    if (panel && currentLevel !== t.level && ['stages','missions'].includes(panel)) fillSheet(true);
    currentLevel = t.level;
  }
  function strike(energy) {
    beatFlip ^= 1;
    const band = $('lineup');
    band.dataset.energy = energy;
    band.className = beatFlip ? 'hit-up' : 'hit-down';
    clearTimeout(jamTimer);
    jamTimer = setTimeout(() => { band.className = ''; }, 245);
  }
  function resetCombo() {
    clearTimeout(comboTimer);
    clearTimeout(jamTimer);
    combo = beatFlip = 0;
    $('comboBadge').hidden = true;
    $('lineup').className = '';
    $('lineup').dataset.energy = '';
    $('scene').classList.remove('fever');
    audio.set({combo:0,finale:false});
    $('tap').textContent = `+${R.stats(s).tap} XP`;
  }
  function practice(point) {
    const gain = R.practice(s, ++combo);
    // Keep all XP events. Render the latest total once per frame and batch writes.
    if (!practiceFrame) practiceFrame = requestAnimationFrame(() => {
      practiceFrame = 0;
      if (!live && pausedAt === null) paint();
    });
    if (!practiceSave) practiceSave = setTimeout(save,120);
    const energy = combo >= 25 ? 'fever' : combo >= 10 ? 'groove' : 'robot';
    const badge = $('comboBadge');
    badge.hidden = combo < 3;
    if (combo === 3) $('toast').hidden = true;
    badge.dataset.energy = energy;
    badge.textContent = `${combo} 콤보` + (combo >= 10 ? ` · XP ×${R.multiplier(combo)}` : '');
    strike(energy);
    $('scene').classList.toggle('fever',combo >= 25);
    spark(`+${gain} XP`,point);
    audio.unlock();
    audio.set({combo});
    audio.hit([25,50,100].includes(combo) ? 'accent' : 'practice');
    if (combo === 100) badge.textContent += ` · +${R.stats(s).tap*5} XP`;
    clearTimeout(comboTimer);
    comboTimer = setTimeout(resetCombo,1250);
  }
  function paintShow() {
    const {i,tips,left} = live;
    $('stageName').textContent = R.venues[i].name;
    $('clock').textContent = `${Math.ceil(left)}초`;
    $('timeFill').style.width = `${100*left/R.SHOW_SECONDS}%`;
    $('amount').textContent = `${fmt(R.reward(s,i,tips))} G`;
    $('bonus').textContent = `응원 +${tips*2}%`;
    const full = tips === R.TIP_CAP;
    $('cheerLabel').textContent = full ? '응원 완료' : `응원하기  ${tips}/12`;
    $('cheerHint').textContent = !full ? '응원 12회 · 출연료 +24%와 엔딩 연주'
      : left > 2 ? '마지막 2초에 엔딩 연주' : '엔딩 연주 중';
    if (full && left <= 2 && !live.finale) {
      live.finale = true;
      $('scene').classList.add('fever');
      audio.set({finale:true});
      audio.hit('accent');
      save();
    }
    const beat = Math.floor((R.SHOW_SECONDS-left)*2);
    if (live.beat !== beat) {
      live.beat = beat;
      strike(live.finale ? 'fever' : 'groove');
    }
    for (const [n,bar] of [...$('crowd').children].entries()) bar.classList.toggle('lit', n < tips);
  }
  function start(i) {
    if (!R.canPlay(s,i)) return;
    resetCombo();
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
    const unlocked = R.stats(s).fans < R.SONG_FANS && R.stats(s).fans + R.venues[i].fans >= R.SONG_FANS;
    const gold = R.finish(s,i,tips);
    result = {i,tips,first,gold,unlocked};
    resetCombo();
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
    return `<p>${s.members} / ${R.members.length}인조</p>`+
      R.members.map((m,i) => {
        const joined = i<s.members, next = i===s.members;
        return `<div class="row ${joined?'done':next?'active':''}">
          <img alt="" src="${png(players[i])}">
          <div><strong>${m.name} <span>${m.role}</span></strong><small>${m.desc}${s.equipped[i]>=0?`<br><em>${R.catalog[i][s.equipped[i]].name}</em>`:''}</small></div>
          ${joined?status(i?'합류 완료':'리더',true):next?buy('hire',i,'영입',m.cost):status(`${R.members[i-1].name} 합류 후<br>${fmt(m.cost)}G`)}
          </div>`;
      }).join('');
  }
  let personal = false, musician = 0, selected = 0;
  function trainingSheet() {
    const {tap,auto} = R.stats(s);
    return [0,2].map(i => {
      const lv = s.gear[i], price = R.cost(s,i);
      const max = lv === R.MAX_GEAR;
      const value = i === 0 ? tap : auto;
      const next = max ? value : R.stats({...s,gear:s.gear.map((n,k)=>n+(k===i?1:0))})[i===0?'tap':'auto'];
      const label = i === 0 ? '터치 1회' : '자동 연습';
      return `<section class="training">
        <div class="training-head"><img src="${png(items[i])}" alt="">
          <div><strong>${label}</strong><small>${R.gear[i].name} · ${lv}/${R.MAX_GEAR}</small></div>
          <div class="training-value">${value}${max?'':` <span>→</span> <b>${next}</b>`} XP${i===2?'/초':''}</div>
        </div>
        ${max ? status('최대 강화',true) : `<button class="action" data-act="buy" data-i="${i}" ${price>s.gold?'disabled':''}>
          강화 · ${fmt(price)}G${price>s.gold ? `<small>${fmt(price-s.gold)}G 부족</small>` : ''}</button>`}
      </section>`;
    }).join('') + '<p>콤보 적용 전 수치입니다. 장비 상점과 강화 단계를 공유합니다.</p>';
  }
  function gearSheet() {
    const count = s.collection.reduce((total,row) => total + row.length,0);
    const tabs = `<div class="tabs">
      <button data-act="tab" data-i="0" aria-pressed="${!personal}">공용 강화</button>
      <button data-act="tab" data-i="1" aria-pressed="${personal}">개인 장비 · ${count}/60</button>
    </div>`;
    if (personal) return tabs + collectionSheet();
    return tabs + R.gear.map((m,i) => `<div class="row">
        <img alt="" src="${png(items[i])}">
        <div><strong>${m.name} <span>${s.gear[i]} / ${R.MAX_GEAR}</span></strong><small>${m.desc}</small></div>
        ${s.gear[i]===R.MAX_GEAR?status('최대 강화',true):buy('buy',i,s.gear[i]?'강화':'구매',R.cost(s,i))}
        </div>`).join('');
  }
  function tile(i,j) {
    return `<i class="tile ${j<5?'warm':'cool'}" style="background-position:${(j%5)*25}% ${i*20}%"></i>`;
  }
  function collectionSheet() {
    const i = musician, j = selected;
    const row = R.catalog[i], item = row[j], current = s.equipped[i], owned = s.collection[i];
    const control = i >= s.members ? status('영입 후 구매') : current === j ? status('착용 중',true)
      : owned.includes(j) ? `<button class="buy" data-act="equip" data-i="${j}">착용</button>`
      : buy('equip',j,'구매 후 착용',item.price);
    return `<div class="portraits">${R.members.map((m,k) =>
      `<button data-act="musician" data-i="${k}" aria-pressed="${k===i}" class="${k>=s.members?'locked':''}">
        <img alt="" src="${png(players[k])}">${m.name}</button>`).join('')}</div>
      <div class="loadout"><strong>${R.members[i].role} · ${owned.length}/10</strong>
        <span>${current < 0 ? '기본 장비' : row[current].name + ' 착용 중'}</span></div>
      <div class="shelf">${row.map((piece,k) =>
        `<button data-act="piece" data-i="${k}" aria-pressed="${k===j}" aria-label="${piece.name} ${piece.desc}"
          class="${owned.includes(k)?'owned':''}">${tile(i,k)}${current===k?'<b>✓</b>':''}</button>`).join('')}</div>
      <div class="row active detail">${tile(i,j)}
        <div><strong>${item.name}</strong><small>${item.desc}</small></div>${control}</div>
      <p>멤버당 한 개만 착용할 수 있어요.</p>`;
  }
  function condition(met, label) {
    return `<span class="condition${met?' met':''}">
      <i aria-hidden="true">${met?'✓':'○'}</i><span class="sr-only">${met?'충족':'미충족'} </span>${label}</span>`;
  }
  function stageSheet() {
    const {power,fans} = R.stats(s);
    return `<p>현재 ${s.members}인조 · 실력 ${fmt(power)} · 공연 ${R.SHOW_SECONDS}초</p>
      <div class="tabs">${R.songs.map((name,i) => {
        const locked = i > 0 && fans < R.SONG_FANS;
        return `<button data-act="song" data-i="${i}" aria-pressed="${s.song===i}" ${locked?'disabled':''}>
          ${name}${locked?' · 팬 1,000명':''}</button>`;
      }).join('')}</div>`+
      R.venues.map((v,i) => {
        const {previous,lineup,skill,ready} = R.stageRequirements(s,i);
        const five = i===3 && s.members===5 && !s.fivePlayed && s.shows[i]>0;
        const label = five ? '5인조 첫 공연' : `누적 ${short(s.shows[i])}회`;
        return `<section class="row stage${ready&&!s.shows[i]?' active':''}" data-stage="${i}">
          <img class="venue ${ready?'':'dim'}" alt="" src="${png(venues[i])}">
          <div><strong>${v.name}</strong><small>${fmt(R.reward(s,i))}G · 팬 +${fmt(v.fans)}명</small></div>
          ${ready?`<button class="buy" data-act="play" data-i="${i}">${s.shows[i]?`공연<b>${label}</b>`:'첫 공연'}</button>`:status('잠김')}
          <div class="requirements">
            ${i ? condition(previous,previous?'이전 무대 완료':'이전 무대 미완료') : ''}
            ${condition(lineup,lineup ? `${v.members}명 이상` : `멤버 ${s.members}/${v.members}명`)}
            ${condition(skill,skill ? `실력 ${v.power} 이상` : `실력 ${power}/${v.power}`)}
          </div>
        </section>`;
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
    const m = R.missions(s).find(m => m.ready);
    const member = R.members[s.members];
    const hireNext = member?.cost <= s.gold;
    const storyLine = first && R.venues[i].story ? `<p class="story-note">${R.venues[i].story}</p>` : '';
    return `<div class="receipt">
      <h3>${R.venues[i].name} · ${R.songs[s.song]}</h3>
      ${result.unlocked ? '<p class="story-note">새 곡 · 막차</p>' : storyLine}
      <p>출연료 ${fmt(R.reward(s,i))}G · 응원 ${tips}회 +${tips*2}%</p>
      <div class="totals"><b><img src="${png('coin')}" alt="골드">+${fmt(gold)}G</b><b><img src="${png('heart')}" alt="팬">+${fmt(R.venues[i].fans)}명</b></div>
      </div>`+
      (m?action('missions',`미션 보상 +${fmt(m.gold)}G`):hireNext?action('band',`${member.role} ${member.name} 영입`):action('close','돌아가기'))+
      action('play','다시 공연',true,i);
  }
  function fillSheet(keep=false) {
    const scroll = keep ? $('body').scrollTop : 0;
    $('heading').textContent = {stages:'공연장 선택',band:'멤버 영입',gear:'장비 상점',missions:'미션',result:'공연 결과',settings:'설정',training:'연습 강화'}[panel];
    const settings = panel === 'settings';
    $('wallet').parentElement.hidden = settings;
    $('settingsBody').hidden = !settings;
    $('body').hidden = settings;
    if (settings) return;
    $('body').innerHTML = {stages:stageSheet,band:bandSheet,gear:gearSheet,missions:missionSheet,result:resultSheet,training:trainingSheet}[panel]();
    $('body').scrollTop = scroll;
  }
  function openSheet(name) {
    if (name === 'gear') personal = false;
    stopHold();
    if (practiceSave) save();
    if (name === 'settings') {
      $('toast').hidden = true;
      save();
    }
    panel = name;
    if (live && panel === 'settings') sound();
    $('cover').hidden = false;
    $('scene').inert = $('console').inert = true;
    setScene();
    fillSheet();
  }
  function closeSheet() {
    const resumeShow = panel === 'settings' && live;
    if (resumeShow) tick();
    panel = '';
    if (resumeShow) sound();
    $('cover').hidden = true;
    $('scene').inert = $('console').inert = false;
    $('body').replaceChildren();
    paint();
  }
  const rhythm = window.createRhythm(s,players,() => {
    save();
    paint();
  });
  const ranking = window.createRanking(s,players,save);
  window.bandBack = () => {
    if ($('ranking').open) return ranking.back();
    if (resetDialog.open) {
      resetDialog.close();
      return true;
    }
    if (rhythm.active()) return rhythm.back();
    if (!panel) return false;
    closeSheet();
    return true;
  };
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && window.bandBack()) e.preventDefault(); });
  function transact(act,i) {
    let text = '';
    if (act === 'hire' && s.members===i && R.hire(s)) {
      text = `${R.members[i].name} 합류`;
      sound();
    } else if (act === 'buy' && R.buy(s,i)) {
      text = `${R.gear[i].name} ${s.gear[i]}단계  ·  ${R.gear[i].desc}`;
    } else if (act === 'equip' && R.equip(s,musician,i)) {
      text = `${R.catalog[musician][i].name} 착용`;
    } else if (act === 'claim' && R.claim(s,i)) {
      text = `미션 보상 +${fmt(R.missions(s)[i].gold)}G`;
    } else return;
    audio.hit('buy');
    toast(text);
    save();
    paint();
    fillSheet(act!=='claim');
  }
  // Credit each contact on arrival. A lift only ends that finger's repeat.
  const holds = new Map();
  function releaseFinger(id) {
    clearInterval(holds.get(id));
    holds.delete(id);
  }
  function stopHold() {
    for (const id of holds.keys()) releaseFinger(id);
  }
  function canPractice() {
    return !live && !panel && !rhythm.active() && !$('ranking').open && pausedAt === null && !document.hidden &&
      $('titleScreen').hidden && $('splash').hidden && $('patchCover').hidden;
  }
  function practiceArea(target) {
    return !target.closest('button:not(#jam),nav,#cover,#titleScreen,#splash,#patchCover');
  }
  document.addEventListener('pointerdown', e => {
    if (e.button !== 0 || !canPractice() || !practiceArea(e.target)) return;
    const id = e.pointerId;
    if (holds.has(id)) return;
    e.preventDefault();
    const point = { x:e.clientX, y:e.clientY };
    // Some WebViews drop capture when interrupted. Document listeners still handle the lift.
    if (e.isTrusted && $('game').setPointerCapture) {
      try { $('game').setPointerCapture(id); } catch { /* pointer already released */ }
    }
    holds.set(id, setInterval(() => {
      if (!canPractice()) return stopHold();
      practice(point);
    }, 500));
    practice(point);
  }, {passive:false});
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    window.addEventListener(type,e => releaseFinger(e.pointerId),true);
  }
  document.addEventListener('contextmenu',e => {
    if (canPractice() && practiceArea(e.target)) e.preventDefault();
  });
  window.addEventListener('blur',() => {
    stopHold();
    if (practiceSave) save();
  });
  window.addEventListener('bandpatchopen',() => {
    stopHold();
    if (resetDialog.open) resetDialog.close();
    if ($('ranking').open) $('ranking').close();
  });
  document.addEventListener('click',e => {
    if (resetting || pausedAt!==null || rhythm.active() || e.target.closest('#patchCover,#patchBtn,#rhythm')) return;
    if (e.target === $('cover')) return closeSheet();
    if (e.target.closest('#splash')) return finishSplash();
    const button = e.target.closest('button');
    if (!button || button.disabled) return;
    // The stage is keyboard accessible. Pointer input was already handled on contact.
    if (button === $('jam') && !live) {
      if (e.detail === 0 && !e.pointerType && canPractice()) practice();
      return;
    }
    const i = Number(button.dataset.i);
    let act = button.dataset.act;
    const inShow = !!live;
    tick();
    if (inShow && !live) return;
    if (act !== 'sound') audio.unlock();
    if (act === 'jam') act = 'cheer';
    if (act === 'enter') {
      const ts = $('titleScreen');
      if (ts && !ts.hidden) {
        try { sessionStorage.setItem('rb-entered', '1'); } catch {}
        ts.classList.add('leaving');
        audio.hit('go');
        setTimeout(() => { ts.hidden = true; ts.classList.remove('leaving'); }, 210);
      }
    } else if (act === 'reset') {
      if (!$('titleScreen').hidden && !$('resetGame').hidden) resetDialog.showModal();
    } else if (act === 'resetCancel') {
      resetDialog.close();
    } else if (act === 'resetConfirm' && resetDialog.open) {
      resetting = true;
      try {
        sessionStorage.removeItem('rb-entered');
        localStorage.removeItem(storage);
      } catch {
        resetting = false;
        resetDialog.close();
        toast('초기화하지 못했습니다. 다시 시도해 주세요.',3000);
        return;
      }
      location.reload();
    } else if (act === 'ranking' && !live && !panel) {
      stopHold();
      resetCombo();
      save();
      ranking.open();
    } else if (act === 'rhythm' && !live && !panel) {
      stopHold();
      resetCombo();
      save();
      $('toast').hidden = true;
      rhythm.open();
    } else if (act === 'settings') {
      openSheet('settings');
    } else if (act === 'numbers') {
      numbers = !numbers;
      $('numbers').setAttribute('aria-checked', String(numbers));
      save();
    } else if (act === 'close') {
      closeSheet();
    } else if (act === 'sound') {
      muted = !muted;
      sound();
      save();
    } else if (act === 'cheer' && live) {
      if (live.tips >= R.TIP_CAP) return;
      live.tips++;
      strike('groove');
      spark('+2%');
      audio.hit('tap');
      paintShow();
      save();
    } else if (live) return;
    else if (act === 'play') start(i);
    else if (act === 'song' && (!i || R.stats(s).fans >= R.SONG_FANS)) {
      s.song = i;
      sound();
      save();
      fillSheet(true);
    } else if (['tab','musician','piece'].includes(act)) {
      if (act === 'tab') personal = !!i;
      if (act === 'musician') musician = i;
      selected = act === 'piece' ? i : Math.max(0,s.equipped[musician]);
      fillSheet();
    } else if (['hire','buy','claim','equip'].includes(act)) transact(act,i);
    else if (['gear','band','missions','stages','training'].includes(act)) {
      audio.hit('tap');
      openSheet(act);
    }
  });

  function tick() {
    if (resetting || pausedAt !== null) return;
    const now = performance.now(), elapsed = (now-last)/1000;
    last = now;
    const old = Math.floor(s.xp);
    R.advance(s,elapsed);
    if (live) {
      if (panel !== 'settings' && $('patchCover').hidden) {
        live.left = Math.max(0,live.left-elapsed);
        if (live.left <= 0) finish();
        else paintShow();
      }
    } else if (Math.floor(s.xp)!==old) paint();
    if (now-lastSave >= 3000) save();
  }
  function pause() {
    if (pausedAt!==null) return;
    stopHold();
    rhythm.pause();
    if (!live) resetCombo();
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
    if (saved.live.finale && live.left <= 2 && live.tips === R.TIP_CAP) {
      live.finale = true;
      $('scene').classList.add('fever');
    }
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
    if (s.nickname) $('resetWarning').textContent = '이 기기의 닉네임과 진행 기록이 삭제됩니다. 공개한 랭킹 기록은 유지됩니다.';
    $('titleBg').src = png(tier <= 1 ? 'oneroom' : s.shows[4] ? 'stadium' : 'room');
    const previewMembers = players.slice(0, Math.min(s.members, 3));
    $('titleCast').innerHTML = previewMembers.map(id => `<img src="${png(id)}" alt="">`).join('');
    $('titleSummary').textContent = hasProgress
      ? `Lv. ${t.level} · ${s.members}인조 밴드 · 팬 ${fmt(t.fans)}명`
      : '';
    $('titleSummary').hidden = !hasProgress;
    $('enterGame').textContent = hasProgress ? '이어하기' : '시작하기';
    $('resetGame').hidden = !hasProgress;
    ts.hidden = false;
    runSplash();
  }
  $('settingsVersion').textContent = $('titleVer').textContent;
  $('numbers').setAttribute('aria-checked', String(numbers));
  sound();
  paint();
  setupTitle();
  save();
  setInterval(tick,100);
})();
