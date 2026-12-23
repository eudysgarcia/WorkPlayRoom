import { ArrowUp } from 'lucide-react';
import { DIRECTIONS } from '@sopa/engine';
import type { Direction } from '@sopa/engine';

const PAD: readonly (Direction | null)[] = ['NW', 'N', 'NE', 'W', null, 'E', 'SW', 'S', 'SE'];
const ANGLE: Readonly<Record<Direction, number>> = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SW: 225, W: 270, NW: 315 };
const NAMES: Readonly<Record<Direction, string>> = {
  E: 'hacia la derecha', W: 'hacia la izquierda', S: 'hacia abajo', N: 'hacia arriba',
  SE: 'diagonal abajo a la derecha', SW: 'diagonal abajo a la izquierda', NE: 'diagonal arriba a la derecha', NW: 'diagonal arriba a la izquierda',
};

interface DirectionPadProps {
  value: readonly Direction[];
  onChange: (value: Direction[]) => void;
  disabled?: boolean;
}

export function DirectionPad({ value, onChange, disabled = false }: DirectionPadProps) {
  const toggle = (d: Direction): void => {
    const next = value.includes(d) ? value.filter((x) => x !== d) : [...value, d];
    // Orden canónico, y siempre quedan al menos dos.
    if (next.length >= 2) onChange(DIRECTIONS.filter((x) => next.includes(x)));
  };
  return (
    <div role="group" aria-label="Direcciones de las palabras">
      <p className="mb-2 font-medium text-muted">Direcciones</p>
      <div className="grid w-fit grid-cols-3 gap-1.5">
        {PAD.map((d) =>
          d ? (
            <button
              key={d}
              type="button"
              disabled={disabled}
              aria-pressed={value.includes(d)}
              aria-label={`Palabras ${NAMES[d]}`}
              onClick={() => toggle(d)}
              className="grid size-11 place-items-center rounded-xl bg-sunken text-muted transition-colors aria-pressed:bg-taro aria-pressed:text-white"
            >
              <ArrowUp className="size-5" strokeWidth={3} style={{ rotate: `${ANGLE[d]}deg` }} aria-hidden />
            </button>
          ) : (
            <span key="centro" className="grid place-items-center"><span className="size-4 rounded-full bg-pearl dark:bg-line" /></span>
          ),
        )}
      </div>
    </div>
  );
}
