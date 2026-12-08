import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addHit, createSave, DEFAULT_BALL, describe, fresh, levelOpen, LOCKER, mend, openItems, SAVE_KEY, unlocked } from '../src/progress.js';

const memory = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('a save starts fresh, keeps what is written, and mends what is broken', () => {
  const store = memory();
  const s = createSave(store);
  assert.deepEqual(s.data.stats, fresh().stats);
  s.data.loadout.ball = { ...DEFAULT_BALL, custom: true, leather: '#112233', count: 88, pattern: 'split' };
  s.data.stats.hits = 12;
  s.save();
  const again = createSave(store);
  assert.equal(again.data.loadout.ball.leather, '#112233');
  assert.equal(again.data.loadout.ball.count, 88);
  assert.equal(again.data.stats.hits, 12);
  assert.ok(store.m.has(SAVE_KEY));
  const broken = mend({ stats: { hits: 'lots' }, level: 'tee-ball', loadout: { ball: { leather: 'red', count: 999, pattern: 'zigzag' }, wood: 'balsa', grip: 7 } });
  assert.equal(broken.stats.hits, 0);
  assert.equal(broken.level, 'rookie');
  assert.equal(broken.loadout.ball.leather, DEFAULT_BALL.leather);
  assert.equal(broken.loadout.ball.count, 108);
  assert.equal(broken.loadout.ball.pattern, 'solid');
  assert.equal(broken.loadout.wood, 'ash');
  assert.equal(broken.loadout.grip, fresh().loadout.grip);
  assert.deepEqual(mend(null), fresh());
});

test('hits count up, and open the locker', () => {
  let stats = fresh().stats;
  assert.deepEqual(openItems(stats), []);
  for (let i = 0; i < 25; i++) stats = addHit(stats, { mph: 96, feet: 320, homeRun: i < 3, barrel: false, target: i === 0 });
  assert.equal(stats.hits, 25); assert.equal(stats.homeRuns, 3); assert.equal(stats.targets, 1); assert.equal(stats.maxExit, 96); assert.equal(stats.longest, 320);
  const open = openItems(stats);
  assert.ok(open.includes('ball:vintage') && open.includes('ball:optic') && open.includes('shell:red') && open.includes('shell:black'));
  assert.ok(!open.includes('wood:walnut'));
  for (const items of Object.values(LOCKER)) for (const item of items) assert.ok(describe(item.req).length > 0);
  assert.ok(unlocked(stats, LOCKER.ball[0]));
});

test('the machine settings open in turn, by medals', () => {
  assert.ok(levelOpen({}, 'rookie'));
  assert.ok(!levelOpen({}, 'pro'));
  assert.ok(levelOpen({ rookie: 'bronze' }, 'pro'));
  assert.ok(!levelOpen({ rookie: 'bronze' }, 'robo'));
});

test('without storage it plays the same and keeps nothing', () => {
  const s = createSave({ getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } });
  s.data.stats.hits = 3;
  assert.doesNotThrow(() => s.save());
});
