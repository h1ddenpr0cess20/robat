/**
 * The pitching machine: two wheels, one over the other, spun by their motors in opposite senses (the top one faster,
 * for backspin), on a yoke on a tripod. A ball comes down the feed chute from the hopper and is pinched between the
 * tires and thrown. A cue light on top tells the robot what it is doing: amber when it is about to feed, green as the
 * ball goes in, off between pitches.
 */
import { MACHINE } from './cage.js';

const WHEEL = 0.2, GAP = 0.034;
/** The feed chute, from the hopper down to the wheels: its two ends. */
const CHUTE = { top: [MACHINE.x, 1.92, MACHINE.z - 0.78], bottom: [MACHINE.x, MACHINE.release + 0.02, MACHINE.z - 0.24] };

export function createMachine(GFX, scene) {
  const group = new GFX.Group();
  scene.add(group);
  const add = (geometry, material, at = [0, 0, 0], rot = [0, 0, 0], parent = group) => {
    const m = new GFX.Mesh(geometry, material);
    m.position.set(...at); m.rotation.set(...rot);
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const paint = new GFX.MeshPhysicalMaterial({ color: new GFX.Color('#d8462a'), roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  const frame = new GFX.MeshStandardMaterial({ color: new GFX.Color('#2c3036'), metalness: 0.7, roughness: 0.45 });
  const chrome = new GFX.MeshStandardMaterial({ color: new GFX.Color('#d9dde2'), metalness: 1, roughness: 0.18 });
  const tire = new GFX.MeshStandardMaterial({ color: new GFX.Color('#18191b'), roughness: 0.75 });
  const { x, z, release } = MACHINE;

  // The tripod and its post.
  const hub = [x, 0.72, z - 0.05];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6, foot = [x + Math.cos(a) * 0.55, 0, z - 0.05 + Math.sin(a) * 0.55];
    const mid = foot.map((v, k) => (v + hub[k]) / 2), d = foot.map((v, k) => v - hub[k]), len = Math.hypot(...d);
    const leg = add(new GFX.CylinderGeometry(0.022, 0.026, len, 10), frame, mid);
    leg.quaternion.setFromUnitVectors(new GFX.Vector3(0, 1, 0), new GFX.Vector3(...d).normalize());
    add(new GFX.CylinderGeometry(0.05, 0.05, 0.03, 12), tire, [foot[0], 0.015, foot[2]]);
  }
  add(new GFX.CylinderGeometry(0.035, 0.035, release - 0.72 - WHEEL, 12), frame, [x, (0.72 + release - WHEEL) / 2, z - 0.05]);

  // The yoke and the two wheels, their axles across (x): the ball goes between them along +z.
  const yoke = new GFX.Group();
  yoke.position.set(x, release, z);
  group.add(yoke);
  const wheels = [];
  for (const s of [1, -1]) {
    const wheel = new GFX.Group();
    wheel.position.set(0, s * (WHEEL + GAP / 2), 0);
    yoke.add(wheel);
    const spinner = new GFX.Group();
    wheel.add(spinner);
    const t = add(new GFX.TorusGeometry(WHEEL - 0.035, 0.038, 18, 48), tire, [0, 0, 0], [0, Math.PI / 2, 0], spinner);
    t.castShadow = true;
    add(new GFX.CylinderGeometry(WHEEL - 0.05, WHEEL - 0.05, 0.05, 40), chrome, [0, 0, 0], [0, 0, Math.PI / 2], spinner);
    // Spokes, so the spin shows.
    for (let k = 0; k < 5; k++) add(new GFX.BoxGeometry(0.06, 0.03, WHEEL * 1.6), paint, [0, 0, 0], [(k / 5) * Math.PI, 0, 0], spinner);
    // The motor beside it, and the guard over it.
    add(new GFX.CylinderGeometry(0.075, 0.075, 0.2, 24), paint, [0.16, 0, 0], [0, 0, Math.PI / 2], wheel);
    add(new GFX.CylinderGeometry(0.03, 0.03, 0.06, 12), chrome, [0.29, 0, 0], [0, 0, Math.PI / 2], wheel);
    const guard = add(new GFX.CylinderGeometry(WHEEL + 0.03, WHEEL + 0.03, 0.09, 40, 1, true, -Math.PI * 0.15, Math.PI * 1.3), paint, [0, 0, 0], [0, 0, Math.PI / 2], wheel);
    guard.rotation.x = s > 0 ? Math.PI * 0.85 : -Math.PI * 0.15;
    wheels.push({ spinner, sense: s, speed: 0 });
  }
  // The side plates of the yoke.
  for (const sx of [-1, 1]) add(new GFX.BoxGeometry(0.02, (WHEEL + GAP) * 2 + 0.2, 0.12), frame, [sx * 0.07 + (sx > 0 ? 0.0 : 0), 0, -0.02], [0, 0, 0], yoke);

  // The chute (a trough, open on top) and the hopper over it.
  const d = CHUTE.bottom.map((v, k) => v - CHUTE.top[k]), len = Math.hypot(...d);
  const trough = new GFX.Group();
  trough.position.set(...CHUTE.top.map((v, k) => v + d[k] / 2));
  trough.quaternion.setFromUnitVectors(new GFX.Vector3(0, 0, 1), new GFX.Vector3(...d).normalize());
  group.add(trough);
  add(new GFX.BoxGeometry(0.09, 0.008, len), chrome, [0, -0.04, 0], [0, 0, 0], trough);
  for (const sx of [-1, 1]) add(new GFX.BoxGeometry(0.008, 0.05, len), chrome, [sx * 0.045, -0.015, 0], [0, 0, 0], trough);
  add(new GFX.CylinderGeometry(0.2, 0.08, 0.26, 24, 1, true), paint, [CHUTE.top[0], CHUTE.top[1] + 0.12, CHUTE.top[2] - 0.08]).material.side = GFX.DoubleSide;

  // The cue light, on top of the upper guard.
  const lampMat = new GFX.MeshStandardMaterial({ color: new GFX.Color('#333333'), emissive: new GFX.Color('#000000'), emissiveIntensity: 2.5, roughness: 0.3 });
  add(new GFX.CylinderGeometry(0.035, 0.04, 0.04, 16), frame, [x, release + WHEEL * 2 + GAP + 0.06, z + 0.04]);
  add(new GFX.SphereGeometry(0.04, 20, 12), lampMat, [x, release + WHEEL * 2 + GAP + 0.1, z + 0.04]);

  const CUES = { off: '#000000', amber: '#ffb020', green: '#36ff6a', red: '#ff3030' };
  let shake = 0;
  const machine = {
    group,
    /** The cue light: 'off', 'amber', 'green' or 'red'. */
    cue(state) { lampMat.emissive.set(CUES[state] ?? CUES.off); lampMat.color.set(state === 'off' ? '#333333' : CUES[state]); },
    /** Spins the wheels up for a pitch at `speed` m/s (or down, at 0). */
    spin(speed) { for (const w of wheels) w.target = speed / (WHEEL) * (w.sense > 0 ? 1.1 : 0.9); },
    /** Where a ball is `f` of the way down the chute (0 the hopper, 1 the wheels). */
    feedAt(f) {
      const k = Math.min(1, Math.max(0, f));
      return CHUTE.top.map((v, i) => v + (CHUTE.bottom[i] - v) * k + (i === 1 ? 0.075 : 0));
    },
    /** The kick as a ball goes through the wheels. */
    launch() { shake = 1; },
    update(dt) {
      for (const w of wheels) {
        w.speed += ((w.target ?? 0) - w.speed) * (1 - Math.exp(-dt * 2.2));
        // Opposite senses, so both pull the ball forward between them.
        w.spinner.rotation.x += w.speed * dt * w.sense;
      }
      shake = Math.max(0, shake - dt * 6);
      yoke.position.y = release + Math.sin(shake * 40) * shake * 0.006;
    },
    /** How fast the wheels are turning, as a share of a 90 mph pitch's (for the whine). */
    get hum() { return Math.abs(wheels[0].speed) / (40 / WHEEL); },
  };
  machine.cue('off');
  return machine;
}
