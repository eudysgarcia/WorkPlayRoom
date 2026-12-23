import { bestLine, patternSize } from '@sopa/bingo-engine';
import type { BingoGameView, RoomView } from '@sopa/shared';
import { useState } from 'react';
import { useNow } from '../../hooks/useNow';
import { sendRoom, useRoom } from '../../stores/room';
import { Reactions } from '../gameplay/Reactions';
import { Rivals } from '../gameplay/Rivals';
import { RoomTop } from '../gameplay/RoomTop';
import { BingoTable } from './BingoTable';

export function BingoRoomGame({ room, game }: { room: RoomView; game: BingoGameView }) {
  const { clockOffset, connection } = useRoom();
  const now = useNow(250) + clockOffset;
  const turn = game.called.length;
  // Lo recién tocado se ve al momento. Si con la bola siguiente el servidor no lo confirmó, no llegó: hay que volver a tocarlo.
  const [touched, setTouched] = useState<{ turn: number; cells: readonly number[] }>({ turn: 0, cells: [] });
  const fresh = touched.turn === turn ? touched.cells : [];
  const marked = [...new Set([...game.marked, ...fresh])];
  const total = patternSize(game.pattern);
  return (
    <BingoTable
      card={game.card} pattern={game.pattern} called={game.called} marked={marked} blockedFor={game.blockedFor}
      disabled={connection !== 'online' || game.finishedElapsedMs !== null}
      onMark={(cell) => { setTouched({ turn, cells: [...fresh, cell] }); sendRoom('bingo:mark', { cell }); }}
      onClaim={() => sendRoom('bingo:claim', {})}
      top={<RoomTop game={game} now={now} label="Figura" found={bestLine(game.pattern, marked).found} total={total} />}
      side={<div className="grid grid-cols-1 gap-3"><Rivals room={room} total={total} /><Reactions /></div>}
    />
  );
}
