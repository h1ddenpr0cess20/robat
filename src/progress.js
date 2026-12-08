/**
 * What you have earned and how your robot, its bat and its ball are turned out. The machine's settings past Rookie open
 * with a medal at the one before; the locker's finishes open as your lifetime numbers grow. The ball's own colors and
 * stitching are yours to set from the start.
 */
import { saveSlot, pickSettings, SETTINGS } from 'madness-engine/storage';
import { LEVEL_ORDER } from './pitches.js';

export const SAVE_KEY = 'robat.save';

/** The lifetime numbers, and how the locker phrases them. */
export const STATS = Object.freeze({
  hits: 'balls put in play', homeRuns: 'home runs on the screen', barrels: 'barrels', targets: 'target pads hit',
  rounds: 'rounds finished', maxExit: 'a top exit speed of (mph)', longest: 'a longest hit of (ft)', golds: 'gold medals',
});

const at = (stat, value) => ({ stat, value });
const free = at('hits', 0);

export function describe(req) {
  const { stat, value } = req;
  if (!value) return 'Open from the start';
  const s = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  switch (stat) {
    case 'hits': return `Put ${s(value, 'ball', 'balls')} in play`;
    case 'homeRuns': return `Hit ${s(value, 'home run', 'home runs')}`;
    case 'barrels': return `Barrel ${s(value, 'ball', 'balls')}`;
    case 'targets': return `Hit ${s(value, 'target pad', 'target pads')}`;
    case 'rounds': return `Finish ${s(value, 'round', 'rounds')}`;
    case 'maxExit': return `Hit one ${value} mph`;
    case 'longest': return `Hit one ${value} ft`;
    case 'golds': return `Win ${s(value, 'gold medal', 'gold medals')}`;
    default: return `${stat} ${value}`;
  }
}

/** The locker: each slot's choices, and what opens each. */
export const LOCKER = Object.freeze({
  ball: [
    { id: 'official', name: 'Official', req: free },
    { id: 'college', name: 'College', req: free },
    { id: 'vintage', name: 'Vintage', req: at('hits', 25) },
    { id: 'optic', name: 'Optic', req: at('homeRuns', 3) },
    { id: 'twotone', name: 'Two-Tone', req: at('rounds', 4) },
    { id: 'allstar', name: 'All-Star', req: at('barrels', 10) },
    { id: 'midnight', name: 'Midnight', req: at('targets', 3) },
    { id: 'chrome', name: 'Chrome', req: at('golds', 1) },
  ],
  wood: [
    { id: 'ash', name: 'Ash', req: free },
    { id: 'maple', name: 'Maple', req: free },
    { id: 'walnut', name: 'Walnut', req: at('hits', 50) },
    { id: 'oak', name: 'Oak', req: at('rounds', 3) },
    { id: 'cherry', name: 'Cherry', req: at('homeRuns', 5) },
    { id: 'mahogany', name: 'Mahogany', req: at('barrels', 25) },
    { id: 'teak', name: 'Teak', req: at('targets', 8) },
    { id: 'pine', name: 'Pine', req: at('longest', 450) },
  ],
  stain: [
    { id: 'none', name: 'Natural', color: null, req: free },
    { id: 'honey', name: 'Honey', color: '#c8862a', req: free },
    { id: 'black', name: 'Black', color: '#1b1714', req: at('homeRuns', 10) },
    { id: 'red', name: 'Cardinal', color: '#8a1a1e', req: at('rounds', 8) },
    { id: 'blue', name: 'Navy', color: '#1d2f5e', req: at('barrels', 40) },
    { id: 'pink', name: 'Neon Pink', color: '#d8307a', req: at('maxExit', 105) },
  ],
  shell: [
    { id: 'white', name: 'White resin', shell: 'resin', color: 'white', req: free },
    { id: 'gray', name: 'Gray resin', shell: 'resin', color: 'gray', req: free },
    { id: 'red', name: 'Red resin', shell: 'resin', color: 'red', req: at('hits', 10) },
    { id: 'blue', name: 'Blue resin', shell: 'resin', color: 'blue', req: at('hits', 30) },
    { id: 'black', name: 'Black resin', shell: 'resin', color: 'black', req: at('homeRuns', 2) },
    { id: 'orange', name: 'Orange resin', shell: 'resin', color: 'orange', req: at('rounds', 2) },
    { id: 'steel', name: 'Brushed steel', shell: 'metal', metal: 'steel', req: at('maxExit', 100) },
    { id: 'walnut', name: 'Walnut', shell: 'wood', wood: 'walnut', req: at('rounds', 10) },
    { id: 'chrome', name: 'Chrome', shell: 'metal', metal: 'chrome', req: at('homeRuns', 15) },
    { id: 'gold', name: 'Gold', shell: 'metal', metal: 'gold', req: at('golds', 3) },
  ],
});

