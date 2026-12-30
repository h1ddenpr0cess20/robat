/** The music: the engine's band, playing in the lot's speakers once the sound wakes. */
import { createAudio } from 'madness-classics/audio';
import { createBand, THEMES } from 'madness-classics/music/band';

export const TEMPO = 118;

export function createMusic(settings) {
  let band = null;
  const audio = createAudio({
    storageKey: 'robat.muted', glue: true, volume: { music: settings.music, sfx: settings.sfx },
    onWake(a) { band = createBand(a.ctx, a.music, a.noise); band.start(THEMES.fairground, TEMPO); },
  });
  for (const event of ['pointerdown', 'keydown']) addEventListener(event, () => audio.wake(), { passive: true });
  return { audio, get band() { return band; } };
}
