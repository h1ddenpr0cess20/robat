/**
 * Aiming and swinging. The pointer aims (where it points, on the contact plane over the plate); the arrows and WASD
 * nudge the aim; Space, Enter or a click swings. On a touch screen, dragging aims and the SWING button swings.
 */
import { AIM, CONTACT_Z } from './hit.js';
import { clamp } from './util.js';

export function createInput(GFX, ctx, actions) {
  const keys = new Set();
  const { stage } = ctx;
  const canvas = stage.renderer.domElement;
  const ray = new GFX.Raycaster(), ndc = new GFX.Vector2();

  /** Points the aim at where the pointer is, on the contact plane. */
  const aimAt = (clientX, clientY) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, stage.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    if (Math.abs(d.z) < 1e-6) return;
    const k = (CONTACT_Z - o.z) / d.z;
    if (k <= 0) return;
    const { game } = ctx;
    game.aim.x = clamp(o.x + d.x * k, ...AIM.x);
    game.aim.y = clamp(o.y + d.y * k, ...AIM.y);
  };
  const aiming = () => ctx.director.mode === 'plate' || ctx.game.phase === 'cue' || ctx.game.phase === 'pitch';

  let touchAim = null;
  canvas.addEventListener('pointermove', (e) => {
    if (ctx.ui.modalOpen || !aiming()) return;
    if (e.pointerType === 'mouse') aimAt(e.clientX, e.clientY);
    else if (touchAim) {
      // A drag moves the aim by how far the finger moves, so the finger doesn't hide it.
      const s = 1.4 / canvas.getBoundingClientRect().height;
      ctx.game.aim.x = clamp(touchAim.x + (e.clientX - touchAim.cx) * s, ...AIM.x);
      ctx.game.aim.y = clamp(touchAim.y - (e.clientY - touchAim.cy) * s, ...AIM.y);
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (ctx.ui.modalOpen) return;
    if (e.pointerType === 'mouse') { if (e.button === 0) actions.swing(); return; }
    touchAim = { x: ctx.game.aim.x, y: ctx.game.aim.y, cx: e.clientX, cy: e.clientY };
  });
  addEventListener('pointerup', () => { touchAim = null; });

  addEventListener('keydown', (e) => {
    if (e.target?.tagName === 'INPUT' && e.target.type !== 'range') return;
    const k = e.key.toLowerCase();
    const { ui } = ctx;
    if (k === 'escape') { if (ui.modalOpen) ui.close(); return; }
    if (k === 'm') { actions.mute(); return; }
    if (k === 'l') { ui.menu.toggle('locker'); return; }
    if (ui.modalOpen) return;
    if ((k === ' ' || k === 'enter') && !e.repeat) {
      e.preventDefault();
      if (e.target?.tagName === 'BUTTON') e.target.blur();
      actions.swing();
      return;
    }
    keys.add(k);
    if (k.startsWith('arrow')) e.preventDefault();
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  const has = (...ks) => ks.some((k) => keys.has(k));
  return {
    poll(dt) {
      if (ctx.ui.modalOpen) return;
      const a = ctx.game.aim, v = (keys.has('shift') ? 1.6 : 0.7) * dt;
      if (has('arrowleft', 'a')) a.x = clamp(a.x - v, ...AIM.x);
      if (has('arrowright', 'd')) a.x = clamp(a.x + v, ...AIM.x);
      if (has('arrowup', 'w')) a.y = clamp(a.y + v, ...AIM.y);
      if (has('arrowdown', 's')) a.y = clamp(a.y - v, ...AIM.y);
    },
  };
}