export const unlocked = (stats, item) => (stats[item.req.stat] ?? 0) >= item.req.value;
export function progressOf(stats, item) {
  const need = item.req.value, have = Math.min(need, stats[item.req.stat] ?? 0);
  return { have, need, fraction: need ? have / need : 1 };
}

/** The machine's settings you may pick: Rookie, and each after one you have a medal at. */
export const levelOpen = (medals, level) => {
  const i = LEVEL_ORDER.indexOf(level);
  return i === 0 || Boolean(medals[LEVEL_ORDER[i - 1]]);
};

/** The ball's own colors and stitching, as the locker's customizer sets them. */
export const DEFAULT_BALL = Object.freeze({ palette: 'official', custom: false, leather: '#f3efe4', cover2: '#f3efe4', stitches: '#c41e2a', stitches2: '#1f3f9e', ink: '#16233f', count: 108, pattern: 'solid', style: 'raised' });

export function fresh() {
  return {
    v: 1,
    stats: { hits: 0, homeRuns: 0, barrels: 0, targets: 0, rounds: 0, maxExit: 0, longest: 0, golds: 0 },
    medals: {}, best: {},
    level: 'rookie',
    loadout: { ball: { ...DEFAULT_BALL }, wood: 'ash', stain: 'none', grip: '#1a1a1a', shell: 'white', accent: '#39d0ff' },
    settings: { ...SETTINGS, aimHelp: true, slowmo: true },
    seen: [],
  };
}

const hex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
/** Mends what was saved: anything missing or the wrong kind is put back as it starts. */
export function mend(raw) {
  const f = fresh();
  if (!raw || typeof raw !== 'object') return f;
  const out = { ...f, ...raw };
  out.stats = { ...f.stats };
  for (const k of Object.keys(f.stats)) if (Number.isFinite(raw.stats?.[k])) out.stats[k] = raw.stats[k];
  out.medals = typeof raw.medals === 'object' && raw.medals ? raw.medals : {};
  out.best = typeof raw.best === 'object' && raw.best ? raw.best : {};
  if (!LEVEL_ORDER.includes(out.level)) out.level = 'rookie';
  const lo = { ...f.loadout, ...(raw.loadout ?? {}) };
  lo.ball = { ...DEFAULT_BALL, ...(raw.loadout?.ball ?? {}) };
  for (const k of ['leather', 'cover2', 'stitches', 'stitches2', 'ink']) if (!hex(lo.ball[k])) lo.ball[k] = DEFAULT_BALL[k];
  if (!Number.isInteger(lo.ball.count) || lo.ball.count < 40 || lo.ball.count > 160) lo.ball.count = 108;
  if (!['solid', 'split', 'alternate'].includes(lo.ball.pattern)) lo.ball.pattern = 'solid';
  if (!['raised', 'flat'].includes(lo.ball.style)) lo.ball.style = 'raised';
  if (!LOCKER.ball.some((b) => b.id === lo.ball.palette)) lo.ball.palette = 'official';
  for (const slot of ['wood', 'stain', 'shell']) if (!LOCKER[slot].some((x) => x.id === lo[slot])) lo[slot] = f.loadout[slot];
  for (const k of ['grip', 'accent']) if (!hex(lo[k])) lo[k] = f.loadout[k];
  out.loadout = lo;
  out.settings = { ...f.settings, ...pickSettings(raw.settings ?? {}), aimHelp: raw.settings?.aimHelp !== false, slowmo: raw.settings?.slowmo !== false };
  out.seen = Array.isArray(raw.seen) ? raw.seen.filter((s) => typeof s === 'string') : [];
  return out;
}

/** A pitch put in play, into the lifetime numbers. */
export function addHit(stats, { mph, feet, homeRun, barrel, target }) {
  return {
    ...stats, hits: stats.hits + 1, homeRuns: stats.homeRuns + (homeRun ? 1 : 0), barrels: stats.barrels + (barrel ? 1 : 0),
    targets: stats.targets + (target ? 1 : 0), maxExit: Math.max(stats.maxExit, Math.round(mph)), longest: Math.max(stats.longest, Math.round(feet)),
  };
}

/** Everything in the locker that `stats` opens, as `slot:id`. */
export const openItems = (stats) => Object.entries(LOCKER).flatMap(([slot, items]) => items.filter((it) => it.req.value && unlocked(stats, it)).map((it) => `${slot}:${it.id}`));

/** The save: `data`, and `save()`, `reset()`. With no storage (a private window), it plays the same and keeps nothing. */
export function createSave(store) {
  const slot = saveSlot(SAVE_KEY, store);
  const save = {
    data: mend(slot.read()),
    save() { slot.write(save.data); },
    reset() { const settings = save.data.settings; save.data = fresh(); save.data.settings = settings; save.save(); },
    /** Locker items opened since you last looked. */
    newItems: () => openItems(save.data.stats).filter((k) => !save.data.seen.includes(k)),
    markSeen() { save.data.seen = [...new Set([...save.data.seen, ...openItems(save.data.stats)])]; save.save(); },
  };
  return save;
}
