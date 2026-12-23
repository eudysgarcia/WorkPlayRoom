import { REACTIONS } from '@sopa/shared';
import { useState } from 'react';
import { sendRoom } from '../../stores/room';

const COOLDOWN_MS = 1500;

export function Reactions() {
  const [resting, setResting] = useState(false);
  return (
    <div role="group" aria-label="Reacciones" className="flex flex-wrap gap-1">
      {REACTIONS.map((emoji) => (
        <button
          key={emoji} type="button" disabled={resting} aria-label={`Reaccionar con ${emoji}`}
          className="grid size-11 place-items-center rounded-full text-2xl transition-[transform,opacity] hover:scale-115 active:scale-90 disabled:opacity-40"
          onClick={() => {
            sendRoom('reaction:send', { emoji });
            setResting(true);
            setTimeout(() => setResting(false), COOLDOWN_MS);
          }}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
