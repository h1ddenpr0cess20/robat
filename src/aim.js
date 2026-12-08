/**
 * The aim, drawn in the cage: a ring on the contact plane where the robot's sweet spot will meet the ball, and the
 * strike zone's outline round it (if the settings show it).
 */
import { CONTACT_Z, PLATE_HALF, ZONE } from './hit.js';

export function createAim(GFX, scene) {
  const ringMat = new GFX.MeshBasicMaterial({ color: new GFX.Color('#39d0ff'), transparent: true, opacity: 0.85, depthWrite: false });
  const ring = new GFX.Mesh(new GFX.TorusGeometry(0.075, 0.004, 8, 48), ringMat);
  const dot = new GFX.Mesh(new GFX.CircleGeometry(0.008, 16), ringMat);
  const group = new GFX.Group();
  group.add(ring, dot);
  group.position.z = CONTACT_Z;
  group.renderOrder = 5;
  scene.add(group);

  const zoneMat = new GFX.LineBasicMaterial({ color: new GFX.Color('#f4f1ea'), transparent: true, opacity: 0.28 });
  const x0 = -PLATE_HALF, x1 = PLATE_HALF, y0 = ZONE.bottom, y1 = ZONE.top, z = CONTACT_Z;
  const pts = [];
  const seg = (a, b) => pts.push(...a, ...b);
  seg([x0, y0, z], [x1, y0, z]); seg([x1, y0, z], [x1, y1, z]); seg([x1, y1, z], [x0, y1, z]); seg([x0, y1, z], [x0, y0, z]);
  // The zone in nine, faintly.
  for (const f of [1 / 3, 2 / 3]) { seg([x0 + (x1 - x0) * f, y0, z], [x0 + (x1 - x0) * f, y1, z]); seg([x0, y0 + (y1 - y0) * f, z], [x1, y0 + (y1 - y0) * f, z]); }
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.BufferAttribute(new Float32Array(pts), 3));
  const zone = new GFX.LineSegments(g, zoneMat);
  scene.add(zone);

  return {
    group, zone,
    set(aim) { group.position.x = aim.x; group.position.y = aim.y; },
    show(on) { group.visible = on; },
    showZone(on) { zone.visible = on; },
    /** A flash of color on the ring (a hit, a miss), fading back to cyan. */
    flash(color) { ringMat.color.set(color); clearTimeout(this.t); this.t = setTimeout(() => ringMat.color.set('#39d0ff'), 500); },
  };
}
