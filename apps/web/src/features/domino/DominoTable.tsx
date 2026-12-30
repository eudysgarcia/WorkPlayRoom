import { BONUS, isDouble, movesFor, pipsOf, RULES, seatAfter, seatsOf, sideOf, TILES } from '@sopa/domino-engine';
import type { End, Move, ScoreRow, Seat, TableView } from '@sopa/domino-engine';
import type { DominoSeat } from '@sopa/shared';
import { Bot, LogOut, Palmtree, Smile, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Avatar } from '../../components/Avatar';
import { Button, Modal } from '../../components/ui';
import { playSound, playTiles } from '../../services/sound';
import { TABLE_THEMES, useDomino } from '../../stores/domino';
import { useSettings } from '../../stores/settings';
import { Backdrop } from './Backdrop';
import { Board, sideOfTable } from './Board';
import type { Side } from './Board';
import { Radio } from './Radio';
import type { SharedMusic } from './Radio';
import { HandTile } from './Tile';
import './table.css';

const LABELS: Readonly<Record<ScoreRow['kind'], string>> = {
  domino: 'Dominó', tranque: 'Tranque', cincos: 'Múltiplo de cinco', capicua: 'Capicúa', 'paso-corrido': 'Paso corrido', 'pase-de-salida': 'Pase de salida',
};
const SHOUTS: Readonly<Record<ScoreRow['kind'], string>> = {
  domino: '¡Dominó!', tranque: '¡Se trancó!', cincos: '', capicua: '¡Capicúa!', 'paso-corrido': '¡Paso corrido!', 'pase-de-salida': '¡Pase de salida!',
};

const facesOf = (tile: number): readonly [number, number] => TILES[tile] ?? [0, 0];
const tileName = (tile: number): string => facesOf(tile).join('-');
const HUD = 'dm-glass grid size-10 sm:size-11 shrink-0 place-items-center rounded-full transition-transform hover:scale-105 active:scale-95';

/** Quienes anotan, empezando por uno mismo y siguiendo el orden de juego. */
function scorers(table: TableView, seats: readonly DominoSeat[]): { side: number; name: string }[] {
  const { mode, seat: me } = table;
  if (RULES[mode].pairs) return [{ side: sideOf(mode, me), name: 'Nosotros' }, { side: 1 - sideOf(mode, me), name: 'Ellos' }];
  return seatsOf(mode).map((_, i) => seatAfter(mode, me, i)).map((s) => ({ side: s, name: s === me ? 'Tú' : (seats[s]?.nickname ?? '') }));
}

/** En vertical van en fila sobre la mesa; en horizontal, cada quien en su lado. */
const PLACES: Readonly<Record<Side, string>> = {
  bottom: '',
  left: 'order-1 z-10 lg:absolute lg:left-3 lg:top-[36%]',
  top: 'order-2 z-10 lg:absolute lg:left-1/2 lg:-top-1 lg:-translate-x-1/2',
  right: 'order-3 z-10 lg:absolute lg:right-3 lg:top-[36%]',
};

