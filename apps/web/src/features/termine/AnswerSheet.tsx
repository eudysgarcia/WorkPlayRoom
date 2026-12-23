import { ANSWER_MAX, categoryLabel, normalizeStopAnswer } from '@sopa/stop-game-engine';
import { Check, TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button, INPUT } from '../../components/ui';
import { formatClock } from '../../services/format';

interface AnswerSheetProps {
  letter: string;
  categories: readonly string[];
  answers: readonly string[];
  disabled?: boolean;
  /** Aviso urgente en la barra, en lugar de `info`. */
  alert?: string | undefined;
  /** Milisegundos restantes, o lo que deba leerse en su lugar. */
  clock: number | string;
  /** Reloj grande y en rojo. */
  isUrgent?: boolean;
  /** Lo que va junto al reloj: ronda, etc. */
  info?: string;
  onWrite: (index: number, text: string) => void;
  onDone: () => void;
  /** Cerrar la hoja con huecos. */
  onPass?: () => void;
}

/** La letra y el reloj, siempre a la vista: en el móvil el teclado tapa media pantalla. */
export function LetterBar({ letter, clock, info, alert, isUrgent = false }: { letter: string; clock: number | string; isUrgent?: boolean; info?: string | undefined; alert?: string | undefined }) {
  return (
    <div className="sticky top-0 z-10 -mx-4 flex items-center gap-4 bg-bg px-4 py-3 sm:-mx-6 sm:px-6">
      <span data-testid="letter" aria-label={`Letra ${letter}`} role="img" className="grid size-16 shrink-0 place-items-center rounded-2xl bg-mango pt-2 font-display text-6xl font-extrabold leading-none text-night sm:size-20 sm:text-7xl">{letter}</span>
      <div role="status" className="min-w-0 flex-1">{alert ? <p className="font-display text-xl font-bold leading-tight break-words text-coral-text">{alert}</p> : info && <p className="font-medium text-muted">{info}</p>}</div>
      <span data-testid="clock" className={`font-display font-extrabold leading-none tabular-nums ${isUrgent ? 'pt-2 text-7xl text-coral-text' : typeof clock === 'string' ? 'text-2xl sm:text-4xl' : 'text-4xl sm:text-5xl'} ${typeof clock === 'number' && clock < 10_000 ? 'text-coral-text' : ''}`}>{typeof clock === 'number' ? formatClock(Math.ceil(clock / 1000) * 1000) : clock}</span>
    </div>
  );
}

export function AnswerSheet({ letter, categories, answers, disabled = false, clock, isUrgent = false, info, alert, onWrite, onDone, onPass }: AnswerSheetProps) {
  const list = useRef<HTMLDivElement>(null);
  const inputs = (): HTMLInputElement[] => [...(list.current?.querySelectorAll('input') ?? [])];
  const isFull = categories.every((_, i) => normalizeStopAnswer(answers[i] ?? ''));
  useEffect(() => {
    if (!disabled) list.current?.querySelector('input')?.focus({ preventScroll: true });
  }, [disabled]);

  return (
    <form
      className="mx-auto grid w-full max-w-3xl gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        // Enter salta a la siguiente vacía; con todo lleno, no cierra la hoja por accidente.
        const all = inputs();
        const at = all.findIndex((i) => i === document.activeElement);
        [...all.slice(at + 1), ...all.slice(0, at + 1)].find((i) => !i.value.trim())?.focus();
      }}
    >
      <LetterBar letter={letter} clock={clock} info={info} alert={alert} isUrgent={isUrgent} />
      <div ref={list} className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
        {categories.map((category, i) => {
          const text = answers[i] ?? '';
          const key = normalizeStopAnswer(text);
          const isOff = key !== '' && !key.startsWith(letter);
          return (
            <label key={category} className="block">
              <span className="mb-1 flex items-center justify-between gap-2 font-medium">
                {categoryLabel(category)}
                {isOff ? <span className="flex items-center gap-1 text-sm text-coral-text"><TriangleAlert className="size-4" aria-hidden /> Empieza por {letter}</span>
                  : key.length > 1 && <Check className="size-5 text-matcha-text" aria-label="Escrita" />}
              </span>
              <input
                className={`${INPUT} ${isOff ? 'border-coral-deep' : ''}`} value={text} disabled={disabled} maxLength={ANSWER_MAX} placeholder={`${letter}…`}
                autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="next" onChange={(e) => onWrite(i, e.target.value)}
                onFocus={(e) => e.target.scrollIntoView({ block: 'nearest' })}
              />
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" tone="coral" disabled={disabled || !isFull} onClick={onDone} className="w-full sm:w-auto sm:px-10">¡Terminé!</Button>
        {onPass && !isFull && <Button tone="plain" disabled={disabled} onClick={onPass}>No se me ocurre más</Button>}
      </div>
      {!isFull && <p className="text-muted">Para decir «¡Terminé!» hay que llenar todas las categorías.</p>}
    </form>
  );
}
