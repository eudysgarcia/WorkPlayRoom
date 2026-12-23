import { TERMINE_COUNT } from '@sopa/shared';
import type { RoomView, TermineGameView } from '@sopa/shared';
import { categoryLabel, fitsLetter, normalizeStopAnswer } from '@sopa/stop-game-engine';
import { Check, LogOut } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from '../../components/Avatar';
import { Button, Card, Modal } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock } from '../../services/format';
import { sendQuietly, sendRoom, useRoom } from '../../stores/room';
import { Reactions } from '../gameplay/Reactions';
import { Rivals } from '../gameplay/Rivals';
import { AnswerSheet, LetterBar } from './AnswerSheet';
import { PointsPicker } from './PointsPicker';

const DRAFT_DELAY_MS = 500;

export function TermineRoomGame({ room, game }: { room: RoomView; game: TermineGameView }) {
  const { you, clockOffset } = useRoom();
  const now = useNow(200) + clockOffset;
  const [leaving, setLeaving] = useState(false);
  const { phase, round, rounds } = game;
  const clock = Math.max(0, game.phaseEndsAt - now);
  const isWriting = phase === 'writing' || phase === 'closing';
  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 pt-3">
      <div className="flex items-center justify-between gap-3">
        <Button tone="plain" size="sm" onClick={() => setLeaving(true)}><LogOut className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Salir</span></Button>
        <p className="font-medium text-muted" data-testid="round">Ronda {round} de {rounds}</p>
        <p className="font-display text-2xl font-extrabold leading-none tabular-nums"><span data-testid="score">{room.players.find((p) => p.id === you)?.score ?? game.score}</span> <span className="font-sans text-sm font-medium text-muted">puntos</span></p>
      </div>

      {phase === 'letter' && (
        <div role="timer" className="grid min-h-[55dvh] place-content-center justify-items-center gap-4 text-center">
          <p className="text-2xl font-medium">La letra es…</p>
          <span data-testid="letter" className="grid size-52 animate-pop place-items-center rounded-card bg-mango pt-6 font-display text-[10rem] font-extrabold leading-none text-night">{game.letter}</span>
          <p className="text-lg text-muted">Empieza en {Math.ceil(clock / 1000)}</p>
        </div>
      )}
      {isWriting && <Writing key={`${game.gameId}|${round}`} room={room} game={game} clock={clock} now={now} />}
      {(phase === 'review' || phase === 'scores') && <Closed room={room} game={game} clock={clock} />}

      <Rivals room={room} total={rounds * game.categories.length} />
      <Reactions />
      <Modal open={leaving} title="¿Salir de la partida?" onClose={() => setLeaving(false)}>
        <p className="mb-6 text-muted">Contará como abandono. Los demás seguirán jugando.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setLeaving(false)}>Quedarme</Button>
          <Button tone="quiet" onClick={() => sendRoom('room:leave', {})}>Salir</Button>
        </div>
      </Modal>
    </div>
  );
}

