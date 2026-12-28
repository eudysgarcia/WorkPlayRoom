import type { ReactNode } from 'react';
import { PearlRain } from '../../components/PearlRain';
import { Card } from '../../components/ui';

interface SoloSummaryProps {
  label: string;
  title: string;
  celebrate: boolean;
  figures: readonly (readonly [label: string, value: ReactNode])[];
  lines?: readonly { label: string; points: number }[];
  /** Sin ella, el juego no da puntos. */
  score?: number;
  record: string;
  children?: ReactNode;
  actions: ReactNode;
}

/** Resultado de una partida en solitario: cifras, desglose de puntos y récord. */
export function SoloSummary({ label, title, celebrate, figures, lines = [], score, record, children, actions }: SoloSummaryProps) {
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      {celebrate && <PearlRain />}
      <div>
        <p className="mb-2 text-lg text-muted">{label}</p>
        <h1 className="text-4xl sm:text-5xl">{title}</h1>
      </div>
      <Card>
        <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {figures.map(([name, value]) => (
            <div key={name}><dt className="text-muted">{name}</dt><dd className="font-display text-2xl font-extrabold tabular-nums sm:text-3xl">{value}</dd></div>
          ))}
        </dl>
        {score !== undefined && <dl className="mt-5 grid gap-1 border-t-2 border-line pt-4">
          {lines.map((l) => <div key={l.label} className="flex justify-between gap-4"><dt className="text-muted">{l.label}</dt><dd className="font-medium tabular-nums">{l.points > 0 && '+'}{l.points}</dd></div>)}
          <div className="mt-2 flex items-baseline justify-between gap-4"><dt className="font-medium">Puntuación</dt><dd data-testid="score" className="font-display text-4xl font-extrabold tabular-nums">{score}</dd></div>
        </dl>}
        <p className="mt-4 border-t-2 border-line pt-4 font-medium" data-testid="record">{record}</p>
      </Card>
      {children}
      <div className="flex flex-wrap gap-4">{actions}</div>
    </div>
  );
}
