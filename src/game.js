/**
 * A round in the cage, as a small state machine (`phase`): idle → cue (the machine lights, spins up and feeds) → pitch
 * (the ball in the air; the swing) → flight (the ball loose in the cage) → after → cue … → over.
 *
 * The swing is worked out the moment it is started (hit.js): where it meets the ball, if it does, and what comes off.
 * The robot and the ball are then played out to it, so what you see is what was worked out.
 */
import { CAGE, flyInCage } from './cage.js';
import { barreled, kindOf } from './contact.js';
import { flyBatted, pathAt, toFeet, toMph } from './flight.js';
import { CONTACT_Z, placeFor, sweetWorld, swingAt, tracePitch } from './hit.js';
import { LEVELS, nextPitch } from './pitches.js';
import { addHit, LOCKER, levelOpen } from './progress.js';
import { medalFor, multiplier, ROUND, scorePitch } from './scoring.js';
import { createSwingClock } from './swing.js';
import { LOAD } from './batter.js';
import { clamp } from './util.js';

/** The machine's cue: amber, then green and the feed, then the pitch. */
export const CUE = Object.freeze({ amber: 0, green: 0.85, feed: 0.42, release: 1.3 });
/** The robot's bat speed at the sweet spot as it squares up (m/s): about 78 mph, a big-league slugger's. */
export const BAT_SPEED = 35;
/** How far from the ball the aim may be and still be helped onto it. */
const ASSIST_REACH = 0.22;

const KIND_NAMES = { grounder: 'Ground ball', liner: 'Line drive', drive: 'Deep drive', fly: 'Fly ball', popup: 'Pop-up' };

