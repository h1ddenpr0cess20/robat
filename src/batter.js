/**
 * The batter: one of the engine's robots with the engine's bat, in the box. It waits in its stance (the waggle), loads
 * as the machine cues (the coil and the stride, the first 0.3 of the swing clip), and swings when told, on the swing's
 * clock (swing.js), posed every frame exactly as the hitting is worked out: the same clip time, the same level.
 * Between pitches it shuffles to cover the aim.
 */
import { createRobot } from 'madness-engine/people';
import { plant } from 'madness-engine/people/human/martial';
import { createBaseballBat } from 'madness-engine/weapons';
import { adjust, CLIP } from './swing.js';
import { placeFor } from './hit.js';
import { damp } from './util.js';

/** How long the load takes (the coil and the stride), and how long backing out of it takes when the robot takes a pitch. */
export const LOAD = Object.freeze({ time: 0.5, back: 0.45 });

export function createBatter(GFX, { finish = {}, bat: batOptions = {}, detail = 1 } = {}) {
  const bot = createRobot(GFX, { detail, ...finish });
  const bat = createBaseballBat(GFX, { detail: Math.max(0.5, detail), ...batOptions });
  bot.hold(bat);
  const group = bot.group;
  group.rotation.y = Math.PI;

  const me = {
    bot, bat, group,
    /** 'stance', 'load', 'loaded', 'unload', 'swing'. */
    state: 'stance',
    place: placeFor({ x: 0, y: 0.8 }),
    want: placeFor({ x: 0, y: 0.8 }),
    clip: 0, level: 0, loadT: 0, clock: null, tau: 0, onDone: null,
  };
  me.level = me.place.level;
  let poseLevel = me.level;
  bot.setStyle({ stance: 'batter', attack: 'swing', armed: 'R', after(k) { adjust(k, poseLevel, plant); } });

  const put = () => { group.position.set(me.place.x, 0, me.place.z); };
  put();

  /** Covers a new aim: the robot shuffles there between pitches (and is set there at once as it swings). */
  me.cover = (aim) => { me.want = placeFor(aim); };
  /** The machine has cued: coil and stride. */
  me.load = () => { if (me.state === 'stance' || me.state === 'unload') { me.state = 'load'; } };
  /** No swing: back out of the load. */
  me.unload = () => { if (me.state === 'load' || me.state === 'loaded') me.state = 'unload'; };
  /** Swings on `clock` from `place` (already worked out by the game). */
  me.swing = (clock, place, onDone) => {
    me.place = { ...place };
    me.level = place.level;
    put();
    me.clock = clock; me.tau = 0; me.state = 'swing'; me.onDone = onDone;
  };
  /** The swing's time `tau` (the game drives it, so a slow-motion replay slows the robot too). */
  me.setSwingTime = (tau) => { me.tau = tau; };

  me.update = (dt, time) => {
    if (me.state !== 'swing') {
      // Shuffle toward the aim.
      const k = damp(9, dt);
      me.place.x += (me.want.x - me.place.x) * k;
      me.place.z += (me.want.z - me.place.z) * k;
      me.level += (me.want.level - me.level) * k;
      me.place.level = me.level;
      put();
    }
    switch (me.state) {
      case 'stance': me.clip = 0; break;
      case 'load': me.loadT = Math.min(1, me.loadT + dt / LOAD.time); me.clip = CLIP.loaded * me.loadT; if (me.loadT >= 1) me.state = 'loaded'; break;
      case 'loaded': me.clip = CLIP.loaded; break;
      case 'unload': me.loadT = Math.max(0, me.loadT - dt / LOAD.back); me.clip = CLIP.loaded * me.loadT; if (me.loadT <= 0) me.state = 'stance'; break;
      case 'swing': {
        me.clip = me.clock.clipAt(me.tau);
        if (me.tau >= me.clock.end) { me.state = 'stance'; me.loadT = 0; me.clip = 0; me.onDone?.(); }
        break;
      }
    }
    poseLevel = me.state === 'swing' ? me.clock.levelAt(me.tau) : me.level;
    // The waggle only while it waits; in the swing it is posed exactly as the table was.
    bot.pose({ clip: 'attack', t: me.clip, time: me.state === 'stance' ? time : 0 });
  };

  /** Restyles it: a robot finish ({ shell, color, metal, wood, accent }) and the bat's ({ species, stain, gripColor }). */
  me.dress = ({ finish: f, bat: b } = {}) => {
    if (f) {
      if (f.shell === 'metal') bot.setShell('metal', { metal: f.metal });
      else if (f.shell === 'wood') bot.setShell('wood', { wood: f.wood });
      else if (f.shell) bot.setShell('resin', { color: f.color });
      if (f.accent) bot.setAccent(f.accent);
    }
    if (b) {
      if (b.species) bat.setWood(b.species);
      if ('stain' in b) bat.setStain(b.stain);
      if (b.gripColor) bat.setGripColor(b.gripColor);
    }
  };
  return me;
}
