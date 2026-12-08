/**
 * Bat meets ball. The bat is a line from its knob to its end, turned and swung by the robot's swing (`batAt(τ)`, where
 * it is at time τ); the ball is where the pitch has it (`ballAt(τ)`). Contact is the first moment the ball touches the
 * bat's surface; what comes off is worked out from where on the bat it was struck, how fast that part of the bat was
 * moving, and which way the surfaces met, as a collision in the bat's frame: the normal part sent back with the bat's
 * collision efficiency, the tangential part slowed by friction, and the spin that friction gives the ball.
 */
import { BALL } from './flight.js';

/** The bat, along it from the knob (meters): its length, and where the sweet spot is (the center of percussion). */
export const BAT = Object.freeze({ length: 0.864, sweet: 0.864 - 0.165 });

/** The bat's radius at `s` along it: the knob, the handle, the taper and the barrel. */
export function batRadius(s) {
  if (s < 0.02) return 0.02;
  if (s < 0.075) return 0.0215 - (s - 0.02) * 0.17;
  if (s < 0.28) return 0.012;
  if (s < 0.66) { const t = (s - 0.28) / 0.38, q = t * t * t * (t * (6 * t - 15) + 10); return 0.012 + (0.0317 - 0.012) * q; }
  return 0.0317;
}

/**
 * The bat's collision efficiency at `s`: what share of the ball's speed into the bat point comes back out of it. About
 * 0.21 on the sweet spot of a wood bat, falling off toward the hands (jammed) and the end (off the end), below zero on
 * the handle (the ball dies on it).
 */
export function efficiency(s) {
  const d = s - BAT.sweet;
  const q = d < 0 ? 0.21 * Math.exp(-((d / 0.13) ** 2)) : 0.21 * Math.exp(-((d / 0.09) ** 2));
  return Math.max(-0.06, q - 0.05 * (1 - Math.exp(-((d / 0.25) ** 2))));
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** The nearest point to `p` on the bat (knob → end): how far along it, the point, and the distance. */
export function nearestOnBat(p, knob, end) {
  const axis = sub(end, knob), L = Math.hypot(...axis);
  const s = Math.max(0, Math.min(L, dot(sub(p, knob), axis) / L));
  const q = add(knob, mul(axis, s / L));
  return { s: (s / L) * BAT.length, at: q, d: Math.hypot(...sub(p, q)) };
}

/**
 * Looks for the first touch between τ0 and τ1 in steps of `dt` (refined to a tenth of it): `ballAt(τ)` gives the ball's
 * center, `batAt(τ)` the bat's `{ knob, end }`. Returns `{ τ, s, at, ball, normal, gap }` or null, a miss; `closest` on a
 * miss says how near it came (for the game's "just under it").
 */
export function findContact(ballAt, batAt, t0, t1, dt = 0.0005) {
  let closest = { gap: Infinity };
  const touch = (t) => {
    const ball = ballAt(t), { knob, end } = batAt(t), n = nearestOnBat(ball, knob, end);
    return { t, ball, knob, end, ...n, gap: n.d - BALL.r - batRadius(n.s) };
  };
  let prev = null;
  for (let t = t0; t <= t1; t += dt) {
    const c = touch(t);
    if (c.gap < closest.gap) closest = c;
    if (c.gap <= 0 && c.s > 0.01 && c.s < BAT.length - 0.002) {
      // Back to where it first touched.
      let lo = prev ? prev.t : t - dt, hi = t;
      for (let i = 0; i < 10; i++) { const m = (lo + hi) / 2; if (touch(m).gap <= 0) hi = m; else lo = m; }
      const hit = touch(hi);
      return { ...hit, normal: norm(sub(hit.ball, hit.at)) };
    }
    prev = c;
  }
  return { miss: true, closest };
}

/**
 * The collision: the ball at `vBall` (spin `wBall`) meets the bat's point at `s` moving at `vBat`, along `normal` (from
 * the bat's axis out to the ball's center). Returns the ball's new velocity and spin, and the efficiency used.
 */
export function collide({ vBall, wBall = [0, 0, 0], vBat, normal, s }) {
  const q = efficiency(s);
  const u = sub(vBall, vBat);
  const un = dot(u, normal);
  if (un >= 0) return { v: vBall, w: wBall, q, glance: true };
  const uN = mul(normal, un), uT = sub(u, uN);
  // Normal: sent back at q of its speed into the bat. Tangential: friction takes about two-fifths of it, as rolling would.
  const outN = mul(normal, -q * un), outT = mul(uT, 0.6);
  const v = add(vBat, add(outN, outT));
  // The spin the friction gives it: Δω = −(5 / 2r) n × Δv_t.
  const dvT = sub(outT, uT);
  const w = sub(mul(wBall, 0.3), mul(cross(normal, dvT), 5 / (2 * BALL.r)));
  return { v, w, q };
}

/** How the ball came off: exit speed, launch angle (+ up) and the direction out over the field (+ to right field), radians. */
export function launchOf(v) {
  const speed = Math.hypot(v[0], v[1], v[2]);
  return { speed, launch: Math.asin(v[1] / (speed || 1)), spray: Math.atan2(v[0], -v[2]) };
}

/** What kind of batted ball it is, by its launch angle and exit speed. */
export function kindOf({ speed, launch }) {
  const deg = (launch * 180) / Math.PI;
  if (deg < 10) return 'grounder';
  if (deg < 25) return 'liner';
  if (deg < 50) return speed > 35 ? 'drive' : 'fly';
  return 'popup';
}

/** A "barrel": the exit speed and the launch angle that go for extra bases (Statcast's: 98 mph, 26 to 30°, wider the harder it is hit). */
export function barreled({ speed, launch }) {
  const mph = speed / 0.44704, deg = (launch * 180) / Math.PI;
  if (mph < 98) return false;
  const widen = Math.min(mph - 98, 18);
  return deg >= 26 - widen * (2 / 3) && deg <= 30 + widen * 1.2;
}
