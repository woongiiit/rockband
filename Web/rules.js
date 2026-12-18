// Pure game rules. The shell owns elapsed time, audio, presentation and persistence.
(function (root) {
  'use strict';
  const MAX_GEAR = 5, SHOW_SECONDS = 8, TIP_CAP = 12, OFFLINE_CAP = 4 * 3600;
  const members = [
    { name: '나', role: '메인기타', cost: 0, auto: 1, tap: 4, power: 0 },
    { name: '수민', role: '베이스', cost: 100, auto: 1, tap: 1, power: 15 },
    { name: '유진', role: '드럼', cost: 720, auto: 2, tap: 1, power: 30 },
    { name: '봄', role: '보컬', cost: 4800, auto: 1, tap: 2, power: 45 },
    { name: '서현', role: '세컨기타', cost: 9500, auto: 2, tap: 2, power: 55 },
    { name: '태원', role: '건반', cost: 24000, auto: 2, tap: 2, power: 75 }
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
    { name: '대학가 골목 버스킹', power: 20, members: 1, gold: 60, fans: 5, story: '기타 케이스에 첫 출연료가 들어왔다.' },
    { name: '지하 라이브 클럽', power: 75, members: 2, gold: 180, fans: 25, story: '처음으로 공연 포스터에 이름이 실렸다.' },
    { name: '콘서트홀', power: 215, members: 3, gold: 620, fans: 120, story: '맨 뒷줄까지 자리가 찼다.' },
    { name: '국내 록 페스티벌', power: 445, members: 4, gold: 2300, fans: 750, story: '해 질 무렵에 우리 차례가 왔다.' },
    { name: '월드 락 페스티벌', power: 860, members: 6, gold: 8800, fans: 5000, story: '첫 해외 공연을 마쳤다.' }
  ];

  const songs = ['골목길', '막차'];
  const SONG_FANS = 1000;
  const finishes = ['체리','선셋','레드 스트라이프','플레임','골드','스카이','민트','블루 스트라이프','퍼플','미드나잇'];
  const instruments = ['기타','베이스','드럼','마이크','할로바디','건반'];
  const effects = [
    ['tap','auto'], ['power','auto'], ['tap','power'],
    ['gold','auto'], ['tap','gold'], ['power','gold']
  ];
  const prices = [120, 800, 3500, 12000, 40000];
  const catalog = instruments.map((name,i) => finishes.map((color,j) => {
    const rank = j % prices.length + 1;
    const effect = effects[i][j < prices.length ? 0 : 1];
    const value = rank * ({tap:1,auto:1,power:8,gold:4})[effect];
    const desc = {tap:`터치 +${value} XP`,auto:`자동 +${value} XP/초`,power:`실력 +${value}`,gold:`공연 골드 +${value}%`}[effect];
    return {name:`${color} ${name}`, rank, effect, value, desc, price:prices[rank-1]};
  }));

  function equip(s,i,j) {
    if (!Number.isInteger(i) || !Number.isInteger(j) || i >= s.members || !catalog[i]?.[j]) return false;
    if (s.equipped[i] === j) return false;
    if (!s.collection[i].includes(j)) {
      const {price} = catalog[i][j];
      if (s.gold < price) return false;
      s.gold -= price;
      s.collection[i].push(j);
    }
    s.equipped[i] = j;
    return true;
  }

  function bonus(s, effect) {
    return s.equipped.reduce((sum,j,i) => {
      const item = catalog[i][j];
      return item?.effect === effect ? sum + item.value : sum;
    },0);
  }

  function multiplier(combo) {
    return combo >= 50 ? 2 : combo >= 25 ? 1.5 : combo >= 10 ? 1.2 : 1;
  }


  function integer(v, max = Number.MAX_SAFE_INTEGER) {
    return Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0;
  }

  function create(saved) {
    const src = saved || {};
    const count = integer(src.members, members.length) || 1;
    const collection = catalog.map((row,i) => i < count && Array.isArray(src.collection?.[i])
      ? [...new Set(src.collection[i].filter(j => Number.isInteger(j) && row[j]))] : []);
    const equipped = collection.map((owned,i) => owned.includes(src.equipped?.[i]) ? src.equipped[i] : -1);
    return {
      nickname: typeof src.nickname === 'string' && /^[가-힣A-Za-z0-9]{2,10}$/.test(src.nickname) ? src.nickname : '',
      xp: Number.isFinite(src.xp) ? Math.min(Number.MAX_SAFE_INTEGER, Math.max(0, src.xp)) : 0,
      gold: integer(src.gold), members: count, collection, equipped,
      rhythmBest: songs.map((_,k) => members.map((_,i) => integer(src.rhythmBest?.[k]?.[i],100))),
      song: integer(src.song, songs.length-1), fivePlayed: src.fivePlayed === true,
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
    tap += bonus(s, 'tap');
    auto += bonus(s, 'auto');
    power = Math.floor(power * (100 + 5 * s.gear[1]) / 100) + bonus(s, 'power');
    const fans = s.shows.reduce((sum, count, i) => sum + count * venues[i].fans, 0);
    const shows = s.shows.reduce((sum, count) => sum + count, 0);
    return { level, progress, needed: (level + 1) * 10, auto, tap, power, fans, shows };
  }

  function cost(s, i) {
    return Number.isInteger(i) && gear[i] && s.gear[i] < MAX_GEAR
      ? gear[i].base * (4 ** s.gear[i]) : Infinity;
  }

  // Admission is checked on every performance, including after switching equipment.
  function stageRequirements(s, i) {
    if (!Number.isInteger(i) || !venues[i]) return null;
    const previous = i === 0 || s.shows[i - 1] > 0;
    const lineup = s.members >= venues[i].members;
    const skill = stats(s).power >= venues[i].power;
    return { previous, lineup, skill, ready: previous && lineup && skill };
  }

  function canPlay(s, i) {
    return stageRequirements(s, i)?.ready === true;
  }

  function reward(s, i, tips = 0) {
    if (!Number.isInteger(i) || !venues[i]) return 0;
    const base = venues[i].gold * (100 + 10 * s.gear[3] + bonus(s, 'gold')) / 100;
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
      ['6인조 결성', s.members, 6, 5000],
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

  function practice(s, combo = 1) {
    const gain = Math.round(stats(s).tap * (multiplier(combo) + (combo === 100 ? 5 : 0)) * 10) / 10;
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
    if (i === 3 && s.members >= 5 && s.shows[i]) s.fivePlayed = true;
    s.shows[i]++;
    return gold;
  }

  const R = {
    catalog, equip, multiplier, songs, SONG_FANS,
    MAX_GEAR, SHOW_SECONDS, TIP_CAP, OFFLINE_CAP, members, gear, venues,
    create, stats, cost, stageRequirements, canPlay, reward, missions, advance, practice, buy, hire, claim, finish
  };
  if (typeof module === 'object' && module.exports) module.exports = R;
  else root.Rules = R;
})(globalThis);
