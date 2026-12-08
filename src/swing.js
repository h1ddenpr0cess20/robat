/**
 * The swing, as numbers: where the bat is through the robot's swing, and how fast the swing goes.
 *
 * The robot swings the engine's `swing` move. Two things are added on top of it, in its `after` hook (swing-pose.js): a
 * side-bend of the spine toward the plate and a crouch in the knees, together the swing's *level*, 0 (stood tall, for a
 * pitch at the letters) to 1 (bent and crouched, for one at the knees). The same `adjust` that poses the robot on screen
 * posed it for the table in swing-table.js (made by scripts/calibrate-swing.mjs), so the bat the game hits with is the
 * bat you see.
 *
 * The clip brings the bat down steeply from the shoulder; through the hitting zone the level is worked a little as the
 * bat comes round (`levelPath`), so the barrel stays on the ball's plane, rising a few degrees as a good swing does: a
 * swing a hair early is pulled and one a hair late goes the other way, rather than chopped into the ground. (That part
 * of the swing takes about 30 ms: on screen, a blur.)
 *
 * The robot's own frame: meters, y up, facing +z (toward the machine); the plate on its −x side.
 */
import { SWING_TABLE } from './swing-table.js';

export { adjust, levelPose, LEVELS } from './swing-pose.js';

/**
 * Where things are in the clip: the coil and stride end (`loaded`), the bat square to the pitch (`contact`: a ball met
 * here goes back up the middle), and the end of the swing proper (`through`).
 */
export const CLIP = Object.freeze({ loaded: 0.3, contact: 0.396, through: 0.62 });

const T = SWING_TABLE;
const lerp = (a, b, f) => a + (b - a) * f;
const LSTEP = (T.max - T.min) / (T.levels.length - 1);

/** The bat in the robot's frame at clip time `t` and table level `level`: `{ knob, end }`, each [x, y, z]. */
export function batInClip(t, level) {
  const fi = Math.max(0, Math.min(T.n - 1.0001, (t - T.t0) / T.dt)), i = Math.floor(fi), ft = fi - i;
  const fl = Math.max(0, Math.min(T.levels.length - 1.0001, (level - T.min) / LSTEP)), j = Math.floor(fl), fj = fl - j;
  const A = T.levels[j], B = T.levels[j + 1];
  const v = (o) => lerp(lerp(A[i * 6 + o], A[i * 6 + 6 + o], ft), lerp(B[i * 6 + o], B[i * 6 + 6 + o], ft), fj);
  const knob = [v(0), v(1), v(2)], end = [v(3), v(4), v(5)];
  // Interpolating the two ends can shorten the bat a hair between samples: keep it its length, from the knob.
  const d = [end[0] - knob[0], end[1] - knob[1], end[2] - knob[2]], n = Math.hypot(...d) || 1;
  for (let a = 0; a < 3; a++) end[a] = knob[a] + (d[a] / n) * T.length;
  return { knob, end };
}

/** A point `s` meters from the knob along the bat, at clip time `t` and table level `level`. */
export function batPoint(t, level, s) {
  const { knob, end } = batInClip(t, level), f = s / T.length;
  return [lerp(knob[0], end[0], f), lerp(knob[1], end[1], f), lerp(knob[2], end[2], f)];
}
const sweetY = (t, level) => batPoint(t, level, T.sweet)[1];

/** The hitting zone, in clip time: the level is worked fully between `from` and `to`, and eased in and out round them. */
const ZONE = { in: 0.33, from: 0.358, to: 0.445, out: 0.475, rise: 3.2 };
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const zoneWeight = (t) => (t < ZONE.from ? smooth((t - ZONE.in) / (ZONE.from - ZONE.in)) : smooth((ZONE.out - t) / (ZONE.out - ZONE.to)));

