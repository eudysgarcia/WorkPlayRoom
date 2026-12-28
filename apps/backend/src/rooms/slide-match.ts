import { createSlide, inPlace, newRun, playTaps } from '@sopa/fifteen-engine';
import type { SlideRun } from '@sopa/fifteen-engine';
import type { ClientPayload, QuinceRoomConfig } from '@sopa/shared';
import type { PlayerState } from './state';

/** Todos parten de la misma mezcla; cada quien, en su propio tablero. */
export function newSlides({ size }: QuinceRoomConfig, seed: string, players: readonly PlayerState[]): Record<string, SlideRun> {
  const tiles = createSlide(size, seed);
  for (const p of players) p.valid = inPlace(tiles);
  return Object.fromEntries(players.map((p) => [p.id, newRun(tiles)]));
}

/** Repite los toques sobre el tablero del servidor. `false`: no parten de él o alguno no vale, y no se aplica ninguno. */
export function moveTiles(slides: Record<string, SlideRun>, { size }: QuinceRoomConfig, playerId: string, { from, cells }: ClientPayload<'quince:move'>): boolean {
  const run = slides[playerId];
  const next = run?.taps === from ? playTaps(run, size, cells) : null;
  if (!next) return false;
  slides[playerId] = next;
  return true;
}
