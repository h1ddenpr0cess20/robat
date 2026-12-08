/**
 * The swing level's pose: kept apart from swing.js so the calibration can pose the robot before there is a table.
 *
 * Level 0 is stood up tall, for a pitch at the letters, and 1 bent over and crouched, for one at the knees. The table
 * reaches a little past both (`LEVELS`), so the swing can be kept level through the hitting zone (swing.js) whatever the
 * pitch's height.
 */
export const LEVELS = Object.freeze({ min: -0.3, max: 1.3, count: 17 });

/** The robot's spine side-bend and knee crouch at swing level `level`. */
export function levelPose(level) {
  const l = Math.max(LEVELS.min, Math.min(LEVELS.max, level));
  if (l <= 1) return { bend: -0.25 + 1.25 * l, knee: 0.6 * Math.max(0, (l - 0.4) / 0.6) };
  return { bend: 1 + 0.6 * (l - 1), knee: 0.6 + 0.5 * (l - 1) };
}

/**
 * The adjustments, made to the rig `k` inside the robot's `after` hook: the bend and the crouch for `level`. `plant`
 * (the engine's) puts the feet back on the ground after the knees bend.
 */
export function adjust(k, level, plant) {
  const { bend, knee } = levelPose(level);
  if (bend) k.turn('spine', 0, 0, bend);
  if (knee > 0) {
    for (const S of ['L', 'R']) { k.turn(`thigh${S}`, -knee, 0, 0); k.turn(`shin${S}`, knee * 2, 0, 0); k.turn(`foot${S}`, -knee, 0, 0); }
    plant(k);
  }
}
