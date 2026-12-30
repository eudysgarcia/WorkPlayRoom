import { RULES } from '@sopa/domino-engine';
import { DOMINO_TURNS, MAX_PLAYERS, MIN_PLAYERS, SCORE_DURATIONS, SUQUIKA_DURATIONS, TERMINE_DURATIONS, TERMINE_GRACES, TERMINE_ROUNDS } from '@sopa/shared';
import type { GameMode, RoomConfig, TermineRoomConfig } from '@sopa/shared';
import { DEFAULT_EXCLUDED, playableLetters } from '@sopa/stop-game-engine';
import { PuzzleFields } from '../../components/PuzzleFields';
import { Segmented, Stepper } from '../../components/ui';
import { PatternFields } from '../bingo/PatternFields';
import { CruzaoFields } from '../cruzao/CruzaoSoloPages';
import { DominoFields } from '../domino/DominoFields';
import { SizeField } from '../quince/SizeField';
import { SUQUIKA_LEVEL_OPTIONS } from '../suquika/SuquikaSoloPages';
import { LIVES_OPTIONS } from '../suquika/SuquikaTable';
import { CategoryPicker, durationLabel, LetterPicker } from '../termine/CategoryFields';

const toMinutes = <T extends number>(seconds: readonly T[]) => seconds.map((s) => ({ value: s, label: `${s / 60} min` }));

const HINTS: Readonly<Record<Exclude<RoomConfig['game'], 'termine' | 'bingo' | 'quince' | 'domino'>, Readonly<Record<GameMode, string>>>> = {
  'sopa-boba': {
    race: 'Gana quien encuentre todas las palabras primero.',
    score: 'Gana quien sume más puntos antes de que se acabe el tiempo. Las palabras largas valen más.',
  },
  suquika: {
    race: 'Gana quien complete su sudoku primero. Todos juegan el mismo tablero.',
    score: 'Gana quien resuelva más casillas antes de que se acabe el tiempo. Todos juegan el mismo tablero.',
  },
  cruzao: {
    race: 'Gana quien complete el crucigrama primero. Todos juegan el mismo, cada quien en su tablero.',
    score: 'Gana quien sume más puntos antes de que se acabe el tiempo. Las palabras largas valen más.',
  },
};

function TermineFields({ value, onChange }: { value: TermineRoomConfig; onChange: (value: TermineRoomConfig) => void }) {
  // Una categoría nueva puede dejar sin letras a lo que ya estaba excluido: entonces se vuelve a lo de siempre.
  const setCategories = (categories: string[]): void =>
    onChange({ ...value, categories, excluded: playableLetters(categories, value.excluded).length >= Math.max(...TERMINE_ROUNDS) ? value.excluded : DEFAULT_EXCLUDED });
  return (
    <>
      <CategoryPicker value={value.categories} onChange={setCategories} onAdd={(text) => setCategories([...value.categories, text])} />
      <Segmented label="Rondas" value={value.rounds} onChange={(rounds) => onChange({ ...value, rounds })} options={TERMINE_ROUNDS.map((n) => ({ value: n, label: n }))} />
      <div>
        <Segmented label="Tiempo por ronda" value={value.durationSec} onChange={(durationSec) => onChange({ ...value, durationSec })} options={TERMINE_DURATIONS.map((n) => ({ value: n, label: durationLabel(n) }))} />
        {value.durationSec === 0 && <p className="mt-3 text-muted">Cada quien escribe con calma. Cuando alguien termina, se cuenta del 1 al 10 y se cierra la ronda.</p>}
      </div>
      {value.durationSec !== 0 && <Segmented label="Cuando alguien termina, a los demás les quedan" value={value.graceSec} onChange={(graceSec) => onChange({ ...value, graceSec })} options={TERMINE_GRACES.map((n) => ({ value: n, label: n === 0 ? 'Nada' : `${n} s` }))} />}
      <p className="text-muted">Al cerrar cada ronda, la sala decide cuánto vale cada respuesta: 0, 25, 50 o 100 puntos.</p>
      <LetterPicker categories={value.categories} excluded={value.excluded} min={Math.max(...TERMINE_ROUNDS)} onChange={(excluded) => onChange({ ...value, excluded })} />
    </>
  );
}

