/**
 * Robat: a robot in a batting cage, on the Madness engine. The machine throws, you aim and swing; the stat screen
 * past the far net says how hard and how far. Everything you earn (balls, bat woods and stains, robot finishes) is in
 * the locker, and the ball's own colors and stitching are yours to set from the start.
 * This file only wires the parts together: game.js is the round, hit.js and swing.js the hitting, cage.js the ball
 * loose in the cage, world.js the cage itself.
 */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { paintRoom } from 'madness-classics/textures/rooms/venue';
import { paintSky } from 'madness-classics/textures/skies/skyline';
import { createCage } from './world.js';
import { createMachine } from './machine.js';
import { createBatter } from './batter.js';
import { createBall } from './ball.js';
import { createScreen } from './screen.js';
import { createAim } from './aim.js';
import { createDirector } from './director.js';
import { createSfx } from './sfx.js';
import { createMusic } from './music.js';
import { createUI } from './ui.js';
import { createInput } from './input.js';
import { createGame } from './game.js';
import { createSave, LOCKER } from './progress.js';
import { LEVELS } from './pitches.js';

const save = createSave();
const params = new URLSearchParams(location.search);

const loading = document.createElement('div');
loading.id = 'loading';
loading.innerHTML = '<div><b>ROBAT</b><span>Oiling the machine…</span></div>';
document.body.append(loading);

const stage = await createStage(document.getElementById('game'), {
  room: paintRoom({ colors: ['#fff2d8', '#39d0ff', '#ff3fa4', '#fff2d8'], ceiling: '#141824', strips: true }),
  sky: paintSky({ sky: ['#02030a', '#060a1a', '#0e1430', '#1c2446', '#33304e'], stars: true, skyline: null, cloudy: false }),
  label: 'robat', lens: { distance: 1, fov: 52 },
  pixelRatio: params.has('lowres') ? 1 : 1.75, shadowSize: params.has('lowres') ? 1024 : 2048,
  depth: { far: 300 },
  lights: {
    hemisphere: { sky: '#8d96c0', ground: '#2a3424', intensity: 0.75 },
    key: { color: '#fff4e2', intensity: 1.55, from: new GFX.Vector3(0.12, 1, 0.3).normalize() },
    fill: null,
  },
});
const { scene } = stage;

const music = createMusic(save.data.settings);
const sfx = createSfx(music.audio);
const cage = createCage(GFX, scene);
const machine = createMachine(GFX, scene);
const screen = createScreen(GFX, cage.SCREEN.parent, { ...cage.SCREEN, at: [0, 0, 0] });

const lo = save.data.loadout;
const finishOf = (id) => { const s = LOCKER.shell.find((x) => x.id === id); return { shell: s.shell, color: s.color, metal: s.metal, wood: s.wood, accent: lo.accent }; };
const batOf = () => ({ species: lo.wood, stain: LOCKER.stain.find((x) => x.id === lo.stain).color, gripColor: lo.grip });
const batter = createBatter(GFX, { finish: finishOf(lo.shell), bat: batOf() });
scene.add(batter.group);
const ball = createBall(GFX, scene, lo.ball);
const aim = createAim(GFX, scene);
aim.showZone(save.data.settings.aimHelp);

const ctx = { GFX, stage, scene, save, sfx, cage, machine, screen, batter, ball, aim, ballPos: null };
ctx.director = createDirector(GFX, stage, ctx);
const game = createGame(GFX, ctx);

/** The locker's "show me": the ball held up to the camera, the bat or the robot looked at. */
const showcase = { on: null, spin: 0 };

ctx.ui = createUI(document.getElementById('ui'), {
  save,
  handlers: {
    onSwing: () => game.swingNow(),
    onNewRound: () => { ctx.ui.menu.close(); game.newRound(); },
    onLevel: (id) => game.setLevel(id),
    onPanel(tab, page) {
      if (tab === 'locker') { save.markSeen(); ctx.ui.setBadge(0); }
      const idle = game.phase === 'idle' || game.phase === 'over';
      showcase.on = tab === 'locker' && idle ? page : null;
      ctx.director.mode = showcase.on ?? 'plate';
    },
    onBall(change) {
      Object.assign(save.data.loadout.ball, change);
      save.save();
      ball.restyle(save.data.loadout.ball);
    },
    onPick(slot, value) {
      save.data.loadout[slot] = value;
      save.save();
      if (slot === 'shell' || slot === 'accent') batter.dress({ finish: finishOf(save.data.loadout.shell) });
      else batter.dress({ bat: batOf() });
    },
    onToggle(key) {
      if (key === 'muted') { ctx.ui.setMuted(music.audio.toggleMute()); return; }
      save.data.settings[key] = !save.data.settings[key];
      save.save();
      if (key === 'aimHelp') aim.showZone(save.data.settings.aimHelp);
    },
    onSetting(key, v) { save.data.settings[key] = v; music.audio.setVolume(key, v); save.save(); },
    onReset() { save.reset(); game.announced = new Set(); game.setLevel('rookie'); ctx.ui.setBadge(0); },
  },
});
ctx.ui.setMuted(music.audio.muted);
ctx.ui.setMode('idle');
ctx.ui.setBadge(save.newItems().length);
const input = createInput(GFX, ctx, {
  swing: () => game.swingNow(),
  mute: () => ctx.ui.setMuted(music.audio.toggleMute()),
  wakeSound: () => music.audio.wake(),
});

let time = 0, started = false;
function tick(dt) {
  time += dt;
  input.poll(dt);
  game.update(dt);
  batter.update(dt * game.timeScale, time);
  cage.update(dt * game.timeScale, time);
  // The locker's ball, turning slowly in front of the camera.
  if (showcase.on === 'ball') {
    showcase.spin += dt * 0.7;
    ball.at(ctx.director.showAt);
    ball.holder.rotation.set(0.35, showcase.spin, Math.PI + 0.2);
  }
  aim.show(!showcase.on);
  ctx.director.update(dt);
  stage.shake = Math.max(0, stage.shake - dt * 0.15);
  if (!started) { started = true; loading.classList.add('gone'); setTimeout(() => loading.remove(), 800); }
}
const stopLoop = stage.run(tick);
game.sync();
screen.set({ level: LEVELS[game.level].name, call: 'PRESS START' });
ctx.director.cut();

/** For the console and for tests. */
globalThis.robat = {
  ctx, game, tick,
  stop: stopLoop,
  advance(seconds, dt = 1 / 60) { for (let t = 0; t < seconds; t += dt) tick(dt); },
  draw() { stage.look(); stage.render(); },
};
