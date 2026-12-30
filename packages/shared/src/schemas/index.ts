import { BINGO_PATTERNS } from '@sopa/bingo-engine';
import { CATEGORIES, DIRECTIONS, MAX_BOARD_SIZE, MAX_WORDS, maxWordsForSize, MIN_BOARD_SIZE } from '@sopa/engine';
import type { CategoryId } from '@sopa/engine';
import { CROSSWORD_LEVELS, CROSSWORD_THEMES } from '@sopa/crossword-engine';
import type { CrosswordThemeId } from '@sopa/crossword-engine';
import { DOMINO_GOALS, DOMINO_MODES, PARTNERS, RULES } from '@sopa/domino-engine';
import { SLIDE_SIZES } from '@sopa/fifteen-engine';
import { ANSWER_MAX, CATEGORY_MAX, LETTERS, MAX_CATEGORIES, MIN_CATEGORIES, normalizeStopAnswer, playableLetters } from '@sopa/stop-game-engine';
import { SUDOKU_LEVELS } from '@sopa/sudoku-engine';
import { z } from 'zod';
import {
  BINGO_PACES, AVATAR_COUNT, DOMINO_SEATS, DOMINO_TURNS, GAME_IDS, MAX_PLAYERS, MIN_PLAYERS, NICKNAME_MAX, REACTIONS, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH,
  ROOM_NAME_MAX, SCORE_DURATIONS, SUQUIKA_DURATIONS, TERMINE_DURATIONS, TERMINE_GRACES, TERMINE_ROUNDS,
} from '../constants';

/** Texto corto visible: sin caracteres de control ni invisibles y con espacios colapsados. */
const visibleText = (max: number, min = 1) =>
  z
    .string()
    .max(max * 4)
    .transform((s) => s.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(min).max(max));

export const nicknameSchema = visibleText(NICKNAME_MAX);
export const roomNameSchema = visibleText(ROOM_NAME_MAX);
export const avatarSchema = z.number().int().min(0).max(AVATAR_COUNT - 1);

export const profileSchema = z.object({ nickname: nicknameSchema, avatar: avatarSchema });
export type Profile = z.infer<typeof profileSchema>;

const categoryIds = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];
export const themeSchema = z.enum(['todas', ...categoryIds]);
export const difficultySchema = z.enum(['facil', 'media', 'dificil', 'experto', 'personalizada']);
export const directionsSchema = z
  .array(z.enum(DIRECTIONS))
  .min(2, 'Elige al menos dos direcciones')
  .max(DIRECTIONS.length)
  .refine((d) => new Set(d).size === d.length, 'Direcciones repetidas');

export const puzzleConfigSchema = z
  .object({
    difficulty: difficultySchema,
    theme: themeSchema,
    size: z.number().int().min(MIN_BOARD_SIZE).max(MAX_BOARD_SIZE),
    wordCount: z.number().int().min(3).max(MAX_WORDS),
    directions: directionsSchema,
  })
  .refine((c) => c.wordCount <= maxWordsForSize(c.size), 'Demasiadas palabras para ese tamaño');
export type PuzzleConfig = z.infer<typeof puzzleConfigSchema>;

export const gameIdSchema = z.enum(GAME_IDS);
const modeSchema = z.enum(['race', 'score']);
export type GameMode = z.infer<typeof modeSchema>;
const maxPlayersSchema = z.number().int().min(MIN_PLAYERS).max(MAX_PLAYERS);

export const sopaRoomConfigSchema = puzzleConfigSchema.safeExtend({
  game: z.literal('sopa-boba'),
  mode: modeSchema,
  durationSec: z.literal(SCORE_DURATIONS),
  maxPlayers: maxPlayersSchema,
});
export type SopaRoomConfig = z.infer<typeof sopaRoomConfigSchema>;

export const suquikaRoomConfigSchema = z.object({
  game: z.literal('suquika'),
  difficulty: z.enum(SUDOKU_LEVELS),
  mode: modeSchema,
  durationSec: z.literal(SUQUIKA_DURATIONS),
  /** Con vidas, al tercer error quedas fuera. Las salas de antes siempre las tenían. */
  lives: z.boolean().default(true),
  maxPlayers: maxPlayersSchema,
});
export type SuquikaRoomConfig = z.infer<typeof suquikaRoomConfigSchema>;

const crosswordThemeIds = CROSSWORD_THEMES.map((t) => t.id) as [CrosswordThemeId, ...CrosswordThemeId[]];
export const cruzaoRoomConfigSchema = z.object({
  game: z.literal('cruzao'),
  difficulty: z.enum(CROSSWORD_LEVELS),
  theme: z.enum(['todos', ...crosswordThemeIds]),
  mode: modeSchema,
  durationSec: z.literal(SCORE_DURATIONS),
  maxPlayers: maxPlayersSchema,
});
export type CruzaoRoomConfig = z.infer<typeof cruzaoRoomConfigSchema>;

