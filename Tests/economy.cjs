'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const R = require('../Web/rules.js');

test('The first show takes five taps or 20 seconds and funds the first two purchases', () => {
  const s = R.create(), idle = R.create();
  assert.deepEqual(R.stats(s), {
    level: 1, progress: 0, needed: 20, auto: 1, tap: 4, power: 10, shows: 0, fans: 0
  });
  assert.equal(R.claim(s, 0), false);
  R.advance(idle, 19.5);
  assert.equal(R.canPlay(idle, 0), false);
  R.advance(idle, 0.5);
  for (let i = 0; i < 5; i++) {
    assert.equal(R.canPlay(s, 0), false);
    assert.equal(R.practice(s), 4);
  }
  assert.deepEqual(R.stats(idle), R.stats(s));
  assert.equal(R.canPlay(s, 0), true);
  assert.equal(R.finish(s, 0), 60);
  assert.equal(R.stats(s).fans, 5);
  assert.equal(R.hire(s), false);
  assert.equal(R.claim(s, 0), true);
  assert.equal(R.claim(s, 0), false);
  assert.equal(R.hire(s), true);
  assert.equal(s.gold, 0);
  assert.equal(R.claim(s, 1), true);
  assert.equal(R.buy(s, 0), true);
  assert.equal(R.practice(s), 7);
});

test('Offline grants only half speed XP for at most four hours', () => {
  const idle = R.create();
  R.advance(idle, 40, true);
  assert.ok(R.canPlay(idle, 0));
  const s = R.create({ members: 3, gear: [0, 0, 2] });
  assert.equal(R.advance(s, -60, true), 0);
  assert.equal(R.advance(s, NaN), 0);
  assert.equal(R.advance(s, 86400, true), 8 * 7200);
  assert.deepEqual(s, R.create({ members: 3, gear: [0, 0, 2], xp: 57600 }));
  assert.equal(R.advance(s, 1, true), 4);
  assert.equal(R.advance(s, 1), 8);
});

test('Every level boundary exactly matches its cumulative XP cost', () => {
  const s = R.create();
  for (let level = 1; level <= 1000; level++) {
    const { level: current, progress, needed } = R.stats(s);
    assert.equal(current, level);
    assert.equal(progress, 0);
    assert.equal(needed, (level + 1) * 10);
    R.advance(s, needed - 0.25);
    assert.equal(R.stats(s).progress, needed - 1);
    R.advance(s, 0.25);
  }
});

test('Shows require the preceding venue, enough members and enough power', () => {
  const rich = R.create({ gold: 100000, xp: 100000 });
  assert.equal(R.finish(rich, 2), 0);
  assert.equal(R.finish(rich, 0), 60);
  assert.equal(R.finish(rich, 1), 0);
  while (rich.members < R.members.length) assert.equal(R.hire(rich), true);
  assert.equal(R.hire(rich), false);
  assert.equal(R.finish(rich, 2), 0);
  assert.equal(R.finish(rich, 1), 180);
  const weak = R.create({ members: 3, shows: rich.shows });
  assert.equal(R.finish(weak, 2), 0);
  assert.equal(R.finish(rich, 2, 12), 768);
  assert.equal(R.finish(rich, 2, 99), 768);
  assert.equal(R.finish(rich, 2, -1), 620);
  assert.equal(R.buy(rich, 3), true);
  assert.equal(R.reward(rich, 2), 682);
  assert.equal(R.finish(rich, 2, 6), 763);
  assert.equal(R.stats(rich).fans, 5 + 25 + 120 * 4);
});

test('Every stage checks the previous clear, minimum lineup and power independently', () => {
  const minLevels = [2,6,17,36,64];
  const xpAt = lv => 5 * (lv - 1) * (lv + 2);
  for (const [i,v] of R.venues.entries()) {
    const shows = R.venues.map((_,j) => Number(j < i));
    const s = R.create({members:v.members,shows,xp:xpAt(minLevels[i])-1});
    assert.deepEqual(R.stageRequirements(s,i),{previous:true,lineup:true,skill:false,ready:false});
    assert.equal(R.finish(s,i,12),0);
    assert.equal(s.gold,0);
    s.xp++;
    assert.ok(R.canPlay(s,i));
    if (i) {
      const short = R.create({members:v.members-1,shows,xp:100000});
      assert.deepEqual(R.stageRequirements(short,i),{previous:true,lineup:false,skill:true,ready:false});
      assert.equal(R.finish(short,i,12),0);
      s.shows[i-1]=0;
      assert.deepEqual(R.stageRequirements(s,i),{previous:false,lineup:true,skill:true,ready:false});
      assert.equal(R.finish(s,i,12),0);
      s.shows[i-1]=1;
    }
    assert.equal(R.finish(s,i),v.gold);
  }
  const domestic = R.create({members:5,xp:5*29*32,shows:[1,1,1]});
  assert.equal(R.stats(domestic).power,445);
  assert.ok(R.canPlay(domestic,3));
});

