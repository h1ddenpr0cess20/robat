/**
 * The stat screen behind the far net, as cages with a hit tracker have: the last ball's exit speed, launch angle and
 * projected distance, the call, a small fan of a field with where it would have come down, and the round so far.
 */
const W = 1024, H = 512;
const deg = (r) => Math.round((r * 180) / Math.PI);

export function createScreen(GFX, parent, { w, h, at }) {
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const texture = new GFX.CanvasTexture(canvas);
  texture.colorSpace = GFX.SRGBColorSpace;
  texture.anisotropy = 8;
  const mesh = new GFX.Mesh(new GFX.PlaneGeometry(w, h), new GFX.MeshBasicMaterial({ map: texture }));
  mesh.position.set(...at);
  parent.add(mesh);

  const state = { level: 'Rookie', pitch: 0, of: 15, points: 0, streak: 1, last: null, call: '', pitchName: '', mph: null };

  const label = (text, x, y, size, color = '#a79fc4', align = 'left') => {
    g.font = `700 ${size}px system-ui, sans-serif`; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic';
    g.fillText(text, x, y);
  };
  const big = (text, x, y, size, color) => {
    g.font = `900 ${size}px ui-monospace, "SF Mono", Menlo, monospace`; g.fillStyle = color; g.textAlign = 'left';
    g.shadowColor = color; g.shadowBlur = 18; g.fillText(text, x, y); g.shadowBlur = 0;
  };

  /** The fan: home at the bottom, the fence round the top, the ball's landing spot and its path. */
  function fan(cx, cy, R, last) {
    g.save();
    g.fillStyle = '#123a1e'; g.strokeStyle = '#2f8a48'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, -Math.PI * 3 / 4, -Math.PI / 4); g.closePath(); g.fill(); g.stroke();
    // The infield dirt and the bases.
    g.fillStyle = '#5a3c22'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 0.3, -Math.PI * 3 / 4, -Math.PI / 4); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.setLineDash([4, 6]);
    for (const f of [0.5, 0.75]) { g.beginPath(); g.arc(cx, cy, R * f, -Math.PI * 3 / 4, -Math.PI / 4); g.stroke(); }
    g.setLineDash([]);
    if (last?.landing) {
      // 122 m (400 ft) to the fan's edge.
      const k = R / 122, [x, z] = last.landing;
      const px = cx + x * k, py = cy + z * k;
      g.strokeStyle = last.homeRun ? '#ffd264' : last.fair ? '#39d0ff' : '#ff6a6a'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo((cx + px) / 2, (cy + py) / 2 - 30, px, py); g.stroke();
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(px, py, 7, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  }

  function draw() {
    g.fillStyle = '#05060a'; g.fillRect(0, 0, W, H);
    // A faint LED grid.
    g.fillStyle = 'rgba(255,255,255,.025)';
    for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2);
    label('ROBAT CAGES', 28, 46, 30, '#ff3fa4');
    label(`${state.level.toUpperCase()} · PITCH ${Math.min(state.pitch, state.of)}/${state.of}`, W - 28, 46, 26, '#a79fc4', 'right');
    const L = state.last;
    const row = (name, value, unit, y, color) => { label(name, 28, y - 52, 22); big(value, 28, y, 64, color); label(unit, 28 + g.measureText(value).width + 12, y, 24, '#d8d2ee'); };
    g.font = '900 64px ui-monospace, monospace';
    row('EXIT VELO', L ? String(Math.round(L.mph)) : '--', 'MPH', 160, '#39d0ff');
    row('LAUNCH', L ? `${deg(L.launch)}°` : '--', '', 270, '#ffd264');
    row('DISTANCE', L ? String(Math.round(L.feet)) : '--', 'FT', 380, '#7cff8a');
    fan(700, 430, 250, L);
    label(state.call, 700, 470, 34, L?.homeRun ? '#ffd264' : '#f4f1ea', 'center');
    // The foot of the board: the round so far, and what the machine threw.
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(0, H - 52, W, 52);
    label(`POINTS ${state.points}`, 28, H - 16, 28, '#f4f1ea');
    label(`STREAK ×${state.streak.toFixed(1)}`, 330, H - 16, 28, '#ff3fa4');
    if (state.pitchName) label(`${state.pitchName}${state.mph ? ` ${Math.round(state.mph)} MPH` : ''}`, W - 28, H - 16, 28, '#a79fc4', 'right');
    texture.needsUpdate = true;
  }
  draw();
  return { mesh, state, set(change) { Object.assign(state, change); draw(); } };
}
