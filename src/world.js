/**
 * The batting cage: a netted tunnel on steel poles, turf underfoot, a rubber mat and the plate at the hitting end, the
 * L-screen and the machine at the other, three target pads hung on the far net and the stat screen on its posts behind
 * it. Two more cages run alongside, and round them the lot at night: the floodlights, the fence and the kiosk.
 *
 * Laid out as cage.js has it: meters, the plate's back point at the origin, the machine down −z.
 */
import { turfTexture, TILE } from 'madness-engine/textures/ground';
import { CAGE, L_SCREEN, TARGETS } from './cage.js';

const W = CAGE.x1 - CAGE.x0, LEN = CAGE.back - CAGE.front, MIDZ = (CAGE.back + CAGE.front) / 2;
/** The cages alongside, by their offset across: a walkway between, wide enough for the stat screen. */
const GAP = 2.6;
export const NEIGHBORS = Object.freeze([-W - GAP, W + GAP]);
const NET_TILE = 0.36;

const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** Knotted nylon netting, a diamond mesh, on a transparent ground: one tile, `NET_TILE` meters across. */
function netTexture(GFX) {
  const c = canvas(256), g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(28, 34, 30, 0.95)';
  g.lineWidth = 3.2;
  const n = 8, s = 256 / n;
  for (let i = -n; i <= 2 * n; i++) {
    g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s + 256, 256); g.stroke();
    g.beginPath(); g.moveTo(i * s, 256); g.lineTo(i * s + 256, 0); g.stroke();
  }
  // The knots where the twines cross.
  g.fillStyle = 'rgba(20, 24, 22, 1)';
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { g.beginPath(); g.arc(i * s, j * s, 3.4, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(i * s + s / 2, j * s + s / 2, 3.4, 0, Math.PI * 2); g.fill(); }
  const t = new GFX.CanvasTexture(c);
  t.wrapS = t.wrapT = GFX.RepeatWrapping;
  t.colorSpace = GFX.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A flat panel, `w` × `h`, in `seg`-sized squares, its texture coordinates in net tiles. */
function panelGeometry(GFX, w, h, seg = 0.3) {
  const g = new GFX.PlaneGeometry(w, h, Math.max(1, Math.round(w / seg)), Math.max(1, Math.round(h / seg)));
  const uv = g.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / NET_TILE, (uv.getY(i) * h) / NET_TILE);
  uv.needsUpdate = true;
  return g;
}

/**
 * One net, hung on the frame: it bulges out where a ball hits it and swings back, a damped ripple. `rot` turns the
 * panel (made facing +z) so its face looks into the cage.
 */
function createNet(GFX, material, { w, h, at, rot, live = true }) {
  const geometry = panelGeometry(GFX, w, h, live ? 0.25 : 2);
  const mesh = new GFX.Mesh(geometry, material);
  mesh.position.set(...at);
  mesh.rotation.set(...rot);
  mesh.renderOrder = 2;
  const pos = geometry.getAttribute('position'), base = Float32Array.from(pos.array);
  const hits = [];
  return {
    mesh,
    /** A ball into it at world point `p`, at `speed` m/s. */
    bulge(p, speed) {
      if (!live) return;
      mesh.updateMatrixWorld(true);
      const local = new GFX.Vector3(...p).applyMatrix4(new GFX.Matrix4().copy(mesh.matrixWorld).invert());
      hits.push({ x: local.x, y: local.y, amp: Math.min(0.5, 0.012 * speed), t: 0 });
      if (hits.length > 4) hits.shift();
    },
    update(dt) {
      if (!hits.length) return;
      for (const b of hits) b.t += dt;
      while (hits.length && hits[0].t > 2.2) hits.shift();
      const a = pos.array;
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3], y = base[i * 3 + 1];
        let z = 0;
        for (const b of hits) {
          const d2 = (x - b.x) ** 2 + (y - b.y) ** 2, spread = 0.35 + b.t * 0.5;
          // Out (−z, away from the cage), then back and through a little, dying away.
          z -= b.amp * Math.exp(-d2 / (spread * spread)) * Math.exp(-b.t * 2.6) * Math.cos(b.t * 9);
        }
        a[i * 3 + 2] = base[i * 3 + 2] + z;
      }
      pos.needsUpdate = true;
      if (!hits.length) { a.set(base); pos.needsUpdate = true; }
    },
  };
}

