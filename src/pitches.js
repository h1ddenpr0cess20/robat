/**
 * What the machine throws. Four settings, from a slow straight ball down the middle to everything it has: each sets the
 * pitches in its mix, how fast, and how wide of the middle it may put them. A pitch is aimed (flight.js's `aimPitch`)
 * through its spot on the contact plane, its break allowed for, so the spot is where it really arrives.
 */
import { aimPitch, MPH } from './flight.js';
import { CONTACT_Z, PLATE_HALF, ZONE } from './hit.js';
import { MACHINE } from './cage.js';

const RPM = (2 * Math.PI) / 60;

/**
 * The pitches: speed is a share of the setting's top speed; spin in rpm, about the axis given (world frame, the ball
 * coming toward the plate along +z): −x backspin (it carries), +x topspin (it drops), +y side spin (it runs away from
 * the batter, toward first base).
 */
export const PITCHES = Object.freeze({
  fastball: { name: 'Fastball', short: 'FB', speed: 1, spin: [-2300, 0, 0] },
  changeup: { name: 'Changeup', short: 'CH', speed: 0.84, spin: [-1500, -500, 0] },
  curve: { name: 'Curveball', short: 'CU', speed: 0.78, spin: [2400, 600, 0] },
  slider: { name: 'Slider', short: 'SL', speed: 0.88, spin: [600, 2200, 0] },
  knuckle: { name: 'Knuckleball', short: 'KN', speed: 0.8, spin: [-40, 0, 0], flutter: true },
});

/**
 * The machine's settings: top speed (mph), the pitches in its mix (by weight), how much of the zone it uses (`spread`,
 * 0 down the middle … 1 to the corners), how often it misses the zone, and how much help the robot gets (`assist`: the
 * share of the aim's and the timing's error made good, up to a limit).
 */
export const LEVELS = Object.freeze({
  rookie: { name: 'Rookie', top: 52, mix: { fastball: 1 }, spread: 0.25, balls: 0, assist: { aim: 0.8, time: 0.6 }, show: true },
  pro: { name: 'Pro', top: 66, mix: { fastball: 3, changeup: 1 }, spread: 0.5, balls: 0.12, assist: { aim: 0.55, time: 0.35 }, show: true },
  allstar: { name: 'All-Star', top: 80, mix: { fastball: 4, changeup: 2, curve: 2, slider: 2 }, spread: 0.75, balls: 0.2, assist: { aim: 0.3, time: 0.15 }, show: false },
  robo: { name: 'Robo', top: 94, mix: { fastball: 5, changeup: 2, curve: 2, slider: 3, knuckle: 1 }, spread: 0.95, balls: 0.25, assist: { aim: 0, time: 0 }, show: false },
});
export const LEVEL_ORDER = Object.freeze(['rookie', 'pro', 'allstar', 'robo']);

/** The release point: the machine's wheels. */
export const RELEASE = Object.freeze([MACHINE.x, MACHINE.release, MACHINE.z]);

const pickWeighted = (mix, rnd) => {
  const entries = Object.entries(mix), total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rnd() * total;
  for (const [k, w] of entries) { if ((r -= w) <= 0) return k; }
  return entries.at(-1)[0];
};

/** A knuckleball's flutter: a sideways and up-and-down push that wanders (m/s², by time from release). */
export function flutterFor(seed) {
  const a = 1 + (seed % 7), b = 2 + (seed % 5), p = seed * 0.37;
  return (t) => [3.2 * Math.sin(t * 9 * a / 4 + p) + 1.6 * Math.sin(t * 23 + p * 2), 2.4 * Math.sin(t * 11 * b / 4 + p * 3), 0];
}

/**
 * The next pitch at `level`: its kind, speed, spin, where it is aimed through the contact plane, whether that spot is a
 * strike, and the direction the machine throws it. `rnd` is the random source (Math.random by default).
 */
export function nextPitch(level, rnd = Math.random) {
  const L = LEVELS[level];
  if (!L) throw new RangeError(`robat: no machine setting called ${level}`);
  const kind = pickWeighted(L.mix, rnd), P = PITCHES[kind];
  const mph = L.top * P.speed * (0.97 + rnd() * 0.05);
  const spin = P.spin.map((v) => v * RPM * (0.9 + rnd() * 0.2));
  const mid = (ZONE.top + ZONE.bottom) / 2, halfH = (ZONE.top - ZONE.bottom) / 2;
  let x, y;
  if (rnd() < L.balls) {
    // Out of the zone: off the plate, or high, or in the dirt.
    const side = Math.floor(rnd() * 4);
    x = side === 0 ? -(PLATE_HALF + 0.08 + rnd() * 0.15) : side === 1 ? PLATE_HALF + 0.08 + rnd() * 0.15 : (rnd() - 0.5) * PLATE_HALF * 2;
    y = side === 2 ? ZONE.top + 0.08 + rnd() * 0.15 : side === 3 ? ZONE.bottom - 0.08 - rnd() * 0.12 : mid + (rnd() - 0.5) * halfH * 2;
  } else {
    x = (rnd() * 2 - 1) * PLATE_HALF * L.spread * 0.85;
    y = mid + (rnd() * 2 - 1) * halfH * L.spread * 0.85;
  }
  const flutter = P.flutter ? flutterFor(Math.floor(rnd() * 1000)) : null;
  const aim = aimPitch(RELEASE, mph * MPH, spin, { x, y }, CONTACT_Z, flutter);
  return { kind, name: P.name, short: P.short, mph, speed: mph * MPH, spin, target: { x, y }, strike: isStrike(x, y), flutter, velocity: aim.velocity, from: [...RELEASE] };
}

/** In the zone: over the plate (the ball's edge counts) and between the zone's top and bottom. */
export const isStrike = (x, y) => Math.abs(x) <= PLATE_HALF + 0.037 && y >= ZONE.bottom - 0.037 && y <= ZONE.top + 0.037;
