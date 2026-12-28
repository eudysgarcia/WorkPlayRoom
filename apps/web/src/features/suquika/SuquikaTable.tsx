import { MAX_MISTAKES } from '@sopa/sudoku-engine';
import type { Notes } from '@sopa/sudoku-engine';
import type { PlacedDigit } from '@sopa/shared';
import { Eraser, Heart, HeartCrack, PencilLine, Undo2 } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { GameLayout, Stat } from '../gameplay/GameLayout';
import { SudokuGrid } from './SudokuGrid';

export const TOOL = 'flex min-h-12 flex-col items-center justify-center rounded-xl px-1 text-xs font-medium transition-colors disabled:opacity-40 sm:text-sm lg:min-h-14';

interface SuquikaTableProps {
  puzzle: string;
  entries: Readonly<Record<number, number>>;
  notes: Notes;
  wrong: readonly number[];
  marked?: readonly number[];
  pending?: PlacedDigit | null;
  disabled?: boolean;
  onPlace: (cell: number, digit: number) => void;
  onNote: (cell: number, digit: number) => void;
  onErase: (cell: number) => void;
  onUndo: () => void;
  canUndo: boolean;
  /** Herramientas propias del modo, según la casilla elegida. */
  tools?: (cell: number) => ReactNode;
  message?: ReactNode;
  top: ReactNode;
  notice?: ReactNode;
  side?: ReactNode;
}

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Cuadrícula, teclado numérico y herramientas. La usan el modo individual y las salas. */
export function SuquikaTable(props: SuquikaTableProps) {
  const { puzzle, entries, notes, wrong, marked = [], pending = null, disabled = false, onPlace, onNote, onErase, onUndo, canUndo, tools, message, top, notice, side } = props;
  const [selected, setSelected] = useState(() => Math.max(0, puzzle.indexOf('0')));
  const [noting, setNoting] = useState(false);
  const digitAt = (cell: number): number => Number(puzzle[cell]) || (wrong.includes(cell) ? 0 : (entries[cell] ?? 0));
  const left = (digit: number): number => Math.max(0, 9 - Array.from({ length: 81 }, (_, c) => digitAt(c)).filter((d) => d === digit).length);

  const enter = (digit: number): void => {
    if (disabled || pending) return;
    if (noting) onNote(selected, digit);
    else onPlace(selected, digit);
  };
  const onKey = (key: string): boolean => {
    if (/^[1-9]$/.test(key)) enter(Number(key));
    else if (key === 'Backspace' || key === 'Delete' || key === '0') onErase(selected);
    else if (key.toLowerCase() === 'n') setNoting((n) => !n);
    else if (key.toLowerCase() === 'u') onUndo();
    else return false;
    return true;
  };

  return (
    <GameLayout
      size={9}
      top={top}
      board={
        <>
          <SudokuGrid puzzle={puzzle} entries={entries} notes={notes} selected={selected} wrong={wrong} marked={marked} pending={pending} onSelect={setSelected} onKey={onKey} />
          {notice}
        </>
      }
      words={
        <div className="grid gap-2">
          <div role="group" aria-label={noting ? 'Anotar un número' : 'Poner un número'} className="grid grid-cols-9 gap-1 sm:gap-1.5 lg:grid-cols-3 lg:gap-2">
            {DIGITS.map((d) => (
              <button
                key={d} type="button" aria-label={`${d}, quedan ${left(d)}`} disabled={disabled || left(d) === 0} onClick={() => enter(d)}
                className={`grid min-h-14 place-items-center content-center rounded-xl pt-1 font-display text-3xl font-extrabold leading-none transition-[transform,opacity] active:scale-92 disabled:opacity-35 lg:min-h-16 lg:rounded-2xl ${noting ? 'border-2 border-dashed border-taro bg-surface text-taro-text' : 'bg-taro text-white'}`}
              >
                {d}
                <span aria-hidden className="font-sans text-xs font-medium opacity-80">{left(d)}</span>
              </button>
            ))}
          </div>
          <div role="group" aria-label="Herramientas" className="grid auto-cols-fr grid-flow-col gap-1 sm:gap-1.5">
            <button type="button" disabled={disabled || !canUndo} onClick={onUndo} className={`${TOOL} bg-surface`}><Undo2 className="size-5" aria-hidden />Deshacer</button>
            <button type="button" disabled={disabled} onClick={() => onErase(selected)} className={`${TOOL} bg-surface`}><Eraser className="size-5" aria-hidden />Borrar</button>
            <button type="button" aria-pressed={noting} disabled={disabled} onClick={() => setNoting(!noting)} className={`${TOOL} ${noting ? 'bg-taro text-white' : 'bg-surface'}`}><PencilLine className="size-5" aria-hidden />Notas</button>
            {tools?.(selected)}
          </div>
          <p role="status" className="min-h-6 text-pretty font-medium">{message}</p>
        </div>
      }
      side={side}
    />
  );
}

/** Oportunidades de error que quedan. Corazón entero o roto: no depende solo del color. */
function Lives({ mistakes }: { mistakes: number }) {
  const left = MAX_MISTAKES - mistakes;
  return (
    <span role="img" aria-label={`${left} de ${MAX_MISTAKES} vidas`} data-testid="lives" data-left={left} className="flex h-6 items-center gap-0.5 sm:h-7">
      {Array.from({ length: MAX_MISTAKES }, (_, i) =>
        i < left
          ? <Heart key={i} className="size-5 fill-coral text-coral-deep sm:size-6" aria-hidden />
          : <HeartCrack key={i} className="size-5 animate-pop text-muted opacity-60 sm:size-6" aria-hidden />,
      )}
    </span>
  );
}

/** Con vidas, los corazones que quedan; sin ellas, los errores cometidos. */
export function LivesStat({ mistakes, lives }: { mistakes: number; lives: boolean }) {
  return lives ? <Stat label="Vidas"><Lives mistakes={mistakes} /></Stat> : <Stat label="Errores" testId="mistakes">{mistakes}</Stat>;
}

export const LIVES_OPTIONS = [{ value: 'con', label: 'Tres vidas' }, { value: 'sin', label: 'Sin vidas' }] as const;

export function mistakeText(mistakes: number, lives: boolean): string {
  if (!lives) return 'Ese no era.';
  const left = MAX_MISTAKES - mistakes;
  return left === 1 ? 'Ese no era. Te queda una vida.' : `Ese no era. Te quedan ${left} vidas.`;
}
