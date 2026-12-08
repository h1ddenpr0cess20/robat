import assert from 'node:assert/strict';
import { test } from 'node:test';
import { aimPitch, crossing, fair, fenceAt, flyBatted, FIELD, MPH, toFeet } from '../src/flight.js';

const RAD = Math.PI / 180, RPM = (2 * Math.PI) / 60;
const batted = (mph, deg, rpm, spray = 0) => {
  const s = mph * MPH, a = deg * RAD, sp = spray * RAD;
  return { p: [0, 1, 0], v: [s * Math.cos(a) * Math.sin(sp), s * Math.sin(a), -s * Math.cos(a) * Math.cos(sp)], w: [rpm * RPM * Math.cos(sp), 0, rpm * RPM * Math.sin(sp)] };
};

test('a well-struck ball carries as far as a real one: 100 mph at 28° with backspin is about 400 ft', () => {
  const r = flyBatted(batted(100, 28, 2200));
  const ft = toFeet(r.carry);
  assert.ok(ft > 380 && ft < 430, `${ft.toFixed(0)} ft`);
  assert.ok(r.fair && r.homeRun);
  assert.ok(r.hang > 4.5 && r.hang < 6.5, `hang ${r.hang.toFixed(2)} s`);
});

test('harder and better angled goes further; a pop-up and a grounder do not leave the infield', () => {
  const far = (m, d) => toFeet(flyBatted(batted(m, d, 2200)).carry);
  assert.ok(far(105, 28) > far(95, 28));
  assert.ok(far(100, 28) > far(100, 10));
  assert.ok(far(100, 28) > far(100, 60));
  const pop = flyBatted(batted(80, 70, 3000));
  assert.ok(!pop.homeRun && toFeet(pop.carry) < 200);
  const grounder = flyBatted(batted(85, -5, 1000));
  assert.ok(toFeet(grounder.carry) < 30 && grounder.restDistance > 30, 'it lands soon and rolls on');
});

test('fair or foul by the lines; the fence is farther to center', () => {
  assert.ok(fenceAt(0) > fenceAt(FIELD.foul));
  assert.equal(fenceAt(0), FIELD.center);
  assert.ok(fair(0, -50) && fair(30, -40) && !fair(50, -40) && !fair(0, 10));
  const pulledFoul = flyBatted(batted(100, 25, 2000, -60));
  assert.equal(pulledFoul.fair, false);
});

test('spin breaks a pitch: backspin holds a fastball up, topspin drops a curve, sidespin runs a slider', () => {
  const from = [0, 1.32, -15.6], target = { x: 0, y: 0.8 };
  for (const [w, check] of [[[-240, 0, 0], (c, s) => c.y > s.y + 0.2], [[250, 0, 0], (c, s) => c.y < s.y - 0.2], [[0, 230, 0], (c, s) => c.x > s.x + 0.2]]) {
    const aim = aimPitch(from, 34, w, target, -0.15);
    const c = crossing(from, 34, aim.yaw, aim.pitch, w, -0.15), s = crossing(from, 34, aim.yaw, aim.pitch, [0, 0, 0], -0.15);
    assert.ok(Math.abs(c.x - target.x) < 0.005 && Math.abs(c.y - target.y) < 0.005, 'the aim allows for the break');
    assert.ok(check(c, s), `break ${JSON.stringify(w)}`);
  }
});
