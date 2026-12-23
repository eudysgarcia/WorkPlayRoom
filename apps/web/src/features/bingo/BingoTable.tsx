import { BALLS, ballName, COLUMNS, columnOf, FREE_CELL } from '@sopa/bingo-engine';
import type { BingoPattern } from '@sopa/bingo-engine';
import { Star, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button } from '../../components/ui';
import { plural } from '../../services/format';
import { PATTERN_LABELS } from '../../services/labels';
import { playSound } from '../../services/sound';
import { useBingo } from '../../stores/bingo';
import { canSpeak, useAnnounce } from './announce';
import { PatternIcon } from './PatternFields';

/** Un color por letra, igual en las bolas y en el cartón. */
const TONES = ['bg-pea text-night', 'bg-coral text-night', 'bg-mango text-night', 'bg-matcha text-night', 'bg-taro text-white'] as const;
const toneOf = (ball: number): string => TONES[columnOf(ball)] ?? '';

export function BingoCardGrid({ card, marked, onPress, disabled = false }: { card: readonly number[]; marked: ReadonlySet<number>; onPress?: (cell: number) => void; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-5 gap-1.5 rounded-card bg-surface p-2.5 sm:gap-2 sm:p-4" data-testid="card" role="group" aria-label="Tu cartón">
      {COLUMNS.map((letter, i) => <span key={letter} aria-hidden className={`grid place-items-center rounded-xl pt-1 font-display text-2xl font-extrabold leading-none sm:text-3xl ${TONES[i] ?? ''}`} style={{ aspectRatio: '1 / 0.62' }}>{letter}</span>)}
      {card.map((n, cell) => {
        const isOn = cell === FREE_CELL || marked.has(cell);
        return (
          <button
            key={cell} type="button" data-cell={cell} disabled={disabled || cell === FREE_CELL} aria-pressed={isOn}
            aria-label={cell === FREE_CELL ? 'Casilla libre' : ballName(n)} onClick={() => onPress?.(cell)}
            className="relative grid aspect-square place-items-center rounded-xl bg-sunken font-display text-[clamp(1.3rem,6.5vmin,2.2rem)] font-bold leading-none tabular-nums disabled:cursor-default"
          >
            {isOn && <span aria-hidden className="absolute inset-[6%] animate-pop rounded-full bg-taro" />}
            <span className={`relative pt-1 ${isOn ? 'text-white' : ''}`}>{cell === FREE_CELL ? <Star className="-mt-1 size-7 fill-current" aria-hidden /> : n}</span>
          </button>
        );
      })}
    </div>
  );
}

function Ball({ ball, isBig = false }: { ball: number; isBig?: boolean }) {
  return (
    <span className={`grid shrink-0 place-content-center justify-items-center rounded-full font-display font-extrabold leading-none tabular-nums ${toneOf(ball)} ${isBig ? 'size-24 animate-pop text-5xl sm:size-28 sm:text-6xl' : 'size-11 text-lg'}`}>
      {isBig && <span className="-mb-1 pt-1 text-xl">{COLUMNS[columnOf(ball)]}</span>}{ball}
    </span>
  );
}

interface BingoTableProps {
  card: readonly number[];
  pattern: BingoPattern;
  /** En el orden en que salieron. */
  called: readonly number[];
  marked: readonly number[];
  /** Bolas que faltan para poder volver a cantar. */
  blockedFor: number;
  disabled?: boolean;
  top: ReactNode;
  side?: ReactNode;
  onMark: (cell: number) => void;
  onClaim: () => void;
}

/** El bombo, el cartón y el botón de cantar. */
export function BingoTable({ card, pattern, called, marked, blockedFor, disabled = false, top, side, onMark, onClaim }: BingoTableProps) {
  useAnnounce(called);
  const { voice, setVoice } = useBingo();
  const [early, setEarly] = useState<number | null>(null);
  const on = new Set(marked);
  const last = called[called.length - 1];
  // El aviso de «no ha salido» se va solo en cuanto esa bola sale.
  const isEarly = early !== null && !called.includes(early);

  const press = (cell: number): void => {
    const n = card[cell];
    if (n === undefined || on.has(cell)) return;
    if (!called.includes(n)) {
      setEarly(n);
      playSound('miss');
      return;
    }
    setEarly(null);
    playSound('found');
    onMark(cell);
  };

  return (
    <div className="mx-auto w-full max-w-5xl">
      {top}
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_21rem] lg:grid-rows-[auto_auto_1fr] lg:gap-x-10">
        <section aria-label="Bolas" className="flex items-center gap-4 lg:col-start-2">
          <div aria-live="assertive" aria-atomic className="shrink-0" data-testid="ball">
            {last === undefined
              ? <span className="grid size-24 place-items-center rounded-full bg-sunken text-center text-sm font-medium text-muted sm:size-28">Girando…</span>
              : <><span className="sr-only">{ballName(last)}</span><span aria-hidden><Ball key={last} ball={last} isBig /></span></>}
          </div>
          <div className="min-w-0 flex-1">
            <ol aria-label="Bolas anteriores" className="flex min-h-11 gap-1.5 overflow-hidden">
              {called.slice(-5, -1).reverse().map((b) => <li key={b}><Ball ball={b} /></li>)}
            </ol>
            <p className="mt-2 flex items-center justify-between gap-2 text-muted">
              <span data-testid="drawn">Bola {called.length} de {BALLS}</span>
              {canSpeak && <button type="button" aria-pressed={voice} aria-label="Cantar las bolas en voz alta" onClick={() => setVoice(!voice)} className="grid size-11 place-items-center rounded-xl bg-surface text-ink">{voice ? <Volume2 className="size-5" aria-hidden /> : <VolumeX className="size-5" aria-hidden />}</button>}
            </p>
          </div>
        </section>

        <div className="mx-auto w-full max-w-[min(34rem,calc((100dvh-20.5rem)*0.89))] lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:max-w-[min(34rem,calc((100dvh-7rem)*0.89))]">
          <BingoCardGrid card={card} marked={on} onPress={press} disabled={disabled} />
        </div>

        <div className="lg:col-start-2">
          <Button tone="coral" size="lg" className="w-full" disabled={disabled || blockedFor > 0} onClick={onClaim}>¡Bingo!</Button>
          <p role="status" className="mt-2 min-h-6 text-center font-medium text-coral-text">
            {blockedFor > 0 ? `Todavía no hay bingo. Espera ${plural(blockedFor, 'bola', 'bolas')}.` : isEarly ? `El ${early} no ha salido.` : ''}
          </p>
        </div>

        <div className="grid grid-cols-1 content-start gap-4 lg:col-start-2">
          <div className="flex items-center gap-4"><PatternIcon pattern={pattern} className="size-16" /><p>Para ganar: <strong>{PATTERN_LABELS[pattern].toLowerCase()}</strong></p></div>
          {side}
          <details className="rounded-2xl bg-surface p-4">
            <summary className="cursor-pointer font-medium">Todas las que salieron</summary>
            <dl className="mt-3 grid gap-2">
              {COLUMNS.map((letter, i) => (
                <div key={letter} className="flex gap-3">
                  <dt className={`grid size-8 shrink-0 place-items-center rounded-lg pt-0.5 font-display font-extrabold ${TONES[i] ?? ''}`}>{letter}</dt>
                  <dd className="pt-1 tabular-nums">{called.filter((b) => columnOf(b) === i).sort((a, b) => a - b).join(' · ') || '—'}</dd>
                </div>
              ))}
            </dl>
          </details>
        </div>
      </div>
    </div>
  );
}
