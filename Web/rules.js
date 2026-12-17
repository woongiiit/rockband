// Pure game rules. The shell owns elapsed time, audio, presentation and persistence.
(function (root) {
  'use strict';
  const MAX_GEAR = 5, SHOW_SECONDS = 8, TIP_CAP = 12, OFFLINE_CAP = 4 * 3600;
  const members = [
    { name: '나', role: '메인기타', cost: 0, auto: 1, tap: 4, power: 0, bio: '보증금 500에 월세 35, 잔고 0원. 낡은 기타 한 대로 록스타 도전!' },
    { name: '수민', role: '베이스', cost: 100, auto: 1, tap: 1, power: 15, bio: '전공 수업 째고 합류! 드디어 합주실 월세 반띵할 동료가 생겼다.' },
    { name: '유진', role: '드럼', cost: 720, auto: 2, tap: 1, power: 30, bio: '윗집 항의에 쫓겨난 드러머. "여기선 맘껏 쳐도 되죠?!"' },
    { name: '봄', role: '보컬', cost: 4800, auto: 1, tap: 2, power: 45, bio: '코인노래방 100점 장인. 마이크 잡으면 눈빛이 바뀐다.' },
    { name: '서현', role: '세컨기타', cost: 9500, auto: 2, tap: 2, power: 55, bio: '중고거래로 만난 기타 고수. 트윈 기타 하모니로 밴드가 확 살아났다.' },
    { name: '태원', role: '건반', cost: 24000, auto: 2, tap: 2, power: 75, bio: '선글라스 절대 안 벗는 천재 키보디스트. "세계 무대? 일단 가자."' }
  ];
  for (const m of members) {
    m.desc = '자동 +' + m.auto + ' · 터치 +' + m.tap + (m.power ? ' · 실력 +' + m.power : '');
  }
  const gear = [
    { name: '기타', desc: '터치당 연습 XP +2', base: 80 },
    { name: '앰프', desc: '밴드 실력 +5%', base: 140 },
    { name: '페달', desc: '초당 연습 XP +2', base: 100 },
    { name: '마이크', desc: '공연 골드 +10%', base: 120 }
  ];
  const venues = [
    { name: '대학가 골목 버스킹', power: 20, members: 1, gold: 60, fans: 5, story: '지나가던 취객이 "잘한다!"며 60G를 던져줬다. 오늘 저녁은 삼각김밥 두 개!' },
    { name: '지하 라이브 클럽', power: 75, members: 2, gold: 180, fans: 25, story: '관객 12명이지만 떼창은 120명급! 드디어 우리 밴드 이름이 불리기 시작했다.' },
    { name: '콘서트홀', power: 215, members: 3, gold: 620, fans: 120, story: '드럼 소리에 객석이 들썩! 컵라면 시절을 아는 친구들이 객석에서 울고 있다.' },
    { name: '국내 록 페스티벌', power: 445, members: 4, gold: 2300, fans: 750, story: '노을 진 잔디밭이 우리 노래로 뒤덮였다! 이제 해외 페스티벌 초청장까지 날아온다.' },
    { name: '월드 락 페스티벌', power: 860, members: 6, gold: 8800, fans: 5000, story: '월세 35만 원 원룸에서 시작해 6인조 풀밴드로 세계 최대 락 페스티벌 헤드라이너에 섰다!' }
  ];

  function integer(v, max = Number.MAX_SAFE_INTEGER) {
    return Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
  }

  function create(saved) {
    const src = saved || {};
    return {
      xp: Number.isFinite(src.xp) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, src.xp)) : 0,
      gold: integer(src.gold), members: integer(src.members, members.length) || 1,
      gear: gear.map((_, i) => integer(src.gear && src.gear[i], MAX_GEAR)),
      shows: venues.map((_, i) => integer(src.shows && src.shows[i])),
      taps: integer(src.taps),
      claimed: Array.isArray(src.claimed) ? [...new Set(src.claimed.filter(Number.isInteger))] : []
    };
  }

  function stats(s) {
    // Level L starts at 5(L-1)(L+2) XP. Invert once, even on a long offline return.
    const xp = Math.floor(s.xp);
    const level = Math.floor((Math.sqrt(9 + 0.8 * xp) - 1) / 2);
    const progress = xp - 5 * (level - 1) * (level + 2);
    let auto = s.gear[2] * 2, tap = s.gear[0] * 2, power = level * 10;
    for (let i = 0; i < s.members; i++) {
      auto += members[i].auto;
      tap += members[i].tap;
      power += members[i].power;
    }
    power = Math.floor(power * (100 + 5 * s.gear[1]) / 100);
    const fans = s.shows.reduce((sum, count, i) => sum + count * venues[i].fans, 0);
    const shows = s.shows.reduce((sum, count) => sum + count, 0);
    return { level, progress, needed: (level + 1) * 10, auto, tap, power, fans, shows };
  }

  function cost(s, i) {
    return Number.isInteger(i) && gear[i] && s.gear[i] < MAX_GEAR
      ? gear[i].base * (4 ** s.gear[i]) : Infinity;
  }

  function canPlay(s, i) {
    const v = venues[i];
    return Number.isInteger(i) && !!v && v.members <= s.members &&
      (!i || s.shows[i - 1] > 0) && stats(s).power >= v.power;
  }

  function reward(s, i, tips = 0) {
    if (!Number.isInteger(i) || !venues[i]) return 0;
    const base = venues[i].gold * (100 + 10 * s.gear[3]) / 100;
    return Math.floor(base * (100 + 2 * integer(tips, TIP_CAP)) / 100);
  }

  function missions(s) {
    const { level, shows, fans } = stats(s);
    const upgrades = s.gear.reduce((sum, count) => sum + count, 0);
    const list = [
      ['첫 버스킹 완료', s.shows[0], 1, 40],
      ['둘이서 합주하기', s.members, 2, 80],
      ['첫 장비 강화', upgrades, 1, 60],
      ['클럽 무대 데뷔', s.shows[1], 1, 160],
      ['밴드 레벨 10 달성', level, 10, 200],
      ['트리오 결성', s.members, 3, 350],
      ['콘서트홀 첫 공연', s.shows[2], 1, 500],
      ['누적 공연 10회', shows, 10, 650],
      ['장비 강화 8회', upgrades, 8, 900],
      ['팬 1,000명 모으기', fans, 1000, 1500],
      ['페스티벌 첫 공연', s.shows[3], 1, 2000],
      ['밴드 레벨 40 달성', level, 40, 3000],
      ['6인조 풀밴드 완성', s.members, 6, 5000],
      ['월드 락 페스티벌 입성', s.shows[4], 1, 12000]
    ];
    return list.map(([title, value, target, gold], id) => {
      const claimed = s.claimed.includes(id);
      return { id, title, value, target, gold, claimed, ready: !claimed && value >= target };
    });
  }

  function advance(s, seconds, offline = false) {
    if (!Number.isFinite(seconds) || seconds <= 0) return 0;
    const elapsed = offline ? Math.min(OFFLINE_CAP, seconds) * 0.5 : seconds;
    const gain = stats(s).auto * elapsed;
    s.xp += gain;
    return gain;
  }

  function practice(s) {
    const gain = stats(s).tap;
    s.xp += gain;
    s.taps++;
    return gain;
  }

  function buy(s, i) {
    const price = cost(s, i);
    if (s.gold < price) return false;
    s.gold -= price;
    s.gear[i]++;
    return true;
  }

  function hire(s) {
    const m = members[s.members];
    if (!m || s.gold < m.cost) return false;
    s.gold -= m.cost;
    s.members++;
    return true;
  }

  function claim(s, id) {
    const m = missions(s).find(m => m.id === id);
    if (!m || !m.ready) return false;
    s.gold += m.gold;
    s.claimed.push(m.id);
    return true;
  }

  function finish(s, i, tips = 0) {
    if (!canPlay(s, i)) return 0;
    const gold = reward(s, i, tips);
    s.gold += gold;
    s.shows[i]++;
    return gold;
  }

  const R = {
    MAX_GEAR, SHOW_SECONDS, TIP_CAP, OFFLINE_CAP, members, gear, venues,
    create, stats, cost, canPlay, reward, missions, advance, practice, buy, hire, claim, finish
  };
  if (typeof module === 'object' && module.exports) module.exports = R;
  else root.Rules = R;
})(globalThis);
