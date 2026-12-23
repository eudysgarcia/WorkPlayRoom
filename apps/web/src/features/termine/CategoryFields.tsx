import {
  CATEGORY_MAX, categoryLabel, isKnownCategory, LETTERS, MAX_CATEGORIES, MIN_CATEGORIES, normalizeStopAnswer, playableLetters, STOP_CATEGORIES,
} from '@sopa/stop-game-engine';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { Button, INPUT } from '../../components/ui';

export const durationLabel = (seconds: number): string => (seconds === 0 ? 'Sin tiempo' : `${seconds} s`);

const CHIP = 'flex min-h-11 items-center gap-1.5 rounded-xl px-4 font-medium transition-colors disabled:opacity-60';

interface CategoryPickerProps<T extends string> {
  value: readonly T[];
  onChange: (value: T[]) => void;
  /** Solo en salas: categorías inventadas. */
  onAdd?: (text: string) => void;
}

export function CategoryPicker<T extends string>({ value, onChange, onAdd }: CategoryPickerProps<T>) {
  const [text, setText] = useState('');
  const key = normalizeStopAnswer(text);
  const repeated = [...value, ...STOP_CATEGORIES.map((c) => c.label)].some((c) => normalizeStopAnswer(c) === key);
  const canAdd = key.length > 1 && !repeated && value.length < MAX_CATEGORIES;
  const remove = (id: string): void => onChange(value.filter((c) => c !== id));
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 font-medium text-muted">Categorías ({value.length})</legend>
      <div className="flex flex-wrap gap-1.5">
        {STOP_CATEGORIES.map(({ id, label }) => {
          const on = value.some((c) => c === id);
          return (
            <button key={id} type="button" aria-pressed={on} disabled={on ? value.length <= MIN_CATEGORIES : value.length >= MAX_CATEGORIES}
              onClick={() => (on ? remove(id) : onChange([...value, id as string as T]))} className={`${CHIP} ${on ? 'bg-taro text-white' : 'bg-sunken'}`}>{label}</button>
          );
        })}
        {value.filter((c) => !isKnownCategory(c)).map((c) => (
          <button key={c} type="button" aria-label={`Quitar ${c}`} disabled={value.length <= MIN_CATEGORIES} onClick={() => remove(c)} className={`${CHIP} bg-taro text-white`}>{categoryLabel(c)} <X className="size-4" aria-hidden /></button>
        ))}
      </div>
      {onAdd && (
        <div className="mt-3 flex gap-2">
          <input aria-label="Categoría nueva" className={INPUT} value={text} maxLength={CATEGORY_MAX} placeholder="Inventa una: cosas de playa" onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (canAdd) { onAdd(text.trim()); setText(''); } } }} />
          <Button tone="quiet" disabled={!canAdd} onClick={() => { onAdd(text.trim()); setText(''); }}><Plus className="size-5" aria-hidden /> Añadir</Button>
        </div>
      )}
      <p className="mt-2 text-sm text-muted">Entre {MIN_CATEGORIES} y {MAX_CATEGORIES}.</p>
    </fieldset>
  );
}

export function LetterPicker({ categories, excluded, min, onChange }: { categories: readonly string[]; excluded: string; min: number; onChange: (excluded: string) => void }) {
  const playable = playableLetters(categories, excluded);
  const possible = playableLetters(categories, '');
  return (
    <details className="rounded-2xl border-2 border-line p-4">
      <summary className="cursor-pointer font-medium">Letras en juego: {playable.length}</summary>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {LETTERS.map((l) => {
          const on = playable.includes(l);
          return (
            <button key={l} type="button" aria-pressed={on} disabled={!possible.includes(l) || (on && playable.length <= min)}
              title={possible.includes(l) ? undefined : 'Alguna categoría casi no tiene respuestas con esta letra'}
              onClick={() => onChange(on ? excluded + l : excluded.replace(l, ''))}
              className={`grid size-11 place-items-center rounded-xl pt-1 font-display text-xl font-bold disabled:opacity-40 ${on ? 'bg-taro text-white' : 'bg-sunken'}`}>{l}</button>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted">Las apagadas del todo no tienen respuestas suficientes en alguna categoría.</p>
    </details>
  );
}
