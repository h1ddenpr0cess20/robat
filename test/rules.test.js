import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isStrike, LEVEL_ORDER, LEVELS, nextPitch, PITCHES } from '../src/pitches.js';
import { CONTACT_Z, PLATE_HALF, tracePitch, ZONE } from '../src/hit.js';
import { BONUS, medalFor, MEDALS, multiplier, scorePitch } from '../src/scoring.js';
import { MPH } from '../src/flight.js';

/** A seeded random source, so the pitches are the same each run. */
const seeded = (seed) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

test('every setting throws its own mix at its own speeds, through the spot it aimed at', () => {
  for (const id of LEVEL_ORDER) {
    const rnd = seeded(7 + id.length), L = LEVELS[id];
    const kinds = new Set();
    for (let i = 0; i < 30; i++) {
      const p = nextPitch(id, rnd);
      kinds.add(p.kind);
      assert.ok(p.kind in L.mix);
      assert.ok(p.mph <= L.top * 1.03 && p.mph >= L.top * PITCHES[p.kind].speed * 0.96);
      const c = tracePitch({ from: p.from, velocity: p.velocity, spin: p.spin, extra: p.flutter }).crossAt(CONTACT_Z);
      const off = Math.hypot(c.p[0] - p.target.x, c.p[1] - p.target.y);
      assert.ok(off < (p.flutter ? 0.03 : 0.01), `${id} ${p.kind}: ${(off * 100).toFixed(1)} cm off`);
      assert.equal(p.strike, isStrike(p.target.x, p.target.y));
    }
    assert.ok(kinds.size >= Math.min(3, Object.keys(L.mix).length), `${id}: ${[...kinds]}`);
  }
  // Rookie: always a strike, down the middle.
  const rnd = seeded(3);
  for (let i = 0; i < 40; i++) assert.ok(nextPitch('rookie', rnd).strike);
  assert.throws(() => nextPitch('tee-ball'), RangeError);
});

test('the zone: over the plate, knees to chest', () => {
  assert.ok(isStrike(0, (ZONE.top + ZONE.bottom) / 2));
  assert.ok(isStrike(PLATE_HALF + 0.03, ZONE.bottom), 'the ball on the corner');
  assert.ok(!isStrike(PLATE_HALF + 0.1, 0.8) && !isStrike(0, ZONE.top + 0.1) && !isStrike(0, ZONE.bottom - 0.1));
});

test('scoring: distance and exit speed, the bonuses, and the run', () => {
  const fair = { swing: true, hit: true, foul: false, speed: 100 * MPH, launch: 0.4, carry: 100, homeRun: false, barrel: false, target: null };
  const a = scorePitch(fair, 0);
  assert.equal(a.points, Math.round(100 / 0.3048 / 10) + 20);
  assert.equal(a.streak, 1);
  const hr = scorePitch({ ...fair, homeRun: true, barrel: true, target: 'center' }, 0);
  assert.equal(hr.points, a.points + BONUS.homeRun + BONUS.barrel + 100);
  assert.deepEqual(hr.calls, ['HOME RUN', 'Barreled', 'BULLSEYE']);
  // The run multiplies, and is ended by a miss or a strike taken; a foul keeps it.
  assert.equal(scorePitch(fair, 4).points, Math.round(a.points * multiplier(5)));
  assert.equal(multiplier(1), 1); assert.equal(multiplier(50), 2);
  assert.deepEqual(scorePitch({ swing: true, hit: false }, 4), { points: 0, streak: 0, calls: ['Swing and a miss'] });
  assert.equal(scorePitch({ swing: false, strike: true }, 4).streak, 0);
  assert.deepEqual(scorePitch({ swing: false, strike: false }, 4), { points: BONUS.take, streak: 4, calls: ['Good eye'] });
  assert.equal(scorePitch({ ...fair, foul: true }, 4).streak, 4);
  assert.equal(scorePitch({ ...fair, foul: true }, 4).points, 0);
  for (const id of LEVEL_ORDER) {
    const m = MEDALS[id];
    assert.ok(m.bronze < m.silver && m.silver < m.gold);
    assert.equal(medalFor(m.bronze - 1, id), null); assert.equal(medalFor(m.silver, id), 'silver'); assert.equal(medalFor(9999, id), 'gold');
  }
  // The faster the machine, the fewer points for a medal.
  assert.ok(MEDALS.robo.gold < MEDALS.rookie.gold);
  assert.throws(() => medalFor(100, 'tee-ball'), RangeError);
});
