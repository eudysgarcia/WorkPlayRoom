/**
 * Lista propia de clásicos. Suenan desde el reproductor oficial de YouTube, en los canales de los artistas
 * o de sus disqueras: aquí solo está el identificador, nunca el audio.
 */
export const BACHATAS: readonly { id: string; title: string; artist: string }[] = [
  { id: 'DjJRzoqcSN8', title: 'Voy pa’llá', artist: 'Anthony Santos' },
  { id: 'zQFtob3uCKA', title: 'Obsesión', artist: 'Aventura' },
  { id: '1jlGPsNw0fw', title: 'Nereyda', artist: 'Raulín Rodríguez' },
  { id: 'OCtF5cY1h70', title: 'Princesa', artist: 'Frank Reyes' },
  { id: 'WfMO_AETgB0', title: 'Bachata rosa', artist: 'Juan Luis Guerra' },
  { id: '8_uyon2-y3g', title: 'La avispa', artist: 'Zacarías Ferreira' },
  { id: 'KBHCMzJ6QkQ', title: 'Hoja en blanco', artist: 'Monchy & Alexandra' },
  { id: 'Z9ezILgt7Qw', title: 'Volvió el dolor', artist: 'Luis Vargas' },
  { id: 'QFs3PIZb3js', title: 'Propuesta indecente', artist: 'Romeo Santos' },
  { id: 'NhOwJIuAHAw', title: 'Inténtalo tú', artist: 'Joe Veras' },
  { id: 'l_RoJAgIO_c', title: 'Vagabundo, borracho y loco', artist: 'Kiko Rodríguez' },
  { id: 'fdF8Yb8W5Js', title: 'Así te amo', artist: 'Elvis Martínez' },
  { id: 'XJDC9uEMOF0', title: 'Corazón bonito', artist: 'Anthony Santos' },
  { id: 'm7TDmAsgVfA', title: 'Corazón sin cara', artist: 'Prince Royce' },
  { id: '-Bf_pjmKRyo', title: 'Llora alma mía', artist: 'Yoskar Sarante' },
  { id: 'KOdZMJw0vx4', title: 'Moriré bebiendo', artist: 'Teodoro Reyes' },
  { id: 'EoJnN6abb5g', title: 'Un beso', artist: 'Aventura' },
  { id: 'rfSALENt_PU', title: 'Medicina de amor', artist: 'Raulín Rodríguez' },
  { id: '5S7X-ozsN5M', title: 'Me voy', artist: 'Héctor Acosta «El Torito»' },
  { id: 'v0ckuv1xBm0', title: 'Burbujas de amor', artist: 'Juan Luis Guerra' },
  { id: 'qvCpvalIJcQ', title: 'Tú eres ajena', artist: 'Frank Reyes' },
  { id: 'tFQjpE2t9qw', title: 'Dime qué faltó', artist: 'Zacarías Ferreira' },
  { id: 'ObR1TL36pLo', title: 'Dos locos', artist: 'Monchy & Alexandra' },
  { id: 'aEIuFy09ekY', title: 'Por mi timidez', artist: 'Anthony Santos' },
];

/** El reproductor empezando por esa bachata; sigue con las demás y vuelve a empezar. */
export function playerUrl(start: number): string {
  const ids = BACHATAS.map((b) => b.id);
  const [first = '', ...rest] = [...ids.slice(start), ...ids.slice(0, start)];
  const params = new URLSearchParams({ autoplay: '1', playsinline: '1', rel: '0', loop: '1', hl: 'es', playlist: [...rest, first].join(',') });
  return `https://www.youtube-nocookie.com/embed/${first}?${params}`;
}