function GameFields({ value, onChange, minPlayers }: { value: RoomConfig; onChange: (value: RoomConfig) => void; minPlayers: number }) {
  if (value.game === 'termine') return <TermineFields value={value} onChange={onChange} />;
  if (value.game === 'bingo') {
    return (
      <>
        <PatternFields pattern={value.pattern} paceSec={value.paceSec} onPattern={(pattern) => onChange({ ...value, pattern })} onPace={(paceSec) => onChange({ ...value, paceSec })} />
        <p className="text-muted">Gana quien cante primero. Quien cante sin tener bingo espera dos bolas para volver a cantar.</p>
      </>
    );
  }
  if (value.game === 'quince') {
    return (
      <>
        <SizeField value={value.size} onChange={(size) => onChange({ ...value, size })} />
        <p className="text-muted">Gana quien ordene las fichas primero. Todos parten de la misma mezcla.</p>
      </>
    );
  }
  if (value.game === 'domino') {
    return (
      <>
        <DominoFields
          mode={value.style} goal={value.goal} bonuses={value.bonuses} people={minPlayers}
          onMode={(style) => onChange({ ...value, style, goal: RULES[style].goal, maxPlayers: RULES[style].seats })}
          onGoal={(goal) => onChange({ ...value, goal })} onBonuses={(bonuses) => onChange({ ...value, bonuses })}
        />
        <Segmented label="Tiempo para jugar" value={value.turnSec} onChange={(turnSec) => onChange({ ...value, turnSec })} options={DOMINO_TURNS.map((n) => ({ value: n, label: `${n} s` }))} />
        <p className="text-muted text-pretty">{value.style === 'parejas' ? 'De 2 a 4 personas, en dos parejas que eliges en la sala.' : RULES[value.style].seats === 2 ? 'Dos personas, una contra otra.' : `De 2 a ${RULES[value.style].seats} personas, cada quien por su cuenta.`} La máquina ocupa las sillas vacías y juega por quien se quede sin tiempo.</p>
      </>
    );
  }
  return (
    <>
      <div>
        <Segmented label="Modalidad" value={value.mode} onChange={(mode) => onChange({ ...value, mode })} options={[{ value: 'race', label: 'Carrera' }, { value: 'score', label: 'Puntuación' }]} />
        <p className="mt-3 text-muted">{HINTS[value.game][value.mode]}</p>
      </div>
      {value.mode === 'score' && (value.game === 'suquika'
        ? <Segmented label="Tiempo" value={value.durationSec} onChange={(durationSec) => onChange({ ...value, durationSec })} options={toMinutes(SUQUIKA_DURATIONS)} />
        : <Segmented label="Tiempo" value={value.durationSec} onChange={(durationSec) => onChange({ ...value, durationSec })} options={toMinutes(SCORE_DURATIONS)} />)}
      {value.game === 'suquika' && <Segmented label="Dificultad" value={value.difficulty} onChange={(difficulty) => onChange({ ...value, difficulty })} options={SUQUIKA_LEVEL_OPTIONS} />}
      {value.game === 'suquika' && (
        <div>
          <Segmented label="Vidas" value={value.lives ? 'con' : 'sin'} onChange={(v) => onChange({ ...value, lives: v === 'con' })} options={LIVES_OPTIONS} />
          <p className="mt-3 text-muted">{value.lives ? 'Al tercer error, esa persona queda fuera.' : 'Nadie queda fuera por equivocarse. Cada quien ve cuántos errores lleva.'}</p>
        </div>
      )}
      {value.game === 'cruzao' && <CruzaoFields level={value.difficulty} theme={value.theme} onLevel={(difficulty) => onChange({ ...value, difficulty })} onTheme={(theme) => onChange({ ...value, theme })} />}
      {value.game === 'sopa-boba' && <PuzzleFields value={value} onChange={(puzzle) => onChange({ ...value, ...puzzle })} />}
    </>
  );
}

export function RoomConfigFields({ value, onChange, minPlayers = MIN_PLAYERS }: { value: RoomConfig; onChange: (value: RoomConfig) => void; minPlayers?: number }) {
  return (
    <div className="grid gap-6">
      <GameFields value={value} onChange={onChange} minPlayers={minPlayers} />
      {value.game !== 'domino' && <Stepper label="Máximo de jugadores" value={value.maxPlayers} min={Math.max(MIN_PLAYERS, minPlayers)} max={MAX_PLAYERS} onChange={(maxPlayers) => onChange({ ...value, maxPlayers })} />}
    </div>
  );
}
