import { MAX_PLAYERS, MIN_PLAYERS, SCORE_DURATIONS } from '@sopa/shared';
import type { RoomConfig } from '@sopa/shared';
import { PuzzleFields } from '../../components/PuzzleFields';
import { Segmented, Stepper } from '../../components/ui';

const minutes = SCORE_DURATIONS.map((s) => ({ value: s, label: `${s / 60} min` }));

export function RoomConfigFields({ value, onChange, minPlayers = MIN_PLAYERS }: { value: RoomConfig; onChange: (value: RoomConfig) => void; minPlayers?: number }) {
  return (
    <div className="grid gap-6">
      <div>
        <Segmented label="Modalidad" value={value.mode} onChange={(mode) => onChange({ ...value, mode })} options={[{ value: 'race', label: 'Carrera' }, { value: 'score', label: 'Puntuación' }]} />
        <p className="mt-3 text-muted">{value.mode === 'race' ? 'Gana quien encuentre todas las palabras primero.' : 'Gana quien sume más puntos antes de que se acabe el tiempo. Las palabras largas valen más.'}</p>
      </div>
      {value.mode === 'score' && <Segmented label="Tiempo" value={value.durationSec} onChange={(durationSec) => onChange({ ...value, durationSec })} options={minutes} />}
      <PuzzleFields value={value} onChange={(puzzle) => onChange({ ...value, ...puzzle })} />
      <Stepper label="Máximo de jugadores" value={value.maxPlayers} min={Math.max(MIN_PLAYERS, minPlayers)} max={MAX_PLAYERS} onChange={(maxPlayers) => onChange({ ...value, maxPlayers })} />
    </div>
  );
}
