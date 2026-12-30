import type { GameId, GameResults, ResultRow, RoomConfig, RoomView } from '@sopa/shared';
import { RotateCcw, Share2 } from 'lucide-react';
import { motion } from 'motion/react';
import { Avatar } from '../../components/Avatar';
import { PearlRain } from '../../components/PearlRain';
import { Button } from '../../components/ui';
import { formatDuration } from '../../services/format';
import { shareText } from '../../services/share';
import { sendRoom, useRoom } from '../../stores/room';
import { toast } from '../../stores/toasts';
import { countUnits, GAMES } from '../games';

const MEDALS = ['🥇', '🥈', '🥉'] as const;

function detail(row: ResultRow, mode: GameResults['mode'], config: RoomConfig): string {
  const { game } = config;
  if (row.abandoned) return `Abandonó con ${countUnits(game, row.found)}`;
  if (config.game === 'domino') return config.style === 'parejas' ? (row.completed ? 'Pareja ganadora' : 'Pareja perdedora') : row.completed ? 'Ganó la partida' : `De ${row.total} para ganar`;
  const progress = `${row.found} de ${countUnits(game, row.total)}`;
  if (row.out) return `Se quedó sin vidas con ${countUnits(game, row.found)}`;
  if (mode === 'race') return row.completed ? (game === 'bingo' ? 'Cantó bingo' : 'Tablero completo') : progress;
  return game === 'termine' ? progress : `${progress} en ${formatDuration(row.elapsedMs)}`;
}

function headline(results: GameResults, you: string | null, game: GameId): string {
  if (game === 'bingo' && results.reason === 'time') return 'Nadie cantó bingo';
  if (game === 'domino' && results.reason === 'completed') {
    const pair = results.rows.filter((r) => r.completed);
    if (pair.some((r) => r.playerId === you)) return '¡Ganaste!';
    const names = pair.map((r) => r.nickname).join(' y ');
    return names ? `${pair.length > 1 ? 'Ganaron' : 'Ganó'} ${names}` : 'Ganó la máquina';
  }
  const winners = results.rows.filter((r) => r.position === 1 && !r.abandoned && !(r.out && results.mode === 'race'));
  const [first] = winners;
  if (!first) return 'Nadie terminó esta vez';
  if (winners.length > 1) return winners.some((w) => w.playerId === you) ? '¡Empataste en la cima!' : `Empate entre ${winners.map((w) => w.nickname).join(' y ')}`;
  return first.playerId === you ? '¡Ganaste!' : `Ganó ${first.nickname}`;
}

export function RoomResults({ room, results }: { room: RoomView; results: GameResults }) {
  const you = useRoom((s) => s.you);
  const isHost = room.hostId === you;
  const isDomino = room.config.game === 'domino';
  const showPoints = results.mode === 'score' || isDomino;
  const mine = results.rows.find((r) => r.playerId === you);
  const me = room.players.find((p) => p.id === you);
  const voters = room.players.filter((p) => p.wantsRematch && p.id !== you);
  // Con `completed`, quien no terminó ni abandonó es la persona que faltaba cuando se cerró la partida.
  const missing = room.config.game !== 'bingo' && !isDomino && results.reason === 'completed' && results.rows.some((r) => r.completed) ? results.rows.find((r) => !r.completed && !r.abandoned && !r.out) : undefined;
  const metric = (r: ResultRow): string => (showPoints ? `${r.score}` : r.completed ? formatDuration(r.elapsedMs) : '—');

  const share = async (): Promise<void> => {
    const rows = results.rows.map((r) => `${MEDALS[r.position - 1] ?? `${r.position}.`} ${r.nickname} · ${showPoints ? `${r.score} puntos` : r.completed ? formatDuration(r.elapsedMs) : `${r.found}/${r.total}`}`);
    const outcome = await shareText(`${GAMES[room.config.game].name} · ${room.name}\n${rows.join('\n')}\n`, location.origin + location.pathname);
    if (outcome === 'copied') toast('Resultado copiado', 'good');
    if (outcome === 'failed') toast('No se pudo copiar', 'bad');
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-6 pt-6">
      {mine?.position === 1 && !mine.abandoned && <PearlRain />}
      <div>
        <p className="mb-2 text-lg text-muted">{room.name}{results.reason === 'time' && ' · se acabó el tiempo'}{results.mode === 'race' && results.reason === 'completed' && !results.rows.some((r) => r.completed) && results.rows.some((r) => r.out) && ' · los demás se quedaron sin vidas'}{missing && ` · solo ${missing.playerId === you ? 'faltabas tú' : `faltaba ${missing.nickname}`}`}</p>
        <h1 className="text-5xl break-words sm:text-6xl">{headline(results, you, room.config.game)}</h1>
      </div>
      <ol className="grid gap-2" aria-label="Clasificación">
        {results.rows.map((r, i) => (
          <motion.li
            key={r.playerId} data-testid="result-row"
            initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}
            className={`flex items-center gap-3 rounded-2xl p-3 pr-5 ${r.position === 1 && !r.abandoned ? 'bg-mango py-5 text-night' : 'bg-surface'} ${r.playerId === you ? 'ring-4 ring-taro' : ''}`}
          >
            <span className="w-8 text-center font-display text-3xl font-extrabold leading-none">{r.position}</span>
            <Avatar index={r.avatar} size={r.position === 1 ? 64 : 48} dimmed={r.abandoned} className="rounded-full" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-lg font-medium">{r.nickname}{r.playerId === you && ' (tú)'}</p>
              <p className={r.position === 1 && !r.abandoned ? 'text-night/80' : 'text-muted'}>{detail(r, results.mode, room.config)}</p>
            </div>
            <span className="text-right font-display text-2xl font-extrabold leading-none tabular-nums sm:text-3xl">{metric(r)}{showPoints && <span className="block text-sm font-medium">puntos</span>}</span>
          </motion.li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-4">
        <Button size="lg" disabled={!isHost && me?.wantsRematch === true} onClick={() => sendRoom('room:rematch', {})}><RotateCcw className="size-5" aria-hidden /> Revancha</Button>
        <Button tone="mango" size="lg" onClick={() => void share()}><Share2 className="size-5" aria-hidden /> Compartir</Button>
        <Button tone="plain" size="lg" onClick={() => sendRoom('room:leave', {})}>Volver al inicio</Button>
      </div>
      <p role="status" className="min-h-6 text-muted">
        {isHost
          ? voters.length > 0 ? `${voters.map((v) => v.nickname).join(', ')} ${voters.length === 1 ? 'quiere' : 'quieren'} la revancha.` : 'La revancha lleva a todos de vuelta a la sala, donde puedes cambiar la partida.'
          : me?.wantsRematch ? 'Pediste la revancha. Falta que el anfitrión la acepte.' : ''}
      </p>
    </div>
  );
}
