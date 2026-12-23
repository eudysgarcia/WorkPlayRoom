import type { PlayerGameView, RoomView } from '@sopa/shared';
import { LogOut } from 'lucide-react';
import { useState } from 'react';
import { PearlRain } from '../../components/PearlRain';
import { Button, Modal } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock, formatDuration } from '../../services/format';
import { playSound } from '../../services/sound';
import { sendRoom, sendSelection, useRoom } from '../../stores/room';
import { Board } from './Board';
import { wordColor } from './colors';
import { GameLayout, Stat } from './GameLayout';
import { Reactions } from './Reactions';
import { matchWord } from './reading';
import { Rivals } from './Rivals';
import { WordList } from './WordList';

export function RoomGame({ room, game }: { room: RoomView; game: PlayerGameView }) {
  const { clockOffset, pending, connection } = useRoom();
  const now = useNow(250) + clockOffset;
  const [leaving, setLeaving] = useState(false);
  const found = new Set(game.found.map((f) => f.letters));
  const done = game.finishedElapsedMs !== null;
  const isRace = game.mode === 'race';
  const clock = isRace ? (game.finishedElapsedMs ?? now - game.startedAt) : game.endsAt - now;

  /**
   * Las lecturas que no son palabra se descartan aquí para dar respuesta inmediata. Lo que sí lo
   * parece se envía y se muestra tenue: solo el servidor lo confirma y lo puntúa.
   */
  const onSelect = (start: PlayerGameView['found'][number]['start'], end: typeof start): boolean => {
    const index = matchWord(game.rows, game.words, start, end);
    const word = game.words[index];
    if (!word) {
      playSound('miss');
      return false;
    }
    if (found.has(word.letters)) return true;
    playSound('found');
    sendSelection(start, end);
    return true;
  };

  return (
    <>
      {done && <PearlRain />}
      <GameLayout
        size={game.size}
        top={
          <div className="flex items-center justify-between gap-3 pt-3">
            <Button tone="plain" size="sm" onClick={() => setLeaving(true)}><LogOut className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Salir</span></Button>
            <div className="flex items-center gap-5 sm:gap-8">
              <Stat label={isRace ? 'Tiempo' : 'Quedan'} testId="clock"><span className={!isRace && clock < 20_000 ? 'text-coral-text' : ''}>{formatClock(clock)}</span></Stat>
              <Stat label="Palabras" testId="progress">{found.size}/{game.words.length}</Stat>
              {!isRace && <Stat label="Puntos" testId="score">{game.score}</Stat>}
            </div>
          </div>
        }
        board={
          <>
            <Board
              rows={game.rows}
              disabled={done || connection !== 'online'}
              onSelect={onSelect}
              marks={[
                ...game.found.map((f) => ({ key: f.letters, start: f.start, end: f.end, color: wordColor(game.words.findIndex((w) => w.letters === f.letters)) })),
                ...pending.map((p) => ({ key: `p${p.id}`, start: p.start, end: p.end, color: wordColor(matchWord(game.rows, game.words, p.start, p.end)), pending: true })),
              ]}
            />
            {done && (
              <p role="status" className="mt-3 rounded-2xl bg-matcha px-5 py-3 text-center text-lg font-medium text-night">
                ¡Completaste el tablero en {formatDuration(game.finishedElapsedMs ?? 0)}! Esperando a los demás…
              </p>
            )}
          </>
        }
        words={<WordList words={game.words} found={found} />}
        side={<div className="grid gap-3"><Rivals room={room} total={game.words.length} /><Reactions /></div>}
      />
      <Modal open={leaving} title="¿Salir de la partida?" onClose={() => setLeaving(false)}>
        <p className="mb-6 text-muted">{done ? 'Tu resultado ya cuenta, aunque te vayas.' : 'Contará como abandono. Los demás seguirán jugando.'}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setLeaving(false)}>Quedarme</Button>
          <Button tone="quiet" onClick={() => sendRoom('room:leave', {})}>Salir</Button>
        </div>
      </Modal>
    </>
  );
}
