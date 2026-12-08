/**
 * Poses the robot through its swing at each level and writes where the bat is to src/swing-table.js. Run it again
 * (`npm run calibrate`) whenever the engine's swing, its robot or its bat changes; test/swing.test.js checks the table
 * still matches.
 *
 *     node scripts/calibrate-swing.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { leadInto, measureSwing, TABLE_SPEC } from './swing-measure.mjs';
import { LEVELS } from '../src/swing-pose.js';

const levels = [];
for (let j = 0; j < LEVELS.count; j++) {
  const level = LEVELS.min + ((LEVELS.max - LEVELS.min) * j) / (LEVELS.count - 1), row = [];
  leadInto(TABLE_SPEC.t0, level);
  for (let i = 0; i < TABLE_SPEC.n; i++) {
    const { knob, end } = measureSwing(TABLE_SPEC.t0 + i * TABLE_SPEC.dt, level);
    row.push(...knob, ...end);
  }
  levels.push(row.map((v) => Math.round(v * 10000) / 10000));
  process.stdout.write(`level ${level.toFixed(2)} done\n`);
}
const { length, sweet } = measureSwing.bat;
const out = `/**
 * Where the bat is through the robot's swing: made by scripts/calibrate-swing.mjs, so don't edit it by hand. For each
 * swing level (${LEVELS.min} … ${LEVELS.max}, ${LEVELS.count} of them: 0 tall, 1 low), from clip time t0 in steps of dt, the knob's and the end's
 * place in the robot's frame (meters): [kx, ky, kz, ex, ey, ez, …].
 */
export const SWING_TABLE = Object.freeze({
  min: ${LEVELS.min}, max: ${LEVELS.max}, t0: ${TABLE_SPEC.t0}, dt: ${TABLE_SPEC.dt}, n: ${TABLE_SPEC.n}, length: ${length}, sweet: ${sweet},
  levels: [
${levels.map((row) => `    [${row.join(',')}],`).join('\n')}
  ],
});
`;
writeFileSync(fileURLToPath(new URL('../src/swing-table.js', import.meta.url)), out);
console.log('wrote src/swing-table.js');
