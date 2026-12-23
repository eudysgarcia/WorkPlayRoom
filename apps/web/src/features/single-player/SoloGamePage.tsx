import { Flag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Navigate } from 'react-router';
import { Button, Modal } from '../../components/ui';
import { BobaCup } from '../../components/BobaCup';
import { useNow } from '../../hooks/useNow';
import { formatClock } from '../../services/format';
import { playSound } from '../../services/sound';
import { puzzleOf, useSolo } from '../../stores/solo';
import { Board } from '../gameplay/Board';
import { wordColor } from '../gameplay/colors';
import { GameLayout, Stat } from '../gameplay/GameLayout';
import { WordList } from '../gameplay/WordList';

export function SoloGamePage() {
  const { game, outcome, select, finish } = useSolo();
  const now = useNow(250, game !== null);
  const [quitting, setQuitting] = useState(false);
  const endsAt = game?.endsAt ?? null;

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setTimeout(() => finish(Date.now()), Math.max(0, endsAt - Date.now()));
    return () => clearTimeout(timer);
  }, [endsAt, finish]);

  if (!game) return <Navigate to={outcome ? '/sopa-boba/solo/resultado' : '/sopa-boba/solo'} replace />;

  const { board, words } = puzzleOf(game);
  const found = new Set(game.found.map((f) => f.letters));
  const clock = Math.max(0, endsAt === null ? now - game.startedAt : endsAt - now);
  const isLate = endsAt !== null && clock < 20_000;

  return (
    <>
      <GameLayout
        size={board.size}
        top={
          <div className="flex items-center justify-between gap-3 pt-3">
            <Button tone="plain" size="sm" onClick={() => setQuitting(true)}><Flag className="size-4" aria-hidden /> Terminar</Button>
            <div className="flex items-center gap-5 sm:gap-8">
              <Stat label={endsAt === null ? 'Tiempo' : 'Quedan'} testId="clock"><span className={isLate ? 'text-coral-text' : ''}>{formatClock(clock)}</span></Stat>
              <Stat label="Palabras" testId="progress">{found.size}/{words.length}</Stat>
              <Stat label="Puntos" testId="score">{game.score}</Stat>
            </div>
          </div>
        }
        board={
          <Board
            key={game.round}
            rows={board.rows}
            marks={game.found.map((f) => ({ key: f.letters, start: f.start, end: f.end, color: wordColor(words.findIndex((w) => w.letters === f.letters)) }))}
            onSelect={(start, end) => {
              const result = select(start, end);
              if (result === 'found') playSound(useSolo.getState().game ? 'found' : 'win');
              else if (result === 'miss') playSound('miss');
              return result !== 'miss';
            }}
          />
        }
        words={<WordList words={words} found={found} />}
        side={
          <div className="hidden items-end gap-4 lg:flex">
            <BobaCup value={found.size} total={words.length} height={150} />
            {game.kind === 'timed' && <p className="pb-2 text-lg text-muted">Tablero {game.round + 1}<br />{game.previousFound + found.size} palabras en total</p>}
          </div>
        }
      />
      <Modal open={quitting} title="¿Terminar la partida?" onClose={() => setQuitting(false)}>
        <p className="mb-6 text-muted">{game.kind === 'daily' ? 'Es tu único intento de hoy: se guardará lo que llevas.' : 'Se guardará lo que llevas hasta ahora.'}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setQuitting(false)}>Seguir jugando</Button>
          <Button tone="quiet" onClick={() => finish(Date.now())}>Terminar</Button>
        </div>
      </Modal>
    </>
  );
}
