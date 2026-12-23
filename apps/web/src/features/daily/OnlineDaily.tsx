import type { DailyChallenge, DailyGame, DailyRanking, DailyStart } from '@sopa/shared';
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Avatar } from '../../components/Avatar';
import { Button, Card, LinkButton, Loading } from '../../components/ui';
import { api, ApiError } from '../../services/api';
import { isMultiplayerConfigured } from '../../services/config';
import { formatDuration, plural } from '../../services/format';
import { ensureSession } from '../../services/session';
import { useProfile } from '../../stores/profile';
import { toast } from '../../stores/toasts';
import { NotConfigured } from '../multiplayer/NotConfigured';

export interface DailyRun<G extends DailyGame> {
  day: string;
  challenge: Extract<DailyChallenge, { game: G }>;
  /** Hora local en la que empezó el intento. */
  startedAt: number;
  sending: boolean;
  /** `false`: aún hay algo mal y se puede seguir. `null`: no llegó al servidor. */
  submit: (answers: string[]) => Promise<boolean | null>;
}

interface OnlineDailyProps<G extends DailyGame> {
  game: G;
  children: ReactNode;
  /** El tablero, mientras el intento está abierto. */
  play: (run: DailyRun<G>) => ReactNode;
}

const message = (e: unknown): string => (e instanceof ApiError ? e.message : 'Algo falló. Inténtalo otra vez.');

/** Reto diario con intento oficial: el servidor pone la hora, corrige y clasifica. */
export function OnlineDaily<G extends DailyGame>({ game, children, play }: OnlineDailyProps<G>) {
  const { session, nickname } = useProfile();
  const token = session?.token;
  const [ranking, setRanking] = useState<DailyRanking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [run, setRun] = useState<(DailyStart & { offset: number }) | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setRanking(await api.dailyRanking(game, token));
      setError(null);
    } catch (e) {
      setError(message(e));
    }
  }, [game, token]);
  useEffect(() => {
    if (!isMultiplayerConfigured) return;
    // La consulta es asíncrona: el estado cambia al llegar la respuesta, no durante el efecto.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (!isMultiplayerConfigured) return <NotConfigured />;

  const start = async (): Promise<void> => {
    setBusy(true);
    try {
      const started = await api.dailyStart(game, (await ensureSession()).token);
      if (started.attempt.finishedAt === null) setRun({ ...started, offset: started.serverNow - Date.now() });
      else await load();
    } catch (e) {
      toast(message(e), 'bad');
    }
    setBusy(false);
  };
  const submit = async (answers: string[]): Promise<boolean | null> => {
    if (!run) return null;
    setBusy(true);
    try {
      const { accepted } = await api.dailySubmit(game, (await ensureSession()).token, { day: run.day, answers });
      if (accepted) {
        await load();
        setRun(null);
      }
      return accepted;
    } catch (e) {
      toast(message(e), 'bad');
      return null;
    } finally {
      setBusy(false);
    }
  };

  if (run) {
    const challenge = run.challenge as Extract<DailyChallenge, { game: G }>;
    return <>{play({ day: run.day, challenge, startedAt: run.attempt.startedAt - run.offset, sending: busy, submit })}</>;
  }
  const mine = ranking?.mine;
  const today = ranking && new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(ranking.day));
  return (
    <div className="mx-auto grid max-w-2xl grid-cols-1 gap-5">
      <div>
        <h1 className="text-4xl">Reto diario</h1>
        {today && <p className="mt-2 text-lg text-muted first-letter:uppercase">{today}</p>}
      </div>
      <Card className="grid gap-4">
        {children}
        {error ? <><p role="alert">{error}</p><Button className="justify-self-start" onClick={() => void load()}>Reintentar</Button></>
          : !ranking ? <Loading label="Cargando el reto…" />
          : mine?.finishedAt != null ? (
            <>
              <p className="text-lg" data-testid="daily-mine">Hiciste <strong>{mine.score} puntos</strong> en <strong>{formatDuration(mine.elapsedMs ?? 0)}</strong>{mine.position !== null && <>: vas en el puesto <strong>{mine.position}</strong> de {ranking.players}</>}.</p>
              <LinkButton to={`/${game}/solo`} className="justify-self-start">Practicar sin ranking</LinkButton>
            </>
          ) : (
            <>
              <p className="text-muted">Solo hay un intento y el reloj no se detiene, ni aunque cierres la página. Aparecerás como <Link to="/perfil" className="font-medium break-all text-taro-text underline underline-offset-4">{nickname}</Link>.</p>
              <Button className="justify-self-start" busy={busy} onClick={() => void start()}>{mine ? 'Continuar mi intento' : 'Empezar'}</Button>
            </>
          )}
      </Card>
      {ranking && (
        <Card>
          <h2 className="mb-3 text-2xl">Ranking de hoy</h2>
          {ranking.rows.length === 0 ? <p className="text-muted">Nadie lo ha terminado todavía.</p> : (
            <>
              <ol className="grid grid-cols-1 gap-2">
                {ranking.rows.map((r, i) => (
                  <li key={i} data-testid="ranking-row" className={`flex items-center gap-3 rounded-2xl bg-sunken p-2 pr-4 ${r.you ? 'ring-4 ring-taro' : ''}`}>
                    <span className="w-8 text-center font-display text-2xl font-extrabold leading-none">{r.position}</span>
                    <Avatar index={r.avatar} size={40} />
                    <span className="min-w-0 flex-1 truncate font-medium">{r.nickname}{r.you && ' (tú)'}</span>
                    <span className="text-right"><strong className="font-display text-xl tabular-nums">{r.score}</strong> <span className="block text-sm text-muted">{formatDuration(r.elapsedMs)}</span></span>
                  </li>
                ))}
              </ol>
              <p className="mt-3 text-muted">{plural(ranking.players, 'persona lo terminó', 'personas lo terminaron')}. Se renueva a medianoche UTC.</p>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
