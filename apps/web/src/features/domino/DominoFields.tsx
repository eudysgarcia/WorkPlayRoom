import { BONUS, DOMINO_GOALS, DOMINO_MODES, RULES } from '@sopa/domino-engine';
import type { DominoGoal, DominoMode } from '@sopa/domino-engine';
import { Segmented } from '../../components/ui';
import { DOMINO_LABELS } from '../../services/labels';
import { bonusList } from '../games';

const SUMMARY: Readonly<Record<DominoMode, string>> = {
  parejas: '2 contra 2, el de siempre. Tu frente es tu compañero.',
  pintintin: '3 jugadores, cada quien por lo suyo. Sobran 7 fichas que nadie roba.',
  todos: '4 jugadores sin compañero: todo lo que quede en la mesa es para uno.',
  mano: '1 contra 1. Quien no lleva, roba del pozo.',
  americano: '4 por su cuenta. Se anota cuando las puntas suman múltiplo de cinco.',
};

const HOUSE_RULES: Readonly<Record<DominoMode, readonly string[]>> = {
  parejas: [
    'Siete fichas por persona y sin pozo. Si llevas, juegas; si no, pasas.',
    'La primera mano la abre el doble seis; las demás, quien ganó la anterior.',
    'La pareja que gana la mano se anota todo lo que queda, también lo de su frente.',
    'Si se tranca, se comparan quien trancó y quien tiene a su derecha. El empate es de quien trancó.',
  ],
  pintintin: [
    'Siete fichas por persona; las otras siete quedan boca abajo toda la mano.',
    'Abre el doble más alto que se repartió; después, quien ganó la mano anterior.',
    'Cobras por cada rival que no lleve a tu ficha de salida.',
    'Si se tranca, gana la mano quien menos puntos tenga en toda la mesa.',
  ],
  todos: [
    'Se reparten las 28 fichas y abre el doble seis; después, quien ganó la mano anterior.',
    'Quien gana la mano se anota todo lo que queda en las demás.',
    'Si se tranca, gana quien menos puntos tenga en toda la mesa.',
  ],
  mano: [
    'Siete fichas cada quien y catorce en el pozo.',
    'Si no llevas, robas hasta que puedas jugar. Solo se pasa con el pozo vacío.',
    'Quien gana la mano se anota lo que le quedó al otro.',
  ],
  americano: [
    'Cinco fichas por persona y ocho en el pozo. Si no llevas, robas.',
    'Si al jugar las puntas suman 5, 10, 15, 20…, te lo anotas. Un doble en la punta cuenta por sus dos caras.',
    'El primer doble abre en cruz: cubiertos los lados, también se juega por arriba y por abajo.',
    'Al cerrar la mano se cobra lo que quedó en las demás, redondeado a cincos.',
    'La mano se juega entera: si varios pasan la meta, gana quien más tenga.',
  ],
};

/** Las sillas de cada modo alrededor de la mesa; en parejas, cada equipo de un color. */
function Emblem({ mode }: { mode: DominoMode }) {
  const { seats, pairs, fives } = RULES[mode];
  const places = { 2: [[30, 50], [30, 10]], 3: [[30, 50], [51, 22], [9, 22]], 4: [[30, 51], [51, 30], [30, 9], [9, 30]] }[seats];
  return (
    <svg viewBox="0 0 60 60" className="size-14 shrink-0" aria-hidden>
      <rect x="15" y="15" width="30" height="30" rx="7" fill="#1c6a4a" stroke="#a9632f" strokeWidth="3.5" />
      <g fill="#fffaf0">
        <rect x="26.5" y="22" width="7" height="16" rx="1.8" />
        {fives && <><rect x="17.5" y="26.5" width="8.5" height="7" rx="1.5" /><rect x="34" y="26.5" width="8.5" height="7" rx="1.5" /></>}
      </g>
      <path d="M27.5 30h5" stroke="#8a5a0c" strokeWidth="1.2" />
      {places.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7.5" fill={pairs ? (i % 2 === 0 ? 'var(--taro)' : 'var(--coral)') : ['var(--taro)', 'var(--coral)', 'var(--mango)', 'var(--pea)'][i]} stroke="var(--surface)" strokeWidth="2.5" />)}
    </svg>
  );
}

interface DominoFieldsProps {
  mode: DominoMode;
  goal: DominoGoal;
  bonuses: boolean;
  /** En sala: los modos con menos sillas que personas no se pueden elegir. */
  people?: number;
  onMode: (mode: DominoMode) => void;
  onGoal: (goal: DominoGoal) => void;
  onBonuses: (bonuses: boolean) => void;
}

export function DominoFields({ mode, goal, bonuses, people = 1, onMode, onGoal, onBonuses }: DominoFieldsProps) {
  return (
    <>
      <fieldset className="min-w-0">
        <legend className="mb-2 font-medium text-muted">Modo de juego</legend>
        <div className="grid gap-2">
          {DOMINO_MODES.map((m) => (
            <label key={m} className="cursor-pointer has-disabled:cursor-default has-disabled:opacity-45">
              <input type="radio" name="Modo de juego" className="peer sr-only" checked={m === mode} disabled={RULES[m].seats < people} onChange={() => onMode(m)} />
              <span className="flex items-center gap-3 rounded-2xl bg-sunken p-2 pr-4 transition-shadow peer-checked:ring-4 peer-checked:ring-taro peer-focus-visible:outline-3 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-pea-deep">
                <Emblem mode={m} />
                <span className="min-w-0"><span className="block font-display text-xl font-extrabold leading-tight">{DOMINO_LABELS[m]}</span><span className="block text-sm text-muted text-pretty">{SUMMARY[m]}</span></span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Segmented label="Se juega a" value={goal} onChange={onGoal} options={DOMINO_GOALS.map((n) => ({ value: n, label: `${n} puntos` }))} />
      {RULES[mode].bonuses.length > 0 && (
        <div>
          <Segmented label="Premios" value={bonuses ? 'con' : 'sin'} onChange={(v) => onBonuses(v === 'con')} options={[{ value: 'con', label: 'Con premios' }, { value: 'sin', label: 'Sin premios' }]} />
          <p className="mt-3 text-muted text-pretty">{bonuses ? `${BONUS} puntos por ${bonusList(mode)}. Un premio no puede ganar la partida.` : 'Solo cuentan las fichas que quedan al acabar cada mano.'}</p>
        </div>
      )}
    </>
  );
}

export function DominoRules({ mode }: { mode: DominoMode }) {
  return (
    <ul className="grid list-disc gap-1.5 pl-5 text-muted text-pretty marker:text-taro-text">
      {HOUSE_RULES[mode].map((rule) => <li key={rule}>{rule}</li>)}
    </ul>
  );
}
