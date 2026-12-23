import { useSettings } from '../stores/settings';

type Sound = 'found' | 'miss' | 'tick' | 'start' | 'win';

const NOTES: Readonly<Record<Sound, readonly (readonly [frequency: number, at: number, duration: number])[]>> = {
  found: [[660, 0, 0.09], [880, 0.07, 0.14]],
  miss: [[190, 0, 0.09]],
  tick: [[520, 0, 0.07]],
  start: [[520, 0, 0.1], [780, 0.09, 0.22]],
  win: [[523, 0, 0.14], [659, 0.12, 0.14], [784, 0.24, 0.14], [1047, 0.36, 0.35]],
};

let context: AudioContext | null = null;

/** Sonidos sintetizados: sin archivos que descargar. */
export function playSound(sound: Sound): void {
  if (!useSettings.getState().sound) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    for (const [frequency, at, duration] of NOTES[sound]) {
      const start = context.currentTime + at;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = 'triangle';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    }
  } catch {
    // Sin audio disponible el juego sigue igual.
  }
}
