import { directionBetween, isInside, lineCells, lineLength, snapToLine } from '@sopa/engine';
import type { Cell } from '@sopa/engine';
import { memo, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';

export interface BoardMark {
  key: string;
  start: Cell;
  end: Cell;
  color: string;
  pending?: boolean;
}

interface BoardProps {
  rows: readonly string[];
  marks: readonly BoardMark[];
  disabled?: boolean;
  /** Devuelve `false` si la selección no sirvió, para dar la señal discreta. */
  onSelect: (start: Cell, end: Cell) => boolean;
}

const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};
const same = (a: Cell, b: Cell): boolean => a.row === b.row && a.col === b.col;

/** Señal discreta de fallo. No interrumpe: se puede empezar otra selección de inmediato. */
function shake(element: HTMLElement | null): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  element?.animate(
    [{ transform: 'none' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }],
    { duration: 220, easing: 'ease-out' },
  );
}

const Letters = memo(function Letters({ rows }: { rows: readonly string[] }) {
  return rows.map((row, r) => (
    <div key={r} role="row" className="contents">
      {[...row].map((letter, c) => (
        <div key={c} role="gridcell" id={`celda-${r}-${c}`} className="grid aspect-square place-items-center">{letter}</div>
      ))}
    </div>
  ));
});

function Trace({ start, end, color, width, opacity = 1 }: { start: Cell; end: Cell; color: string; width: number; opacity?: number }) {
  return (
    <line
      x1={start.col + 0.5} y1={start.row + 0.5} x2={end.col + 0.5 + (same(start, end) ? 0.001 : 0)} y2={end.row + 0.5}
      stroke={color} strokeWidth={width} strokeLinecap="round" opacity={opacity}
    />
  );
}

/**
 * Tablero con ratón, dedo, lápiz y teclado. La selección se dibuja en local, sin esperar a nadie,
 * y se ajusta a la recta más próxima para no exigir precisión.
 */
export function Board({ rows, marks, disabled = false, onSelect }: BoardProps) {
  const size = rows.length;
  const ref = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pointer = useRef<number | null>(null);
  const [trace, setTrace] = useState<{ start: Cell; end: Cell } | null>(null);
  const [cursor, setCursor] = useState<Cell | null>(null);

  const cellAt = (e: PointerEvent): Cell | null => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return null;
    return {
      row: Math.floor(((e.clientY - rect.top) / rect.height) * size),
      col: Math.floor(((e.clientX - rect.left) / rect.width) * size),
    };
  };

  const submit = (start: Cell, end: Cell): void => {
    setTrace(null);
    if (!same(start, end) && !onSelect(start, end)) shake(frame.current);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    if (disabled || pointer.current !== null || e.button !== 0) return;
    const cell = cellAt(e);
    if (!cell || !isInside(cell, size)) return;
    pointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    setCursor(null);
    setTrace({ start: cell, end: cell });
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    if (pointer.current !== e.pointerId || !trace) return;
    const cell = cellAt(e);
    if (!cell) return;
    const end = snapToLine(trace.start, cell, size);
    if (!same(end, trace.end)) setTrace({ start: trace.start, end });
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>): void => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    if (!trace) return;
    const cell = cellAt(e);
    submit(trace.start, cell ? snapToLine(trace.start, cell, size) : trace.end);
  };
  const onPointerCancel = (e: PointerEvent<HTMLDivElement>): void => {
    if (pointer.current !== e.pointerId) return;
    pointer.current = null;
    setTrace(null);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    if (disabled) return;
    const arrow = ARROWS[e.key];
    const current = cursor ?? { row: 0, col: 0 };
    if (arrow) {
      e.preventDefault();
      const next = cursor ? { row: current.row + arrow[0], col: current.col + arrow[1] } : current;
      if (!isInside(next, size)) return;
      setCursor(next);
      if (trace) setTrace({ start: trace.start, end: directionBetween(trace.start, next) ? next : snapToLine(trace.start, next, size) });
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (trace) submit(trace.start, trace.end);
      else {
        setCursor(current);
        setTrace({ start: current, end: current });
      }
    } else if (e.key === 'Escape') setTrace(null);
  };

  const direction = trace && directionBetween(trace.start, trace.end);
  const selected = trace && (direction ? lineCells(trace.start, direction, lineLength(trace.start, trace.end)) : [trace.start]);
  const spoken = selected?.map((c) => rows[c.row]?.[c.col] ?? '').join('') ?? '';

  return (
    <div className="relative">
      <div className="pointer-events-none absolute inset-x-0 -top-1 z-10 flex -translate-y-full justify-center" aria-hidden>
        {spoken && <span className="rounded-full bg-taro px-4 pb-0.5 pt-1 font-display text-lg font-bold leading-tight tracking-widest text-white">{spoken}</span>}
      </div>
      <div ref={frame} className="rounded-card bg-surface p-2 sm:p-3">
        <div
          ref={ref}
          role="grid"
          aria-label={`Tablero de ${size} por ${size}. Muévete con las flechas y marca el inicio y el final con Intro.`}
          aria-activedescendant={cursor ? `celda-${cursor.row}-${cursor.col}` : undefined}
          aria-disabled={disabled}
          tabIndex={0}
          data-testid="board"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onKeyDown={onKeyDown}
          onContextMenu={(e) => e.preventDefault()}
          className="relative grid touch-none select-none rounded-2xl font-medium uppercase leading-none text-ink [container-type:inline-size] [-webkit-touch-callout:none]"
          style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, cursor: disabled ? 'default' : 'crosshair' }}
        >
          <svg viewBox={`0 0 ${size} ${size}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden>
            {marks.map((m) => <Trace key={m.key} start={m.start} end={m.end} color={m.color} width={0.74} opacity={m.pending ? 0.35 : 0.62} />)}
            {cursor && <circle cx={cursor.col + 0.5} cy={cursor.row + 0.5} r={0.45} fill="none" stroke="var(--pea-deep)" strokeWidth={0.08} />}
            {trace && <Trace start={trace.start} end={trace.end} color="var(--taro)" width={0.82} opacity={0.45} />}
          </svg>
          <div className="relative col-span-full grid" style={{ gridTemplateColumns: 'subgrid', fontSize: `${54 / size}cqw` }}>
            <Letters rows={rows} />
          </div>
        </div>
      </div>
    </div>
  );
}
