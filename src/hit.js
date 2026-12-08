/**
 * Putting the swing in the world and swinging it at a pitch: where the robot stands to put its sweet spot on the aim
 * (the "PCI", the spot in the zone the player is covering), where its bat is at any moment, and what happens when it
 * meets the ball. Pure: the game and the tests both use it.
 *
 * The robot hits right-handed from the third-base side (−x), facing the machine (yaw π: its +z is the world's −z).
 */
import { batInSwing, CLIP, levelFor, SWING_TABLE } from './swing.js';
import { BAT, collide, findContact, launchOf } from './contact.js';
import { stepAir } from './flight.js';

/** How far the robot may shuffle across the box (x), and along it (z). */
export const BOX = Object.freeze({ xMin: -1.45, xMax: -0.35, zMin: 0, zMax: 0.45 });
/** The front of the plate (its back point is at the origin). */
export const PLATE_FRONT = -0.43;
/**
 * The plane where the sweet spot meets a ball it has timed perfectly, the bat square to the pitch: over the plate.
 * The aim is a place on this plane, and the machine aims its pitches through it.
 */
export const CONTACT_Z = -0.15;
/** The plate: 17 inches across. */
export const PLATE_HALF = 0.2159;
/** The strike zone for a robot of 1.76 m: the hollow under the knee to the midpoint of the chest. */
export const ZONE = Object.freeze({ bottom: 0.47, top: 1.07 });
/** How far the aim can be moved: a little outside the zone each way. */
export const AIM = Object.freeze({ x: [-0.42, 0.42], y: [0.38, 1.25] });

/**
 * How far under the aim the sweet spot goes: a ball met a little under its middle is driven in the air, so a pitch hit
 * dead on the aim is a line drive or better. (Aim higher on it to chop it, lower to get under it.)
 */
export const UNDERCUT = 0.024;

/** The robot in the world for an aim at (x, y) over the plate: `{ x, z, level }`. */
export function placeFor(aim) {
  const level = levelFor(aim.y - UNDERCUT);
  const local = batInSwing(CLIP.contact, level), f = SWING_TABLE.sweet / SWING_TABLE.length;
  const cx = local.knob[0] + (local.end[0] - local.knob[0]) * f, cz = local.knob[2] + (local.end[2] - local.knob[2]) * f;
  // Turned round (yaw π), the robot's −x is the world's +x and its +z the world's −z: it stands its sweet spot's reach
  // to the third-base side of the aim, and that far behind the contact plane.
  const x = Math.max(BOX.xMin, Math.min(BOX.xMax, aim.x + cx));
  const z = Math.max(BOX.zMin, Math.min(BOX.zMax, CONTACT_Z + cz));
  return { x, z, level };
}

/** From the robot's frame to the world's, for a robot placed at `place`. */
export const toWorld = (place, p) => [place.x - p[0], p[1], place.z - p[2]];

/** The bat in the world at clip time `t` for a robot at `place`. */
export function batWorld(place, t) {
  const { knob, end } = batInSwing(t, place.level);
  return { knob: toWorld(place, knob), end: toWorld(place, end) };
}

/** Where the sweet spot is, in the world, when the swing is at contact: what the aim is covering. */
export function sweetWorld(place, t = CLIP.contact) {
  const { knob, end } = batWorld(place, t), f = SWING_TABLE.sweet / SWING_TABLE.length;
  return [knob[0] + (end[0] - knob[0]) * f, knob[1] + (end[1] - knob[1]) * f, knob[2] + (end[2] - knob[2]) * f];
}

/**
 * A pitch's flight, sampled every millisecond from release (time 0) until it is past the batter: `at(t)` its center,
 * `velocity(t)`, and `spin`. `extra(t)` is any added force per kilogram (a knuckleball's flutter).
 */
export function tracePitch({ from, velocity, spin, extra = null, until = 3 }) {
  const ball = { p: [...from], v: [...velocity], w: [...spin] };
  const dt = 0.001, pts = [ball.p.slice()], vel = [ball.v.slice()];
  let t = 0;
  while (ball.p[2] < until && ball.p[1] > 0 && t < 3) {
    stepAir(ball, dt, extra ? extra(t) : null);
    t += dt;
    pts.push(ball.p.slice()); vel.push(ball.v.slice());
  }
  const sample = (list, time) => {
    const f = Math.max(0, Math.min(list.length - 1.0001, time / dt)), i = Math.floor(f), k = f - i;
    const a = list[i], b = list[i + 1];
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  };
  const crossTime = (z) => {
    for (let i = 1; i < pts.length; i++) if (pts[i][2] >= z) return (i - 1 + (z - pts[i - 1][2]) / (pts[i][2] - pts[i - 1][2])) * dt;
    return null;
  };
  return {
    at: (time) => sample(pts, time), velocity: (time) => sample(vel, time), spin: [...spin], duration: (pts.length - 1) * dt,
    /** When the pitch reaches the plane z (null if it never does), and where it is then. */
    crossTime, crossAt: (z) => { const c = crossTime(z); return c === null ? null : { t: c, p: sample(pts, c) }; },
  };
}

/**
 * The swing against the pitch. `pitch` from `tracePitch`; `clock` from `createSwingClock`; `start` the time (from the
 * pitch's release) the swing began; `place` where the robot is. Returns a miss (with how near it came: `closest`, its
 * `gap` in meters and whether the bat went `over` or `under` it, or was `early` or `late`) or a hit: where on the bat
 * (`s`), the ball's new velocity and spin, how it comes off (`speed`, `launch`, `spray`), and when (`time`).
 */
export function swingAt({ pitch, clock, start, place }) {
  const clipAt = (time) => clock.clipAt(time - start);
  const batAt = (time) => batWorld(place, clipAt(time));
  const t0 = Math.max(0, start), t1 = Math.min(pitch.duration, start + clock.through);
  const found = t1 > t0 ? findContact(pitch.at, batAt, t0, t1) : { miss: true, closest: { gap: Infinity } };
  if (found.miss) return describeMiss(found.closest, pitch, place, clock, start);
  const h = 0.0005, time = found.t;
  // The bat's velocity at the point it was struck, from where that point is a moment either side.
  const along = found.s / BAT.length;
  const pointAt = (tt) => { const { knob, end } = batAt(tt); return knob.map((k, i) => k + (end[i] - k) * along); };
  const a = pointAt(time - h), b = pointAt(time + h);
  const vBat = [(b[0] - a[0]) / (2 * h), (b[1] - a[1]) / (2 * h), (b[2] - a[2]) / (2 * h)];
  const vBall = pitch.velocity(time);
  const out = collide({ vBall, wBall: pitch.spin, vBat, normal: found.normal, s: found.s });
  return { hit: true, time, s: found.s, at: found.ball, normal: found.normal, vBat, batSpeed: Math.hypot(...vBat), v: out.v, w: out.w, q: out.q, ...launchOf(out.v), foul: out.glance === true };
}

/** What a miss was: early or late (the bat past the ball, or not to it yet), or over or under it. */
function describeMiss(closest, pitch, place, clock, start) {
  if (!Number.isFinite(closest.gap)) return { hit: false, gap: Infinity, how: 'late' };
  const arrive = pitch.crossTime(CONTACT_Z) ?? pitch.duration;
  const contactAt = start + clock.contact;
  const timing = contactAt - arrive;
  const over = closest.at && closest.ball ? closest.at[1] > closest.ball[1] : false;
  const how = Math.abs(timing) > 0.03 ? (timing < 0 ? 'early' : 'late') : over ? 'over' : 'under';
  return { hit: false, gap: closest.gap, how, timing };
}
