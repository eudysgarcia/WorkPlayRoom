import { BINGO_PATTERNS, PATTERN_LINES } from '@sopa/bingo-engine';
import type { BingoPattern } from '@sopa/bingo-engine';
import { BINGO_PACES } from '@sopa/shared';
import { Segmented } from '../../components/ui';
import { PATTERN_LABELS } from '../../services/labels';

/** Para «línea» se enseña una de las doce posibles. */
export function PatternIcon({ pattern, className = 'size-24' }: { pattern: BingoPattern; className?: string }) {
  const cells = PATTERN_LINES[pattern][pattern === 'linea' ? 1 : 0] ?? [];
  return (
    <svg viewBox="0 0 100 100" className={`shrink-0 ${className}`} role="img" aria-label={`Figura: ${PATTERN_LABELS[pattern]}`}>
      {Array.from({ length: 25 }, (_, i) => <rect key={i} x={(i % 5) * 20 + 1.5} y={Math.floor(i / 5) * 20 + 1.5} width="17" height="17" rx="4.500" fill={cells.includes(i) ? 'var(--taro)' : 'var(--sunken)'} />)}
    </svg>
  );
}

const HINTS: Readonly<Record<BingoPattern, string>> = {
  linea: 'Cinco seguidas: en fila, en columna o en diagonal. Las partidas son cortas.',
  esquinas: 'Las cuatro esquinas del cartón.',
  equis: 'Las dos diagonales completas.',
  lleno: 'Todas las casillas. Es la más larga.',
};
const PACE_NAMES = { 4: 'Rápido', 6: 'Normal', 9: 'Tranquilo' } as const;

interface PatternFieldsProps {
  pattern: BingoPattern;
  paceSec: number;
  onPattern: (pattern: BingoPattern) => void;
  onPace: (paceSec: (typeof BINGO_PACES)[number]) => void;
}

export function PatternFields({ pattern, paceSec, onPattern, onPace }: PatternFieldsProps) {
  return (
    <>
      <div>
        <Segmented label="Para ganar" value={pattern} onChange={onPattern} options={BINGO_PATTERNS.map((p) => ({ value: p, label: PATTERN_LABELS[p] }))} />
        <div className="mt-4 flex items-center gap-4"><PatternIcon pattern={pattern} /><p className="text-muted text-pretty">{HINTS[pattern]}</p></div>
      </div>
      <Segmented<number> label="Una bola cada" value={paceSec} onChange={(s) => { const pace = BINGO_PACES.find((p) => p === s); if (pace) onPace(pace); }} options={BINGO_PACES.map((s) => ({ value: s, label: `${s} s, ${PACE_NAMES[s].toLowerCase()}` }))} />
    </>
  );
}
