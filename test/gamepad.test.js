import test from 'node:test';
import assert from 'node:assert/strict';
import { createGamepad, PAD, stickVector } from '../src/gamepad.js';

const device = (index = 0) => ({
  index, id: 'Standard pad', connected: true, mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
});
const press = (pad, index, on = true) => { pad.buttons[index].pressed = on; };

test('trigger and face buttons fire once per press, including initial controller exposure', () => {
  const pad = device();
  const ctl = createGamepad(() => [null, pad]);
  press(pad, PAD.confirm);
  assert.ok(ctl.poll().pressed(PAD.confirm));
  assert.ok(!ctl.poll().pressed(PAD.confirm));
  press(pad, PAD.confirm, false);
  ctl.poll();
  press(pad, PAD.confirm);
  pad.buttons[PAD.trigger].value = 0.51;
  const frame = ctl.poll();
  assert.ok(frame.pressed(PAD.confirm));
  assert.ok(frame.pressed(PAD.trigger));
});

test('left stick dead zone is continuous; full diagonals are normalized', () => {
  assert.deepEqual(stickVector(0.1, -0.1), [0, 0]);
  assert.ok(stickVector(0.181, 0)[0] < 0.002);
  assert.equal(stickVector(0, -1)[1], -1);
  assert.ok(Math.abs(Math.hypot(...stickVector(1, 1)) - 1) < 1e-12);
});

test('D-pad aims at normalized speed; shoulder enables fast aim', () => {
  const pad = device();
  const ctl = createGamepad(() => [pad]);
  pad.axes[0] = -1;
  press(pad, PAD.right);
  press(pad, PAD.up);
  press(pad, PAD.fast);
  const frame = ctl.poll();
  assert.ok(frame.x > 0 && frame.y < 0 && frame.fast);
  assert.ok(Math.abs(Math.hypot(frame.x, frame.y) - 1) < 1e-12);
});

test('focus changes suppress held buttons until released; disconnect resets input', () => {
  let pad = device();
  const ctl = createGamepad(() => [pad]);
  press(pad, PAD.confirm);
  assert.equal(ctl.poll(false), null);
  assert.ok(!ctl.poll().pressed(PAD.confirm));
  press(pad, PAD.confirm, false);
  ctl.poll();
  press(pad, PAD.confirm);
  assert.ok(ctl.poll().pressed(PAD.confirm));
  pad = null;
  assert.equal(ctl.poll(), null);
  pad = device();
  press(pad, PAD.confirm);
  assert.ok(ctl.poll().pressed(PAD.confirm));
});

test('uses a standard pad from sparse listings and tolerates absent or blocked API', () => {
  const pad = device(2);
  const unknown = { ...device(), mapping: '' };
  press(pad, PAD.swing);
  assert.ok(createGamepad(() => [unknown, null, pad]).poll().pressed(PAD.swing));
  assert.equal(createGamepad(() => { throw new Error('permission denied'); }).poll(), null);
  assert.equal(createGamepad(() => undefined).poll(), null);
});
