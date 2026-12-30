import { BONUS, movesFor, seatAfter, SEATS, teamOf, TILES } from '@sopa/domino-engine';
import type { Move, ScoreRow, Seat, TableView } from '@sopa/domino-engine';
import type { DominoSeat } from '@sopa/shared';
import { Bot } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Avatar } from '../../components/Avatar';
import { Button, Card } from '../../components/ui';
import { useWide } from '../../hooks/useWide';
import { playSound } from '../../services/sound';
import { layoutLine } from './layout';
import { HandTile, TileShape } from './Tile';

const LABELS: Readonly<Record<ScoreRow['kind'], string>> = {
  domino: 'Dominó', tranque: 'Tranque', capicua: 'Capicúa', 'paso-corrido': 'Paso corrido', 'pase-de-salida': 'Pase de salida',
};

const facesOf = (tile: number): readonly [number, number] => TILES[tile] ?? [0, 0];
const tileName = (tile: number): string => facesOf(tile).join('-');

/** Las fichas puestas, en zigzag y a la escala que haga falta para verlas todas. */
function Line({ table }: { table: TableView }) {
  const width = useWide() ? 22 : 12;
  const spots = layoutLine(table.line, table.origin, width);
  const top = Math.min(-3, ...spots.map((s) => s.y)) - 0.4;
  const bottom = Math.max(3, ...spots.map((s) => s.y + (s.vertical ? 2 : 1))) + 0.4;
  const read = table.line.map((p) => `${p.left}-${p.right}`).join(' ');
  return (
    <svg viewBox={`${-width / 2 - 0.4} ${top} ${width + 0.8} ${bottom - top}`} className="block size-full" role="img" data-testid="line" data-line={read} aria-label={read ? `En la mesa: ${read}` : 'Mesa vacía'}>
      {spots.map((s) => (
        <g key={s.placed.tile} data-spot={s.placed.tile} transform={`translate(${s.x} ${s.y})`}>
          <motion.g initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.16 }}>
            <TileShape faces={s.faces} vertical={s.vertical} fresh={s.placed.tile === table.lastTile} />
          </motion.g>
        </g>
      ))}
    </svg>
  );
}

function Rival({ seat, table, player, emoji }: { seat: Seat; table: TableView; player: DominoSeat; emoji: string | undefined }) {
  const isPartner = teamOf(seat) === teamOf(table.seat);
  const isTurn = !table.end && table.turn === seat;
  const left = table.counts[seat] ?? 0;
  return (
    <li data-testid="seat" data-turn={isTurn} className={`relative flex min-w-0 flex-col items-center gap-1 rounded-2xl px-1 py-2 sm:flex-row sm:gap-3 sm:px-3 ${isPartner ? 'bg-taro/20' : 'bg-surface'} ${isTurn ? 'ring-4 ring-mango' : ''}`}>
      <Avatar index={player.avatar} size={36} />
      <div className="w-full min-w-0 text-center sm:text-left">
        <p className="flex items-center justify-center gap-1 text-sm font-medium sm:justify-start sm:text-base">
          <span className="truncate">{player.nickname}</span>
          {player.bot && <Bot className="size-4 shrink-0 text-muted" aria-label="Juega la máquina" />}
        </p>
        <p className="truncate text-xs text-muted sm:text-sm">{isPartner ? 'Tu frente · ' : ''}{left} {left === 1 ? 'ficha' : 'fichas'}</p>
      </div>
      {table.passed[seat] && !table.end && <span className="absolute -top-2 right-1 rounded-full bg-coral px-2 py-0.5 text-xs font-bold text-night">Pasó</span>}
      {emoji && <span aria-hidden className="absolute -top-3 left-1 animate-pop text-3xl">{emoji}</span>}
    </li>
  );
}