/** The table level that puts the sweet spot at height `y` at clip time `t` (as near as the table reaches). */
function levelAt(t, y) {
  let lo = T.min, hi = T.max;
  if (y >= sweetY(t, lo)) return lo;
  if (y <= sweetY(t, hi)) return hi;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (sweetY(t, m) > y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

const paths = new Map();
/**
 * The level the robot is at through a swing made at swing level `level`: a function of clip time. Outside the hitting
 * zone, `level`; inside it, whatever keeps the sweet spot on its line (rising `ZONE.rise` meters a unit of clip time).
 */
export function levelPath(level) {
  const key = Math.round(level * 1e4);
  if (paths.has(key)) return paths.get(key);
  const yc = sweetY(CLIP.contact, level), N = 48, ts = [], ls = [];
  for (let i = 0; i <= N; i++) {
    const t = ZONE.in + ((ZONE.out - ZONE.in) * i) / N, w = zoneWeight(t);
    ts.push(t);
    ls.push(w > 0 ? lerp(level, levelAt(t, yc + ZONE.rise * (t - CLIP.contact)), w) : level);
  }
  const path = (t) => {
    if (t <= ZONE.in || t >= ZONE.out) return level;
    const f = ((t - ZONE.in) / (ZONE.out - ZONE.in)) * N, i = Math.min(N - 1, Math.floor(f));
    return lerp(ls[i], ls[i + 1], f - i);
  };
  if (paths.size > 64) paths.clear();
  paths.set(key, path);
  return path;
}

/** The bat in the robot's frame at clip time `t` of a swing made at swing level `level`. */
export const batInSwing = (t, level) => batInClip(t, levelPath(level)(t));

/** The swing level that brings the sweet spot through height `y` at contact. */
export function levelFor(y) {
  let lo = 0, hi = 1;
  if (y >= sweetY(CLIP.contact, lo)) return lo;
  if (y <= sweetY(CLIP.contact, hi)) return hi;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (sweetY(CLIP.contact, m) > y) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

/**
 * The swing's clock: how far through the clip the swing is `tau` seconds after it starts (from the loaded position), for
 * a swing at `level` whose sweet spot is moving at `speed` m/s as it is squared up. The sweet spot is sped up along its
 * own path (so its speed in the game is its speed on screen) as (τ / τc)^P up to contact, then slowed to a stop at the
 * end of the swing proper, and the follow-through played out.
 */
export function createSwingClock(speed, level = 0.5) {
  const lv = levelPath(level);
  const N = 400, ts = [], ss = [];
  let s = 0, prev = batPoint(CLIP.loaded, lv(CLIP.loaded), T.sweet);
  for (let i = 0; i <= N; i++) {
    const t = CLIP.loaded + ((CLIP.through - CLIP.loaded) * i) / N, p = batPoint(t, lv(t), T.sweet);
    s += Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]);
    ts.push(t); ss.push(s); prev = p;
  }
  const tOf = (d) => {
    if (d <= 0) return CLIP.loaded;
    if (d >= ss[N]) return CLIP.through;
    let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ss[m] < d) lo = m; else hi = m; }
    return lerp(ts[lo], ts[hi], (d - ss[lo]) / (ss[hi] - ss[lo] || 1));
  };
  const toContact = ss[Math.round(((CLIP.contact - CLIP.loaded) / (CLIP.through - CLIP.loaded)) * N)];
  const P = 2.4;
  /** The time from the start of the swing to the moment the bat is square. */
  const contact = (P * toContact) / speed;
  // After contact: slowed at a constant rate to the end of the swing proper.
  const rest = ss[N] - toContact, decel = (speed * speed) / (2 * rest), stop = speed / decel;
  const FOLLOW = 0.75;
  const clock = {
    speed, level, contact, through: contact + stop, end: contact + stop + FOLLOW,
    /** The clip time `tau` seconds into the swing. */
    clipAt(tau) {
      if (tau <= 0) return CLIP.loaded;
      if (tau <= contact) return tOf(toContact * (tau / contact) ** P);
      const u = tau - contact;
      if (u <= stop) return tOf(toContact + speed * u - 0.5 * decel * u * u);
      const f = Math.min(1, (u - stop) / FOLLOW);
      return lerp(CLIP.through, 1, f * f * (3 - 2 * f));
    },
    /** The table level the robot is posed at `tau` seconds into the swing. */
    levelAt: (tau) => lv(clock.clipAt(tau)),
  };
  return clock;
}

export { SWING_TABLE };
