(() => {
  'use strict';
  const R=window.Rules;
  const fmt=n=>Number(n).toLocaleString('ko-KR');
  const metrics={fans:'팬',power:'실력',jam:'합주'};
  const units={fans:'명',power:'',jam:'점'};
  const stage=i=>R.venues[i-1]?.name || '공연 준비 중';
  const valid=name=>typeof name==='string' && /^[가-힣A-Za-z0-9]{2,10}$/.test(name);
  function validBoard(b) {
    const count=n=>Number.isSafeInteger(n) && n>=0;
    return b && count(b.total) && (b.gap===null || count(b.gap)) &&
      Array.isArray(b.leaders) && b.leaders.length<=30 && Array.isArray(b.nearby) && b.nearby.length<=5 &&
      [...b.leaders,...b.nearby,...(b.me===null?[]:[b.me])].every(r=>r && valid(r.nickname) &&
        ['members','stage','fans','jam','concerts','level','place','power'].every(k=>count(r[k])) &&
        r.members>=1 && r.members<=6 && r.stage<=5);
  }
  const button=(act,label,style='alt')=>`<button data-rank="${act}" class="action ${style}">${label}</button>`;
  const errors={name_taken:'이미 등록된 닉네임입니다.',bad_name:'닉네임을 확인하세요.',
    bad_record:'기록을 등록할 수 없습니다.',login_required:'카카오 로그인을 다시 진행하세요.',
    cancelled:'로그인을 취소했습니다.',network:'연결하지 못했습니다. 잠시 후 다시 시도하세요.'};

  function current(s) {
    const {level,power,fans,shows}=R.stats(s);
    return {mine:true,nickname:s.nickname || '내 밴드',level,power,fans,members:s.members,
      concerts:shows,stage:s.shows.filter(Boolean).length,jam:s.rhythmBest.flat().reduce((a,b)=>a+b,0)};
  }
  function submission(s) {
    return {p_name:s.nickname,p_members:s.members,p_xp:Math.floor(s.xp),p_amp:s.gear[1],
      p_equipped:s.equipped,p_shows:s.shows,p_scores:s.rhythmBest.flat()};
  }
  // Isolated, explicitly selected preview. No example record is sent to the server.
  function sample(self,key) {
    const examples=[
      ['달빛소음',67,6,5,25500,1060,39,1090],['레몬앰프',53,5,4,3540,735,27,812],
      ['오후네시',40,4,3,900,490,16,624],['지하1층',22,3,3,210,265,7,281],
      ['한강산책',9,2,2,40,105,4,322],['고래',3,1,1,10,30,2,93]
    ];
    const list=examples.map(([nickname,level,members,stage,fans,power,concerts,jam])=>
      ({nickname,level,members,stage,fans,power,concerts,jam,mine:false}));
    list.push(self);
    list.sort((a,b)=>b[key]-a[key]);
    list.forEach((row,i)=>row.place=i && list[i-1][key]===row[key]?list[i-1].place:i+1);
    const pos=list.indexOf(self), above=list.filter(r=>r[key]>self[key]).pop();
    return {leaders:list,nearby:list.slice(Math.max(0,pos-2),pos+3),total:list.length,me:self,gap:above?above[key]-self[key]:null};
  }
  window.createRanking=(s,players,save)=>{
    const root=document.getElementById('ranking'), api=window.BandAccount;
    let state={},preview=false,key='fans',near=false,board=null,view='main',selected=null,message='',busy=false;
    function check() {
      try { state=api ? JSON.parse(api.status()):{}; } catch { state={}; }
      busy=!!state.busy;
    }
    function request(action,data={}) {
      if (!state.ready || busy || preview) return;
      message='';
      try { busy=api.request(action,JSON.stringify(data)); } catch { busy=false; }
      if (!busy) message=errors.network;
      render();
    }
    function load() {
      board=null;
      if (preview) board=sample(current(s),key);
      else if (state.signed && !busy) return request('board',{p_sort:key});
      render();
    }
    window.addEventListener('bandaccount',e=>{
      const {action,data,error}=e.detail;
      check();
      if (!root.open || preview) return;
      view='main';
      if (error) {
        message=errors[error] || errors.network;
        if (!state.signed) board=null;
      } else if (action==='board') {
        board=validBoard(data)?data:null;
        if (!board) message=errors.network;
        if (!board?.me) near=false;
      } else if (action==='login') {
        message='브라우저에서 로그인을 완료하세요.';
      } else {
        near=false;
        return load();
      }
      render();
    });
    function lineup(count) {
      return `<div class="rk-art">${players.slice(0,count).map(id=>`<img src="art/${id}.png" alt="">`).join('')}</div>`;
    }
    function profile(self) {
      return `<div class="rk-profile">${lineup(self.members)}
        <div><strong>${self.nickname}</strong><small>Lv. ${self.level} · ${self.members}인조</small><small>${stage(self.stage)}</small></div>
        <button data-rank="edit">${s.nickname?'변경':'닉네임 설정'}</button></div>
        <div class="rk-numbers">${Object.entries(metrics).map(([k,label])=>`<div>${label}<b>${fmt(self[k])}${units[k]}</b></div>`).join('')}</div>`;
    }
    function account() {
      if (preview) return button('exit','예시 닫기');
      if (!state.ready) return `<p>온라인 랭킹 준비 중${api?'':' · 새 APK 필요'}</p>${button('sample','랭킹 미리보기')}`;
      if (!state.signed) return `<p>카카오 로그인 후 랭킹에 등록할 수 있습니다.</p>${button('login','카카오 로그인','kakao')}`;
      const me=board?.me;
      return `<div class="rk-options"><span>카카오 연결됨</span><button data-rank="logout">로그아웃</button></div>
        ${board?(me?'<button class="rk-remove" data-rank="remove">공개 기록 삭제</button>':''):button('refresh','다시 불러오기')}`;
    }
    function rows() {
      const me=board.me,list=near?board.nearby:board.leaders;
      const delta=board.gap==null?`총 ${fmt(board.total)}팀`:`앞 팀과 ${fmt(board.gap)}${units[key]} 차이`;
      const post=preview?'':`<div class="rk-post"><span>${me?`공개 중 · ${me.nickname}`:'미등록'}</span>
        <button data-rank="publish">${me?'기록 갱신':'랭킹 등록'}</button></div>`;
      return post+`<div class="tabs">${Object.entries(metrics).map(([k,label])=>`<button data-rank="${k}" aria-pressed="${key===k}">${label}</button>`).join('')}</div>
        ${me?`<div class="rk-place"><b>내 순위 ${fmt(me.place)}위</b><span>${delta}</span></div>`:''}
        <div class="rk-list-head">
          <button data-rank="top" aria-pressed="${!near}">상위 ${Math.min(board.total,30)}팀</button>
          <button data-rank="near" aria-pressed="${near}" ${me?'':'disabled'}>내 주변</button>
          <small>${preview?'예시':'전체'} ${fmt(board.total)}팀</small>
        </div>
        ${list.map((r,i)=>`<button class="rk-row ${r.mine?'mine':''}" data-rank="compare" data-index="${i}">
          <b>${fmt(r.place)}</b><img src="art/${players[r.members-1]}.png" alt="">
          <span>${r.nickname}${r.mine?' · 나':''}<small>Lv. ${r.level} · ${r.members}인조</small></span>
          <strong>${fmt(r[key])}${units[key]}</strong><i>›</i></button>`).join('') || '<p>첫 번째 밴드를 등록해 보세요.</p>'}`;
    }
    function compare(self) {
      return `<div class="rk-compare"><div><b>${self.nickname}</b>${lineup(self.members)}</div>
        <div><b>${selected.nickname}${selected.mine?' · 등록':''}</b>${lineup(selected.members)}</div></div>
        ${Object.entries({level:'레벨',members:'멤버',fans:'팬',power:'실력',jam:'합주',concerts:'공연',stage:'최고 무대'}).map(([k,label])=>{
          const val=r=>k==='stage'?stage(r.stage):fmt(r[k]);
          return `<div class="rk-diff"><b class="${self[k]>selected[k]?'lead':''}">${val(self)}</b>
            <span>${label}</span><b class="${self[k]<selected[k]?'lead':''}">${val(selected)}</b></div>`;
        }).join('')}${button('back','목록으로')}`;
    }
    function render() {
      if (!root.open) return;
      const self=current(s);
      let title=preview?'랭킹 미리보기':'밴드 랭킹', content='';
      if (view==='edit') {
        title='닉네임 설정';
        content=`<form><input aria-label="닉네임" name="nickname" maxlength="10" placeholder="닉네임 입력" value="${s.nickname}" autocomplete="off" autocapitalize="off" spellcheck="false">
        <p>한글, 영문, 숫자 2~10자</p><p class="rk-alert" role="alert"></p>
        <button class="action" type="submit">이 기기에 저장</button></form>`;
      } else if (view==='compare') {
        title='밴드 비교';
        content=compare(self);
      } else if (view==='publish') {
        title=board.me?'기록 갱신':'랭킹 등록';
        content=profile(self)+`<p>닉네임과 성장 기록이 다른 참가자에게 공개됩니다. 이 기기의 기록으로 등록하며, 이전 공개 기록은 교체됩니다.</p>
          <p>게임 진행도는 이 기기에만 저장됩니다.</p>${button('submit','공개하기','')}${button('back','취소')}`;
      } else if (view==='remove') {
        title='공개 기록 삭제';
        content=`<p>랭킹에서 닉네임과 기록을 삭제할까요?<br>이 기기의 게임 기록은 유지됩니다.</p>${button('leave','삭제하기','')}${button('back','취소')}`;
      } else {
        content=(preview?'':profile(self))+
          (message?`<p class="rk-alert" role="status">${message}</p>`:'')+
          (busy?'<p role="status">연결 중…</p>':'')+
          (board?rows():'')+account();
      }
      root.innerHTML=`<div class="rk-head"><h2 id="rankingTitle">${title}</h2>
          ${!preview && board && view==='main'?'<button data-rank="refresh">새로고침</button>':''}
          <button class="cross" data-rank="back" aria-label="닫기"><svg viewBox="0 0 24 24"><path d="m5 5 14 14m0-14L5 19"/></svg></button></div>
        <div class="rk-body">${preview?'<p class="rk-demo">예시 밴드와 비교 중 · 실제 순위 아님</p>':''}${content}</div>`;
      if (busy) root.querySelectorAll('button:not(.cross)').forEach(el=>el.disabled=true);
      if (view==='edit') root.querySelector('input').focus();
    }
    function back() {
      if (view!=='main') {view='main';render();}
      else if (preview) {preview=false;load();}
      else root.close();
      return true;
    }
    root.addEventListener('cancel',e=>{e.preventDefault();back();});
    root.addEventListener('submit',e=>{
      e.preventDefault();
      const name=e.target.elements.nickname.value.normalize('NFC').trim();
      if (!valid(name)) {root.querySelector('.rk-alert').textContent='한글, 영문, 숫자로 2~10자를 입력하세요.';return;}
      const previous=s.nickname;
      s.nickname=name;
      if (!save()) {
        s.nickname=previous;
        root.querySelector('.rk-alert').textContent='저장 공간을 확인하세요.';
        return;
      }
      view='main';
      message=board?.me && board.me.nickname!==name?'공개 닉네임은 기록 갱신 후 변경됩니다.':'';
      render();
    });
    root.addEventListener('click',e=>{
      e.stopPropagation();
      const btn=e.target.closest('button[data-rank]');
      if (!btn || btn.disabled) return;
      const act=btn.dataset.rank;
      message='';
      switch (act) {
        case 'back': return back();
        case 'edit': view='edit';break;
        case 'sample': preview=true;near=false;return load();
        case 'exit': preview=false;near=false;return load();
        case 'fans': case 'power': case 'jam': key=act;return load();
        case 'refresh': return load();
        case 'near': case 'top': near=act==='near';break;
        case 'compare':
          selected=(near?board.nearby:board.leaders)[Number(btn.dataset.index)];
          view='compare';break;
        case 'publish': view=s.nickname?'publish':'edit';break;
        case 'remove': view='remove';break;
        case 'submit': return request('submit',submission(s));
        case 'login': case 'logout': case 'leave': return request(act);
      }
      render();
    });
    return {back,open() {
      check();
      preview=near=false;
      key='fans';
      view='main';
      message=state.error?errors[state.error]:'';
      root.showModal();
      load();
    }};
  };
})();
