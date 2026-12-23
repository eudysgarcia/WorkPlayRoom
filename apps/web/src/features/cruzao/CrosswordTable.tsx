import { cellMap, cellsOf } from '@sopa/crossword-engine';
import type { CrosswordDirection, CrosswordEntryView, CrosswordView } from '@sopa/crossword-engine';
import { normalizeWord } from '@sopa/engine/normalize';
import { Check, ChevronLeft, ChevronRight, Delete } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react';
import type { Cells } from '../../stores/drafts';
import { GameLayout } from '../gameplay/GameLayout';

interface CrosswordTableProps {
  puzzle: CrosswordView;
  letters: Cells;
  /** Casillas fijas: resueltas o reveladas. */
  locked: ReadonlySet<number>;
  wrong: ReadonlySet<number>;
  disabled?: boolean;
  onWrite: (cell: number, letter: string | null) => void;
  /** Herramientas del modo, según la palabra y la casilla elegidas. */
  tools?: (entry: CrosswordEntryView, cell: number) => ReactNode;
  message?: ReactNode;
  top: ReactNode;
  notice?: ReactNode;
  side?: ReactNode;
}

const KEYS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'] as const;
const ARROWS: Readonly<Record<string, readonly [row: number, col: number]>> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
const NAMES: Readonly<Record<CrosswordDirection, string>> = { across: 'Horizontales', down: 'Verticales' };
const ROW = 'grid grid-flow-col auto-cols-fr gap-1';

