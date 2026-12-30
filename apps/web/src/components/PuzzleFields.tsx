import { CATEGORIES, MAX_BOARD_SIZE, maxWordsForSize, MIN_BOARD_SIZE } from '@sopa/engine';
import { DIFFICULTY_PRESETS } from '@sopa/shared';
import type { Difficulty, PuzzleConfig } from '@sopa/shared';
import { ChevronDown } from 'lucide-react';
import { GOAL_LABELS, LEVEL_LABELS, PACE_LABELS, PATTERN_LABELS, SIZE_LABELS } from '../services/labels';
import { DirectionPad } from './DirectionPad';
import { INPUT, Segmented, Stepper } from './ui';
import type { Option } from './ui';

const LEVELS: readonly Option<Exclude<Difficulty, 'personalizada'>>[] = [
  { value: 'facil', label: 'Fácil' }, { value: 'media', label: 'Media' }, { value: 'dificil', label: 'Difícil' }, { value: 'experto', label: 'Experto' },
];
const MIN_WORDS = 3;

export function presetConfig(difficulty: Exclude<Difficulty, 'personalizada'>, theme: PuzzleConfig['theme'] = 'todas'): PuzzleConfig {
  const { size, wordCount, directions } = DIFFICULTY_PRESETS[difficulty];
  return { difficulty, theme, size, wordCount, directions: [...directions] };
}

export function themeLabel(theme: string): string {
  return CATEGORIES.find((c) => c.id === theme)?.label ?? 'Todos los temas';
}

export function difficultyLabel(difficulty: string): string {
  const labels: Readonly<Record<string, string>> = { ...LEVEL_LABELS, ...PACE_LABELS, ...PATTERN_LABELS, ...SIZE_LABELS, ...GOAL_LABELS };
  return labels[difficulty] ?? 'Personalizada';
}

interface PuzzleFieldsProps {
  value: PuzzleConfig;
  onChange: (value: PuzzleConfig) => void;
}

/** Ajustes comunes a jugar solo y a las salas. Tocar tamaño, palabras o direcciones pasa a "personalizada". */
export function PuzzleFields({ value, onChange }: PuzzleFieldsProps) {
  const custom = (change: Partial<PuzzleConfig>): void => {
    const next = { ...value, ...change, difficulty: 'personalizada' as const };
    onChange({ ...next, wordCount: Math.min(next.wordCount, maxWordsForSize(next.size)) });
  };
  const options: Option<Difficulty>[] =
    value.difficulty === 'personalizada' ? [...LEVELS, { value: 'personalizada', label: 'A tu gusto' }] : [...LEVELS];
  return (
    <div className="grid gap-6">
      <Segmented
        label="Dificultad"
        value={value.difficulty}
        options={options}
        onChange={(d) => d !== 'personalizada' && onChange(presetConfig(d, value.theme))}
      />
      <label className="block">
        <span className="mb-2 block font-medium text-muted">Tema</span>
        <span className="relative block">
          <select value={value.theme} onChange={(e) => onChange({ ...value, theme: e.target.value as PuzzleConfig['theme'] })} className={`${INPUT} appearance-none pr-12`}>
            <option value="todas">Todos los temas</option>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        </span>
      </label>
      <details className="group rounded-2xl border-2 border-line p-4" open={value.difficulty === 'personalizada' || undefined}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-medium">
          <span>Tablero de {value.size}×{value.size} con {value.wordCount} palabras</span>
          <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="mt-5 flex flex-wrap gap-x-8 gap-y-5">
          <div className="grid content-start gap-5">
            <Stepper label="Tamaño" value={value.size} min={MIN_BOARD_SIZE} max={MAX_BOARD_SIZE} onChange={(size) => custom({ size })} format={(n) => `${n}×${n}`} />
            <Stepper label="Palabras" value={value.wordCount} min={MIN_WORDS} max={maxWordsForSize(value.size)} onChange={(wordCount) => custom({ wordCount })} />
          </div>
          <DirectionPad value={value.directions} onChange={(directions) => custom({ directions })} />
        </div>
      </details>
    </div>
  );
}
