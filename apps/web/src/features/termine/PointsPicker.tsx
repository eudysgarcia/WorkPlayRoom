import { STOP_POINTS } from '@sopa/stop-game-engine';
import type { StopPoints } from '@sopa/stop-game-engine';

export function PointsPicker({ label, value, onChange }: { label: string; value: StopPoints | null; onChange: (points: StopPoints) => void }) {
  return (
    <div role="group" aria-label={label} className="grid w-full grid-cols-4 gap-1.5">
      {STOP_POINTS.map((points) => (
        <button key={points} type="button" aria-pressed={value === points} onClick={() => onChange(points)}
          className={`min-h-11 rounded-xl font-display text-lg font-bold tabular-nums ${value === points ? 'bg-taro text-white' : 'bg-sunken'}`}>{points}</button>
      ))}
    </div>
  );
}
