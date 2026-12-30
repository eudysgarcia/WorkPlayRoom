import type { GameId, MultiplayerStats } from '@sopa/shared';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useParams } from 'react-router';
import { difficultyLabel } from '../../components/PuzzleFields';
import { Button, Card, LinkButton, Loading, Segmented } from '../../components/ui';
import { api, ApiError } from '../../services/api';
import { isMultiplayerConfigured } from '../../services/config';
import { formatDate, formatDuration } from '../../services/format';
import { useProfile } from '../../stores/profile';
import { hasSolo, STATS } from '../../stores/stats';
import type { SoloGameId } from '../../stores/stats';
import { asGameId, countUnits, GAME_LIST, GAMES } from '../games';

function Figures({ items }: { items: readonly (readonly [string, ReactNode])[] }) {
  return (
    <Card>
      <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
        {items.map(([label, value]) => <div key={label}><dt className="text-muted">{label}</dt><dd className="font-display text-3xl font-extrabold tabular-nums">{value}</dd></div>)}
      </dl>
    </Card>
  );
}

function Rows({ title, rows }: { title: string; rows: readonly { id: string; main: string; sub: string; value: string }[] }) {
  return (
    <Card>
      <h2 className="mb-3 text-2xl">{title}</h2>
      <ul className="divide-y-2 divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-4 py-3">
            <div className="min-w-0"><p className="font-medium">{r.main}</p><p className="text-sm text-muted">{r.sub}</p></div>
            <span className="shrink-0 font-display text-xl font-bold tabular-nums">{r.value}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

const UNIT_TITLES: Readonly<Record<SoloGameId, string>> = { 'sopa-boba': 'Palabras', suquika: 'Casillas', cruzao: 'Palabras', termine: 'Respuestas', quince: 'Fichas en su sitio', domino: 'Puntos' };

function SoloStats({ game }: { game: SoloGameId }) {
  const { games, completed, words, records, history } = STATS[game]();
  if (games === 0) return <Empty text="Cuando termines una partida en solitario, aquí verás tus récords." to={`/${game}/solo`} action="Jugar solo" />;
  return (
    <>
      <Figures items={[['Partidas', games], [game === 'domino' ? 'Ganadas' : 'Completadas', completed], [UNIT_TITLES[game], words]]} />
      {Object.keys(records).length > 0 && (
        <Rows title="Récords" rows={Object.values(records).map((r) => ({ id: r.recordKey, main: r.label, sub: formatDate(r.finishedAt), value: r.kind === 'timed' ? `${r.score} puntos` : formatDuration(r.elapsedMs) }))} />
      )}
      <Rows title="Últimas partidas" rows={history.map((r) => ({ id: r.id, main: r.label, sub: `${formatDate(r.finishedAt)} · ${r.found} de ${countUnits(game, r.total)}`, value: r.kind === 'timed' ? `${r.score} puntos` : formatDuration(r.elapsedMs) }))} />
    </>
  );
}

function RoomStats({ token, game }: { token: string; game: GameId }) {
  const [state, setState] = useState<{ stats: MultiplayerStats } | { error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api.stats(token, game).then(
      (stats) => current && setState({ stats }),
      (e: unknown) => current && setState({ error: e instanceof ApiError ? e.message : 'No se pudieron cargar.' }),
    );
    return () => { current = false; };
  }, [token, game, attempt]);

  if (!state) return <Loading label="Cargando tus partidas…" />;
  if ('error' in state) {
    return <Card className="grid justify-items-start gap-4"><p role="alert">{state.error}</p><Button onClick={() => { setState(null); setAttempt((n) => n + 1); }}>Reintentar</Button></Card>;
  }
  const { stats } = state;
  const isRaceOnly = game === 'bingo' || game === 'quince' || game === 'domino';
  if (stats.games === 0) return <Empty text="Todavía no has terminado ninguna partida en sala." to={`/crear/${game}`} action="Crear una sala" />;
  return (
    <>
      <Figures items={[
        ['Partidas', stats.games], ['Victorias', stats.wins], ['Derrotas', stats.losses],
        ...(game === 'termine' ? [] : [[game === 'bingo' ? 'Bingo más rápido' : game === 'domino' ? 'Victoria más rápida' : 'Mejor carrera', stats.bestRaceMs === null ? '—' : formatDuration(stats.bestRaceMs)] as const]), ...(isRaceOnly ? [] : [['Mejor puntuación', stats.bestScore ?? '—'] as const]),
      ]} />
      <Rows title="Últimas partidas" rows={stats.history.map((h) => ({
        id: h.gameId,
        main: isRaceOnly ? difficultyLabel(h.difficulty) : `${h.mode === 'race' ? 'Carrera' : 'Puntuación'} · ${difficultyLabel(h.difficulty)}`,
        sub: `${formatDate(h.finishedAt)} · ${h.wordsFound} de ${countUnits(game, h.wordsTotal)}${h.mode === 'score' ? ` · ${h.score} puntos` : ''}`,
        value: h.abandoned ? 'Abandono' : game === 'domino' ? (h.position === 1 ? 'Ganada' : 'Perdida') : `${h.position}.º de ${h.players}`,
      }))} />
    </>
  );
}

function Empty({ text, to, action }: { text: string; to: string; action: string }) {
  return <Card className="grid justify-items-start gap-5"><p className="text-lg text-pretty">{text}</p><LinkButton to={to}>{action}</LinkButton></Card>;
}

export function StatsPage() {
  const token = useProfile((s) => s.session?.token);
  // Desde un juego se ven solo las suyas; desde el panel se elige.
  const own = asGameId(useParams()['game']);
  const [chosen, setChosen] = useState<GameId>('sopa-boba');
  const game = own ?? chosen;
  const [tab, setTab] = useState<'solo' | 'salas'>('solo');
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Estadísticas{own && ` de ${GAMES[own].name}`}</h1>
      {!own && <Segmented label="Juego" hideLabel value={game} onChange={setChosen} options={GAME_LIST.map(({ id, name }) => ({ value: id, label: name }))} />}
      {hasSolo(game) && <Segmented label="Tipo de partida" hideLabel value={tab} onChange={setTab} options={[{ value: 'solo', label: 'En solitario' }, { value: 'salas', label: 'En salas' }]} />}
      {tab === 'solo' && hasSolo(game) ? <SoloStats key={game} game={game} /> : token && isMultiplayerConfigured ? <RoomStats key={game} token={token} game={game} /> : <Empty text="Todavía no has jugado en una sala." to={`/crear/${game}`} action="Crear una sala" />}
    </div>
  );
}
