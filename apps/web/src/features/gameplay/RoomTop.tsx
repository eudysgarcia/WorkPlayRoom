import type { PlayerGameView } from '@sopa/shared';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Button, Modal } from '../../components/ui';
import { formatClock, formatDuration } from '../../services/format';
import { sendRoom } from '../../stores/room';
import { Stat } from './GameLayout';

interface RoomTopProps {
  game: PlayerGameView;
  /** Hora del servidor. */
  now: number;
  label: string;
  found: number;
  total: number;
  isOut?: boolean;
  children?: ReactNode;
}

/** Barra superior de una partida en sala, común a todos los juegos: salir, reloj, avance y puntos. */
export function RoomTop({ game, now, label, found, total, isOut = false, children }: RoomTopProps) {
  const [leaving, setLeaving] = useState(false);
  const done = game.finishedElapsedMs !== null || isOut;
  const isRace = game.mode === 'race';
  const clock = isRace ? (game.finishedElapsedMs ?? now - game.startedAt) : game.endsAt - now;
  return (
    <>
      <div className="flex items-center justify-between gap-3 pt-3">
        <Button tone="plain" size="sm" onClick={() => setLeaving(true)}><LogOut className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Salir</span></Button>
        <div className="flex items-center gap-4 sm:gap-8">
          <Stat label={isRace ? 'Tiempo' : 'Quedan'} testId="clock"><span className={!isRace && clock < 20_000 ? 'text-coral-text' : ''}>{formatClock(clock)}</span></Stat>
          <Stat label={label} testId="progress">{found}/{total}</Stat>
          {!isRace && <Stat label="Puntos" testId="score">{game.score}</Stat>}
          {children}
        </div>
      </div>
      <LeaveRoom open={leaving} done={done} onClose={() => setLeaving(false)} />
    </>
  );
}

export function LeaveRoom({ open, done, onClose }: { open: boolean; done: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="¿Salir de la partida?" onClose={onClose}>
      <p className="mb-6 text-muted">{done ? 'Tu resultado ya cuenta, aunque te vayas.' : 'Contará como abandono. Los demás seguirán jugando.'}</p>
      <div className="flex flex-wrap gap-3">
        <Button onClick={onClose}>Quedarme</Button>
        <Button tone="quiet" onClick={() => sendRoom('room:leave', {})}>Salir</Button>
      </div>
    </Modal>
  );
}

export function DoneNotice({ elapsedMs }: { elapsedMs: number | null }) {
  if (elapsedMs === null) return null;
  return (
    <p role="status" className="mt-3 rounded-2xl bg-matcha px-5 py-3 text-center text-lg font-medium text-night">
      ¡Completaste el tablero en {formatDuration(elapsedMs)}! Esperando a los demás…
    </p>
  );
}