/** Tablero, pistas y teclado de Cruzao. Lo usan el modo individual, el reto diario y las salas. */
export function CrosswordTable({ puzzle, letters, locked, wrong, disabled = false, onWrite, tools, message, top, notice, side }: CrosswordTableProps) {
  const { rows, cols, entries } = puzzle;
  const map = useMemo(() => cellMap(puzzle), [puzzle]);
  const numbers = useMemo(() => new Map(entries.map((e) => [e.row * cols + e.col, e.number])), [entries, cols]);
  const [{ cell, direction }, setCursor] = useState(() => {
    const first = entries[0];
    return { cell: first ? first.row * cols + first.col : 0, direction: first?.direction ?? ('across' as CrosswordDirection) };
  });
  const grid = useRef<HTMLDivElement>(null);
  const here = map.get(cell) ?? [];
  const active = here.find((e) => e.direction === direction) ?? here[0] ?? entries[0];
  if (!active) return null;
  const word = cellsOf(puzzle, active);
  // En pantalla primero van las horizontales; el orden para avanzar es el mismo.
  const ordered = [...entries.filter((e) => e.direction === 'across'), ...entries.filter((e) => e.direction === 'down')];
  const isFull = (e: CrosswordEntryView): boolean => cellsOf(puzzle, e).every((c) => letters[c]);

  const go = (to: number, focus = true, dir = direction): void => {
    const options = map.get(to) ?? [];
    setCursor({ cell: to, direction: options.some((e) => e.direction === dir) ? dir : (options[0]?.direction ?? dir) });
    if (focus) grid.current?.querySelector<HTMLElement>(`[data-cell="${to}"]`)?.focus({ preventScroll: true });
  };
  const openEntry = (e: CrosswordEntryView, focus = true): void => {
    const path = cellsOf(puzzle, e);
    go(path.find((c) => !letters[c]) ?? path[0] ?? cell, focus, e.direction);
  };
  /** Siguiente palabra pendiente; si no queda ninguna, la de al lado. */
  const turn = (step: 1 | -1, focus: boolean): void => {
    const at = ordered.indexOf(active);
    const around = ordered.map((_, i) => ordered[(at + step * (i + 1) + ordered.length * 2) % ordered.length]).filter((e) => e !== undefined);
    const next = around.find((e) => !isFull(e)) ?? around[0];
    if (next) openEntry(next, focus);
  };
  const type = (letter: string, focus: boolean): void => {
    if (disabled) return;
    if (!locked.has(cell)) onWrite(cell, letter);
    const next = word[word.indexOf(cell) + 1];
    if (next !== undefined) go(next, focus);
  };
  const erase = (focus: boolean): void => {
    if (disabled) return;
    const previous = word[word.indexOf(cell) - 1];
    if (letters[cell] && !locked.has(cell)) return onWrite(cell, null);
    if (previous === undefined) return;
    if (!locked.has(previous)) onWrite(previous, null);
    go(previous, focus);
  };
  const flip = (): void => {
    const other = here.find((e) => e.direction !== active.direction);
    if (other) setCursor({ cell, direction: other.direction });
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = ARROWS[e.key];
    const letter = e.key.length === 1 ? normalizeWord(e.key) : '';
    if (arrow) {
      let [row, col] = [Math.floor(cell / cols) + arrow[0], (cell % cols) + arrow[1]];
      while (row >= 0 && col >= 0 && row < rows && col < cols && !map.has(row * cols + col)) [row, col] = [row + arrow[0], col + arrow[1]];
      if (row >= 0 && col >= 0 && row < rows && col < cols) go(row * cols + col, true, arrow[0] === 0 ? 'across' : 'down');
    } else if (letter) type(letter, true);
    else if (e.key === 'Backspace' || e.key === 'Delete') erase(true);
    else if (e.key === ' ') flip();
    else if (e.key === 'Enter') turn(e.shiftKey ? -1 : 1, true);
    else return;
    e.preventDefault();
  };

  return (
    <GameLayout
      size={cols} ratio={cols / rows} reserve="11rem" top={top}
      board={
        <>
          <div
            ref={grid} role="grid" aria-label="Crucigrama" data-testid="crossword" onKeyDown={onKeyDown}
            className="mx-auto grid w-full touch-manipulation gap-0.5 overflow-hidden rounded-2xl border-3 border-pearl bg-pearl select-none pointer-coarse:max-w-[calc((100dvh-25rem)*var(--ratio))]"
            style={{ '--ratio': cols / rows } as CSSProperties}
          >
            {Array.from({ length: rows }, (_, row) => (
              <div role="row" key={row} className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
                {Array.from({ length: cols }, (_, col) => {
                  const id = row * cols + col;
                  if (!map.has(id)) return <div key={col} role="gridcell" aria-label="Bloqueada" className="aspect-square" />;
                  const letter = letters[id];
                  const isActive = id === cell;
                  const isWrong = wrong.has(id);
                  const background = isActive ? 'bg-mango text-night' : isWrong ? 'bg-coral text-night' : word.includes(id) ? 'bg-pea text-night' : 'bg-surface';
                  const state = isWrong ? ', incorrecta' : locked.has(id) ? ', resuelta' : '';
                  return (
                    <div
                      key={col} role="gridcell" data-cell={id} data-letter={letter} tabIndex={isActive ? 0 : -1} aria-selected={isActive}
                      aria-label={`Fila ${row + 1}, columna ${col + 1}: ${letter ?? 'vacía'}${state}`}
                      onClick={() => (isActive ? flip() : go(id))}
                      className={`relative grid aspect-square min-w-0 cursor-pointer place-items-center rounded-[3px] font-display text-[clamp(0.95rem,4.6vmin,1.75rem)] font-bold leading-none focus-visible:-outline-offset-3 ${background} ${isWrong && isActive ? 'ring-4 ring-coral ring-inset' : ''}`}
                    >
                      {numbers.has(id) && <span aria-hidden className="absolute left-1 top-1 font-sans text-[clamp(0.45rem,1.7vmin,0.7rem)] font-medium leading-none">{numbers.get(id)}</span>}
                      {letter && <span className={`pt-1 ${isWrong ? 'line-through decoration-2' : ''} ${locked.has(id) && !isActive ? 'underline decoration-matcha-deep decoration-3 underline-offset-2' : ''}`}>{letter}</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {notice}
          <div className="mt-3 flex items-stretch gap-1 rounded-2xl bg-pea p-1 text-night">
            <button type="button" aria-label="Pista anterior" className="grid w-11 shrink-0 place-items-center" onClick={() => turn(-1, false)}><ChevronLeft className="size-6" /></button>
            <button type="button" data-testid="clue" onClick={flip} className="min-h-12 flex-1 text-left leading-tight font-medium"><strong>{active.number} {active.direction === 'across' ? 'horizontal' : 'vertical'}</strong> · {active.clue} ({active.length})</button>
            <button type="button" aria-label="Pista siguiente" className="grid w-11 shrink-0 place-items-center" onClick={() => turn(1, false)}><ChevronRight className="size-6" /></button>
          </div>
          <div role="group" aria-label="Teclado" className="mt-2 grid gap-1 pointer-fine:hidden">
            {KEYS.map((row, i) => (
              <div key={row} className={ROW}>
                {[...row].map((k) => <button key={k} type="button" disabled={disabled} onClick={() => type(k, false)} className="min-h-11 rounded-lg bg-surface pt-1 font-display text-xl font-bold active:bg-mango">{k}</button>)}
                {i === 2 && <button type="button" aria-label="Borrar letra" disabled={disabled} onClick={() => erase(false)} className="col-span-3 grid min-h-11 place-items-center rounded-lg bg-surface active:bg-mango"><Delete className="size-5" /></button>}
              </div>
            ))}
          </div>
        </>
      }
      words={
        <div className="grid gap-3">
          {tools && <div role="group" aria-label="Ayudas" className="grid auto-cols-fr grid-flow-col gap-1.5">{tools(active, cell)}</div>}
          <p role="status" className="min-h-6 text-pretty font-medium">{message}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:max-h-[calc(100dvh-18rem)] lg:grid-cols-1 lg:overflow-y-auto">
            {(['across', 'down'] as const).map((dir) => (
              <section key={dir} aria-label={NAMES[dir]}>
                <h2 className="mb-1 text-xl">{NAMES[dir]}</h2>
                <ol>
                  {ordered.filter((e) => e.direction === dir).map((e) => {
                    const done = cellsOf(puzzle, e).every((c) => locked.has(c));
                    return (
                      <li key={e.id}>
                        <button type="button" aria-current={e === active || undefined} onClick={() => openEntry(e)} className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-1 text-left leading-snug ${e === active ? 'bg-pea text-night' : ''}`}>
                          <span className="w-6 shrink-0 font-display text-lg font-bold">{e.number}</span>
                          <span className={`flex-1 ${done ? 'opacity-65' : ''}`}>{e.clue} ({e.length})</span>
                          {done ? <Check className="size-5 shrink-0" aria-label="Resuelta" /> : isFull(e) && <span className="shrink-0 text-sm opacity-70">llena</span>}
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </section>
            ))}
          </div>
        </div>
      }
      side={side}
    />
  );
}
