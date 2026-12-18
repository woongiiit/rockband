(() => {
  'use strict';
  const R=window.Rules, music=window.rhythmAudio;
  const duration=16, lead=1.75;
  const parts=[
    ['lead','멜로디','음이 선에 닿을 때 같은 번호를 누르세요.',['1','2','3']],
    ['bass','베이스 라인','음이 왼쪽 선에 닿을 때 같은 색을 누르세요.',['낮은음','높은음']],
    ['drums','비트','원이 테두리에 닿을 때 드럼을 치세요.',['킥','스네어']],
    ['voice','길게 누르기','막대가 선을 지나는 동안 길게 누르세요.',['길게 누르기']],
    ['chords','코드 전환','가운데 선에 닿는 코드를 누르세요.',[]],
    ['keys','다섯 음','떨어지는 음에 맞춰 건반을 누르세요.',['솔','라','시','레','미']]
  ];
  const colors=['#ff8b81','#6ce9ce','#ffd16a','#ad9aff','#77c5ff'];
  function chart(role,song) {
    const bars=music.bars(song);
    const notes=[];
    for (let i=0;i<8;i++) {
      const [name,root,riff,line]=bars[i%4];
      const add=(step,lane,pitch=0,length=0)=>notes.push({at:i*2+step/8,lane,pitch,length,name});
      if (role===0) {
        const sorted=[...riff].sort((a,b)=>a-b);
        const pattern=i<4?[0,6,10]:[0,4,8,12];
        pattern.forEach((step,k)=>{
          const pitch=riff[(k+(i>=4?1:0))%3];
          add(step,sorted.indexOf(pitch),pitch);
        });
      } else if (role===1) {
        add(0,0,root);
        if (i%2) add(song?4:6,1,root+7);
        add(10,i%2?0:1,root+(i%2?0:12));
      } else if (role===2) {
        for (const step of [0,4,8,12]) {
          add(step,(step/4)%2);
          if (song && step===4 && i%2) add(6,0);
        }
        if (i>=4) add(14,song?1:0);
      } else if (role===3) {
        add(0,0,line[0][1],i%2 ? 1.4 : .75);
        if (!(i%2)) add(9,0,line[1][1],.6);
      } else if (role===4) {
        add(0,i%4);
        add((i+song)%2?10:8,i%4);
      } else {
        const pattern=[[0,2,4],[4,3,0],[0,2,3],[3,1,3]][i%4];
        if (song && i%4===0) pattern.splice(0,3,1,4,1);
        [0,6,10].forEach((step,k)=>{
          const lane=pattern[i<4?k:2-k];
          add(step,lane,[67,69,71,74,76][lane]);
        });
      }
    }
    return notes;
  }

  window.createRhythm = (s,players,commit) => {
    const root=document.getElementById('rhythm');
    const $=id=>document.getElementById(id);
    let mode='', song=s.song, role=0, notes, labels, frame, held, score, combo, longest, perfect, good, misses, stray;
    const btn=(cmd,label,alt=false)=>`<button class="action${alt?' alt':''}" data-r="${cmd}">${label}</button>`;
    const cross=cmd=>`<button class="cross" data-r="${cmd}" aria-label="닫기"><svg viewBox="0 0 24 24"><path d="m5 5 14 14m0-14L5 19"/></svg></button>`;
    const art=i=>`<img src="art/${players[i]}.png" alt="">`;
    function stop() {
      cancelAnimationFrame(frame);
      held?.source?.stop();
      music.stop();
      held=null;
    }
    function choose() {
      stop();
      mode='choose';
      root.className='';
      root.innerHTML=`<div class="r-head"><h2>리듬 합주</h2>${cross('close')}</div>
        <div class="r-menu">
        <div class="tabs">${R.songs.map((title,i)=>{
          const locked=i>0 && R.stats(s).fans<R.SONG_FANS;
          return `<button data-r="song" data-i="${i}" aria-pressed="${song===i}" ${locked?'disabled':''}>${title}${locked?' · 팬 1,000명':''}</button>`;
        }).join('')}</div>
        <div class="parts">${parts.map(([type,label],i)=>{
          const locked=i>=s.members;
          const best=s.rhythmBest[song][i];
          return `<button data-r="part" data-i="${i}" style="--inkPart:${colors[i%5]}" ${locked?'disabled':''} aria-pressed="${role===i}">
            ${art(i)}<strong>${R.members[i].role}</strong><small>${locked?'영입 후 가능':best?`최고 ${best}점`:label}</small></button>`;
        }).join('')}</div>
        <p class="r-guide">${parts[role][2]}</p>
        ${btn('start','합주 시작 · 16초')}
        <small class="r-note">120 BPM · 점수에 따라 연습 XP 획득</small></div>`;
    }
    function open() {
      root.hidden=false;
      $('scene').inert=$('console').inert=true;
      song=s.song;
      choose();
    }
    function close() {
      stop();
      mode='';
      root.hidden=true;
      root.replaceChildren();
      $('scene').inert=$('console').inert=false;
    }
    function start() {
      if (role>=s.members || (song && R.stats(s).fans<R.SONG_FANS)) return;
      mode='playing';
      score=combo=longest=perfect=good=misses=stray=0;
      held=null;
      const [type,,tip,keys]=parts[role];
      labels=role===4?music.bars(song).map(row=>row[0]):keys;
      notes=chart(role,song);
      const pads=labels.map((label,i)=>`<button data-pad="${i}" style="--pad:${colors[i]}"><span>${label}</span></button>`).join('');
      const vertical=role===0 || role===5;
      root.className=type;
      root.style.setProperty('--lanes',labels.length);
      root.innerHTML=`<div class="r-head">${art(role)}<div><h2>${R.members[role].role}</h2><small>${R.songs[song]} · 120 BPM</small></div>
          <button class="cross" aria-label="일시정지" data-r="pause"><svg viewBox="0 0 24 24"><path d="M8 5v14m8-14v14"/></svg></button></div>
        <div class="track"><i id="r-progress"></i></div>
        <div class="r-stats"><span id="r-score">0점</span><strong id="judge"></strong><span id="r-combo">0 콤보</span></div>
        <div class="r-board ${vertical?'vertical':'sideways'}" id="board">
          ${role===2 ? `<div class="r-pads">${pads}</div>` : `
          <div class="lines">${labels.map(()=>'<i></i>').join('')}</div><div class="r-line"></div>`}
        </div>
        ${role===2?'':`<div class="r-pads">${pads}</div>`}
        <p class="r-guide">${tip}</p>
        <div class="r-pause" id="r-pause" hidden><div><h2>일시정지</h2>
          ${btn('resume','계속하기')}${btn('retry','다시 시작',true)}${btn('menu','파트 선택',true)}</div></div>`;
      for (const n of notes) {
        const el=n.el=document.createElement('span');
        el.className='r-note-block';
        el.style.setProperty('--pad',colors[n.lane]);
        el.hidden=true;
        if (vertical) {
          el.style.left=`${100*(n.lane+.5)/labels.length}%`;
          el.textContent=labels[n.lane];
        } else if (role===2) {
          root.querySelector(`[data-pad="${n.lane}"]`).append(el);
          continue;
        } else if (role===1) {
          el.style.top=n.lane?'29%':'71%';
        } else if (role===3) {
          el.style.width=`${n.length/lead*80}%`;
          el.style.top=`${Math.min(78,Math.max(22,50+(62-n.pitch)*3))}%`;
        } else {
          el.textContent=n.name;
        }
        $('board').append(el);
      }
      music.start(role,song);
      update();
    }
    function points() {
      return Math.max(0, Math.round((score-stray*.4)*100/notes.length));
    }
    function judge(text,ok) {
      const el=$('judge');
      el.textContent=text;
      el.className=ok?'hit':'miss';
      el.animate([{transform:'scale(1.18)'},{transform:'scale(1)'}],135);
      $('r-score').textContent=`${points()}점`;
      $('r-combo').textContent=`${combo} 콤보`;
    }
    function mark(n,value) {
      if (n.done) return;
      n.done=true;
      n.el.hidden=true;
      if (held?.note===n) held=null;
      score+=value;
      if (value===1) perfect++;
      else if (value) good++;
      else misses++;
      combo=value?combo+1:0;
      longest=Math.max(longest,combo);
      judge(value===1?'Perfect':value?'Good':'Miss',!!value);
    }
    function expire(t) {
      if (held && t>=held.note.at+held.note.length) mark(held.note,held.value);
      for (const n of notes) {
        if (n.at>t-.18) break;
        if (!n.done && n!==held?.note) mark(n,0);
      }
    }
    function press(lane,id) {
      if (mode==='sustain') {
        held.id=id;
        mode='playing';
        music.resume();
        const length=held.note.at+held.note.length-music.time();
        if (length>0) held.source=music.note(role,{...held.note,length});
        judge('유지',true);
        update();
        return;
      }
      if (mode!=='playing' || held) return;
      const t=music.time();
      if (t<-.18 || t>=duration) return;
      expire(t);
      const n=notes.find(n=>!n.done && n.lane===lane && Math.abs(t-n.at)<=.18);
      if (!n) {
        stray++;
        combo=0;
        judge('Miss',false);
        return;
      }
      const value=Math.abs(t-n.at)<=.085 ? 1 : .65;
      const source=music.note(role,n);
      if (n.length) {
        held={id,note:n,value,source};
        n.el.classList.add('singing');
        judge('유지',true);
      } else mark(n,value);
    }
    function release(id) {
      if (!held || held.id!==id || mode!=='playing') return;
      const {note,value}=held;
      const early=note.at+note.length-music.time();
      if (early>.1) held.source?.stop();
      mark(note,early<=.1 ? value : early<=.22 ? .65 : 0);
    }
    function update() {
      if (mode!=='playing') return;
      const t=music.time();
      expire(t);
      if (t>=duration) return finish();
      $('r-progress').style.width=`${Math.max(0,t/duration*100)}%`;
      if (t<0 && !combo && !held) $('judge').textContent=Math.min(4,Math.ceil(-t*2));
      else if (t>=0 && /^\d$/.test($('judge').textContent)) $('judge').textContent='';
      for (const n of notes) {
        if (n.done) continue;
        const delta=n.at-t;
        if (delta>lead) break;
        if (role===2 && delta>.72) continue;
        const el=n.el;
        el.hidden=false;
        if (role===0 || role===5) el.style.top=`${89-delta/lead*89}%`;
        else if (role===2) {
          el.style.transform=`scale(${1+delta*1.26})`;
          el.style.opacity=Math.min(1,1.4-delta*1.6);
        } else if (role===4) el.style.left=`${50+delta*57}%`;
        else el.style.left=`${20+delta/lead*80}%`;
      }
      frame=requestAnimationFrame(update);
    }
    function finish() {
      if (mode!=='playing') return;
      mode='result';
      stop();
      const total=points(), record=s.rhythmBest[song][role];
      s.rhythmBest[song][role]=Math.max(record,total);
      const xp=Math.round(R.stats(s).tap*60*total/100);
      s.xp+=xp;
      commit();
      if (total>0) window.bandAudio.hit('win');
      root.innerHTML=`<div class="r-head"><h2>합주 결과</h2>${cross('close')}</div>
        <div class="r-result">
          ${art(role)}<h2>${R.songs[song]} · ${R.members[role].role}</h2>
          <strong>${total}점</strong><p>${total>record?'최고 기록 · ':''}최대 ${longest} 콤보</p>
          <div>Perfect ${perfect} · Good ${good} · Miss ${misses+stray}</div>
          <b>+${xp.toLocaleString('ko-KR')} XP</b>
          ${btn('retry','다시 연주')}${btn('menu','파트 선택',true)}
        </div>`;
    }
    function pause() {
      if (mode!=='playing' && mode!=='sustain') return;
      mode='paused';
      music.pause();
      cancelAnimationFrame(frame);
      if (held) {
        held.source?.stop();
        held.source=null;
      }
      $('r-pause').hidden=false;
    }
    function resume() {
      if (mode!=='paused') return;
      $('r-pause').hidden=true;
      if (held) {
        mode='sustain';
        judge('다시 누르기',true);
        return;
      }
      music.resume();
      mode='playing';
      update();
    }
    function back() {
      if (mode==='playing' || mode==='sustain') pause();
      else if (mode==='paused') resume();
      else close();
      return true;
    }
    root.addEventListener('pointerdown',e=>{
      const pad=e.target.closest('[data-pad]');
      if (!pad || (mode!=='playing' && mode!=='sustain') || e.button!==0) return;
      e.preventDefault();
      if (e.isTrusted) pad.setPointerCapture(e.pointerId);
      press(Number(pad.dataset.pad),e.pointerId);
    });
    for (const type of ['pointerup','pointercancel','lostpointercapture']) {
      root.addEventListener(type,e=>release(e.pointerId));
    }
    root.addEventListener('contextmenu',e=>e.preventDefault());
    root.addEventListener('click',e=>{
      e.stopPropagation();
      const button=e.target.closest('[data-r]');
      if (!button || button.disabled) return;
      const i=Number(button.dataset.i);
      switch (button.dataset.r) {
        case 'song': song=i; choose(); break;
        case 'part': role=i; choose(); break;
        case 'start': case 'retry': stop(); start(); break;
        case 'pause': pause(); break;
        case 'resume': resume(); break;
        case 'menu': choose(); break;
        case 'close': close(); break;
      }
    });
    window.addEventListener('bandpatchopen',pause);
    window.addEventListener('blur',pause);
    return {open,back,pause,active:()=>!!mode};
  };
})();