export function createGame(GFX, ctx) {
  const game = {
    phase: 'idle', t: 0, tau: 0, timeScale: 1, slow: 0,
    level: ctx.save.data.level,
    points: 0, pitchNo: 0, streak: 0, results: [], calls: [],
    pitch: null, trace: null, swing: null, contact: null, flight: null, scored: false,
    aim: { x: 0, y: 0.78 },
    announced: new Set(ctx.save.newItems()),
  };
  ctx.game = game;

  const sync = () => ctx.ui.setRound({ points: game.points, pitch: game.pitchNo, streak: multiplier(game.streak + 1), level: game.level, results: game.results });

  game.setLevel = (level) => {
    if (!levelOpen(ctx.save.data.medals, level)) return;
    game.level = level; ctx.save.data.level = level; ctx.save.save();
    ctx.screen.set({ level: LEVELS[level].name });
    if (game.phase !== 'idle') game.newRound(); else sync();
  };

  game.newRound = () => {
    ctx.ball.sweep(); ctx.ball.hide();
    Object.assign(game, { points: 0, pitchNo: 0, streak: 0, results: [], calls: [], flight: null, swing: null, contact: null });
    ctx.screen.set({ level: LEVELS[game.level].name, pitch: 0, points: 0, streak: 1, last: null, call: 'BATTER UP', pitchName: '', mph: null });
    ctx.ui.setMode('batting');
    startCue();
    sync();
  };

  function startCue() {
    game.phase = 'cue'; game.t = 0; game.tau = -CUE.release; game.scored = false;
    game.pitchNo += 1;
    game.pitch = nextPitch(game.level);
    game.trace = tracePitch({ from: game.pitch.from, velocity: game.pitch.velocity, spin: game.pitch.spin, extra: game.pitch.flutter, until: CAGE.back - 0.04 });
    game.swing = null; game.contact = null; game.flight = null;
    ctx.machine.cue('amber'); ctx.machine.spin(game.pitch.speed); ctx.sfx.cue();
    ctx.director.mode = 'plate';
    const L = LEVELS[game.level];
    ctx.ui.pitchTag(L.show ? `${game.pitch.name} · ${Math.round(game.pitch.mph)} mph` : '');
    ctx.screen.set({ pitch: game.pitchNo, pitchName: L.show ? game.pitch.name.toUpperCase() : 'PITCH', mph: L.show ? game.pitch.mph : null });
    sync();
  }

  /** The swing button. */
  game.swingNow = () => {
    if (game.phase === 'idle' || game.phase === 'over') { if (!ctx.ui.modalOpen) game.newRound(); return; }
    if (ctx.ui.modalOpen || game.swing || (game.phase !== 'cue' && game.phase !== 'pitch')) return;
    const L = LEVELS[game.level];
    // The help: the aim drawn some of the way onto where the ball will be, and the timing some of the way onto right.
    const cross = game.trace.crossAt(CONTACT_Z);
    const aim = { ...game.aim };
    if (cross) {
      const ex = cross.p[0] - aim.x, ey = cross.p[1] - aim.y, d = Math.hypot(ex, ey);
      if (d < ASSIST_REACH) { aim.x += ex * L.assist.aim; aim.y += ey * L.assist.aim; }
    }
    const place = placeFor(aim);
    const clock = createSwingClock(BAT_SPEED, place.level);
    let start = game.tau;
    const sweetZ = sweetWorld(place)[2], arrive = game.trace.crossTime(sweetZ);
    if (arrive !== null) {
      const err = start - (arrive - clock.contact);
      if (Math.abs(err) < 0.12) start -= clamp(err, -0.06, 0.06) * L.assist.time;
    }
    const result = swingAt({ pitch: game.trace, clock, start, place });
    game.swing = { start, clock, place, result };
    ctx.batter.swing(clock, place);
    ctx.sfx.swish();
  };

  /** Points, the calls and the numbers for a pitch. */
  function score(result, extra = {}) {
    const r = scorePitch(result, game.streak);
    game.streak = r.streak; game.points += r.points; game.scored = true;
    const cls = result.homeRun ? 'hr' : result.hit && !result.foul ? 'hit' : result.hit ? 'foul' : result.swing ? 'miss' : result.strike ? 'miss' : 'take';
    game.results[game.pitchNo - 1] = cls;
    const main = r.calls[0] ?? '';
    if (r.points) game.calls.push(`${main || extra.kind || 'In play'}${extra.line ? ` · ${extra.line}` : ''} · +${r.points}`);
    ctx.screen.set({ points: game.points, streak: multiplier(game.streak + 1) });
    sync();
    return r;
  }

  function contact() {
    const { result } = game.swing;
    const { sfx, stage, save, ui, screen } = ctx;
    const proj = flyBatted({ p: result.at, v: result.v, w: result.w });
    const foul = result.foul || !proj.fair;
    const mph = toMph(result.speed), feet = toFeet(proj.carry);
    const barrel = !foul && barreled(result);
    const cage = flyInCage({ p: result.at, v: result.v, w: result.w });
    const homeRun = !foul && proj.homeRun;
    game.contact = { result, proj, foul, mph, feet, barrel, homeRun };
    game.flight = { path: cage.path, events: cage.events, fired: 0, t0: game.tau, w: [...result.w], end: cage.time };
    const quality = clamp((mph - 45) / 60, 0, 1) * clamp(result.q / 0.21, 0, 1);
    if (foul && mph < 60) sfx.foulTip(); else sfx.crack(quality);
    stage.shake = 0.02 + quality * 0.05;
    const kind = KIND_NAMES[kindOf(result)];
    const r = score({ swing: true, hit: true, foul, speed: result.speed, launch: result.launch, carry: proj.carry, homeRun, barrel, target: cage.target }, { kind, line: `${Math.round(mph)} mph, ${Math.round(feet)} ft` });
    const call = foul ? 'FOUL' : homeRun ? 'HOME RUN' : kind.toUpperCase();
    screen.set({ last: { mph, launch: result.launch, feet, landing: proj.landing, fair: !foul, homeRun }, call });
    if (foul) ui.banner('Foul', 'miss', `${Math.round(mph)} mph`);
    else ui.banner(homeRun ? 'HOME RUN!' : kind, homeRun ? 'gold' : barrel ? 'good' : '', `${Math.round(mph)} mph · ${Math.round((result.launch * 180) / Math.PI)}° · ${Math.round(feet)} ft${r.points ? ` · +${r.points}` : ''}`);
    ctx.aim.flash(homeRun ? '#ffd264' : foul ? '#a79fc4' : '#7cff8a');
    if (homeRun) { sfx.homeRun(); if (save.data.settings.flashing) document.body.classList.add('flash'), setTimeout(() => document.body.classList.remove('flash'), 300); }
    if (!foul) {
      save.data.stats = addHit(save.data.stats, { mph, feet, homeRun, barrel, target: cage.target });
      save.save();
      announce();
    }
    // A barrel, slowed right down and seen close, as it leaves the bat.
    if (barrel && save.data.settings.slowmo) { game.slow = 0.9; ctx.director.mode = 'replay'; } else ctx.director.mode = 'flight';
    game.phase = 'flight';
  }

  /** The pitch has gone by without being hit: the call. */
  function judgeNoHit() {
    const { swing } = game;
    const { ui, sfx } = ctx;
    if (swing) {
      score({ swing: true, hit: false });
      const how = { early: 'Way out in front', late: 'Late on it', over: 'Over the top of it', under: 'Under it' }[swing.result.how] ?? '';
      ui.banner('Swing and a miss', 'miss', how);
      sfx.whiff();
      ctx.aim.flash('#ff6a6a');
    } else {
      const strike = game.pitch.strike;
      const r = score({ swing: false, strike });
      ui.banner(strike ? 'Strike' : 'Ball', 'miss', strike ? 'Taken in the zone' : `Good eye · +${r.points}`);
    }
    ctx.screen.set({ call: swing ? 'SWING & MISS' : game.pitch.strike ? 'STRIKE' : 'BALL' });
  }

  /** Locker items opened since they were last announced: a toast each. */
  function announce() {
    for (const key of ctx.save.newItems()) {
      if (game.announced.has(key)) continue;
      game.announced.add(key);
      const [slot, id] = key.split(':');
      const item = LOCKER[slot].find((x) => x.id === id);
      const what = { ball: 'ball', wood: 'bat wood', stain: 'bat stain', shell: 'robot finish' }[slot];
      ctx.ui.toast(`Unlocked: ${item.name} ${what}`);
      ctx.sfx.unlock();
    }
    ctx.ui.setBadge(ctx.save.newItems().length);
  }

  function finishRound() {
    const { save, ui, sfx } = ctx;
    game.phase = 'over';
    ctx.machine.cue('off'); ctx.machine.spin(0);
    ui.pitchTag('');
    const d = save.data, prev = d.best[game.level] ?? 0, medal = medalFor(game.points, game.level);
    d.stats = { ...d.stats, rounds: d.stats.rounds + 1, golds: d.stats.golds + (medal === 'gold' ? 1 : 0) };
    d.best[game.level] = Math.max(prev, game.points);
    const order = [null, 'bronze', 'silver', 'gold'];
    if (order.indexOf(medal) > order.indexOf(d.medals[game.level] ?? null)) d.medals[game.level] = medal;
    save.save();
    const fresh = save.newItems().filter((k) => !game.announced.has(k)).map((k) => { const [slot, id] = k.split(':'); return LOCKER[slot].find((x) => x.id === id).name; });
    announce();
    sfx.over();
    ui.setMode('idle');
    ui.roundOver({ points: game.points, level: game.level, medal, best: prev, calls: game.calls.slice(-8), fresh });
    ctx.screen.set({ call: medal ? `${medal.toUpperCase()} MEDAL` : 'ROUND OVER' });
  }

  /** The ball loose in the cage: along its path, its events played (the nets move, the sounds). */
  function playFlight(f) {
    const t = game.tau - f.t0;
    while (f.fired < f.events.length && f.events[f.fired].t <= t) {
      const e = f.events[f.fired++];
      ctx.cage.struck(e);
      if (e.what === 'net' || e.what === 'target') ctx.sfx.net(e.speed);
      if (e.what === 'target') { ctx.sfx.bell(e.target === 'center'); ctx.ui.banner(e.target === 'center' ? 'BULLSEYE!' : 'Target!', 'gold'); }
      if (e.what === 'screen') ctx.sfx.screen(e.speed);
      if (e.what === 'floor') ctx.sfx.floor(e.speed);
      if (e.what !== 'floor') for (let i = 0; i < 3; i++) f.w[i] *= 0.2;
    }
    return pathAt(f.path, t);
  }

  let prevPos = null;
  game.update = (dtReal) => {
    const { batter, machine, ball, sfx } = ctx;
    // Slow motion for the replay: a tenth of the speed, easing back.
    if (game.slow > 0) { game.slow -= dtReal; game.timeScale = game.slow > 0.25 ? 0.1 : 0.1 + (0.25 - game.slow) * 3.6; if (game.slow <= 0) { game.timeScale = 1; if (ctx.director.mode === 'replay') ctx.director.mode = 'flight'; } }
    const dt = dtReal * game.timeScale;
    game.t += dt;
    machine.update(dt);
    sfx.hum(machine.hum);
    if (!game.swing) batter.cover(game.aim);
    if (game.swing) batter.setSwingTime(game.tau - game.swing.start);
    ctx.aim.set(game.aim);

    let pos = null;
    switch (game.phase) {
      case 'cue': {
        game.tau += dt;
        if (game.t >= CUE.green && !game.fed) { game.fed = true; machine.cue('green'); sfx.feed(); }
        if (game.t >= CUE.release - LOAD.time) batter.load();
        if (game.t >= CUE.green) {
          const f = (game.t - CUE.green) / (CUE.release - CUE.green);
          pos = machine.feedAt(f);
          ball.holder.quaternion.identity();
        }
        if (game.t >= CUE.release) {
          game.phase = 'pitch'; game.fed = false; game.tau = game.t - CUE.release;
          machine.launch(); machine.cue('off'); sfx.pitch();
          ball.orient(game.pitch.spin);
        }
        break;
      }
      case 'pitch': {
        game.tau += dt;
        const { trace, swing } = game;
        if (swing?.result.hit && game.tau >= swing.result.time) { contact(); pos = playFlight(game.flight); break; }
        if (game.tau < trace.duration) {
          pos = trace.at(game.tau);
          ball.spin(game.pitch.spin, dt);
        } else {
          // Past the robot: into the back net (or the turf), loose in the cage from here.
          const at = trace.at(trace.duration), v = trace.velocity(trace.duration);
          const loose = flyInCage({ p: at, v, w: game.pitch.spin });
          game.flight = { path: loose.path, events: loose.events, fired: 0, t0: game.tau, w: [...game.pitch.spin], end: loose.time };
          game.phase = 'flight';
          pos = at;
        }
        const crossed = trace.crossTime(0.3);
        if (!game.scored && crossed !== null && game.tau > crossed && !(swing?.result.hit)) {
          judgeNoHit();
          if (!swing) batter.unload();
        }
        break;
      }
      case 'flight': {
        game.tau += dt;
        const f = game.flight;
        pos = playFlight(f);
        if (prevPos && pos[1] <= 0.04) ball.roll(pos[0] - prevPos[0], pos[2] - prevPos[2]);
        else ball.spin(f.w, dt);
        if (!game.scored && game.tau > (game.trace.crossTime(0.3) ?? 0)) { judgeNoHit(); if (!game.swing) batter.unload(); }
        if (game.tau - f.t0 > f.end + 0.25) {
          ball.drop(pos); ball.hide(); pos = null;
          game.phase = 'after'; game.t = 0;
        }
        break;
      }
      case 'after': {
        // The swing's clock runs on: a late swing is still following through when the ball dies in the back net.
        game.tau += dt;
        if (game.t > 0.45 && ctx.director.mode !== 'plate') ctx.director.mode = 'plate';
        if (game.t > 1.1 && (batter.state === 'stance' || game.t > 4)) {
          if (game.pitchNo >= ROUND) finishRound(); else startCue();
        }
        break;
      }
      default: break;
    }
    if (pos) ball.at(pos); else if (game.phase !== 'cue' || game.t < CUE.green) ball.hide();
    ctx.ballPos = pos;
    prevPos = pos;
  };

  game.sync = sync;
  return game;
}
