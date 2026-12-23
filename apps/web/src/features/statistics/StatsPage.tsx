import type { MultiplayerStats } from '@sopa/shared';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { difficultyLabel } from '../../components/PuzzleFields';
import { Button, Card, LinkButton, Loading, Segmented } from '../../components/ui';
import { api, ApiError } from '../../services/api';
import { isMultiplayerConfigured } from '../../services/config';
import { formatDate, formatDuration } from '../../services/format';
import { useProfile } from '../../stores/profile';
import { useStats } from '../../stores/stats';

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

function SoloStats() {
  const { games, completed, words, records, history } = useStats();
  if (games === 0) return <Empty text="Cuando termines una partida en solitario, aquí verás tus récords." to="/solo" action="Jugar solo" />;
  return (
    <>
      <Figures items={[['Partidas', games], ['Completadas', completed], ['Palabras', words]]} />
      {Object.keys(records).length > 0 && (
        <Rows title="Récords" rows={Object.values(records).map((r) => ({ id: r.recordKey, main: r.label, sub: formatDate(r.finishedAt), value: r.kind === 'timed' ? `${r.score} puntos` : formatDuration(r.elapsedMs) }))} />
      )}
      <Rows title="Últimas partidas" rows={history.map((r) => ({ id: r.id, main: r.label, sub: `${formatDate(r.finishedAt)} · ${r.found} de ${r.total} palabras`, value: r.kind === 'timed' ? `${r.score} puntos` : formatDuration(r.elapsedMs) }))} />
    </>
  );
}

function RoomStats({ token }: { token: string }) {
  const [state, setState] = useState<{ stats: MultiplayerStats } | { error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    api.stats(token).then(
      (stats) => current && setState({ stats }),
      (e: unknown) => current && setState({ error: e instanceof ApiError ? e.message : 'No se pudieron cargar.' }),
    );
    return () => { current = false; };
  }, [token, attempt]);

  if (!state) return <Loading label="Cargando tus partidas…" />;
  if ('error' in state) {
    return <Card className="grid justify-items-start gap-4"><p role="alert">{state.error}</p><Button onClick={() => { setState(null); setAttempt((n) => n + 1); }}>Reintentar</Button></Card>;
  }
  const { stats } = state;
  if (stats.games === 0) return <Empty text="Todavía no has terminado ninguna partida en sala." to="/crear" action="Crear una sala" />;
  return (
    <>
      <Figures items={[
        ['Partidas', stats.games], ['Victorias', stats.wins], ['Derrotas', stats.losses],
        ['Mejor carrera', stats.bestRaceMs === null ? '—' : formatDuration(stats.bestRaceMs)], ['Mejor puntuación', stats.bestScore ?? '—'],
      ]} />
      <Rows title="Últimas partidas" rows={stats.history.map((h) => ({
        id: h.gameId,
        main: `${h.mode === 'race' ? 'Carrera' : 'Puntuación'} · ${difficultyLabel(h.difficulty)}`,
        sub: `${formatDate(h.finishedAt)} · ${h.wordsFound} de ${h.wordsTotal} palabras${h.mode === 'score' ? ` · ${h.score} puntos` : ''}`,
        value: h.abandoned ? 'Abandono' : `${h.position}.º de ${h.players}`,
      }))} />
    </>
  );
}

function Empty({ text, to, action }: { text: string; to: string; action: string }) {
  return <Card className="grid justify-items-start gap-5"><p className="text-lg text-pretty">{text}</p><LinkButton to={to}>{action}</LinkButton></Card>;
}

export function StatsPage() {
  const token = useProfile((s) => s.session?.token);
  const [tab, setTab] = useState<'solo' | 'salas'>('solo');
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Estadísticas</h1>
      <Segmented label="Tipo de partida" hideLabel value={tab} onChange={setTab} options={[{ value: 'solo', label: 'En solitario' }, { value: 'salas', label: 'En salas' }]} />
      {tab === 'solo' ? <SoloStats /> : token && isMultiplayerConfigured ? <RoomStats token={token} /> : <Empty text="Todavía no has jugado en una sala." to="/crear" action="Crear una sala" />}
    </div>
  );
}
