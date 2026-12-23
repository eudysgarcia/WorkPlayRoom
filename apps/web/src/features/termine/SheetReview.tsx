import { categoryLabel, exampleFor, fitsLetter } from '@sopa/stop-game-engine';
import type { StopPoints } from '@sopa/stop-game-engine';
import { Card } from '../../components/ui';
import { PointsPicker } from './PointsPicker';

interface SheetReviewProps {
  letter: string;
  categories: readonly string[];
  answers: readonly string[];
  points: readonly StopPoints[];
  seed: number;
  /** Sin esto, solo se lee. */
  onMark?: (index: number, points: StopPoints) => void;
}

/** Hoja de una sola persona, con un ejemplo donde no puso nada. */
export function SheetReview({ letter, categories, answers, points, seed, onMark }: SheetReviewProps) {
  return (
    <Card>
      <h2 className="mb-3 text-2xl">Tus respuestas con {letter}</h2>
      <ul className="divide-y-2 divide-line">
        {categories.map((c, i) => {
          const text = answers[i] ?? '';
          const example = text ? null : exampleFor(c, letter, seed + i);
          return (
            <li key={c} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted">{categoryLabel(c)}</p>
                <p className="font-medium break-words">{text || '—'}{text && !fitsLetter(letter, text) && <span className="text-sm font-normal text-coral-text"> · No empieza por {letter}</span>}</p>
                {example && <p className="text-sm text-muted">Podía ser, por ejemplo, <strong className="text-ink">{example}</strong></p>}
              </div>
              {onMark && text
                ? <PointsPicker label={`Puntos para ${text}`} value={points[i] ?? 0} onChange={(p) => onMark(i, p)} />
                : <span className="font-display text-xl font-bold tabular-nums">{points[i] ?? 0}</span>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
