import type { RoomMusic } from '@sopa/shared';

/**
 * Lista propia de clásicos. Suenan desde el reproductor oficial de YouTube, en los canales de los artistas
 * o de sus disqueras: aquí solo está el identificador, nunca el audio.
 * El orden y la duración (`seconds`) tienen que ser iguales para toda la sala: de ahí sale por dónde va la música.
 */
export const BACHATAS: readonly { id: string; title: string; artist: string; seconds: number }[] = [
  { id: 'DjJRzoqcSN8', title: 'Voy pa’llá', artist: 'Anthony Santos', seconds: 205 },
  { id: '8_QY5gFQUTg', title: 'Obsesión', artist: 'Aventura', seconds: 255 },
  { id: '1jlGPsNw0fw', title: 'Nereyda', artist: 'Raulín Rodríguez', seconds: 296 },
  { id: 'OCtF5cY1h70', title: 'Princesa', artist: 'Frank Reyes', seconds: 206 },
  { id: 'WfMO_AETgB0', title: 'Bachata rosa', artist: 'Juan Luis Guerra', seconds: 255 },
  { id: '8_uyon2-y3g', title: 'La avispa', artist: 'Zacarías Ferreira', seconds: 263 },
  { id: 'KBHCMzJ6QkQ', title: 'Hoja en blanco', artist: 'Monchy & Alexandra', seconds: 307 },
  { id: 'Z9ezILgt7Qw', title: 'Volvió el dolor', artist: 'Luis Vargas', seconds: 211 },
  { id: 'QFs3PIZb3js', title: 'Propuesta indecente', artist: 'Romeo Santos', seconds: 268 },
  { id: 'NhOwJIuAHAw', title: 'Inténtalo tú', artist: 'Joe Veras', seconds: 245 },
  { id: 'l_RoJAgIO_c', title: 'Vagabundo, borracho y loco', artist: 'Kiko Rodríguez', seconds: 270 },
  { id: 'fdF8Yb8W5Js', title: 'Así te amo', artist: 'Elvis Martínez', seconds: 248 },
  { id: 'XJDC9uEMOF0', title: 'Corazón bonito', artist: 'Anthony Santos', seconds: 267 },
  { id: 'm7TDmAsgVfA', title: 'Corazón sin cara', artist: 'Prince Royce', seconds: 211 },
  { id: '-Bf_pjmKRyo', title: 'Llora alma mía', artist: 'Yoskar Sarante', seconds: 262 },
  { id: 'KOdZMJw0vx4', title: 'Moriré bebiendo', artist: 'Teodoro Reyes', seconds: 195 },
  { id: 'EoJnN6abb5g', title: 'Un beso', artist: 'Aventura', seconds: 261 },
  { id: 'rfSALENt_PU', title: 'Medicina de amor', artist: 'Raulín Rodríguez', seconds: 359 },
  { id: '5S7X-ozsN5M', title: 'Me voy', artist: 'Héctor Acosta «El Torito»', seconds: 242 },
  { id: 'v0ckuv1xBm0', title: 'Burbujas de amor', artist: 'Juan Luis Guerra', seconds: 248 },
  { id: 'qvCpvalIJcQ', title: 'Tú eres ajena', artist: 'Frank Reyes', seconds: 242 },
  { id: 'tFQjpE2t9qw', title: 'Dime qué faltó', artist: 'Zacarías Ferreira', seconds: 255 },
  { id: 'ObR1TL36pLo', title: 'Dos locos', artist: 'Monchy & Alexandra', seconds: 246 },
  { id: 'aEIuFy09ekY', title: 'Por mi timidez', artist: 'Anthony Santos', seconds: 261 },
];

/** El reproductor empezando por esa bachata; sigue con las demás y vuelve a empezar. */
export function playerUrl(start: number): string {
  const ids = BACHATAS.map((b) => b.id);
  const [first = '', ...rest] = [...ids.slice(start), ...ids.slice(0, start)];
  const params = new URLSearchParams({ autoplay: '1', playsinline: '1', rel: '0', loop: '1', hl: 'es', playlist: [...rest, first].join(',') });
  return `https://www.youtube-nocookie.com/embed/${first}?${params}`;
}

/** Qué canción y qué segundo tocan ahora, contando desde que se puso `track`. Tras la última, vuelve a la primera. */
export function positionAt({ track, startedAt }: RoomMusic, now: number): { index: number; second: number } {
  const total = BACHATAS.reduce((sum, b) => sum + b.seconds, 0);
  let index = track % BACHATAS.length;
  let second = (Math.max(0, now - startedAt) / 1000) % total;
  for (;;) {
    const length = BACHATAS[index]?.seconds ?? total;
    if (second < length) return { index, second };
    second -= length;
    index = (index + 1) % BACHATAS.length;
  }
}
