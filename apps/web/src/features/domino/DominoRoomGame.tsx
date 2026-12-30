import { teamOf } from '@sopa/domino-engine';
import type { DominoGameView } from '@sopa/shared';
import { useNow } from '../../hooks/useNow';
import { sendRoom, useRoom } from '../../stores/room';
import { Stat } from '../gameplay/GameLayout';
import { Reactions } from '../gameplay/Reactions';
import { RoomTop } from '../gameplay/RoomTop';
import { DominoTable } from './DominoTable';

const secondsTo = (at: number | null, now: number): number | null => (at === null ? null : Math.max(0, Math.ceil((at - now) / 1000)));

export function DominoRoomGame({ game }: { game: DominoGameView }) {
  const { clockOffset, connection, reactions } = useRoom();
  const now = useNow(250) + clockOffset;
  const { table, seats, turnEndsAt, nextHandAt } = game;
  const [ours, theirs] = teamOf(table.seat) === 0 ? table.points : [table.points[1], table.points[0]];
  return (
    <DominoTable
      table={table} seats={seats} secondsLeft={secondsTo(turnEndsAt, now)} disabled={connection !== 'online'}
      onPlay={(move) => sendRoom('domino:play', move)}
      emojiOf={({ playerId }) => reactions.findLast((r) => r.playerId === playerId)?.emoji}
      top={<RoomTop game={game} now={now} label="Nosotros" found={ours} total={table.goal}><Stat label="Ellos" testId="theirs">{theirs}/{table.goal}</Stat></RoomTop>}
      next={<p className="text-muted">{table.winner === null ? 'Se reparte' : 'Resultado'} en {secondsTo(nextHandAt, now)} s</p>}
      side={<Reactions />}
    />
  );
}
