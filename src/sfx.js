/**
 * The cage's sounds, made with Web Audio (the engine's `audio`), no samples: the machine's wheels whining up and the
 * ball going through them, the crack of the bat (brighter the squarer it is hit), the tick of a foul, the swish of a
 * miss, the nets, the L-screen, the target pads' bell, and the ball dropping on the turf.
 */
export function createSfx(audio) {
  let whine = null, lot = null;
  audio.onWake((a) => {
    whine = a.loop({ source: 'sawtooth', freq: 90, filters: [{ type: 'bandpass', freq: 900, q: 2 }] });
    whine?.set({ gain: 0 });
    // The lot at night: a far hum of traffic and the lights.
    lot = a.loop({ filters: [{ type: 'lowpass', freq: 380 }] });
    lot?.set({ gain: 0.025 });
  });
  const rnd = (a, b) => a + Math.random() * (b - a);
  const sfx = {
    /** The wheels' whine, by how fast they turn (0 to 1 and a bit). */
    hum(level) { whine?.set({ gain: Math.min(0.05, level * 0.045), freq: 60 + level * 160 }); },
    feed() { audio.tone({ freq: 220, to: 160, length: 0.05, gain: 0.12, type: 'triangle' }); audio.burst({ length: 0.35, type: 'bandpass', freq: 1800, q: 3, gain: 0.05 }); },
    /** The ball through the wheels: a rubber thump and a slap. */
    pitch() {
      audio.burst({ length: 0.06, type: 'lowpass', freq: 600, gain: 0.5 });
      audio.tone({ freq: 140, to: 60, length: 0.09, gain: 0.35, type: 'sine' });
      audio.burst({ at: 0.01, length: 0.03, type: 'highpass', freq: 3000, gain: 0.12 });
    },
    cue() { audio.tone({ freq: 880, length: 0.06, gain: 0.08, type: 'square' }); },
    /** The swing through the air. */
    swish(speed = 1) { audio.burst({ length: 0.22, type: 'bandpass', freq: 700, sweep: 2600, q: 1.2, gain: 0.22 * speed }); },
    /** Bat on ball: `quality` 0 (off the handle) to 1 (the sweet spot, squared up). */
    crack(quality) {
      const q = Math.max(0, Math.min(1, quality));
      audio.burst({ length: 0.018, type: 'highpass', freq: 2500 + q * 2500, gain: 0.7 });
      audio.burst({ length: 0.09 + q * 0.05, type: 'bandpass', freq: 1100 + q * 900, q: 3 + q * 4, gain: 0.55 + q * 0.3 });
      audio.tone({ freq: rnd(520, 600) + q * 300, to: 380, length: 0.08 + q * 0.06, gain: 0.25 + q * 0.2, type: 'triangle' });
      // Off the end or in on the hands, the wood buzzes.
      if (q < 0.45) audio.tone({ freq: 170, to: 120, length: 0.18, gain: 0.22, type: 'sawtooth', vibrato: 30 });
    },
    foulTip() { audio.burst({ length: 0.03, type: 'highpass', freq: 3500, gain: 0.3 }); audio.tone({ freq: 900, to: 600, length: 0.04, gain: 0.08, type: 'triangle' }); },
    /** Into the net: a swish of twine and the frame rattling, louder the faster. */
    net(speed) {
      const v = Math.min(1, speed / 40);
      audio.burst({ length: 0.18 + v * 0.1, type: 'bandpass', freq: 1400, sweep: 500, q: 0.8, gain: 0.12 + v * 0.25 });
      if (v > 0.3) audio.tone({ at: 0.03, freq: 410, to: 395, length: 0.35, gain: 0.04 * v, type: 'square', vibrato: 18 });
    },
    /** Off the L-screen's padding or frame. */
    screen(speed) { const v = Math.min(1, speed / 40); audio.burst({ length: 0.08, type: 'lowpass', freq: 500, gain: 0.3 + v * 0.3 }); audio.tone({ freq: 760, to: 700, length: 0.25, gain: 0.06 * v, type: 'triangle' }); },
    floor(speed) { const v = Math.min(1, speed / 15); audio.burst({ length: 0.05, type: 'lowpass', freq: 380, gain: 0.25 * v }); },
    /** A target pad: a bell. */
    bell(center) { audio.jingle(center ? [84, 88, 91, 96] : [81, 85, 88], { step: 0.07, gain: 0.16, length: 0.5, type: 'triangle' }); },
    homeRun() { audio.jingle([72, 76, 79, 84, 79, 84], { step: 0.09, gain: 0.12, length: 0.22, type: 'square' }); },
    whiff() { audio.tone({ freq: 220, to: 140, length: 0.25, gain: 0.08, type: 'triangle' }); },
    click() { audio.tone({ freq: 1200, length: 0.025, gain: 0.06, type: 'square' }); },
    over() { audio.jingle([67, 72, 76, 79], { step: 0.13, gain: 0.12, length: 0.3, type: 'triangle' }); },
    unlock() { audio.jingle([79, 83, 86, 91], { step: 0.08, gain: 0.1, length: 0.2, type: 'triangle' }); },
  };
  return sfx;
}
