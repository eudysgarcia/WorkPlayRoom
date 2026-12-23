import { CATEGORIES, DIRECTIONS, MAX_BOARD_SIZE, maxWordsForSize, MIN_BOARD_SIZE } from '@sopa/engine';
import type { CategoryId } from '@sopa/engine';
import { z } from 'zod';
import {
  AVATAR_COUNT, MAX_PLAYERS, MIN_PLAYERS, NICKNAME_MAX, REACTIONS, ROOM_CODE_ALPHABET, ROOM_CODE_LENGTH,
  ROOM_NAME_MAX, SCORE_DURATIONS,
} from '../constants';

/** Texto corto visible: sin caracteres de control ni invisibles y con espacios colapsados. */
const visibleText = (max: number) =>
  z
    .string()
    .max(max * 4)
    .transform((s) => s.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim())
    .pipe(z.string().min(1).max(max));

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
    wordCount: z.number().int().min(3).max(25),
    directions: directionsSchema,
  })
  .refine((c) => c.wordCount <= maxWordsForSize(c.size), 'Demasiadas palabras para ese tamaño');
export type PuzzleConfig = z.infer<typeof puzzleConfigSchema>;

export const roomConfigSchema = puzzleConfigSchema.safeExtend({
  mode: z.enum(['race', 'score']),
  durationSec: z.literal(SCORE_DURATIONS),
  maxPlayers: z.number().int().min(MIN_PLAYERS).max(MAX_PLAYERS),
});
export type RoomConfig = z.infer<typeof roomConfigSchema>;
export type GameMode = RoomConfig['mode'];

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