/** Identificadores conocidos o nombres inventados por la sala. */
export const stopCategoriesSchema = z
  .array(visibleText(CATEGORY_MAX))
  .min(MIN_CATEGORIES)
  .max(MAX_CATEGORIES)
  .refine((c) => new Set(c.map(normalizeStopAnswer)).size === c.length, 'Categorías repetidas');

export const termineRoomConfigSchema = z
  .object({
    game: z.literal('termine'),
    mode: z.literal('score'),
    categories: stopCategoriesSchema,
    rounds: z.literal(TERMINE_ROUNDS),
    durationSec: z.literal(TERMINE_DURATIONS),
    graceSec: z.literal(TERMINE_GRACES),
    /** Letras que no pueden salir, juntas en un texto. */
    excluded: z.string().max(LETTERS.length).regex(/^[A-ZÑ]*$/),
    maxPlayers: maxPlayersSchema,
  })
  .refine((c) => playableLetters(c.categories, c.excluded).length >= c.rounds, 'Quedan pocas letras para esas rondas');
export type TermineRoomConfig = z.infer<typeof termineRoomConfigSchema>;

/** Hoja de respuestas: una por categoría, vacía si falta. */
export const answersSchema = z.array(visibleText(ANSWER_MAX, 0)).max(MAX_CATEGORIES);

export const dailySubmitSchema = z.object({
  day: z.iso.date(),
  answers: z.array(visibleText(ANSWER_MAX, 0)).max(40),
});

export const bingoRoomConfigSchema = z.object({
  game: z.literal('bingo'),
  mode: z.literal('race'),
  pattern: z.enum(BINGO_PATTERNS),
  paceSec: z.literal(BINGO_PACES),
  maxPlayers: maxPlayersSchema,
});
export type BingoRoomConfig = z.infer<typeof bingoRoomConfigSchema>;

export const quinceRoomConfigSchema = z.object({
  game: z.literal('quince'),
  mode: z.literal('race'),
  size: z.literal(SLIDE_SIZES),
  maxPlayers: maxPlayersSchema,
});
export type QuinceRoomConfig = z.infer<typeof quinceRoomConfigSchema>;

export const dominoRoomConfigSchema = z.object({
  game: z.literal('domino'),
  mode: z.literal('race'),
  /** Parejas, Pintintín, todos contra todos, mano a mano o americano. */
  style: z.enum(DOMINO_MODES).default('parejas'),
  goal: z.literal(DOMINO_GOALS),
  /** Capicúa, paso corrido y pase de salida. */
  bonuses: z.boolean(),
  turnSec: z.literal(DOMINO_TURNS),
  /** Con quién hace pareja la primera persona de la sala, por orden de llegada. */
  partner: z.literal(PARTNERS),
  maxPlayers: z.number().int().min(MIN_PLAYERS).max(DOMINO_SEATS),
}).refine((c) => c.maxPlayers <= RULES[c.style].seats, { path: ['maxPlayers'] });
export type DominoRoomConfig = z.infer<typeof dominoRoomConfigSchema>;

export type RoomConfig = SopaRoomConfig | SuquikaRoomConfig | CruzaoRoomConfig | TermineRoomConfig | BingoRoomConfig | QuinceRoomConfig | DominoRoomConfig;
/** Las pestañas abiertas antes de WorkPlayRoom no envían `game`: solo existía Sopa Boba. */
export function withGame(config: unknown): unknown {
  return typeof config === 'object' && config !== null && !('game' in config) ? { game: 'sopa-boba', ...config } : config;
}
export const roomConfigSchema = z.preprocess(
  withGame,
  z.discriminatedUnion('game', [sopaRoomConfigSchema, suquikaRoomConfigSchema, cruzaoRoomConfigSchema, termineRoomConfigSchema, bingoRoomConfigSchema, quinceRoomConfigSchema, dominoRoomConfigSchema]),
);

export const roomCodeSchema = z
  .string()
  .max(32)
  .transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, ''))
  .pipe(z.string().regex(new RegExp(`^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`)));

export const createRoomSchema = z.object({ name: roomNameSchema, config: roomConfigSchema });
export type CreateRoomInput = z.infer<typeof createRoomSchema>;

export const cellSchema = z.object({
  row: z.number().int().min(0).max(MAX_BOARD_SIZE - 1),
  col: z.number().int().min(0).max(MAX_BOARD_SIZE - 1),
});
export const reactionSchema = z.enum(REACTIONS);
