import { newRun, playTaps } from '@sopa/fifteen-engine';
import type { ClientPayload } from '@sopa/shared';
import { beforeEach, expect, it, vi } from 'vitest';
import { useSlides } from '../../apps/web/src/stores/slides';

const sent = vi.hoisted(() => [] as unknown[]);
vi.mock('../../apps/web/src/stores/room', () => ({ sendQuietly: (_: string, payload: unknown) => sent.push(payload) }));

const START = newRun([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 0, 15]);
const TAPS = [10, 9, 13, 14];
const after = (n: number) => {
  const run = playTaps(START, 4, TAPS.slice(0, n));
  if (!run) throw new Error();
  return run;
};
const batches = (): ClientPayload<'quince:move'>[] => sent.splice(0) as ClientPayload<'quince:move'>[];

beforeEach(() => {
  vi.useFakeTimers();
  useSlides.setState({ gameId: null });
  useSlides.getState().sync('g', 4, START);
  sent.length = 0;
});

it('mueve al instante y envía los toques en un solo lote', () => {
  const { tap } = useSlides.getState();
  expect(TAPS.map(tap)).toEqual([true, true, true, true]);
  expect(tap(0)).toBe(false);
  expect(useSlides.getState().run).toEqual(after(4));
  expect(batches()).toEqual([]);
  vi.advanceTimersByTime(300);
  expect(batches()).toEqual([{ from: 0, cells: TAPS }]);
  vi.advanceTimersByTime(1000);
  expect(batches()).toEqual([]);
});

it('al reconectar conserva lo jugado y reenvía solo lo que el servidor no tenía', () => {
  TAPS.forEach((cell) => useSlides.getState().tap(cell));
  vi.advanceTimersByTime(300);
  batches();
  useSlides.getState().sync('g', 4, after(1));
  expect(useSlides.getState().run).toEqual(after(4));
  expect(batches()).toEqual([{ from: 1, cells: TAPS.slice(1) }]);
});

it('si el tablero del servidor no coincide, manda el del servidor', () => {
  TAPS.forEach((cell) => useSlides.getState().tap(cell));
  const other = playTaps(START, 4, [13]);
  if (!other) throw new Error();
  useSlides.getState().sync('g', 4, other);
  expect(useSlides.getState().run).toEqual(other);
  expect(batches()).toEqual([]);
});

it('el toque que resuelve sale sin esperar', () => {
  useSlides.getState().tap(15);
  expect(batches()).toEqual([{ from: 0, cells: [15] }]);
});
