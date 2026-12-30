import { BONUS, DOMINO_GOALS } from '@sopa/domino-engine';
import type { DominoGoal } from '@sopa/domino-engine';
import { Segmented } from '../../components/ui';

interface DominoFieldsProps {
  goal: DominoGoal;
  bonuses: boolean;
  onGoal: (goal: DominoGoal) => void;
  onBonuses: (bonuses: boolean) => void;
}

export function DominoFields({ goal, bonuses, onGoal, onBonuses }: DominoFieldsProps) {
  return (
    <>
      <Segmented label="Se juega a" value={goal} onChange={onGoal} options={DOMINO_GOALS.map((n) => ({ value: n, label: `${n} puntos` }))} />
      <div>
        <Segmented label="Premios" value={bonuses ? 'con' : 'sin'} onChange={(v) => onBonuses(v === 'con')} options={[{ value: 'con', label: 'Con premios' }, { value: 'sin', label: 'Sin premios' }]} />
        <p className="mt-3 text-muted text-pretty">{bonuses ? `${BONUS} puntos por capicúa, paso corrido o pase de salida. Un premio no puede ganar la partida.` : 'Solo cuentan las fichas que quedan al acabar cada mano.'}</p>
      </div>
    </>
  );
}

export function DominoRules() {
  return (
    <ul className="grid list-disc gap-1.5 pl-5 text-muted text-pretty marker:text-taro-text">
      <li>Dos parejas, siete fichas por persona y sin pozo. Tu frente es quien tienes delante.</li>
      <li>La primera mano la abre el doble seis; las demás, quien ganó la anterior. Se juega hacia la derecha.</li>
      <li>Si llevas, juegas. Si no llevas, pasas.</li>
      <li>La pareja que gana la mano se anota todas las fichas que quedan, también las de su frente.</li>
      <li>Si se tranca, se comparan quien trancó y quien tiene a su derecha: gana quien lleve menos. El empate es de quien trancó.</li>
    </ul>
  );
}
