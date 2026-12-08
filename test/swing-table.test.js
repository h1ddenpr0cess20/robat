import assert from 'node:assert/strict';
import { test } from 'node:test';
import { leadInto, measureSwing } from '../scripts/swing-measure.mjs';
import { batInClip, SWING_TABLE } from '../src/swing.js';

test('the swing table still matches the engine: the bat where the robot really holds it', () => {
  // A few samples off the table's grid as well as on it: a stale table (the engine's swing, robot or bat changed) fails
  // here; `npm run calibrate` makes it again.
  for (const [t, level] of [[0.3, 0], [0.395, 0.5], [0.41, 1], [0.44, 0.25], [0.5, -0.2], [0.6, 1.2]]) {
    // Led into from the stance, as the game and the table both pose it.
    leadInto(t, level);
    const live = measureSwing(t, level), table = batInClip(t, level);
    for (const end of ['knob', 'end']) {
      const d = Math.hypot(...live[end].map((v, i) => v - table[end][i]));
      // Within 2.5 cm: the engine plants the robot's feet by a few rounds of Newton's method from where they were, so
      // the same pose struck twice can sit a centimeter apart. (The barrel is 6.35 cm across.)
      assert.ok(d < 0.025, `t ${t}, level ${level}, ${end}: ${(d * 1000).toFixed(1)} mm off`);
    }
  }
  assert.equal(SWING_TABLE.length, measureSwing.bat.length);
  assert.equal(SWING_TABLE.sweet, measureSwing.bat.sweet);
});
