import { cellToward } from '@sopa/fifteen-engine';
import type { SlideDirection, SlideSize, Tiles } from '@sopa/fifteen-engine';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { playSound } from '../../services/sound';

const KEYS: Readonly<Record<string, SlideDirection>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
/** El número crece con la ficha. */
const textSize = (size: SlideSize): string => `clamp(${7.5 / size}rem, ${38 / size}vmin, ${15 / size}rem)`;

interface SlideBoardProps {
  tiles: Tiles;
  size: SlideSize;
  disabled?: boolean;
  /** Devuelve `false` si esa ficha no se puede mover. */
  onTap: (cell: number) => boolean;
}

export function SlideBoard({ tiles, size, disabled = false, onTap }: SlideBoardProps) {
  useEffect(() => {
    if (disabled) return;
    const onKey = (event: KeyboardEvent): void => {
      const direction = KEYS[event.key];
      if (!direction || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open], [role="dialog"]')) return;
      event.preventDefault();
      const cell = cellToward(tiles, size, direction);
      if (cell !== null && onTap(cell)) playSound('tick');
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [tiles, size, disabled, onTap]);

  const side = `${100 / size}%`;
  const isDense = size > 6;
  return (
    <div role="group" aria-label={`Tablero de ${size} por ${size}`} data-testid="slide-board" className="rounded-card bg-surface p-2 sm:p-3">
      <div className="relative aspect-square w-full rounded-2xl bg-sunken">
        {tiles.map((_, i) => i + 1).slice(0, -1).map((n) => {
          const cell = tiles.indexOf(n);
          const [row, col] = [Math.floor(cell / size), cell % size];
          return (
            <motion.button
              key={n} type="button" disabled={disabled} data-tile={n} data-cell={cell} aria-label={`Ficha ${n}, fila ${row + 1}, columna ${col + 1}`}
              onClick={() => { if (onTap(cell)) playSound('tick'); }}
              className={`absolute left-0 top-0 touch-manipulation select-none ${isDense ? 'p-px sm:p-0.5' : 'p-[3px] sm:p-1'}`} style={{ width: side, height: side, fontSize: textSize(size) }}
              initial={false} animate={{ x: `${col * 100}%`, y: `${row * 100}%` }} transition={{ duration: 0.11, ease: 'easeOut' }}
            >
              {/* En su sitio, la ficha cambia de color. */}
              <span className={`grid size-full place-items-center pt-[0.12em] font-display font-extrabold leading-none tabular-nums transition-colors ${isDense ? 'rounded-md sm:rounded-lg' : 'rounded-xl sm:rounded-2xl'} ${n === cell + 1 ? 'bg-taro text-white' : 'bg-mango text-night'}`}>{n}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export function SlideHelp() {
  return <p className="text-muted text-pretty">Ordena las fichas de menor a mayor, con el hueco al final; las moradas ya están en su sitio. Toca una ficha en la fila o la columna del hueco y se desliza con las que haya en medio. También sirven las flechas del teclado.</p>;
}
