import { isSolved, newRun, playTaps } from '@sopa/fifteen-engine';
import type { SlideRun, SlideSize } from '@sopa/fifteen-engine';
import { SLIDE_BATCH_MAX } from '@sopa/shared';
import { create } from 'zustand';
import { sendQuietly } from './room';

const SEND_EVERY_MS = 300;

interface SlidesState {
  gameId: string | null;
  size: SlideSize;
  /** Último tablero que confirmó el servidor. */
  base: SlideRun;
  /** Toques desde `base`, enviados o no. */
  log: readonly number[];
  /** Cuántos de `log` ya se enviaron. */
  sent: number;
  /** El tablero que se ve: `base` con todos los toques. */
  run: SlideRun;
  /** Llegó el tablero del servidor: se conserva lo jugado si parte de él y se reenvía lo que le falte. */
  sync: (gameId: string, size: SlideSize, server: SlideRun) => void;
  tap: (cell: number) => boolean;
  flush: () => void;
}

const EMPTY = newRun([]);
const sameTiles = (a: SlideRun, b: SlideRun): boolean => a.tiles.join() === b.tiles.join();
let timer: ReturnType<typeof setTimeout> | undefined;

/** Quince en sala: las fichas se mueven al instante y los toques viajan al servidor en lotes. */
export const useSlides = create<SlidesState>()((set, get) => ({
  gameId: null,
  size: 4,
  base: EMPTY,
  log: [],
  sent: 0,
  run: EMPTY,
  sync: (gameId, size, server) => {
    const { gameId: current, base, log } = get();
    const known = server.taps - base.taps;
    const mine = current === gameId && known >= 0 && known <= log.length ? playTaps(base, size, log.slice(0, known)) : null;
    const rest = mine && sameTiles(mine, server) ? log.slice(known) : [];
    set({ gameId, size, base: server, log: rest, sent: 0, run: playTaps(server, size, rest) ?? server });
    get().flush();
  },
  tap: (cell) => {
    const { run, size, log } = get();
    const next = playTaps(run, size, [cell]);
    if (!next) return false;
    set({ run: next, log: [...log, cell] });
    // Quien termina no debe perder tiempo esperando al siguiente envío.
    if (isSolved(next.tiles)) get().flush();
    else timer ??= setTimeout(() => get().flush(), SEND_EVERY_MS);
    return true;
  },
  flush: () => {
    clearTimeout(timer);
    timer = undefined;
    const { base, log, sent } = get();
    for (let at = sent; at < log.length; at += SLIDE_BATCH_MAX) {
      sendQuietly('quince:move', { from: base.taps + at, cells: log.slice(at, at + SLIDE_BATCH_MAX) });
    }
    set({ sent: log.length });
  },
}));
