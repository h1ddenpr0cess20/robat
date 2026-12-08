/**
 * Points. A round is 15 pitches. A fair ball scores its projected distance (a point a ten feet) and its exit speed (a
 * point a mile an hour over 80); a barrel, a home run on the screen and a target pad on the far net all add to it; and
 * a run of fair balls multiplies it. A foul scores nothing and keeps the run; a swing and a miss, or a strike taken,
 * ends it. A ball taken is a good eye: 5 points, and the run goes on.
 */
import { toFeet, toMph } from './flight.js';
import { TARGETS } from './cage.js';

export const ROUND = 15;
export const BONUS = Object.freeze({ barrel: 25, homeRun: 50, take: 5 });

/** The multiplier for a run of `streak` fair balls (the one just hit counted): ×1, ×1.1 … up to ×2. */
export const multiplier = (streak) => 1 + Math.min(Math.max(streak - 1, 0), 10) * 0.1;

/**
 * Scores one pitch. `result` is one of:
 *   { swing: false, strike }                       — taken
 *   { swing: true, hit: false }                    — swung on and missed
 *   { swing: true, hit: true, foul, speed, launch, carry, homeRun, barrel, target } — put in play
 * `streak` is the run of fair balls before it. Returns { points, streak, calls: [what the screen says] }.
 */
export function scorePitch(result, streak = 0) {
  if (!result.swing) {
    if (result.strike) return { points: 0, streak: 0, calls: ['Strike looking'] };
    return { points: BONUS.take, streak, calls: ['Good eye'] };
  }
  if (!result.hit) return { points: 0, streak: 0, calls: ['Swing and a miss'] };
  if (result.foul) return { points: 0, streak, calls: ['Foul ball'] };
  const run = streak + 1;
  const calls = [];
  let base = Math.round(toFeet(result.carry) / 10) + Math.max(0, Math.round(toMph(result.speed) - 80));
  if (result.homeRun) { base += BONUS.homeRun; calls.push('HOME RUN'); }
  if (result.barrel) { base += BONUS.barrel; calls.push('Barreled'); }
  const pad = result.target ? TARGETS.find((t) => t.name === result.target) : null;
  if (pad) { base += pad.points; calls.push(pad.name === 'center' ? 'BULLSEYE' : 'Target'); }
  const points = Math.round(base * multiplier(run));
  return { points, streak: run, calls };
}

/**
 * The points for a medal at each machine setting (the faster the machine, the fewer: set from simulated rounds, so a
 * fair hitter takes bronze, a good one silver and a sharp one gold).
 */
export const MEDALS = Object.freeze({
  rookie: Object.freeze({ bronze: 500, silver: 900, gold: 1250 }),
  pro: Object.freeze({ bronze: 350, silver: 700, gold: 1100 }),
  allstar: Object.freeze({ bronze: 250, silver: 550, gold: 950 }),
  robo: Object.freeze({ bronze: 200, silver: 450, gold: 850 }),
});
/** A round's medal at machine setting `level`, by its points: null, 'bronze', 'silver' or 'gold'. */
export function medalFor(points, level) {
  const m = MEDALS[level];
  if (!m) throw new RangeError(`robat: no machine setting called ${level}`);
  if (points >= m.gold) return 'gold';
  if (points >= m.silver) return 'silver';
  if (points >= m.bronze) return 'bronze';
  return null;
}
