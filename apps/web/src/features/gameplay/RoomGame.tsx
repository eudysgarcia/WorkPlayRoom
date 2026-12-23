import type { RoomView, SopaGameView } from '@sopa/shared';
import { PearlRain } from '../../components/PearlRain';
import { useNow } from '../../hooks/useNow';
import { playSound } from '../../services/sound';
import { sendSelection, useRoom } from '../../stores/room';
import { Board } from './Board';
import { wordColor } from './colors';
import { GameLayout } from './GameLayout';
import { Reactions } from './Reactions';
import { matchWord } from './reading';
import { Rivals } from './Rivals';
import { DoneNotice, RoomTop } from './RoomTop';
import { WordList } from './WordList';

export function RoomGame({ room, game }: { room: RoomView; game: SopaGameView }) {
  const { clockOffset, pending, connection } = useRoom();
  const now = useNow(250) + clockOffset;
  const found = new Set(game.found.map((f) => f.letters));
  const done = game.finishedElapsedMs !== null;

  /**
   * Las lecturas que no son palabra se descartan aquí para dar respuesta inmediata. Lo que sí lo
   * parece se envía y se muestra tenue: solo el servidor lo confirma y lo puntúa.
   */
  const onSelect = (start: SopaGameView['found'][number]['start'], end: typeof start): boolean => {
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
        top={<RoomTop game={game} now={now} label="Palabras" found={found.size} total={game.words.length} />}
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
            <DoneNotice elapsedMs={game.finishedElapsedMs} />
          </>
        }
        words={<WordList words={game.words} found={found} />}
        side={<div className="grid gap-3"><Rivals room={room} total={game.words.length} /><Reactions /></div>}
      />
    </>
  );
}