/** Home plate: a five-sided slab of white rubber, its back point at the origin, its front edge at z = −0.43. */
function plateGeometry(GFX) {
  const s = new GFX.Shape();
  // In the shape's plane: x across, y toward the machine.
  s.moveTo(0, 0); s.lineTo(0.2159, 0.2159); s.lineTo(0.2159, 0.4318); s.lineTo(-0.2159, 0.4318); s.lineTo(-0.2159, 0.2159); s.lineTo(0, 0);
  const g = new GFX.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 });
  // The shape's y toward the machine (−z), its thickness up.
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A sign's face, painted: words in neon on a dark board. */
function signTexture(GFX, lines, { w = 1024, h = 256, colors = ['#ff3fa4', '#39d0ff'] } = {}) {
  const c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = '#0b0a14'; g.fillRect(0, 0, w, h);
  lines.forEach((text, i) => {
    const size = i === 0 ? h * 0.5 : h * 0.2;
    g.font = `italic 900 ${size}px system-ui, sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = colors[i % colors.length]; g.shadowBlur = size * 0.35;
    g.fillStyle = '#fff';
    g.fillText(text, w / 2, i === 0 ? h * 0.42 : h * 0.82);
    g.shadowBlur = 0;
  });
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  return t;
}

/** A target pad: rings of color, its points in the middle. */
function padTexture(GFX, points, color) {
  const c = canvas(256), g = c.getContext('2d');
  const rings = [color, '#f4f1ea', color, '#f4f1ea', '#0b0a14'];
  rings.forEach((col, i) => { g.fillStyle = col; g.beginPath(); g.arc(128, 128, 128 - i * 22, 0, Math.PI * 2); g.fill(); });
  g.fillStyle = color; g.font = '900 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(String(points), 128, 132);
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  return t;
}

export function createCage(GFX, scene) {
  const group = new GFX.Group();
  scene.add(group);
  const add = (geometry, material, { at = [0, 0, 0], rot = [0, 0, 0], shadow = true, receive = true, parent = group } = {}) => {
    const m = new GFX.Mesh(geometry, material);
    m.position.set(...at); m.rotation.set(...rot);
    m.castShadow = shadow; m.receiveShadow = receive;
    parent.add(m);
    return m;
  };

  // ——— materials
  const steel = new GFX.MeshStandardMaterial({ color: new GFX.Color('#a3a9b0'), metalness: 0.9, roughness: 0.38 });
  const darkSteel = new GFX.MeshStandardMaterial({ color: new GFX.Color('#3a3f46'), metalness: 0.7, roughness: 0.5 });
  const netMap = netTexture(GFX);
  const netMat = new GFX.MeshStandardMaterial({ map: netMap, transparent: true, depthWrite: false, side: GFX.DoubleSide, roughness: 0.95, metalness: 0 });
  const turf = turfTexture(GFX, { size: 1024, health: 0.95, length: 0.15, clover: 0, seed: 4 });
  for (const t of [turf.map, turf.bump]) if (t) { t.wrapS = t.wrapT = GFX.RepeatWrapping; }
  const turfMat = new GFX.MeshStandardMaterial({ color: new GFX.Color(turf.map ? '#c8e0b0' : '#3f7a3a'), map: turf.map, bumpMap: turf.bump, bumpScale: 0.6, roughness: 0.92 });
  const rubber = new GFX.MeshStandardMaterial({ color: new GFX.Color('#26292d'), roughness: 0.85 });
  const chalk = new GFX.MeshStandardMaterial({ color: new GFX.Color('#e9e6dc'), roughness: 0.9 });
  const asphalt = new GFX.MeshStandardMaterial({ color: new GFX.Color('#1b1c20'), roughness: 0.95 });
  const pad = new GFX.MeshStandardMaterial({ color: new GFX.Color('#1d3f8f'), roughness: 0.7 });

  /** A floor rectangle, x0..x1 by z0..z1 at height y, its texture in `tile`-meter repeats. */
  const floor = (x0, x1, z0, z1, y, material, tile = 1) => {
    const g = new GFX.PlaneGeometry(x1 - x0, z1 - z0);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * (x1 - x0)) / tile, (uv.getY(i) * (z1 - z0)) / tile);
    return add(g, material, { at: [(x0 + x1) / 2, y, (z0 + z1) / 2], rot: [-Math.PI / 2, 0, 0], shadow: false });
  };

  // ——— the lot
  floor(-60, 60, -70, 40, -0.005, asphalt, 4);
  // The concrete pad the cages stand on.
  floor(CAGE.x0 + NEIGHBORS[0] - 6.5, CAGE.x1 + NEIGHBORS[1] + 6.5, CAGE.front - 2.5, CAGE.back + 2.5, -0.002, new GFX.MeshStandardMaterial({ color: new GFX.Color('#4a4b50'), roughness: 0.9 }), 2);

  /** One cage's frame, nets and turf, offset `dx` across. Ours (`live`) has nets that give. */
  const nets = {};
  const frame = (dx, live) => {
    floor(CAGE.x0 + dx, CAGE.x1 + dx, CAGE.front, CAGE.back, 0, turfMat, TILE.turf);
    const bays = 6, pole = new GFX.CylinderGeometry(0.045, 0.045, CAGE.height + 0.15, 12);
    for (let i = 0; i <= bays; i++) {
      const z = CAGE.back - (LEN * i) / bays;
      for (const x of [CAGE.x0, CAGE.x1]) add(pole, steel, { at: [x + dx, (CAGE.height + 0.15) / 2, z] });
      add(new GFX.CylinderGeometry(0.03, 0.03, W, 10), steel, { at: [dx, CAGE.height + 0.05, z], rot: [0, 0, Math.PI / 2] });
    }
    for (const x of [CAGE.x0, CAGE.x1]) add(new GFX.CylinderGeometry(0.03, 0.03, LEN, 10), steel, { at: [x + dx, CAGE.height + 0.05, MIDZ], rot: [Math.PI / 2, 0, 0] });
    const H = CAGE.height, mk = (name, o) => { const n = createNet(GFX, netMat, { ...o, live }); group.add(n.mesh); if (live) nets[name] = n; };
    mk('left', { w: LEN, h: H, at: [CAGE.x0 + dx, H / 2, MIDZ], rot: [0, Math.PI / 2, 0] });
    mk('right', { w: LEN, h: H, at: [CAGE.x1 + dx, H / 2, MIDZ], rot: [0, -Math.PI / 2, 0] });
    mk('top', { w: W, h: LEN, at: [dx, H, MIDZ], rot: [Math.PI / 2, 0, 0] });
    mk('front', { w: W, h: H, at: [dx, H / 2, CAGE.front], rot: [0, 0, 0] });
    mk('back', { w: W, h: H, at: [dx, H / 2, CAGE.back], rot: [0, Math.PI, 0] });
  };
  frame(0, true);
  for (const dx of NEIGHBORS) frame(dx, false);

  // ——— the hitting end: the mat, the boxes' chalk and the plate
  floor(-2.0, 2.0, -1.6, 1.4, 0.004, rubber, 1);
  const line = (x0, x1, z0, z1) => floor(x0, x1, z0, z1, 0.007, chalk);
  for (const [bx0, bx1] of [[-1.37, -0.46], [0.46, 1.37]]) {
    const z0 = -1.13, z1 = 0.7, t = 0.05;
    line(bx0, bx1, z0, z0 + t); line(bx0, bx1, z1 - t, z1); line(bx0, bx0 + t, z0, z1); line(bx1 - t, bx1, z0, z1);
  }
  add(plateGeometry(GFX), new GFX.MeshStandardMaterial({ color: new GFX.Color('#f2f0ea'), roughness: 0.6 }), { at: [0, 0.008, 0] });

  // ——— the L-screen: a padded steel frame with net in it, the machine's corner cut out
  const lscreen = new GFX.Group();
  group.add(lscreen);
  for (const [x0, x1, y0, y1] of L_SCREEN.parts) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0, h = y1 - y0;
    const n = createNet(GFX, netMat, { w, h, at: [cx, cy, L_SCREEN.z], rot: [0, 0, 0], live: false });
    lscreen.add(n.mesh);
    const tube = (len, at, rot) => add(new GFX.CylinderGeometry(0.025, 0.025, len, 10), darkSteel, { at, rot, parent: lscreen });
    tube(h, [x0, cy, L_SCREEN.z], [0, 0, 0]); tube(h, [x1, cy, L_SCREEN.z], [0, 0, 0]);
    tube(w, [cx, y1, L_SCREEN.z], [0, 0, Math.PI / 2]);
    // The padding along its top, where it is hit most.
    add(new GFX.BoxGeometry(w + 0.08, 0.12, 0.1), pad, { at: [cx, y1 + 0.02, L_SCREEN.z], parent: lscreen });
  }
  add(new GFX.BoxGeometry(2.2, 0.06, 0.5), darkSteel, { at: [0, 0.03, L_SCREEN.z] });

  // ——— the target pads, on the far net
  const pads = {};
  const colors = { left: '#39d0ff', center: '#ffd264', right: '#ff3fa4' };
  for (const tg of TARGETS) {
    const map = typeof document === 'undefined' ? null : padTexture(GFX, tg.points, colors[tg.name]);
    const mat = new GFX.MeshStandardMaterial({ map, color: new GFX.Color(map ? '#ffffff' : colors[tg.name]), roughness: 0.6, emissive: new GFX.Color(colors[tg.name]), emissiveIntensity: 0.15 });
    const holder = new GFX.Group();
    holder.position.set(tg.x, tg.y + tg.r, CAGE.front + 0.04);
    const disc = add(new GFX.CircleGeometry(tg.r, 48), mat, { at: [0, -tg.r, 0], parent: holder, shadow: false });
    disc.renderOrder = 3;
    group.add(holder);
    pads[tg.name] = { holder, mat, swing: 0, glow: 0 };
  }

  // ——— the stat screen, on its post in the walkway right of the cage, turned to the batter (screen.js paints its
  // face). Turned, it spans 2.1 m across: it stands clear of both nets.
  const SCREEN = { w: 2.3, h: 1.15, at: [CAGE.x1 + GAP / 2, 2.05, -3.6], yaw: -0.42 };
  const mount = new GFX.Group();
  mount.position.set(...SCREEN.at); mount.rotation.y = SCREEN.yaw;
  group.add(mount);
  SCREEN.parent = mount;
  add(new GFX.BoxGeometry(SCREEN.w + 0.12, SCREEN.h + 0.12, 0.1), new GFX.MeshStandardMaterial({ color: new GFX.Color('#101015'), roughness: 0.5 }), { at: [0, 0, -0.06], parent: mount });
  add(new GFX.BoxGeometry(0.1, SCREEN.at[1], 0.1), darkSteel, { at: [SCREEN.at[0], SCREEN.at[1] / 2, SCREEN.at[2] - 0.1] });

  // ——— lamps along the top of each cage
  const lampMat = new GFX.MeshStandardMaterial({ color: new GFX.Color('#fffaf0'), emissive: new GFX.Color('#fff6e0'), emissiveIntensity: 2.2 });
  for (const dx of [0, ...NEIGHBORS]) {
    for (let i = 0; i < 4; i++) {
      const z = CAGE.back - 2.5 - i * 5.6;
      add(new GFX.BoxGeometry(0.5, 0.06, 1.2), darkSteel, { at: [dx, CAGE.height + 0.2, z], shadow: false });
      add(new GFX.BoxGeometry(0.42, 0.02, 1.1), lampMat, { at: [dx, CAGE.height + 0.165, z], shadow: false });
    }
  }

  // ——— the lot round it: floodlight poles, a fence, the kiosk and its sign
  const poleMat = new GFX.MeshStandardMaterial({ color: new GFX.Color('#5a5e66'), metalness: 0.6, roughness: 0.5 });
  for (const [x, z] of [[-13, 6], [13, 6], [-13, -24], [13, -24]]) {
    add(new GFX.CylinderGeometry(0.14, 0.2, 14, 12), poleMat, { at: [x, 7, z] });
    const head = new GFX.Group(); head.position.set(x, 14, z); head.lookAt(0, 0, -8); group.add(head);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) add(new GFX.BoxGeometry(0.55, 0.55, 0.18), lampMat, { at: [(i - 1) * 0.62, (j - 0.5) * 0.62, 0.1], parent: head, shadow: false });
  }
  const fence = new GFX.MeshStandardMaterial({ map: netMap, transparent: true, depthWrite: false, side: GFX.DoubleSide, color: new GFX.Color('#c8ccd2'), metalness: 0.5, roughness: 0.5 });
  for (const [cx, cz, w, ry] of [[0, -34, 50, 0], [-25, -4, 60, Math.PI / 2], [25, -4, 60, -Math.PI / 2]]) {
    const g = panelGeometry(GFX, w, 2.4, 4);
    add(g, fence, { at: [cx, 1.2, cz], rot: [0, ry, 0], shadow: false });
  }
  if (typeof document !== 'undefined') {
    const kiosk = new GFX.Group(); kiosk.position.set(CAGE.x0 + NEIGHBORS[0] - 2.6, 0, -5); kiosk.rotation.y = Math.PI / 2; group.add(kiosk);
    add(new GFX.BoxGeometry(6, 3.2, 3.6), new GFX.MeshStandardMaterial({ color: new GFX.Color('#2b2440'), roughness: 0.8 }), { at: [0, 1.6, 0], parent: kiosk });
    add(new GFX.BoxGeometry(2.2, 1.3, 0.05), new GFX.MeshStandardMaterial({ color: new GFX.Color('#ffd27a'), emissive: new GFX.Color('#ffb84a'), emissiveIntensity: 0.9 }), { at: [0, 1.5, 1.81], parent: kiosk, shadow: false });
    const sign = new GFX.MeshBasicMaterial({ map: signTexture(GFX, ['ROBAT', 'BATTING CAGES · OPEN LATE']) });
    add(new GFX.PlaneGeometry(5.6, 1.4), sign, { at: [0, 3.95, 1.82], parent: kiosk, shadow: false });
  }

  const cage = {
    group, nets, pads, SCREEN, lscreen,
    /** The ball into the cage's nets or pads: they move. */
    struck(event) {
      if (event.what === 'net' || event.what === 'target') nets[event.side]?.bulge(event.at, event.speed);
      if (event.what === 'target') { const p = pads[event.target]; if (p) { p.swing = Math.min(0.6, event.speed * 0.04); p.glow = 1; } }
    },
    update(dt, time) {
      for (const n of Object.values(nets)) n.update(dt);
      for (const p of Object.values(pads)) {
        if (p.swing > 0.001) { p.swing *= Math.exp(-dt * 1.4); p.holder.rotation.x = -p.swing * Math.cos(time * 7); }
        p.glow = Math.max(0, p.glow - dt * 0.8);
        p.mat.emissiveIntensity = 0.15 + p.glow * 1.6;
      }
    },
  };
  return cage;
}
