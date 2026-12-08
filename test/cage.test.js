import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CAGE, flyInCage, L_SCREEN, TARGETS } from '../src/cage.js';
import { MPH } from '../src/flight.js';

const RAD = Math.PI / 180;
const hit = (mph, deg, spray = 0) => {
  const s = mph * MPH, a = deg * RAD, sp = spray * RAD;
  return { p: [0, 0.8, -0.15], v: [s * Math.cos(a) * Math.sin(sp), s * Math.sin(a), -s * Math.cos(a) * Math.cos(sp)], w: [200, 0, 0] };
};
const inside = (p) => p[0] >= CAGE.x0 && p[0] <= CAGE.x1 && p[1] >= 0 && p[1] <= CAGE.height && p[2] >= CAGE.front && p[2] <= CAGE.back;

test('whatever is hit, it stays in the cage and comes to rest on the floor', () => {
  for (const [mph, deg, spray] of [[105, 30, 0], [95, 10, -25], [90, 60, 15], [80, -15, 5], [100, 20, 40], [70, 85, 0]]) {
    const r = flyInCage(hit(mph, deg, spray));
    for (const [, x, y, z] of r.path) assert.ok(inside([x, y, z]), `${mph}/${deg}/${spray}: ${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`);
    assert.ok(r.rest[1] < 0.05, 'on the floor');
    assert.ok(r.time < 6);
  }
});

test('a line drive up the middle is stopped by the far net; a high fly by the roof; a grounder by the L-screen', () => {
  const liner = flyInCage(hit(95, 8));
  assert.equal(liner.firstNet.side, 'front');
  const fly = flyInCage(hit(95, 35));
  assert.equal(fly.firstNet.side, 'top');
  const grounder = flyInCage(hit(80, -6));
  assert.equal(grounder.firstNet.what, 'screen');
  assert.ok(grounder.firstNet.at[2] > L_SCREEN.z);
});

test('a target pad is hit by a ball that reaches it on the far net', () => {
  const pad = TARGETS.find((t) => t.name === 'center');
  // Thrown straight at it, fast and flat.
  const from = [0, 1.2, -6], to = [pad.x, pad.y, CAGE.front], t = 0.35;
  const v = to.map((c, i) => (c - from[i]) / t);
  v[1] += 0.5 * 9.81 * t;
  const r = flyInCage({ p: from, v, w: [0, 0, 0] });
  assert.equal(r.target, 'center');
});
