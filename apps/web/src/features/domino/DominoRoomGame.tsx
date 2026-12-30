import type { DominoGameView } from '@sopa/shared';
import { useState } from 'react';
import { useNow } from '../../hooks/useNow';
import { formatClock } from '../../services/format';
import { sendRoom, useRoom } from '../../stores/room';
import { Reactions } from '../gameplay/Reactions';
import { LeaveRoom } from '../gameplay/RoomTop';
import { DominoTable } from './DominoTable';

const secondsTo = (at: number | null, now: number): number | null => (at === null ? null : Math.max(0, Math.ceil((at - now) / 1000)));

export function DominoRoomGame({ game }: { game: DominoGameView }) {
  const { clockOffset, connection, reactions } = useRoom();
  const [leaving, setLeaving] = useState(false);
  const now = useNow(250) + clockOffset;
  const { table, seats, turnEndsAt, nextHandAt, finishedElapsedMs, startedAt } = game;
  return (
    <>
      <DominoTable
        table={table} seats={seats} clock={formatClock(finishedElapsedMs ?? now - startedAt)} secondsLeft={secondsTo(turnEndsAt, now)} disabled={connection !== 'online'}
        onPlay={(move) => sendRoom('domino:play', move)}
        emojiOf={({ playerId }) => reactions.findLast((r) => r.playerId === playerId)?.emoji}
        onLeave={() => setLeaving(true)} leaveLabel="Salir"
        next={<p className="text-muted">{table.winner === null ? 'Se reparte' : 'Resultado'} en {secondsTo(nextHandAt, now)} s</p>}
        reactions={<Reactions />}
      />
      <LeaveRoom open={leaving} done={finishedElapsedMs !== null} onClose={() => setLeaving(false)} />
    </>
  );
}
