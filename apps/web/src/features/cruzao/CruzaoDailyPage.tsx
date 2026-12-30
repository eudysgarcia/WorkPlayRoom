import { cellMap, cellsOf } from '@sopa/crossword-engine';
import { useEffect, useState } from 'react';
import { Button } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock } from '../../services/format';
import { playSound } from '../../services/sound';
import { useDraft, useDrafts, withCell } from '../../stores/drafts';
import type { Cells } from '../../stores/drafts';
import { useSeenClues } from '../../stores/seenClues';
import { OnlineDaily } from '../daily/OnlineDaily';
import type { DailyRun } from '../daily/OnlineDaily';
import { Stat } from '../gameplay/GameLayout';
import { CrosswordTable } from './CrosswordTable';

export function CruzaoDailyPage() {
  return (
    <OnlineDaily game="cruzao" play={(run) => <DailyBoard run={run} />}>
      <p className="text-lg text-pretty">El mismo crucigrama para todo el mundo, de dificultad media y sin ayudas. Cuanto antes lo completes, más puntos.</p>
    </OnlineDaily>
  );
}

const NONE: ReadonlySet<number> = new Set();

function DailyBoard({ run }: { run: DailyRun<'cruzao'> }) {
  const { puzzle } = run.challenge;
  const id = `diario|cruzao|${run.day}`;
  const letters = useDraft(id);
  const now = useNow(250);
  const [result, setResult] = useState<'wrong' | 'failed' | null>(null);
  const size = cellMap(puzzle).size;
  useEffect(() => useSeenClues.getState().add(puzzle), [puzzle]);

  const send = async (cells: Cells): Promise<void> => {
    const accepted = await run.submit(puzzle.entries.map((e) => cellsOf(puzzle, e).map((c) => cells[c] ?? '').join('')));
    if (accepted) playSound('win');
    else setResult(accepted === null ? 'failed' : 'wrong');
  };
  const write = (cell: number, letter: string | null): void => {
    const next = withCell(letters, cell, letter);
    useDrafts.getState().save(id, next);
    setResult(null);
    if (letter && letters[cell] !== letter && Object.keys(next).length === size) void send(next);
  };
  return (
    <CrosswordTable
      puzzle={puzzle} letters={letters} locked={NONE} wrong={NONE} disabled={run.sending} onWrite={write}
      message={run.sending ? 'Corrigiendo…' : result === 'wrong' ? 'Hay algo mal. Corrígelo y se enviará solo.' : result === 'failed' ? <Button size="sm" onClick={() => void send(letters)}>Enviar otra vez</Button> : null}
      top={
        <div className="flex items-center justify-between gap-3 pt-3">
          <h1 className="text-2xl">Reto diario</h1>
          <div className="flex gap-5"><Stat label="Tiempo" testId="clock">{formatClock(now - run.startedAt)}</Stat><Stat label="Casillas" testId="progress">{Object.keys(letters).length}/{size}</Stat></div>
        </div>
      }
    />
  );
}
