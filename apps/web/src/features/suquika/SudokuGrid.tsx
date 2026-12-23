import { boxOf, colOf, rowOf } from '@sopa/sudoku-engine';
import type { Notes } from '@sopa/sudoku-engine';
import type { PlacedDigit } from '@sopa/shared';
import { useRef } from 'react';
import type { KeyboardEvent } from 'react';

interface SudokuGridProps {
  puzzle: string;
  entries: Readonly<Record<number, number>>;
  notes: Notes;
  selected: number;
  wrong: readonly number[];
  /** Casillas que señala una pista. */
  marked: readonly number[];
  /** Número enviado que aún no confirma el servidor. */
  pending: PlacedDigit | null;
  onSelect: (cell: number) => void;
  onKey: (key: string) => boolean;
}

const ARROWS: Readonly<Record<string, readonly [row: number, col: number]>> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};
const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

export function SudokuGrid({ puzzle, entries, notes, selected, wrong, marked, pending, onSelect, onKey }: SudokuGridProps) {
  const ref = useRef<HTMLDivElement>(null);
  const digitAt = (cell: number): number => Number(puzzle[cell]) || (entries[cell] ?? 0);
  const active = digitAt(selected);

  const onKeyDown = (e: KeyboardEvent): void => {
    const arrow = ARROWS[e.key];
    if (arrow) {
      const next = ((rowOf(selected) + arrow[0] + 9) % 9) * 9 + ((colOf(selected) + arrow[1] + 9) % 9);
      onSelect(next);
      ref.current?.querySelector<HTMLElement>(`[data-cell="${next}"]`)?.focus();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') onKey('u');
    else if (e.ctrlKey || e.metaKey || e.altKey || !onKey(e.key)) return;
    e.preventDefault();
  };

  return (
    <div
      ref={ref} role="grid" aria-label="Sudoku" data-testid="sudoku" onKeyDown={onKeyDown}
      className="aspect-square w-full touch-manipulation overflow-hidden rounded-2xl border-3 border-ink bg-surface select-none"
    >
      {NINE.map((row) => (
        <div role="row" key={row} className="grid h-1/9 grid-cols-9">
          {NINE.map((col) => {
            const cell = row * 9 + col;
            const given = puzzle[cell] !== '0';
            const digit = digitAt(cell);
            const isWrong = wrong.includes(cell);
            const isSelected = cell === selected;
            const waiting = pending?.cell === cell ? pending.digit : 0;
            const isPeer = rowOf(selected) === row || colOf(selected) === col || boxOf(selected) === boxOf(cell);
            const marks = notes[cell] ?? [];
            const background =
              isWrong ? 'bg-coral text-night'
              : isSelected ? 'bg-mango text-night'
              : active > 0 && digit === active ? 'bg-mango/45'
              : marked.includes(cell) ? 'bg-pea/45'
              : isPeer ? 'bg-sunken' : '';
            const label = isWrong ? `${digit}, incorrecto` : digit ? `${digit}${given ? ', pista' : ''}` : marks.length > 0 ? `vacía, notas ${marks.join(' ')}` : 'vacía';
            return (
              <div
                key={col} role="gridcell" data-cell={cell} data-digit={digit || undefined} tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected} aria-label={`Fila ${row + 1}, columna ${col + 1}: ${label}`}
                onClick={() => onSelect(cell)} onFocus={() => onSelect(cell)}
                className={`relative grid min-w-0 cursor-pointer place-items-center font-display text-[clamp(1.25rem,5.6vmin,2.1rem)] leading-none focus-visible:-outline-offset-3 ${background}
                  ${marked.includes(cell) ? 'ring-3 ring-pea-deep ring-inset' : ''} ${isWrong && isSelected ? 'ring-4 ring-mango ring-inset' : ''}
                  ${col === 8 ? '' : col % 3 === 2 ? 'border-r-3 border-r-ink' : 'border-r border-r-line'}
                  ${row === 8 ? '' : row % 3 === 2 ? 'border-b-3 border-b-ink' : 'border-b border-b-line'}`}
              >
                {digit ? <span className={`pt-1 ${given ? 'font-extrabold' : `animate-pop font-bold ${isSelected || isWrong ? '' : 'text-taro-text'}`} ${isWrong ? 'line-through decoration-3' : ''}`}>{digit}</span>
                  : waiting ? <span className="pt-1 font-bold opacity-50">{waiting}</span>
                  : marks.length > 0 && (
                    <span aria-hidden className="grid size-full grid-cols-3 place-items-center p-px font-sans text-[clamp(0.5rem,2vmin,0.75rem)]">
                      {NINE.map((n) => <span key={n}>{marks.includes(n + 1) ? n + 1 : ''}</span>)}
                    </span>
                  )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