function Rival({ seat, table, player, emoji }: { seat: Seat; table: TableView; player: DominoSeat; emoji: string | undefined }) {
  const side = sideOfTable(table, seat);
  const isPartner = sideOf(table.mode, seat) === sideOf(table.mode, table.seat);
  const isTurn = !table.end && table.turn === seat;
  const left = table.counts[seat] ?? 0;
  const says = table.end ? null : table.passed[seat] ? '¡Paso!' : isTurn && table.drawn > 0 ? 'Robo…' : null;
  return (
    <li data-testid="seat" data-turn={isTurn} className={`dm-glass relative flex min-w-0 max-w-44 flex-1 items-center gap-1.5 rounded-2xl p-1.5 pr-2 lg:max-w-none lg:flex-none ${side === 'top' ? '' : 'lg:w-24 lg:flex-col lg:gap-1 lg:p-2'} ${PLACES[side]} ${isTurn ? 'dm-turn' : ''}`}>
      <Avatar index={player.avatar} size={36} className="shrink-0 rounded-full" />
      <div className={`w-full min-w-0 leading-tight ${side === 'top' ? '' : 'lg:text-center'}`}>
        <p className={`flex items-center gap-1 text-sm font-medium ${side === 'top' ? '' : 'lg:justify-center'}`}>
          <span className="truncate">{player.nickname}</span>
          {player.bot && <Bot className="size-3.5 shrink-0 opacity-70" aria-label="Juega la máquina" />}
        </p>
        <p className="truncate text-xs opacity-80">{isPartner && <span className="font-medium text-mango"><span className="max-sm:hidden">Tu frente · </span><span className="sm:hidden">Frente · </span></span>}{left}<span className={isPartner ? 'max-sm:sr-only' : ''}> {left === 1 ? 'ficha' : 'fichas'}</span></p>
      </div>
      {isTurn && !says && <span aria-hidden className="dm-dots absolute -bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-mango px-2 pb-1 text-night"><i /><i /><i /></span>}
      {says && <span className="dm-bubble absolute -bottom-6 left-1/2 z-10 -translate-x-1/2 rounded-xl bg-white px-2.5 py-1 font-display text-sm font-extrabold whitespace-nowrap text-coral-deep shadow-lg">{says}</span>}
      {emoji && <span aria-hidden className="absolute -top-3 left-1 z-10 animate-pop text-4xl">{emoji}</span>}
    </li>
  );
}

function Notebook({ table, seats, onOpen }: { table: TableView; seats: readonly DominoSeat[]; onOpen: () => void }) {
  return (
    <button type="button" className="dm-notebook ml-auto min-w-0 pb-1 pl-4 pr-1.5 pt-1.5" aria-label="Ver la hoja" onClick={onOpen}>
      <span className="flex" data-testid="score">
        {scorers(table, seats).map(({ side, name }) => (
          <span key={side} className="grid min-w-0 justify-items-center px-1 not-first:border-l not-first:border-[#26304f]/25 sm:px-2">
            <span className="max-w-14 truncate text-[0.7rem] font-medium sm:max-w-20 sm:text-xs">{name}</span>
            <span className="font-display text-xl font-extrabold leading-none tabular-nums sm:text-2xl">{table.points[side]}</span>
          </span>
        ))}
      </span>
      <span className="block text-center text-[0.65rem] leading-none opacity-70">Mano {table.hand} · a {table.goal}</span>
    </button>
  );
}

