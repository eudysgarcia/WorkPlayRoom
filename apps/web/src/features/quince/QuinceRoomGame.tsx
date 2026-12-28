import { inPlace, tileCount } from '@sopa/fifteen-engine';
import type { QuinceGameView, RoomView } from '@sopa/shared';
import { useEffect } from 'react';
import { PearlRain } from '../../components/PearlRain';
import { useNow } from '../../hooks/useNow';
import { useRoom } from '../../stores/room';
import { useSlides } from '../../stores/slides';
import { GameLayout, Stat } from '../gameplay/GameLayout';
import { Reactions } from '../gameplay/Reactions';
import { Rivals } from '../gameplay/Rivals';
import { DoneNotice, RoomTop } from '../gameplay/RoomTop';
import { SlideBoard, SlideHelp } from './SlideBoard';

export function QuinceRoomGame({ room, game }: { room: RoomView; game: QuinceGameView }) {
  const { clockOffset, connection } = useRoom();
  const now = useNow(250) + clockOffset;
  const { gameId, size, tiles, taps, moves } = game;
  const { run, sync, tap, flush } = useSlides();
  const isSynced = useSlides((s) => s.gameId === gameId);
  // `tiles` solo cambia de identidad cuando el servidor manda un tablero.
  useEffect(() => sync(gameId, size, { tiles, taps, moves }), [sync, gameId, size, tiles, taps, moves]);
  useEffect(() => flush, [flush]);
  const shown = isSynced ? run : game;
  const done = game.finishedElapsedMs !== null;
  const total = tileCount(size);
  return (
    <>
      {done && <PearlRain />}
      <GameLayout
        size={9} reserve="13rem"
        top={
          <>
            <RoomTop game={game} now={now} label="En su sitio" found={inPlace(shown.tiles)} total={total}>
              <Stat label="Movim." testId="moves">{shown.moves}</Stat>
            </RoomTop>
            <DoneNotice elapsedMs={game.finishedElapsedMs} />
          </>
        }
        board={<SlideBoard tiles={shown.tiles} size={size} disabled={!isSynced || done || connection !== 'online'} onTap={tap} />}
        words={<div className="grid grid-cols-1 gap-3"><Rivals room={room} total={total} /><Reactions /></div>}
        side={<SlideHelp />}
      />
    </>
  );
}
