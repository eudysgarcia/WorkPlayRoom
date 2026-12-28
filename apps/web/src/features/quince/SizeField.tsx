import { SLIDE_SIZES } from '@sopa/fifteen-engine';
import type { SlideSize } from '@sopa/fifteen-engine';
import { Segmented } from '../../components/ui';

const NAMES: Readonly<Record<SlideSize, string>> = { 3: '3×3, fácil', 4: '4×4, clásico', 5: '5×5, difícil' };
const HINTS: Readonly<Record<SlideSize, string>> = {
  3: 'Ocho fichas. Sale en un par de minutos.',
  4: 'Las quince fichas de siempre.',
  5: 'Veinticuatro fichas. Tómatelo con calma.',
};

export function SizeField({ value, onChange }: { value: SlideSize; onChange: (size: SlideSize) => void }) {
  return (
    <div>
      <Segmented label="Tablero" value={value} onChange={onChange} options={SLIDE_SIZES.map((size) => ({ value: size, label: NAMES[size] }))} />
      <p className="mt-3 text-muted">{HINTS[value]}</p>
    </div>
  );
}
