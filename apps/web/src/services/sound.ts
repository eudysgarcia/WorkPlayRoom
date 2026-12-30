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
let noise: AudioBuffer | null = null;

/** Una ficha contra la madera: un chasquido corto y el golpe sordo de la mesa. */
function knock(audio: AudioContext, start: number, volume: number): void {
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate * 0.12, audio.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 6;
  }
  const [source, filter, click] = [audio.createBufferSource(), audio.createBiquadFilter(), audio.createGain()];
  source.buffer = noise;
  filter.type = 'bandpass';
  filter.frequency.value = 2100 + Math.random() * 700;
  click.gain.value = volume;
  source.connect(filter).connect(click).connect(audio.destination);
  source.start(start);
  const [body, thud] = [audio.createOscillator(), audio.createGain()];
  body.frequency.setValueAtTime(170, start);
  body.frequency.exponentialRampToValueAtTime(70, start + 0.09);
  thud.gain.setValueAtTime(volume * 0.5, start);
  thud.gain.exponentialRampToValueAtTime(0.0001, start + 0.12);
  body.connect(thud).connect(audio.destination);
  body.start(start);
  body.stop(start + 0.14);
}

/** Dominó: `golpe`, una ficha que cae en la mesa; `barajar`, todas a la vez. */
export function playTiles(kind: 'golpe' | 'barajar'): void {
  if (!useSettings.getState().sound) return;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    // El golpe suena cuando la ficha lanzada toca la mesa.
    if (kind === 'golpe') knock(context, context.currentTime + 0.3, 0.9);
    else for (let i = 0; i < 16; i++) knock(context, context.currentTime + i * 0.075 + Math.random() * 0.05, 0.12 + Math.random() * 0.2);
  } catch {
    // Sin audio disponible el juego sigue igual.
  }
}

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