/** Quién ganó la mano, por qué y con qué se quedó cada quien. */
function HandEnd({ table, seats, action }: { table: TableView; seats: readonly DominoSeat[]; action: ReactNode }) {
  const { end, reveal, seat: me, winner } = table;
  if (!end || !reveal) return null;
  const name = (s: Seat): string => (s === me ? 'Tú' : (seats[s]?.nickname ?? ''));
  const isOurs = teamOf(end.winner) === teamOf(me);
  const title =
    end.kind === 'domino' ? (end.winner === me ? '¡Dominaste!' : `${name(end.winner)} dominó`)
    : `${end.last === me ? 'Trancaste' : `${name(end.last)} trancó`} y ${end.winner === end.last ? 'le salió bien' : end.winner === me ? 'ganaste tú' : `ganó ${name(end.winner)}`}`;
  const bonus = table.sheet.find((r) => r.hand === table.hand && r.kind === 'capicua');
  return (
    <Card className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="status" className="min-w-0 flex-1 basis-52">
          <h2 className="text-2xl">{winner !== null ? (isOurs ? '¡Ganaron la partida!' : 'Ellos ganaron la partida') : title}</h2>
          <p className="mt-1 text-muted">
            {winner !== null && `${title}. `}{end.points} puntos para {isOurs ? 'ustedes' : 'ellos'}{end.capicua && (bonus?.counted ? `, y ${BONUS} más por capicúa` : ', con capicúa')}.
          </p>
        </div>
        {action}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 md:grid-cols-4">
        {SEATS.map((s) => {
          const hand = reveal[s] ?? [];
          return (
            <li key={s} className="min-w-0">
              <p className="truncate text-sm font-medium">{name(s)} · {hand.reduce((n, t) => n + facesOf(t)[0] + facesOf(t)[1], 0)}</p>
              <div className="flex h-10 gap-0.5">
                {hand.length === 0 ? <span className="self-center text-sm text-muted">Sin fichas</span> : hand.map((t) => <span key={t} role="img" aria-label={tileName(t)}><HandTile faces={facesOf(t)} className="h-10" /></span>)}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Sheet({ table }: { table: TableView }) {
  const mine = teamOf(table.seat);
  return (
    <Card>
      <h2 className="text-xl">La hoja <span className="text-muted">a {table.goal}</span></h2>
      {table.sheet.length === 0
        ? <p className="mt-2 text-muted">Aquí se anota cada mano{table.bonuses && ` y cada premio de ${BONUS}`}.</p>
        : (
          <table className="mt-2 w-full tabular-nums" data-testid="sheet">
            <thead><tr className="text-left text-sm text-muted"><th className="font-medium">Mano</th><th className="text-right font-medium">Nosotros</th><th className="text-right font-medium">Ellos</th></tr></thead>
            <tbody>
              {table.sheet.map((r, i) => {
                const points = <td className={`text-right font-medium ${r.counted ? '' : 'text-muted line-through'}`}>{r.points}</td>;
                return <tr key={i}><td className="py-0.5 text-sm">{r.hand}. {LABELS[r.kind]}{!r.counted && ' (no cuenta)'}</td>{r.team === mine ? <>{points}<td /></> : <><td />{points}</>}</tr>;
              })}
            </tbody>
          </table>
        )}
    </Card>
  );
}

interface DominoTableProps {
  table: TableView;
  seats: readonly DominoSeat[];
  /** Segundos que le quedan a quien está pensando. */
  secondsLeft?: number | null;
  disabled?: boolean;
  onPlay: (move: Move) => void;
  top: ReactNode;
  /** Al terminar la mano: botón o aviso de lo que sigue. */
  next: ReactNode;
  side?: ReactNode;
  emojiOf?: (player: DominoSeat) => string | undefined;
}

export function DominoTable({ table, seats, secondsLeft = null, disabled = false, onPlay, top, next, side, emojiOf }: DominoTableProps) {
  // Cada mesa que llega es un objeto nuevo: con ella caducan la ficha elegida y la espera de la jugada enviada.
  const [chosen, setChosen] = useState<{ table: TableView; tile: number } | null>(null);
  const [sent, setSent] = useState<TableView | null>(null);
  const { step, end, turn, seat: me, streak, passed } = table;
  const before = seatAfter(turn, 3);
  const justPassed = streak > 0 && passed[before] === true;
  const isMine = !end && turn === me;
  const moves = isMine ? movesFor(table.mine, table.line, table.hand === 1) : [];
  const canPlay = moves.length > 0 && !disabled && sent !== table;
  const tile = chosen?.table === table ? chosen.tile : null;
  const options = moves.filter((m) => m.tile === tile);
  const ends = [table.line[0]?.left, table.line.at(-1)?.right];

  useEffect(() => {
    if (step > 0) playSound(end ? 'found' : justPassed ? 'miss' : 'tick');
  }, [step, end, justPassed]);

  const send = (move: Move): void => {
    setSent(table);
    onPlay(move);
  };
  const pick = (picked: number): void => {
    const [only, other] = moves.filter((m) => m.tile === picked);
    if (only && !other) send(only);
    else setChosen({ table, tile: picked });
  };
  const status =
    !isMine ? `Juega ${seats[turn]?.nickname ?? ''}`
    : moves.length === 0 ? 'No llevas: pasas'
    : options.length > 1 ? `¿Por dónde va la ${tileName(tile ?? 0)}?`
    : table.line.length === 0 ? (table.hand === 1 ? 'Sales tú con el doble seis' : 'Sales tú con la que quieras') : 'Te toca';

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-3 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-x-6">
      <div className="lg:col-span-2">{top}</div>
      <div className="grid min-w-0 content-start gap-3">
        <ul aria-label="En la mesa" className="mt-2 grid grid-cols-3 gap-2">
          {([3, 2, 1] as const).map((steps) => {
            const seat = seatAfter(me, steps);
            const player = seats[seat];
            return player && <Rival key={seat} seat={seat} table={table} player={player} emoji={emojiOf?.(player)} />;
          })}
        </ul>
        <div data-testid="felt" className={`${end ? 'h-[clamp(11rem,calc(100dvh-31rem),34rem)] md:h-[clamp(11rem,calc(100dvh-24rem),34rem)]' : 'h-[clamp(12rem,calc(100dvh-24rem),34rem)]'} overflow-hidden rounded-card bg-[#1f6b47] p-1`}><Line key={table.hand} table={table} /></div>
        {end ? <HandEnd table={table} seats={seats} action={next} /> : (
          <div className={`grid gap-2 rounded-card p-3 ${isMine && moves.length > 0 ? 'bg-mango/30' : 'bg-surface'}`}>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-2">
              <p role="status" className="text-lg font-medium">{status}</p>
              {options.length > 1
                ? <div className="flex gap-2">{options.map((m) => <Button key={m.end} size="sm" disabled={!canPlay} onClick={() => send(m)}>Por el {ends[m.end === 'left' ? 0 : 1]}</Button>)}</div>
                : secondsLeft !== null && <span data-testid="turn-clock" className={`font-display text-2xl font-extrabold tabular-nums ${secondsLeft <= 5 ? 'text-coral-text' : 'text-muted'}`}>{secondsLeft} s</span>}
            </div>
            <div role="group" aria-label="Tus fichas" className="flex justify-center gap-1 sm:gap-2">
              {table.mine.map((t) => {
                const fits = moves.some((m) => m.tile === t);
                return (
                  <button
                    key={t} type="button" data-tile={t} disabled={!canPlay || !fits} aria-label={`Ficha ${tileName(t)}`} aria-pressed={tile === t} onClick={() => pick(t)}
                    className={`min-w-0 max-w-14 flex-1 touch-manipulation rounded-lg transition-[transform,opacity] ${isMine && !fits ? 'opacity-45' : ''} ${canPlay && fits ? 'hover:-translate-y-1.5' : ''} ${tile === t ? '-translate-y-2' : ''}`}
                  >
                    <HandTile faces={facesOf(t)} className="w-full" />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="grid content-start gap-3 lg:mt-2">{side}<Sheet table={table} /></div>
    </div>
  );
}
