/**
 * Poses a robot holding the bat (as the game's batter does) and reads where the bat is: for the table and its test.
 * Under node: the engine builds its models without a canvas.
 */
import * as GFX from 'madness-engine/gfx';
import { createRobot } from 'madness-engine/people';
import { plant } from 'madness-engine/people/human/martial';
import { createBaseballBat } from 'madness-engine/weapons';
import { adjust } from '../src/swing-pose.js';

/** Clip times 0.28 to 0.66 (at each of swing-pose.js's LEVELS). */
export const TABLE_SPEC = Object.freeze({ t0: 0.28, dt: 0.005, n: 77 });

const bot = createRobot(GFX, { detail: 0.4 });
const bat = createBaseballBat(GFX, { detail: 0.25 });
bot.hold(bat);
let level = 0;
bot.setStyle({ stance: 'batter', attack: 'swing', armed: 'R', after(k) { adjust(k, level, plant); } });

/** The bat's knob and end in the robot's frame, at clip time `t` and swing level `lv`. */
export function measureSwing(t, lv) {
  level = lv;
  bot.pose({ clip: 'attack', t, time: 0 });
  bot.group.updateMatrixWorld(true);
  const at = (y) => new GFX.Vector3(0, y, 0).applyMatrix4(bat.group.matrixWorld).toArray();
  return { knob: at(0), end: at(bat.dimensions.overallLength) };
}
/**
 * The rig keeps some of its past (its feet are planted from where they were), so a pose depends a little on the ones
 * before it: lead into a swing at `lv` as the game does, from the stance through the load to clip time `t`.
 */
export function leadInto(t, lv) {
  for (let u = 0; u < t - 1e-9; u += 0.01) measureSwing(u, lv);
}
measureSwing.bat = { length: bat.dimensions.overallLength, sweet: bat.sweetSpot };