function Writing({ room, game, clock, now }: { room: RoomView; game: TermineGameView; clock: number; now: number }) {
  const you = useRoom((s) => s.you);
  const connection = useRoom((s) => s.connection);
  const [answers, setAnswers] = useState(game.answers);
  const latest = useRef(answers);
  const { round, phaseEndsAt, stoppedBy } = game;
  const isDone = you !== null && game.done.includes(you);

  const flush = useCallback(() => sendQuietly('stop:answers', { round, answers: latest.current }), [round]);
  useEffect(() => {
    latest.current = answers;
    const timer = setTimeout(flush, DRAFT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [answers, flush]);
  // Lo último escrito sale justo al cerrarse el tiempo, y también al volver la conexión.
  const offset = useRoom((s) => s.clockOffset);
  useEffect(() => {
    if (connection !== 'online') return;
    flush();
    const timer = setTimeout(flush, Math.max(0, phaseEndsAt - (Date.now() + offset)));
    return () => clearTimeout(timer);
  }, [phaseEndsAt, offset, flush, connection]);

  const stopper = room.players.find((p) => p.id === stoppedBy);
  const isOver = now >= phaseEndsAt;
  const isUntimed = room.config.game === 'termine' && room.config.durationSec === 0;
  // El conteo va en la barra fija: un aviso nuevo encima movería los campos a quien está escribiendo.
  const count = isUntimed && game.phase === 'closing' ? Math.min(TERMINE_COUNT, Math.max(1, Math.floor(TERMINE_COUNT - clock / 1000) + 1)) : null;
  return (
    <>
      {isDone && <p role="status" className="rounded-2xl bg-matcha px-5 py-3 text-center text-lg font-medium text-night">Hoja cerrada. Esperando a los demás…</p>}
      <AnswerSheet
        letter={game.letter} categories={game.categories} answers={answers} disabled={isDone || isOver} clock={!isUntimed ? clock : count === null ? 'Sin tiempo' : String(count)} isUrgent={count !== null}
        alert={stopper && stopper.id !== you && !isDone ? `¡${stopper.nickname} terminó!` : undefined}
        info={`${game.done.length} de ${room.players.filter((p) => p.status === 'active').length} terminaron`}
        onWrite={(i, text) => setAnswers((a) => a.with(i, text))} onDone={() => sendRoom('stop:done', { round, answers })} onPass={() => sendRoom('stop:done', { round, answers, pass: true })}
      />
    </>
  );
}

/** Avisos para quien puntúa. No quitan ni ponen puntos. */
function hints(letter: string, text: string, others: readonly string[]): string[] {
  if (!text) return ['En blanco'];
  const key = normalizeStopAnswer(text);
  return [
    ...(fitsLetter(letter, text) ? [] : [`no empieza por ${letter}`]),
    ...(others.some((o) => normalizeStopAnswer(o) === key) ? ['repetida'] : []),
  ];
}

/** Ronda cerrada: primero la sala pone los puntos y después se ve la clasificación. */
function Closed({ room, game, clock }: { room: RoomView; game: TermineGameView; clock: number }) {
  const you = useRoom((s) => s.you);
  const { round, rounds, phase, sheets, letter, categories, ready } = game;
  const isReview = phase === 'review';
  const isReady = you !== null && ready.includes(you);
  const present = room.players.filter((p) => p.status === 'active' && p.connected);
  if (!sheets) return null;
  const pending = sheets.reduce((n, s) => n + s.answers.filter((a) => a.points === null).length, 0);
  const nameOf = (id: string | null): string | undefined => room.players.find((p) => p.id === id)?.nickname;
  return (
    <div className="grid grid-cols-1 gap-4">
      <LetterBar letter={letter} clock={clock} info={isReview ? 'Revisión' : 'Puntos de la ronda'} />
      <div>
        <h1 className="text-4xl">{isReview ? '¿Cuánto vale cada una?' : `Ronda ${round}`}</h1>
        <p className="mt-2 text-lg text-muted text-pretty">{isReview ? 'Háblenlo y pongan los puntos. Cualquiera puede cambiarlos; la ronda se cierra cuando todos están de acuerdo.' : 'Así quedaron los puntos de la sala.'}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {categories.map((category, i) => (
          <Card key={category}>
            <h2 className="mb-2 text-xl">{categoryLabel(category)}</h2>
            <ul className="grid grid-cols-1 gap-4">
              {sheets.map((s) => {
                const a = s.answers[i];
                if (!a) return null;
                const notes = hints(letter, a.text, sheets.filter((o) => o !== s).map((o) => o.answers[i]?.text ?? ''));
                const marker = isReview ? nameOf(a.markedBy) : undefined;
                return (
                  <li key={s.playerId} data-testid="sheet-answer" className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Avatar index={s.avatar} size={34} />
                    <div className="min-w-0 flex-1 leading-tight">
                      <p className="font-medium break-words">{a.text || '—'}</p>
                      <p className="text-sm text-muted">{[s.nickname, ...notes, ...(marker ? [`puntos de ${marker}`] : [])].join(' · ')}</p>
                    </div>
                    {isReview && a.text
                      ? <PointsPicker label={`Puntos para ${a.text}, de ${s.nickname}`} value={a.points} onChange={(points) => sendRoom('stop:mark', { round, playerId: s.playerId, category: i, points })} />
                      : <span className="font-display text-2xl font-extrabold tabular-nums">{a.points}</span>}
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
      {!isReview && (
        <ol aria-label="Clasificación" className="grid grid-cols-1 gap-2">
          {[...room.players].filter((p) => p.status === 'active').sort((a, b) => b.score - a.score).map((p) => (
            <li key={p.id} className={`flex items-center gap-3 rounded-2xl bg-surface p-3 pr-5 ${p.id === you ? 'ring-4 ring-taro' : ''}`}>
              <Avatar index={p.avatar} size={40} /><span className="min-w-0 flex-1 truncate font-medium">{p.nickname}</span>
              <span className="text-muted">+{sheets.find((s) => s.playerId === p.id)?.answers.reduce((n, a) => n + (a.points ?? 0), 0) ?? 0}</span>
              <span className="font-display text-2xl font-extrabold tabular-nums">{p.score}</span>
            </li>
          ))}
        </ol>
      )}
      <div className="flex flex-wrap items-center gap-4">
        <Button size="lg" disabled={isReady || (isReview && pending > 0)} onClick={() => sendRoom('stop:next', { round, phase: isReview ? 'review' : 'scores' })}>
          {isReady && <Check className="size-6" aria-hidden />} {isReview ? 'De acuerdo' : round < rounds ? 'Siguiente ronda' : 'Ver el resultado'}
        </Button>
        <p role="status" className="text-muted">{isReview && pending > 0 ? `Faltan ${pending} por puntuar · ` : ''}{present.filter((p) => ready.includes(p.id)).length} de {present.length} listos · sigue solo en {formatClock(clock)}</p>
      </div>
    </div>
  );
}