test('A previous clear does not bypass a lower skill after switching gear', () => {
  const s = R.create({members:6,xp:5*62*65,shows:[1,1,1,1],gold:5000});
  assert.equal(R.stats(s).power,850);
  assert.ok(R.equip(s,1,1));
  assert.equal(R.stats(s).power,866);
  assert.equal(R.finish(s,4),8800);
  assert.ok(R.equip(s,1,5));
  const snapshot = R.create(s);
  assert.equal(R.canPlay(s,4),false);
  assert.equal(R.finish(s,4,12),0);
  assert.deepEqual(s,snapshot);
  assert.ok(R.equip(s,1,1));
  assert.ok(R.canPlay(s,4));
});


test('Equipment costs, bonuses and limits agree with the shop', () => {
  const s = R.create({ members: 6, gold: 200000 });
  for (let i = 0; i < R.gear.length; i++) {
    for (let j = 0; j < R.MAX_GEAR; j++) {
      const before = s.gold;
      const price = R.gear[i].base * (4 ** j);
      assert.equal(R.cost(s, i), price);
      assert.equal(R.buy(s, i), true);
      assert.equal(before - s.gold, price);
    }
    assert.equal(R.cost(s, i), Infinity);
    assert.equal(R.buy(s, i), false);
  }
  assert.equal(R.stats(s).power, Math.floor(230 * 1.25));
  assert.equal(R.stats(s).tap, 22);
  assert.equal(R.stats(s).auto, 19);
  assert.equal(R.reward(s, 4, R.TIP_CAP), 16368);
});

test('Reload preserves earned state and rejects malformed indexes or fields', () => {
  const s = R.create({ xp: -1, gold: -100, members: 0, gear: [NaN], shows: {}, claimed: null });
  for (const i of [-1, 90, NaN, 'length', 0.5, '0']) {
    assert.equal(R.buy(s, i), false);
    assert.equal(R.finish(s, i), 0);
    assert.equal(R.claim(s, i), false);
  }
  assert.deepEqual(s, R.create());
  R.advance(s, 400.5);
  R.finish(s, 0, 3);
  R.claim(s, 0);
  R.buy(s, 0);
  R.practice(s);
  const saved = R.create(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(saved, s);
  assert.equal(R.claim(saved, 0), false);
});

// Deterministic campaign for Design/Balance.md. Menu actions cost 2 s each.
function simulate(taps, cheers, shop) {
  const s = R.create(), first = [], joined = [];
  let clock = 0;
  function wait(seconds) {
    clock += seconds;
    R.advance(s, seconds);
  }
  while (first.length < R.venues.length) {
    assert.ok(clock < 7200, 'no progression within two hours');
    const target = first.length;
    for (const m of R.missions(s)) {
      if (!m.ready) continue;
      assert.ok(R.claim(s, m.id));
      wait(2);
    }
    const neededMembers = R.venues[target].members;
    if (s.members < neededMembers && R.hire(s)) {
      wait(2);
      joined.push(clock);
      continue;
    }
    if (shop && s.members >= neededMembers) {
      const order = taps ? [0, 2, 1, 3] : [2, 1, 3];
      if (order.some(i => s.gear[i] < target && R.buy(s, i))) {
        wait(2);
        continue;
      }
    }
    if (s.members < neededMembers || R.canPlay(s, target)) {
      const venue = R.canPlay(s, target) ? target : Math.min(target - 1, s.members - 1);
      wait(2 + R.SHOW_SECONDS);
      assert.ok(R.finish(s, venue, cheers) > 0);
      if (venue === target) first.push(clock);
      wait(2);
    } else {
      wait(1);
      for (let i = 0; i < taps; i++) R.practice(s);
    }
  }
  assert.equal(s.members, R.members.length);
  assert.ok(R.claim(s, R.missions(s).length - 1));
  if (shop) {
    assert.equal(s.claimed.length, 14);
    assert.ok(R.missions(s).every(m => m.claimed && !m.ready));
  }
  for (let i = 0; i < R.venues.length; i++) assert.ok(R.canPlay(s, i));
  return { first, joined, shows: s.shows, gear: s.gear, taps: s.taps };
}

test('Campaign can finish at multiple speeds without mandatory taps or purchases', () => {
  const standard = simulate(2, 12, true);
  const casual = simulate(1, 12, true);
  const passive = simulate(0, 0, true);
  const bare = simulate(0, 0, false);
  console.log(JSON.stringify({ standard, casual, passive, bare }));
  assert.ok(standard.first[4] >= 600 && standard.first[4] <= 1200);
  assert.ok(standard.first[4] < casual.first[4]);
  assert.ok(casual.first[4] < passive.first[4]);
  assert.ok(passive.first[4] < bare.first[4]);
  assert.deepEqual(bare.gear, [0, 0, 0, 0]);
});
