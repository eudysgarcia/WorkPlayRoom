import { cellMap, cellsOf } from '@sopa/crossword-engine';
import type { CruzaoGameView, RoomView } from '@sopa/shared';
import { useEffect, useMemo } from 'react';
import { PearlRain } from '../../components/PearlRain';
import { useNow } from '../../hooks/useNow';
import { useDraft, useDrafts, withCell } from '../../stores/drafts';
import type { Cells } from '../../stores/drafts';
import { sendRoom, useRoom } from '../../stores/room';
import { useSeenClues } from '../../stores/seenClues';
import { Reactions } from '../gameplay/Reactions';
import { Rivals } from '../gameplay/Rivals';
import { DoneNotice, RoomTop } from '../gameplay/RoomTop';
import { CrosswordTable } from './CrosswordTable';

export function CruzaoRoomGame({ room, game }: { room: RoomView; game: CruzaoGameView }) {
  const { clockOffset, connection, wrongWord } = useRoom();
  const draft = useDraft(game.gameId);
  const now = useNow(250) + clockOffset;
  const { puzzle } = game;
  const map = useMemo(() => cellMap(puzzle), [puzzle]);
  useEffect(() => useSeenClues.getState().add(puzzle), [puzzle]);
  const solved: Cells = Object.fromEntries(game.solved.flatMap(({ entry, answer }) => {
    const e = puzzle.entries[entry];
    return e ? cellsOf(puzzle, e).map((c, i) => [c, answer[i] ?? ''] as const) : [];
  }));
  const letters: Cells = { ...draft, ...solved };
  const locked = new Set(Object.keys(solved).map(Number));
  const done = game.finishedElapsedMs !== null;
  const rejected = wrongWord && puzzle.entries[wrongWord.entry];
  const rejectedCells = rejected ? cellsOf(puzzle, rejected) : [];
  // Deja de estar mal en cuanto se cambia una letra.
  const isStillWrong = rejectedCells.map((c) => letters[c]).join('') === wrongWord?.letters;

  const write = (cell: number, letter: string | null): void => {
    const next = withCell(draft, cell, letter);
    useDrafts.getState().save(game.gameId, next);
    if (!letter) return;
    // Cada palabra se envía sola al completarla; el servidor dice si es correcta.
    const after: Cells = { ...next, ...solved };
    for (const entry of map.get(cell) ?? []) {
      const word = cellsOf(puzzle, entry).map((c) => after[c] ?? '');
      if (word.every(Boolean) && !game.solved.some((s) => s.entry === entry.id)) sendRoom('game:word', { entry: entry.id, letters: word.join('') });
    }
  };

  return (
    <>
      {done && <PearlRain />}
      <CrosswordTable
        puzzle={puzzle} letters={letters} locked={locked} wrong={new Set(isStillWrong ? rejectedCells.filter((c) => !locked.has(c)) : [])}
        disabled={done || connection !== 'online'} onWrite={write}
        message={isStillWrong && !done ? 'Esa palabra no es.' : null}
        top={<RoomTop game={game} now={now} label="Palabras" found={game.solved.length} total={puzzle.entries.length} />}
        notice={<DoneNotice elapsedMs={game.finishedElapsedMs} />}
        side={<div className="grid gap-3"><Rivals room={room} total={puzzle.entries.length} /><Reactions /></div>}
      />
    </>
  );
}
