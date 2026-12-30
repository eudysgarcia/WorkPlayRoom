import { BONUS, RULES } from '@sopa/domino-engine';
import type { Bonus, DominoMode } from '@sopa/domino-engine';
import { tileCount } from '@sopa/fifteen-engine';
import { DOMINO_SEATS, GAME_IDS, MAX_PLAYERS } from '@sopa/shared';
import type { GameId, RoomConfig } from '@sopa/shared';
import { categoryLabel, DEFAULT_CATEGORIES, DEFAULT_EXCLUDED, playableLetters } from '@sopa/stop-game-engine';
import { difficultyLabel, presetConfig, themeLabel } from '../components/PuzzleFields';
import { plural } from '../services/format';
import { DOMINO_LABELS, PATTERN_LABELS } from '../services/labels';
import { themeName } from '../stores/cruzao';

export const APP_NAME = 'WorkPlayRoom';

interface GameInfo {
  readonly id: GameId;
  readonly name: string;
  readonly tagline: string;
  /** Qué se cuenta al avanzar. */
  readonly unit: readonly [one: string, many: string];
  readonly status: 'available' | 'development' | 'soon';
}

/** Catálogo del panel. Un juego nuevo se añade aquí, en `GAME_IDS` y en `dealBoards` del backend. */
export const GAMES: Readonly<Record<GameId, GameInfo>> = {
  'sopa-boba': {
    id: 'sopa-boba',
    name: 'Sopa Boba',
    tagline: 'Sopa de letras entre amigos: las mismas palabras, un tablero distinto para cada quien.',
    unit: ['palabra', 'palabras'],
    status: 'available',
  },
  suquika: {
    id: 'suquika',
    name: 'Suquika',
    tagline: 'Sudoku con chispa: el mismo tablero para todos, con tres vidas o sin ellas.',
    unit: ['casilla', 'casillas'],
    status: 'available',
  },
  cruzao: {
    id: 'cruzao',
    name: 'Cruzao',
    tagline: 'Conecta las pistas, descubre las palabras y completa el tablero.',
    unit: ['palabra', 'palabras'],
    status: 'available',
  },
  termine: {
    id: 'termine',
    name: 'Termine',
    tagline: 'Piensa rápido, encuentra respuestas y gana la ronda antes que los demás.',
    unit: ['respuesta', 'respuestas'],
    status: 'available',
  },
  bingo: {
    id: 'bingo',
    name: 'Bingo',
    tagline: 'Las mismas bolas para todos y un cartón para cada quien. Canta antes que nadie.',
    unit: ['casilla', 'casillas'],
    status: 'available',
  },
  quince: {
    id: 'quince',
    name: 'Quince',
    tagline: 'Desliza las fichas y ponlas en orden. La misma mezcla para todos: gana quien acabe primero.',
    unit: ['ficha en su sitio', 'fichas en su sitio'],
    status: 'available',
  },
  domino: {
    id: 'domino',
    name: 'Dominó',
    tagline: 'Parejas, Pintintín, mano a mano, todos contra todos o americano. Siéntate, que se reparte.',
    unit: ['punto', 'puntos'],
    status: 'available',
  },
};

export const GAME_LIST: readonly GameInfo[] = GAME_IDS.map((id) => GAMES[id]);

export function asGameId(value: string | undefined): GameId | null {
  return GAME_IDS.find((id) => id === value) ?? null;
}

export const countUnits = (game: GameId, n: number): string => plural(n, ...GAMES[game].unit);

export function defaultRoomConfig(game: GameId, maxPlayers = MAX_PLAYERS): RoomConfig {
  switch (game) {
    case 'sopa-boba': return { game, ...presetConfig('media'), mode: 'race', durationSec: 180, maxPlayers };
    case 'suquika': return { game, difficulty: 'facil', mode: 'race', durationSec: 600, lives: true, maxPlayers };
    case 'cruzao': return { game, difficulty: 'facil', theme: 'todos', mode: 'race', durationSec: 300, maxPlayers };
    case 'termine': return { game, mode: 'score', categories: [...DEFAULT_CATEGORIES], rounds: 5, durationSec: 90, graceSec: 10, excluded: DEFAULT_EXCLUDED, maxPlayers };
    case 'bingo': return { game, mode: 'race', pattern: 'linea', paceSec: 6, maxPlayers };
    case 'quince': return { game, mode: 'race', size: 4, maxPlayers };
    case 'domino': return { game, mode: 'race', style: 'parejas', goal: 200, bonuses: true, turnSec: 30, partner: 2, maxPlayers: DOMINO_SEATS };
  }
}

