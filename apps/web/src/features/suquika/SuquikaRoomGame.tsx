import type { RoomView, SuquikaGameView } from '@sopa/shared';
import { emptyCells, MAX_MISTAKES, NO_NOTES } from '@sopa/sudoku-engine';
import { PearlRain } from '../../components/PearlRain';
import { useNow } from '../../hooks/useNow';
import { useNotes } from '../../stores/notes';
import { sendDigit, useRoom } from '../../stores/room';
import { Reactions } from '../gameplay/Reactions';
import { Rivals } from '../gameplay/Rivals';
import { DoneNotice, RoomTop } from '../gameplay/RoomTop';
import { LivesStat, mistakeText, SuquikaTable } from './SuquikaTable';

export function SuquikaRoomGame({ room, game }: { room: RoomView; game: SuquikaGameView }) {
  const { clockOffset, connection, wrong, placing } = useRoom();
  const saved = useNotes((s) => s.games.find((g) => g.id === game.gameId));
  const { toggle, clear, undo } = useNotes.getState();
  const now = useNow(250) + clockOffset;
  const done = game.finishedElapsedMs !== null;
  const lives = room.config.game !== 'suquika' || room.config.lives;
  const isOut = lives && game.missed.length >= MAX_MISTAKES;
  const total = emptyCells(game.puzzle);
  const solved = Object.fromEntries(game.placed.map((p) => [p.cell, p.digit]));
  const isOpen = (cell: number): boolean => game.puzzle[cell] === '0' && !(cell in solved);

  return (
    <>
      {done && <PearlRain />}
      <SuquikaTable
        puzzle={game.puzzle} entries={wrong ? { ...solved, [wrong.cell]: wrong.digit } : solved} wrong={wrong ? [wrong.cell] : []}
        notes={saved?.notes ?? NO_NOTES} pending={placing} disabled={done || isOut || connection !== 'online'}
        onPlace={(cell, digit) => { if (isOpen(cell)) sendDigit(cell, digit); }}
        onNote={(cell, digit) => { if (isOpen(cell)) toggle(game.gameId, cell, digit); }}
        onErase={(cell) => {
          if (wrong?.cell === cell) useRoom.setState({ wrong: null });
          else if (saved?.notes[cell]?.length) clear(game.gameId, cell);
        }}
        onUndo={() => undo(game.gameId)} canUndo={(saved?.past.length ?? 0) > 0}
        message={isOut ? null : wrong ? mistakeText(game.missed.length, lives) : null}
        top={
          <RoomTop game={game} now={now} label="Casillas" found={game.placed.length} total={total} isOut={isOut}>
            <LivesStat mistakes={game.missed.length} lives={lives} />
          </RoomTop>
        }
        notice={isOut
          ? <p role="status" className="mt-3 rounded-2xl bg-coral px-5 py-3 text-center text-lg font-medium text-night">Agotaste tus tres vidas. La partida sigue para los demás.</p>
          : <DoneNotice elapsedMs={game.finishedElapsedMs} />}
        side={<div className="grid gap-3"><Rivals room={room} total={total} /><Reactions /></div>}
      />
    </>
  );
}
