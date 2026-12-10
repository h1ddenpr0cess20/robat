/**
 * Everything on screen that isn't the cage: the scoreboard, the calls, the swing button, the round's end, and the menu
 * (the machine's settings, the locker, your numbers, the settings). The locker's ball page is where the ball's colors
 * and stitching are set.
 */
import { BASEBALL_PALETTES } from 'madness-engine/props/baseball';
import { el } from './dom.js';
import { LEVEL_ORDER, LEVELS } from './pitches.js';
import { describe, LOCKER, levelOpen, progressOf, STATS, unlocked } from './progress.js';
import { MEDALS, ROUND } from './scoring.js';

const MEDAL_ICON = { gold: '🥇', silver: '🥈', bronze: '🥉' };

export function createUI(root, { save, handlers: h }) {
  const S = () => save.data;

  // ——— the scoreboard
  const sb = { points: el('b', {}, '0'), pitch: el('span', {}, `0/${ROUND}`), streak: el('span', { class: 'streak' }, '×1.0'), level: el('span', { class: 'lvl' }, '') };
  const pips = el('div', { class: 'pips' });
  const scoreboard = el('div', { class: 'scoreboard' },
    el('div', { class: 'sbrow' }, sb.level, el('span', { class: 'sbpts' }, sb.points, el('small', {}, ' pts')), sb.streak),
    pips, el('div', { class: 'status' }, 'Pitch ', sb.pitch));

  // ——— the top bar
  const badge = el('span', { class: 'badge', hidden: true });
  const muteBtn = el('button', { class: 'icon', title: 'Sound (M)', onClick: () => h.onToggle('muted') }, '♪');
  const topbar = el('div', { class: 'topbar' },
    el('button', { class: 'pill', onClick: () => menu.toggle('play') }, 'Machine'),
    el('button', { class: 'pill', onClick: () => menu.toggle('locker') }, 'Locker', badge),
    el('button', { class: 'icon', title: 'Menu', onClick: () => menu.toggle('stats') }, '☰'),
    muteBtn);

  // ——— the swing button and the hint
  const swingKey = el('kbd', {}, 'Space');
  const swingBtn = el('button', { class: 'swing', onPointerdown: (e) => { e.preventDefault(); e.stopPropagation(); h.onSwing(); } }, 'SWING', swingKey);
  const hint = el('div', { class: 'hint' }, 'Move the mouse to aim · Space or click to swing');
  const startKey = el('kbd', { hidden: true }, 'A / ✕');
  const startBtn = el('button', { class: 'pill go start', onClick: () => h.onNewRound() }, 'Start round ', startKey);
  const controls = el('div', { class: 'controls' }, hint, startBtn, swingBtn);

  const banner = el('div', { class: 'banner' });
  const sub = el('div', { class: 'subbanner' });
  const toasts = el('div', { class: 'toasts' });
  const pitchTag = el('div', { class: 'pitchtag' });

  // ——— the round's end
  const modal = el('div', { class: 'modal', hidden: true });

  // ——— the menu
  const menuEl = el('div', { class: 'menu', hidden: true });
  const tabs = { play: 'Machine', locker: 'Locker', stats: 'Numbers', settings: 'Settings', help: 'Help' };
  const menu = { tab: null, lockerPage: 'ball' };
  /**
   * The locker's custom colors and stitching, as picked but not yet applied: remaking the ball (or the grip, or the
   * glow) on every step of a color picker's drag would stall the game, so a change waits for Apply. By slot: 'ball',
   * 'grip', 'accent'. Closing the menu drops what was not applied.
   */
  const pending = {};
  menu.open = (tab) => { menu.tab = tab; menuEl.hidden = false; render(); h.onPanel?.(tab, menu.lockerPage); };
  menu.close = () => { menu.tab = null; menuEl.hidden = true; for (const k in pending) delete pending[k]; h.onPanel?.(null); };
  menu.toggle = (tab) => (menu.tab === tab ? menu.close() : menu.open(tab));
  menu.refresh = () => { if (menu.tab) render(); };

  function render() {
    menuEl.replaceChildren(
      el('div', { class: 'phead' },
        el('div', { class: 'tabs' }, ...Object.entries(tabs).map(([k, name]) => el('button', { class: `tab${menu.tab === k ? ' on' : ''}`, onClick: () => menu.open(k) }, name))),
        el('button', { class: 'icon', onClick: menu.close, title: 'Close (Esc)' }, '✕')),
      el('div', { class: 'menu-body scroll' }, pane()));
  }

  function pane() {
    switch (menu.tab) {
      case 'play': return playPane();
      case 'locker': return lockerPane();
      case 'stats': return statsPane();
      case 'settings': return settingsPane();
      default: return helpPane();
    }
  }

  function playPane() {
    const d = S();
    return el('div', { class: 'pane' },
      el('h3', {}, 'The machine'),
      el('p', {}, `A round is ${ROUND} pitches. A medal at one setting opens the next.`),
      el('div', { class: 'levels' }, ...LEVEL_ORDER.map((id) => {
        const L = LEVELS[id], open = levelOpen(d.medals, id), medal = d.medals[id];
        const kinds = Object.keys(L.mix).map((k) => k[0].toUpperCase() + k.slice(1)).join(', ');
        return el('button', { class: `card lvlcard${d.level === id ? ' on' : ''}${open ? '' : ' locked'}`, disabled: !open, onClick: () => { h.onLevel(id); render(); } },
          el('span', { class: 'nm' }, L.name, medal ? ` ${MEDAL_ICON[medal]}` : ''),
          el('span', { class: 'rq' }, `Up to ${L.top} mph · ${kinds}`),
          el('span', { class: 'rq' }, `🥉 ${MEDALS[id].bronze} · 🥈 ${MEDALS[id].silver} · 🥇 ${MEDALS[id].gold}`),
          el('span', { class: 'rq' }, open ? `Best ${d.best[id] ?? 0}` : `A medal at ${LEVELS[LEVEL_ORDER[LEVEL_ORDER.indexOf(id) - 1]].name} opens it`));
      })),
      el('div', { class: 'row' }, el('span', {}, 'Start over at this setting'), el('button', { class: 'pill go', onClick: () => { menu.close(); h.onNewRound(); } }, 'New round')));
  }

  // ——— the locker
  function lockerPane() {
    const pages = { ball: 'Ball', bat: 'Bat', robot: 'Robot' };
    const nav = el('div', { class: 'seg lkseg' }, ...Object.entries(pages).map(([k, n]) => el('button', { class: menu.lockerPage === k ? 'on' : '', onClick: () => { menu.lockerPage = k; render(); h.onPanel?.('locker', k); } }, n)));
    const body = menu.lockerPage === 'ball' ? ballPage() : menu.lockerPage === 'bat' ? batPage() : robotPage();
    return el('div', { class: 'pane' }, nav, body);
  }

  const card = (slot, item, on, swatch, onPick) => {
    const open = unlocked(S().stats, item), fresh = open && item.req.value && !S().seen.includes(`${slot}:${item.id}`);
    const p = progressOf(S().stats, item);
    return el('button', { class: `card${on ? ' on' : ''}${open ? '' : ' locked'}${fresh ? ' new' : ''}`, disabled: !open, onClick: onPick },
      swatch, el('span', { class: 'nm' }, item.name),
      open ? null : el('span', { class: 'rq' }, describe(item.req), el('i', { class: 'bar thin' }, el('i', { style: `width:${Math.round(p.fraction * 100)}%` }))));
  };
  const dots = (colors) => el('span', { class: 'dots' }, ...colors.filter(Boolean).map((c) => el('i', { style: `background:${c}` })));
  const color = (label, value, onInput) => el('label', { class: 'pick' }, el('input', { type: 'color', value, onInput: (e) => onInput(e.target.value) }), label);
  /** Undo and Apply for a pending change: `dirty()` says whether there is one; returns { bar, sync() } (sync after a change). */
  const applyBar = (dirty, onUndo, onApply) => {
    const undo = el('button', { class: 'pill', onClick: onUndo }, 'Undo');
    const apply = el('button', { class: 'pill go', onClick: onApply }, 'Apply');
    const note = el('small', {}, 'Not applied yet');
    const sync = () => { const d = dirty(); undo.disabled = apply.disabled = !d; note.hidden = !d; };
    sync();
    return { bar: el('div', { class: 'apply' }, note, undo, apply), sync };
  };
  /** One staged color for loadout slot `slot` (the grip, the glow): picked freely, put on with Apply. */
  const stagedColor = (slot, label) => {
    const now = () => S().loadout[slot];
    const value = pending[slot] ?? now();
    const { bar, sync } = applyBar(() => slot in pending && pending[slot] !== now(),
      () => { delete pending[slot]; render(); },
      () => { const v = pending[slot]; delete pending[slot]; h.onPick(slot, v); render(); });
    return el('div', { class: 'custom' }, color(label, value, (v) => { pending[slot] = v; sync(); }), bar);
  };

  const BALL_KEYS = ['leather', 'cover2', 'stitches', 'stitches2', 'ink', 'pattern', 'style', 'count'];
  function ballPage() {
    const b = S().loadout.ball;
    const pal = (id) => BASEBALL_PALETTES[id];
    const grid = el('div', { class: 'grid pal' }, ...LOCKER.ball.map((item) => card('ball', item, !b.custom && b.palette === item.id,
      dots([pal(item.id).leather, pal(item.id).cover2, pal(item.id).stitches, pal(item.id).stitches2]),
      () => { delete pending.ball; h.onBall({ palette: item.id, custom: false, ...fromPalette(item.id) }); render(); })));
    // Your own: everything below is picked into the pending ball, and goes on the real one with Apply.
    const d = pending.ball ?? Object.fromEntries(BALL_KEYS.map((k) => [k, b[k]]));
    const { bar, sync } = applyBar(() => BALL_KEYS.some((k) => d[k] !== b[k]),
      () => { delete pending.ball; render(); },
      () => { delete pending.ball; h.onBall({ ...d, custom: true }); render(); });
    const stage = (change) => { Object.assign(d, change); pending.ball = d; sync(); };
    const seg = (key, options) => el('div', { class: 'seg' }, ...options.map(([v, n]) => el('button', { class: d[key] === v ? 'on' : '', onClick: () => { stage({ [key]: v }); render(); } }, n)));
    const count = el('output', {}, String(d.count));
    // The second cover follows the leather while they match.
    const cover2 = color('Second cover', d.cover2, (v) => stage({ cover2: v }));
    const leather = color('Leather', d.leather, (v) => {
      if (d.cover2 === d.leather) { cover2.querySelector('input').value = v; stage({ leather: v, cover2: v }); } else stage({ leather: v });
    });
    return el('div', {},
      el('h3', {}, 'Presets'), grid,
      el('h3', {}, 'Your own ', b.custom ? el('span', { class: 'tagon' }, 'in use') : null),
      el('div', { class: 'custom' },
        leather, cover2,
        color('Thread', d.stitches, (v) => stage({ stitches: v })),
        color('Second thread', d.stitches2, (v) => stage({ stitches2: v })),
        color('Ink', d.ink, (v) => stage({ ink: v }))),
      el('div', { class: 'row' }, el('span', {}, 'Threads', el('small', {}, 'One color, one a side, or taking turns')), seg('pattern', [['solid', 'One'], ['split', 'Split'], ['alternate', 'Alternate']])),
      el('div', { class: 'row' }, el('span', {}, 'Seam', el('small', {}, 'Raised (pro) or flat (college)')), seg('style', [['raised', 'Raised'], ['flat', 'Flat']])),
      el('div', { class: 'row' }, el('span', {}, 'Stitches ', count, el('small', {}, 'Double stitches round the seam (108 is regulation)')),
        el('input', { type: 'range', min: 40, max: 160, step: 2, value: d.count, onInput: (e) => { count.textContent = e.target.value; stage({ count: +e.target.value }); } })),
      bar);
  }
  const fromPalette = (id) => {
    const p = BASEBALL_PALETTES[id];
    return { leather: p.leather, cover2: p.cover2 ?? p.leather, stitches: p.stitches, stitches2: p.stitches2 ?? p.stitches, ink: p.ink, pattern: p.pattern, style: p.style, count: 108 };
  };

  function batPage() {
    const lo = S().loadout;
    return el('div', {},
      el('h3', {}, 'Wood'),
      el('div', { class: 'grid' }, ...LOCKER.wood.map((item) => card('wood', item, lo.wood === item.id, null, () => { h.onPick('wood', item.id); render(); }))),
      el('h3', {}, 'Stain'),
      el('div', { class: 'grid' }, ...LOCKER.stain.map((item) => card('stain', item, lo.stain === item.id, el('i', { class: 'sw', style: `background:${item.color ?? 'linear-gradient(90deg,#e8c99a,#b88a5a)'}` }), () => { h.onPick('stain', item.id); render(); }))),
      el('h3', {}, 'Grip tape'),
      stagedColor('grip', 'Grip'));
  }

  function robotPage() {
    const lo = S().loadout;
    return el('div', {},
      el('h3', {}, 'Finish'),
      el('div', { class: 'grid' }, ...LOCKER.shell.map((item) => card('shell', item, lo.shell === item.id, null, () => { h.onPick('shell', item.id); render(); }))),
      el('h3', {}, 'Eyes and lamps'),
      stagedColor('accent', 'Glow'));
  }

  function statsPane() {
    const st = S().stats;
    const tile = (v, label) => el('div', { class: 'tile' }, el('b', {}, String(v)), el('span', {}, label));
    return el('div', { class: 'pane' },
      el('h3', {}, 'Lifetime'),
      el('div', { class: 'tiles' },
        tile(st.hits, 'in play'), tile(st.homeRuns, 'home runs'), tile(st.barrels, 'barrels'),
        tile(st.targets, 'target pads'), tile(st.maxExit ? `${st.maxExit}` : '--', 'top mph'), tile(st.longest ? `${st.longest}` : '--', 'longest ft'),
        tile(st.rounds, 'rounds'), tile(st.golds, 'golds')),
      el('h3', {}, 'Best rounds'),
      ...LEVEL_ORDER.map((id) => el('div', { class: 'row' }, el('span', {}, LEVELS[id].name), el('b', {}, `${S().best[id] ?? 0}${S().medals[id] ? ` ${MEDAL_ICON[S().medals[id]]}` : ''}`))));
  }

  function settingsPane() {
    const st = S().settings;
    const check = (key, label, note) => el('label', { class: 'row' }, el('span', {}, label, el('small', {}, note)), el('input', { type: 'checkbox', checked: st[key], onChange: () => h.onToggle(key) }));
    const range = (key, label) => el('label', { class: 'row' }, el('span', {}, label), el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: st[key], onInput: (e) => h.onSetting(key, +e.target.value) }));
    return el('div', { class: 'pane' },
      range('music', 'Music'), range('sfx', 'Effects'),
      check('aimHelp', 'Show the zone', 'The strike zone drawn round the aim'),
      check('slowmo', 'Slow-motion replays', 'A barreled ball, close up, as it leaves the bat'),
      check('flashing', 'Flashes', 'The screen flashes on a home run'),
      el('div', { class: 'row' }, el('span', {}, 'Reset progress', el('small', {}, 'Your numbers, medals and locker')), el('button', { class: 'pill danger', onClick: () => { if (confirm('Reset all progress?')) { h.onReset(); render(); } } }, 'Reset')));
  }

  function helpPane() {
    const key = (k, what) => el('div', { class: 'key' }, el('kbd', {}, k), el('span', {}, what));
    return el('div', { class: 'pane' },
      el('h3', {}, 'Hitting'),
      el('p', {}, 'The ring is where your robot is covering: put it where the pitch will cross the plate, and swing so the barrel meets it. Early and you pull it, late and it goes the other way; over the middle of it and you hit it on the ground, under it and in the air.'),
      el('p', {}, 'The screen past the far net says how hard you hit it, how high, and how far it would have gone. Hit the pads on the far net for a bonus.'),
      el('h3', {}, 'Keys'),
      el('div', { class: 'keys' }, key('Mouse', 'Aim'), key('Arrows / WASD', 'Aim'), key('Space / click', 'Swing'), key('Enter', 'Start a round'), key('L', 'Locker'), key('M', 'Sound'), key('Esc', 'Close the menu')),
      el('h3', {}, 'Controller'),
      el('div', { class: 'keys' }, key('Left stick / D-pad', 'Aim or navigate'), key('A / Cross', 'Start, swing or select'),
        key('X / Square, RT / R2', 'Swing'), key('LB / L1', 'Aim faster'), key('Start / Options', 'Start or open Machine'),
        key('Y / Triangle', 'Locker'), key('B / Circle', 'Back')),
      el('p', {}, 'Press a button to wake the controller. If sound is blocked, click or tap the game once.'));
  }

  root.append(scoreboard, topbar, controls, banner, sub, pitchTag, toasts, menuEl, modal);

  // Use the same UI actions for controller and pointer; ignore disabled/hidden controls and native color pickers.
  const controllerScope = () => !modal.hidden ? modal : !menuEl.hidden ? menuEl : null;
  const focusables = (scope) => scope ? Array.from(scope.querySelectorAll(
    'button:not(:disabled), input[type="range"]:not(:disabled), input[type="checkbox"]:not(:disabled)',
  )).filter((item) => item.getClientRects().length) : [];
  const setFocus = (item) => {
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };

  let bannerTimer = 0;
  const ui = {
    menu,
    get modalOpen() { return !menuEl.hidden || !modal.hidden; },
    close() { if (!modal.hidden) modal.hidden = true; else menu.close(); },
    setRound({ points, pitch, streak, level, results }) {
      sb.points.textContent = String(points);
      sb.pitch.textContent = `${Math.min(pitch, ROUND)}/${ROUND}`;
      sb.streak.textContent = `×${streak.toFixed(1)}`;
      sb.level.textContent = LEVELS[level].name;
      pips.replaceChildren(...Array.from({ length: ROUND }, (_, i) => el('i', { class: results[i] ?? (i === pitch - 1 ? 'now' : '') })));
    },
    /** Big words in the middle: `kind` is '', 'gold', 'miss' or 'good'. */
    banner(text, kind = '', detail = '') {
      banner.textContent = text; banner.className = `banner show ${kind}`;
      sub.textContent = detail; sub.className = `subbanner${detail ? ' show' : ''}`;
      clearTimeout(bannerTimer);
      bannerTimer = setTimeout(() => { banner.className = `banner ${kind}`; sub.className = 'subbanner'; }, 1700);
    },
    pitchTag(text) { pitchTag.textContent = text; pitchTag.classList.toggle('show', Boolean(text)); },
    toast(text) {
      const t = el('div', { class: 'toast' }, text);
      toasts.append(t);
      setTimeout(() => t.classList.add('out'), 3200);
      setTimeout(() => t.remove(), 3800);
    },
    setBadge(n) { badge.hidden = !n; badge.textContent = String(n); },
    setController(connected) {
      root.classList.toggle('controller', connected);
      startKey.hidden = !connected;
      swingKey.textContent = connected ? 'A / ✕' : 'Space';
      hint.textContent = connected ? 'Left stick / D-pad to aim · A / Cross to swing' : 'Move the mouse to aim · Space or click to swing';
      ui.toast(connected ? 'Controller connected' : 'Controller disconnected');
    },
    moveControllerFocus(direction) {
      const scope = controllerScope();
      const items = focusables(scope);
      if (!items.length) return;
      const current = items.indexOf(document.activeElement);
      const step = Math.sign(direction);
      if (Math.abs(direction) === 2 && items[current]?.type === 'range') {
        const input = items[current];
        if (step > 0) input.stepUp(); else input.stepDown();
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return;
      }
      const next = current < 0 ? (step > 0 ? 0 : items.length - 1) : (current + step + items.length) % items.length;
      setFocus(items[next]);
    },
    activateControllerFocus() {
      const scope = controllerScope();
      const items = focusables(scope);
      const item = items.includes(document.activeElement) ? document.activeElement
        : scope === modal ? modal.querySelector('.go') : null;
      if (item?.type === 'range') return;
      if (item) item.click(); else setFocus(items[0]);
    },
    setMuted(m) { muteBtn.classList.toggle('muted', m); },
    /** Which controls show: 'idle' (start a round) or 'batting'. */
    setMode(mode) { controls.classList.toggle('batting', mode === 'batting'); },
    roundOver({ points, level, medal, best, calls, fresh }) {
      modal.replaceChildren(el('div', { class: 'panel over' },
        el('h2', {}, `${LEVELS[level].name} round`),
        el('div', { class: 'bigscore' }, String(points)),
        el('div', { class: 'medal' }, medal ? `${MEDAL_ICON[medal]} ${medal[0].toUpperCase()}${medal.slice(1)}` : `${MEDALS[level].bronze} for a medal`),
        el('p', { class: 'dim' }, points > best ? 'A new best!' : `Best ${best}`),
        el('div', { class: 'newlist' },
          calls.length ? el('h3', {}, 'The round') : null, ...calls.map((c) => el('div', { class: 'newitem' }, c)),
          fresh.length ? el('h3', {}, 'New in the locker') : null, ...fresh.map((f) => el('div', { class: 'newitem' }, f))),
        el('div', { class: 'row' },
          el('button', { class: 'pill', onClick: () => { modal.hidden = true; menu.open('locker'); } }, 'Locker'),
          el('button', { class: 'pill go', onClick: () => { modal.hidden = true; h.onNewRound(); } }, 'Again'))));
      modal.hidden = false;
    },
  };
  return ui;
}