function Sheet({ table, seats }: { table: TableView; seats: readonly DominoSeat[] }) {
  const columns = scorers(table, seats);
  if (table.sheet.length === 0) return <p className="text-muted">Aquí se anota cada mano{table.bonuses && RULES[table.mode].bonuses.length > 0 && ` y cada premio de ${BONUS}`}.</p>;
  return (
    <div className="max-h-[60dvh] overflow-y-auto">
      <table className="w-full tabular-nums" data-testid="sheet">
        <thead><tr className="text-left text-sm text-muted"><th className="font-medium">Mano</th>{columns.map((c) => <th key={c.side} className="max-w-16 truncate pl-2 text-right font-medium">{c.name}</th>)}</tr></thead>
        <tbody>
          {table.sheet.map((r, i) => (
            <tr key={i} className="border-t border-line">
              <td className="py-1 text-sm">{r.hand}. {LABELS[r.kind]}{!r.counted && ' (no cuenta)'}</td>
              {columns.map((c) => <td key={c.side} className={`text-right font-medium ${r.counted ? '' : 'text-muted line-through'}`}>{c.side === r.team && r.points}</td>)}
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="border-t-2 border-ink/40"><th className="py-1 text-left">Total</th>{columns.map((c) => <td key={c.side} className="text-right font-display text-xl font-extrabold">{table.points[c.side]}</td>)}</tr></tfoot>
      </table>
    </div>
  );
}

/** Quién ganó la mano, por qué y con qué se quedó cada quien. */
function HandEnd({ table, seats, action }: { table: TableView; seats: readonly DominoSeat[]; action: ReactNode }) {
  const { end, reveal, seat: me, winner, mode } = table;
  if (!end || !reveal) return null;
  const { pairs } = RULES[mode];
  const name = (s: Seat): string => (s === me ? 'Tú' : (seats[s]?.nickname ?? ''));
  const isOurs = sideOf(mode, end.winner) === sideOf(mode, me);
  const title =
    end.kind === 'domino' ? (end.winner === me ? '¡Dominaste!' : `${name(end.winner)} dominó`)
    : `${end.last === me ? 'Trancaste' : `${name(end.last)} trancó`} y ${end.winner === end.last ? (me === end.last ? 'te salió bien' : 'le salió bien') : end.winner === me ? 'ganaste tú' : `ganó ${name(end.winner)}`}`;
  // En el americano la partida la puede ganar otra persona distinta de quien cerró la mano.
  const champion = winner === null ? null : winner === sideOf(mode, me) ? (pairs ? '¡Ganaron la partida!' : '¡Ganaste la partida!') : pairs ? 'Ellos ganaron la partida' : `${name(winner as Seat)} ganó la partida`;
  const bonus = table.sheet.find((r) => r.hand === table.hand && r.kind === 'capicua');
  const taker = isOurs ? (pairs ? 'ustedes' : 'ti') : pairs ? 'ellos' : name(end.winner);
  return (
    <section className="dm-result absolute inset-x-2 bottom-2 z-20 mx-auto grid max-w-3xl gap-3 rounded-card bg-surface p-4 text-ink shadow-2xl sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="status" className="min-w-0 flex-1 basis-52">
          <h2 className="text-2xl">{champion ?? title}</h2>
          <p className="mt-1 text-muted">
            {champion && `${title}. `}{end.points} puntos para {taker}{bonus && (bonus.counted ? `, y ${BONUS} más por capicúa` : ', con capicúa')}.
          </p>
        </div>
        {action}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-4">
        {seatsOf(mode).map((s) => {
          const hand = reveal[s] ?? [];
          return (
            <li key={s} className="min-w-0">
              <p className="truncate text-sm font-medium">{name(s)} · {pipsOf(hand)}</p>
              <div className="mt-1 flex h-11 gap-1 text-[0.35rem]">
                {hand.length === 0 ? <span className="self-center text-sm text-muted">Sin fichas</span> : hand.map((t) => <span key={t} role="img" aria-label={tileName(t)} className="min-w-0 max-w-5 flex-1"><HandTile faces={facesOf(t)} /></span>)}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** El aviso grande cuando pasa algo que se canta en la mesa. */
function Callout({ row, name }: { row: ScoreRow; name: string }) {
  const long = SHOUTS[row.kind].length > 11;
  return (
    <div aria-hidden className="dm-callout pointer-events-none absolute inset-x-0 top-[38%] z-20 px-4 text-center">
      {SHOUTS[row.kind] && <strong className={long ? 'text-5xl sm:text-7xl' : 'text-6xl sm:text-8xl'}>{SHOUTS[row.kind]}</strong>}
      <strong className="mt-1 text-4xl sm:text-6xl" style={{ color: row.counted ? '#fff' : '#cbbfd8', textDecoration: row.counted ? undefined : 'line-through' }}>+{row.points}</strong>
      <span className="mt-2 inline-block rounded-full bg-night px-4 py-1 text-lg font-medium">{row.counted ? name : 'No cuenta: un premio no gana la partida'}</span>
    </div>
  );
}

const DIRECTIONS: Readonly<Record<End, string>> = { left: 'Izquierda', right: 'Derecha', up: 'Arriba', down: 'Abajo' };

interface DominoTableProps {
  table: TableView;
  seats: readonly DominoSeat[];
  clock: string;
  /** Segundos que le quedan a quien está pensando. */
  secondsLeft?: number | null;
  disabled?: boolean;
  onPlay: (move: Move) => void;
  onLeave: () => void;
  leaveLabel: string;
  /** Al terminar la mano: botón o aviso de lo que sigue. */
  next: ReactNode;
  reactions?: ReactNode;
  emojiOf?: (player: DominoSeat) => string | undefined;
  /** En sala, la música que suena para todos. */
  music?: SharedMusic;
}

export function DominoTable({ table, seats, clock, secondsLeft = null, disabled = false, onPlay, onLeave, leaveLabel, next, reactions, emojiOf, music }: DominoTableProps) {
  // Cada mesa que llega es un objeto nuevo: con ella caducan la ficha elegida y la espera de la jugada enviada.
  const [chosen, setChosen] = useState<{ table: TableView; tile: number } | null>(null);
  const [sent, setSent] = useState<TableView | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [reacting, setReacting] = useState(false);
  // Lo anotado antes de abrir la pantalla no se vuelve a cantar.
  const [heard] = useState(table.sheet.length);
  const { theme } = useDomino((s) => s.prefs);
  const setPrefs = useDomino((s) => s.setPrefs);
  const { sound, setSound } = useSettings();
  const { mode, step, end, turn, seat: me, streak, line, lastTile } = table;
  const isMine = !end && turn === me;
  const moves = isMine ? movesFor(table.mine, table) : [];
  const canPlay = moves.length > 0 && !disabled && sent !== table;
  const tile = chosen?.table === table ? chosen.tile : null;
  const options = moves.filter((m) => m.tile === tile);
  const { fives } = RULES[mode];
  const latest = table.sheet.length > heard ? table.sheet.at(-1) : undefined;
  const isEmpty = line.length === 0;

  useEffect(() => { if (isEmpty) playTiles('barajar'); }, [isEmpty, table.hand]);
  useEffect(() => { if (lastTile !== null) playTiles('golpe'); }, [lastTile]);
  useEffect(() => { if (step > 0 && (end || streak > 0)) playSound(end ? 'found' : 'miss'); }, [step, end, streak]);

  const send = (move: Move): void => {
    setSent(table);
    onPlay(move);
  };
  const pick = (picked: number): void => {
    const [only, other] = moves.filter((m) => m.tile === picked);
    if (only && !other) send(only);
    else setChosen(tile === picked ? null : { table, tile: picked });
  };
  const values = { left: line[0]?.left, right: line.at(-1)?.right, up: table.up.at(-1)?.right, down: table.down.at(-1)?.right };
  const opening = table.opener === null ? 'Sales tú con la que quieras' : `Sales tú con ${isDouble(table.opener) ? 'el doble' : 'la'} ${isDouble(table.opener) ? facesOf(table.opener)[0] : tileName(table.opener)}`;
  const status =
    end ? 'Se acabó la mano'
    : !isMine ? (isEmpty ? `Sale ${seats[turn]?.nickname ?? ''}` : `Juega ${seats[turn]?.nickname ?? ''}`)
    : moves.length === 0 ? (table.pozo > 0 ? 'No llevas: robas del pozo' : 'No llevas: pasas')
    : options.length > 1 ? `¿Por dónde va la ${tileName(tile ?? 0)}?`
    : isEmpty ? opening : 'Te toca';

  return createPortal(
    <div className="dm" data-table={theme} data-testid="mesa">
      <Backdrop theme={theme} />
      <header className="relative z-30 flex items-start gap-1.5 p-2 sm:gap-2 sm:p-3">
        <button type="button" className={HUD} aria-label={leaveLabel} title={leaveLabel} onClick={onLeave}><LogOut className="size-5" /></button>
        <button type="button" className={HUD} aria-label={sound ? 'Quitar el sonido' : 'Poner el sonido'} title={sound ? 'Quitar el sonido' : 'Poner el sonido'} onClick={() => setSound(!sound)}>{sound ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}</button>
        <button type="button" className={HUD} aria-label="Cambiar de mesa" title="Cambiar de mesa" onClick={() => setPrefs({ theme: TABLE_THEMES[(TABLE_THEMES.indexOf(theme) + 1) % TABLE_THEMES.length] ?? 'colmado' })}><Palmtree className="size-5" /></button>
        <Radio className={HUD} shared={music} />
        <Notebook table={table} seats={seats} onOpen={() => setSheetOpen(true)} />
      </header>
      <div className="relative z-[5] grid min-h-0 grid-rows-[auto_minmax(0,1fr)] lg:grid-rows-1">
        <ul aria-label="En la mesa" className="z-10 flex justify-center gap-2 px-2 pb-3 pt-1 lg:contents">
          {seatsOf(mode).map((seat) => {
            const player = seats[seat];
            return seat !== me && player && <Rival key={seat} seat={seat} table={table} player={player} emoji={emojiOf?.(player)} />;
          })}
        </ul>
        <Board table={table} options={canPlay ? options : []} onPlay={send} />
      </div>
      <footer className="dm-hand relative z-10 grid grid-cols-[minmax(0,1fr)] justify-items-center gap-4 px-2 pb-5 sm:pb-6">
        <div className="flex min-h-11 flex-wrap items-center justify-center gap-2">
          <p role="status" className={`rounded-full px-4 py-1.5 text-lg font-medium ${isMine && moves.length > 0 ? 'bg-mango text-night shadow-lg' : 'dm-glass'}`}>{status}</p>
          {options.length > 1 && options.map((m) => <Button key={m.end} size="sm" disabled={!canPlay} onClick={() => send(m)}>{fives ? DIRECTIONS[m.end] : `Por el ${values[m.end]}`}</Button>)}
          {secondsLeft !== null && <span data-testid="turn-clock" className={`grid size-11 place-items-center rounded-full font-display text-xl font-extrabold tabular-nums ${secondsLeft <= 5 ? 'animate-pulse bg-coral text-night' : 'dm-glass'}`} aria-label={`Quedan ${secondsLeft} segundos`}>{secondsLeft}</span>}
          <span data-testid="clock" className={`dm-glass rounded-full px-3 py-1 text-sm tabular-nums ${options.length > 1 ? 'max-sm:hidden' : ''}`}>{clock}</span>
          {reactions && <button type="button" className={HUD} aria-label="Reaccionar" aria-expanded={reacting} onClick={() => setReacting(!reacting)}><Smile className="size-5" /></button>}
        </div>
        {reacting && <div className="dm-glass absolute bottom-full z-20 rounded-3xl p-2">{reactions}</div>}
        <div role="group" aria-label="Tus fichas" className="flex w-full max-w-3xl justify-center gap-1.5 text-[0.95rem] sm:gap-2.5">
          {table.mine.map((t, i) => {
            const fits = moves.some((m) => m.tile === t);
            return (
              <button
                key={`${table.hand}-${t}`} type="button" data-tile={t} disabled={!canPlay || !fits} aria-label={`Ficha ${tileName(t)}`} aria-pressed={tile === t} onClick={() => pick(t)}
                className={`min-w-0 max-w-14 flex-1 touch-manipulation transition-[transform,filter] duration-150 ${isMine && !fits ? 'brightness-[0.55]' : ''} ${canPlay && fits ? '-translate-y-2 hover:-translate-y-4' : ''} ${tile === t ? '-translate-y-5' : ''}`}
              >
                <HandTile faces={facesOf(t)} className={`dm-deal ${canPlay && fits ? 'outline-3 outline-offset-2 outline-mango' : ''}`} style={{ animationDelay: `${isEmpty ? 0.35 + i * 0.09 : 0}s` }} />
              </button>
            );
          })}
        </div>
      </footer>
      {latest && <Callout key={table.sheet.length} row={latest} name={RULES[mode].pairs ? (latest.team === sideOf(mode, me) ? 'Para ustedes' : 'Para ellos') : latest.seat === me ? 'Para ti' : `Para ${seats[latest.seat]?.nickname ?? ''}`} />}
      {end && <HandEnd table={table} seats={seats} action={next} />}
      <Modal open={sheetOpen} title="La hoja" onClose={() => setSheetOpen(false)}><Sheet table={table} seats={seats} /></Modal>
    </div>,
    document.body,
  );
}
