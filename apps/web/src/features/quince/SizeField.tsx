import { SLIDE_SIZES } from '@sopa/fifteen-engine';
import type { SlideSize } from '@sopa/fifteen-engine';
import { Segmented } from '../../components/ui';

const HINTS: Readonly<Record<SlideSize, string>> = {
  3: 'Fácil: ocho fichas. Sale en un par de minutos.',
  4: 'Clásico: las quince fichas de siempre.',
  5: 'Difícil: veinticuatro fichas. Tómatelo con calma.',
  6: 'Muy difícil: 35 fichas.',
  7: 'Muy difícil: 48 fichas. Reserva un buen rato.',
  8: 'Enorme: 63 fichas. Reserva un buen rato.',
  9: 'Enorme: 80 fichas. Es una partida muy larga.',
  10: 'Gigante: 99 fichas. Es una partida muy larga y, en el móvil, las fichas quedan pequeñas.',
};

export function SizeField({ value, onChange }: { value: SlideSize; onChange: (size: SlideSize) => void }) {
  return (
    <div>
      <Segmented label="Tablero" value={value} onChange={onChange} options={SLIDE_SIZES.map((size) => ({ value: size, label: `${size}×${size}` }))} />
      <p className="mt-3 text-muted">{HINTS[value]}</p>
    </div>
  );
}
