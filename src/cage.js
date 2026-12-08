/**
 * The cage, as physics: a netted tunnel round the plate and the machine, an L-screen in front of the machine, turf
 * underfoot, and three target pads hung on the far net. A batted ball is flown in it (gravity, drag, lift: flight.js)
 * until it is dead on the floor: the nets take nearly all its speed and let it drop, the turf takes some of each bounce,
 * and it rolls out.
 *
 * Where it would have gone in the open (the projected distance on the cage's screen) is flight.js's `flyBatted`: the
 * cage is what you see, that is what you score.
 *
 * The same frame as flight.js: meters, y up, the plate's back point at the origin, the machine down −z.
 */
import { BALL, stepAir } from './flight.js';

/** The tunnel: 70 by 15 by 12 feet, about. */
export const CAGE = Object.freeze({ x0: -2.3, x1: 2.3, height: 3.7, back: 3.2, front: -19.4 });
/** The pitching machine: where its wheels let the ball go. */
export const MACHINE = Object.freeze({ x: 0.12, z: -15.6, release: 1.32 });
/**
 * The L-screen in front of the machine: a tall panel across the middle of the tunnel, with the corner cut out of it on
 * the machine's side for the ball to come through. Two boxes, [x0, x1, y0, y1, z0, z1].
 */
export const L_SCREEN = Object.freeze({
  z: -14.3, depth: 0.06,
  parts: [[-1.05, -0.05, 0, 2.15], [-0.05, 1.05, 0, 0.95]],
});
/** The target pads on the far net, above the screen: circles, [x, y, radius, points]. */
export const TARGETS = Object.freeze([
  { name: 'left', x: -1.45, y: 2.55, r: 0.42, points: 50 },
  { name: 'center', x: 0, y: 3.0, r: 0.36, points: 100 },
  { name: 'right', x: 1.45, y: 2.55, r: 0.42, points: 50 },
]);

const NET = { give: 0.1, slide: 0.35 };
const TURF = { bounce: 0.45, keep: 0.72, roll: 2.6 };

/**
 * Flies a batted ball (`{ p, v, w }`) in the cage until it is dead. Returns the path (sampled every `record` seconds)
 * and what it struck along the way, in order: `{ t, what: 'net'|'floor'|'screen'|'target', side, at, speed, target }`.
 */
export function flyInCage(start, { dt = 1 / 480, record = 1 / 120, maxTime = 6 } = {}) {
  const b = { p: [...start.p], v: [...start.v], w: [...start.w] };
  const path = [], events = [];
  const r = BALL.r;
  let t = 0, next = 0, rolling = false, firstNet = null;
  const hit = (what, side, extra = {}) => {
    const speed = Math.hypot(...b.v);
    events.push({ t, what, side, at: [...b.p], speed, ...extra });
    if (what !== 'floor' && !firstNet) firstNet = events.at(-1);
  };
  /** Off a net whose normal (into the cage) is axis `i`, sign `s`: the net gives, and most of the speed goes. */
  const net = (i, s, wall, side) => {
    b.p[i] = wall;
    const into = -b.v[i] * s;
    if (into <= 0) return;
    hit('net', side);
    // The target pads hang on the far net.
    if (side === 'front') {
      for (const tg of TARGETS) {
        if (Math.hypot(b.p[0] - tg.x, b.p[1] - tg.y) <= tg.r + r) { events.at(-1).what = 'target'; events.at(-1).target = tg.name; break; }
      }
    }
    b.v[i] = into * NET.give * s;
    for (let k = 0; k < 3; k++) if (k !== i) b.v[k] *= NET.slide;
    for (let k = 0; k < 3; k++) b.w[k] *= 0.2;
  };
  while (t < maxTime) {
    if (t >= next) { path.push([t, ...b.p]); next += record; }
    if (rolling) {
      const h = Math.hypot(b.v[0], b.v[2]);
      if (h < 0.05) break;
      const k = Math.max(0, h - TURF.roll * dt) / h;
      b.v[0] *= k; b.v[2] *= k; b.v[1] = 0;
      b.p[0] += b.v[0] * dt; b.p[2] += b.v[2] * dt;
    } else {
      const prevZ = b.p[2];
      stepAir(b, dt);
      // The L-screen: a thin panel at its z, hit from the plate's side (or, rarely, from behind after a net).
      const sz = L_SCREEN.z;
      if ((prevZ - sz) * (b.p[2] - sz) <= 0) {
        for (const [x0, x1, y0, y1] of L_SCREEN.parts) {
          if (b.p[0] >= x0 - r && b.p[0] <= x1 + r && b.p[1] >= y0 - r && b.p[1] <= y1 + r) {
            const s = prevZ > sz ? 1 : -1;
            b.p[2] = sz + s * (L_SCREEN.depth / 2 + r);
            hit('screen', 'screen');
            b.v[2] = -b.v[2] * 0.2; b.v[0] *= 0.5; b.v[1] *= 0.5;
            break;
          }
        }
      }
      if (b.p[1] <= r) {
        b.p[1] = r;
        if (b.v[1] < -0.6) hit('floor', 'floor');
        b.v[1] = -b.v[1] * TURF.bounce;
        b.v[0] *= TURF.keep; b.v[2] *= TURF.keep;
        if (b.v[1] < 0.5) rolling = true;
      }
    }
    if (b.p[0] < CAGE.x0 + r) net(0, 1, CAGE.x0 + r, 'left');
    if (b.p[0] > CAGE.x1 - r) net(0, -1, CAGE.x1 - r, 'right');
    if (b.p[1] > CAGE.height - r) net(1, -1, CAGE.height - r, 'top');
    if (b.p[2] < CAGE.front + r) net(2, 1, CAGE.front + r, 'front');
    if (b.p[2] > CAGE.back - r) net(2, -1, CAGE.back - r, 'back');
    t += dt;
  }
  path.push([t, ...b.p]);
  const target = events.find((e) => e.what === 'target')?.target ?? null;
  return { path, events, rest: [...b.p], time: t, firstNet, target };
}
