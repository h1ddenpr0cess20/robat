import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BAT, batRadius, barreled, collide, efficiency, findContact } from '../src/contact.js';
import { CONTACT_Z, placeFor, sweetWorld, swingAt, tracePitch, UNDERCUT } from '../src/hit.js';
import { CLIP, createSwingClock, levelFor, levelPath, batPoint, SWING_TABLE } from '../src/swing.js';
import { aimPitch, MPH } from '../src/flight.js';
import { RELEASE } from '../src/pitches.js';

const RAD = Math.PI / 180;

test('the bat: a thin handle, a thick barrel, and its life in the sweet spot', () => {
  assert.ok(batRadius(0.2) < 0.013 && batRadius(0.75) > 0.031);
  assert.ok(efficiency(BAT.sweet) > 0.2);
  assert.ok(efficiency(BAT.sweet) > efficiency(0.5) && efficiency(BAT.sweet) > efficiency(0.84));
  assert.ok(efficiency(0.2) <= 0, 'on the handle the ball dies');
});

test('a head-on collision sends the ball back at about q·pitch + (1+q)·bat', () => {
  const r = collide({ vBall: [0, 0, 35], vBat: [0, 0, -30], normal: [0, 0, -1], s: BAT.sweet });
  const expect = efficiency(BAT.sweet) * 35 + (1 + efficiency(BAT.sweet)) * 30;
  assert.ok(Math.abs(-r.v[2] - expect) < 1e-9);
  // Struck under its middle, it goes up with backspin (its spin turning it over toward the catcher).
  const under = collide({ vBall: [0, 0, 35], vBat: [0, 0, -30], normal: [0, Math.sin(20 * RAD), -Math.cos(20 * RAD)], s: BAT.sweet });
  assert.ok(under.v[1] > 5 && under.w[0] > 50);
  assert.ok(barreled({ speed: 105 * MPH, launch: 27 * RAD }) && !barreled({ speed: 90 * MPH, launch: 27 * RAD }) && !barreled({ speed: 105 * MPH, launch: 5 * RAD }));
});

test('contact is found where the ball first touches the bat', () => {
  const ballAt = (t) => [0, 1, -1 + t * 10];
  const batAt = () => ({ knob: [-0.6, 1, 0], end: [-0.6 + BAT.length, 1, 0] });
  const c = findContact(ballAt, batAt, 0, 0.3, 0.001);
  assert.ok(!c.miss);
  assert.ok(Math.abs(c.ball[2] - -(0.0369 + batRadius(c.s))) < 0.001);
});

test('the swing table: levels reach the whole zone, and the swing stays on its line through the hitting zone', () => {
  assert.ok(batPoint(CLIP.contact, 0, SWING_TABLE.sweet)[1] > 1.15, 'stood tall, the letters');
  assert.ok(batPoint(CLIP.contact, 1, SWING_TABLE.sweet)[1] < 0.5, 'crouched, the knees');
  for (const y of [0.55, 0.8, 1.05]) {
    const level = levelFor(y);
    assert.ok(Math.abs(batPoint(CLIP.contact, level, SWING_TABLE.sweet)[1] - y) < 0.005);
    // Kept on its line: the sweet spot within a few centimeters of rising through the zone.
    const path = levelPath(level);
    for (const t of [0.37, 0.4, 0.43]) {
      const h = batPoint(t, path(t), SWING_TABLE.sweet)[1];
      assert.ok(Math.abs(h - (y + 3.2 * (t - CLIP.contact))) < 0.04, `level ${level.toFixed(2)} t ${t}: ${h.toFixed(3)}`);
    }
  }
});

test('the swing clock: a sweet spot near 33 m/s at contact, about 0.14 s after the swing starts', () => {
  const clock = createSwingClock(33, 0.6), h = 0.0005;
  assert.ok(clock.contact > 0.1 && clock.contact < 0.2, `${clock.contact.toFixed(3)} s`);
  const at = (tau) => batPoint(clock.clipAt(tau), clock.levelAt(tau), SWING_TABLE.sweet);
  const a = at(clock.contact - h), b = at(clock.contact + h);
  const v = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (2 * h);
  assert.ok(Math.abs(v - 33) < 2, `${v.toFixed(1)} m/s`);
  assert.equal(clock.clipAt(0), CLIP.loaded);
  assert.equal(clock.clipAt(clock.end + 1), 1);
});

/** A pitch to (x, y) and a swing aimed at it, `early` seconds early (negative: late). */
function swingOn(mph, x, y, early = 0) {
  const w = [-2000 * (Math.PI / 30), 0, 0];
  const aim = aimPitch(RELEASE, mph * MPH, w, { x, y }, CONTACT_Z);
  const pitch = tracePitch({ from: RELEASE, velocity: aim.velocity, spin: w });
  const place = placeFor({ x, y }), clock = createSwingClock(33, place.level);
  const arrive = pitch.crossTime(sweetWorld(place)[2]);
  return swingAt({ pitch, clock, start: arrive - clock.contact - early, place });
}

test('on time and on the aim: a hard line drive or better, up the middle', () => {
  for (const [mph, x, y] of [[55, 0, 0.75], [70, 0.12, 0.6], [85, -0.1, 0.95]]) {
    const r = swingOn(mph, x, y);
    assert.ok(r.hit, `${mph} mph at (${x}, ${y})`);
    assert.ok(r.speed / MPH > 85, `${(r.speed / MPH).toFixed(0)} mph off the bat`);
    assert.ok(r.launch > 10 * RAD && r.launch < 40 * RAD, `${(r.launch / RAD).toFixed(0)}°`);
    assert.ok(Math.abs(r.spray) < 15 * RAD, `${(r.spray / RAD).toFixed(0)}° spray`);
  }
  assert.ok(UNDERCUT > 0.01 && UNDERCUT < 0.04);
});

test('early pulls it, late pushes it; well off the timing is a miss', () => {
  const early = swingOn(70, 0, 0.8, 0.012), late = swingOn(70, 0, 0.8, -0.012);
  assert.ok(early.hit && late.hit);
  assert.ok(early.spray < late.spray - 10 * RAD, `early ${(early.spray / RAD).toFixed(0)}°, late ${(late.spray / RAD).toFixed(0)}°`);
  const way = swingOn(70, 0, 0.8, 0.08);
  assert.ok(!way.hit && way.how === 'early');
});

test('under the ball lifts it; over it beats it into the ground', () => {
  // The aim is where the robot puts its sweet spot: aimed under the ball, the bat meets the bottom of it.
  const under = swingOn(60, 0, 0.8, 0), aimLow = (dy) => {
    const w = [-2000 * (Math.PI / 30), 0, 0];
    const aim = aimPitch(RELEASE, 60 * MPH, w, { x: 0, y: 0.8 }, CONTACT_Z);
    const pitch = tracePitch({ from: RELEASE, velocity: aim.velocity, spin: w });
    const place = placeFor({ x: 0, y: 0.8 + dy }), clock = createSwingClock(33, place.level);
    return swingAt({ pitch, clock, start: pitch.crossTime(sweetWorld(place)[2]) - clock.contact, place });
  };
  const low = aimLow(-0.03), high = aimLow(0.03);
  assert.ok(under.hit && low.hit && high.hit);
  assert.ok(low.launch > under.launch + 10 * RAD, `aimed low ${(low.launch / RAD).toFixed(0)}°`);
  assert.ok(high.launch < under.launch - 10 * RAD, `aimed high ${(high.launch / RAD).toFixed(0)}°`);
});