const BONUS_NAMES: Readonly<Record<Bonus, string>> = { capicua: 'capicúa', 'paso-corrido': 'paso corrido', 'pase-de-salida': 'pase de salida' };
/** Los premios de un modo de Dominó, en una frase. */
export const bonusList = (mode: DominoMode): string => RULES[mode].bonuses.map((b) => BONUS_NAMES[b]).join(', ').replace(/, ([^,]*)$/, ' o $1');

const modeLabel = (config: RoomConfig): string => (config.mode === 'race' ? 'Carrera' : 'Puntuación');

export function configRows(config: RoomConfig): [label: string, value: string][] {
  if (config.game === 'termine') {
    return [
      ['Juego', GAMES.termine.name],
      ['Rondas', config.durationSec === 0 ? `${config.rounds}, sin tiempo` : `${config.rounds} de ${config.durationSec} s`],
      ['Categorías', config.categories.map(categoryLabel).join(', ')],
      ['Puntos', 'Los pone la sala: 0, 25, 50 o 100'],
      ['Tras «¡Terminé!»', config.durationSec === 0 ? 'Conteo del 1 al 10' : config.graceSec === 0 ? 'Se cierra al momento' : `${config.graceSec} s más`],
      ['Letras', `${playableLetters(config.categories, config.excluded).length} en juego`],
    ];
  }
  if (config.game === 'bingo') return [['Juego', GAMES.bingo.name], ['Para ganar', PATTERN_LABELS[config.pattern]], ['Ritmo', `Una bola cada ${config.paceSec} s`]];
  if (config.game === 'quince') return [['Juego', GAMES.quince.name], ['Modalidad', 'Carrera'], ['Tablero', `${config.size}×${config.size}, ${tileCount(config.size)} fichas`]];
  if (config.game === 'domino') {
    return [
      ['Juego', GAMES.domino.name], ['Modo', DOMINO_LABELS[config.style]], ['Se juega a', `${config.goal} puntos`],
      ...(RULES[config.style].bonuses.length > 0 ? ([['Premios', config.bonuses ? `${BONUS} por ${bonusList(config.style)}` : 'Sin premios']] as [string, string][]) : []), ['Por turno', `${config.turnSec} s`],
    ];
  }
  return [
    ['Juego', GAMES[config.game].name],
    ['Modalidad', config.mode === 'race' ? 'Carrera' : `Puntuación, ${config.durationSec / 60} min`],
    ['Dificultad', difficultyLabel(config.difficulty)],
    ...(config.game === 'suquika' ? ([['Vidas', config.lives ? 'Tres por persona' : 'Sin vidas']] as [string, string][]) : []),
    ...(config.game === 'sopa-boba'
      ? ([['Tema', themeLabel(config.theme)], ['Tablero', `${config.size}×${config.size}, ${config.wordCount} palabras`]] as [string, string][])
      : config.game === 'cruzao' ? ([['Tema', themeName(config.theme)]] as [string, string][]) : []),
  ];
}

export function configLine(config: RoomConfig): string {
  if (config.game === 'termine') return [GAMES.termine.name, config.durationSec === 0 ? `${config.rounds} rondas sin tiempo` : `${config.rounds} rondas de ${config.durationSec} s`].join(' · ');
  if (config.game === 'bingo') return [GAMES.bingo.name, PATTERN_LABELS[config.pattern], `una bola cada ${config.paceSec} s`].join(' · ');
  if (config.game === 'quince') return [GAMES.quince.name, 'Carrera', `${config.size}×${config.size}`].join(' · ');
  if (config.game === 'domino') return [GAMES.domino.name, DOMINO_LABELS[config.style], `a ${config.goal} puntos`].join(' · ');
  const parts = [GAMES[config.game].name, modeLabel(config), difficultyLabel(config.difficulty)];
  if (config.game === 'sopa-boba') parts.push(themeLabel(config.theme));
  if (config.game === 'suquika' && !config.lives) parts.push('sin vidas');
  if (config.game === 'cruzao') parts.push(themeName(config.theme));
  return parts.join(' · ');
}
