/** W3C standard gamepad layout (Xbox labels; PlayStation equivalents in Help). */
export const PAD = Object.freeze({
  confirm: 0, back: 1, swing: 2, locker: 3, fast: 4, trigger: 7,
  menu: 9, up: 12, down: 13, left: 14, right: 15,
});
const DEADZONE = 0.18;

/** Radial dead zone, rescaled so the stick starts moving smoothly and diagonals aren't faster. */
export function stickVector(x = 0, y = 0) {
  x = Number.isFinite(x) ? x : 0;
  y = Number.isFinite(y) ? y : 0;
  const length = Math.hypot(x, y);
  if (length <= DEADZONE) return [0, 0];
  const strength = (Math.min(1, length) - DEADZONE) / (1 - DEADZONE);
  return [x / length * strength, y / length * strength];
}

export function createGamepad(read = () => globalThis.navigator?.getGamepads?.()) {
  let active = null;
  let blocked = 0;
  let previous = 0;

  return {
    poll(enabled = true) {
      let devices;
      try { devices = read(); } catch { /* Gamepad access can be blocked in embeds. */ }
      const pads = Array.from(devices ?? []).filter((p) => p?.connected && p.mapping === 'standard');
      const pad = pads.find((p) => p.index === active?.index && p.id === active?.id)
        ?? pads.find((p) => p.buttons.some((b) => b.pressed || b.value >= 0.5) || Math.hypot(...p.axes.slice(0, 2)) > DEADZONE)
        ?? pads[0];
      if (!pad) {
        active = null;
        blocked = previous = 0;
        return null;
      }
      if (active?.index !== pad.index || active?.id !== pad.id) {
        active = { index: pad.index, id: pad.id };
        blocked = previous = 0;
      }
      const mask = pad.buttons.reduce((bits, b, i) =>
        i <= PAD.right && (b.pressed || b.value >= 0.5) ? bits | (1 << i) : bits, 0);
      if (!enabled) {
        blocked = mask;
        previous = mask;
        return null;
      }
      blocked &= mask; // A button held while out of focus must be released before firing again.
      const edges = mask & ~previous & ~blocked;
      previous = mask;
      const held = (i) => Boolean(mask & (1 << i));
      const pressed = (i) => Boolean(edges & (1 << i));
      const dx = +held(PAD.right) - +held(PAD.left);
      const dy = +held(PAD.down) - +held(PAD.up);
      let [x, y] = stickVector(pad.axes[0], pad.axes[1]);
      if (dx || dy) [x, y] = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
      return { x, y, fast: held(PAD.fast), pressed };
    },
  };
}
