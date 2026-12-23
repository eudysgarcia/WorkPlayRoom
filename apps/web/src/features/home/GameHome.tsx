import { MAX_PLAYERS, MIN_PLAYERS } from '@sopa/shared';
import type { GameId } from '@sopa/shared';
import { CalendarDays, ChartNoAxesColumn } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LinkButton } from '../../components/ui';
import { hasSolo } from '../../stores/stats';
import { GAMES } from '../games';

const LINK = 'inline-flex min-h-12 items-center gap-2 rounded-full px-3 font-medium text-taro-text underline-offset-4 hover:underline';

/** Portada de un juego. */
export function GameHome({ game, title, art, unfinished = false, daily = false }: { game: GameId; title: ReactNode; art: ReactNode; unfinished?: boolean; daily?: boolean }) {
  return (
    <div className="mx-auto grid max-w-4xl items-center gap-x-16 gap-y-6 md:min-h-[70dvh] md:grid-cols-[1fr_1.1fr]">
      <div className="mx-auto w-40 py-3 sm:w-56 md:w-full md:max-w-xs">{art}</div>
      <div className="grid gap-6 text-center md:text-left">
        <div>
          <h1 className="text-6xl tracking-tight sm:text-7xl md:text-8xl">{title}</h1>
          <p className="mx-auto mt-3 max-w-sm text-lg text-muted text-pretty md:mx-0">{GAMES[game].tagline}</p>
        </div>
        <div className="grid gap-4">
          <LinkButton to={`/crear/${game}`} size="lg">Crear una sala</LinkButton>
          <div className={`grid gap-4 ${hasSolo(game) ? 'grid-cols-2' : ''}`}>
            <LinkButton to="/unirse" tone="coral" size="lg">Unirme</LinkButton>
            {hasSolo(game) && <LinkButton to={unfinished ? `/${game}/solo/jugar` : `/${game}/solo`} tone="mango" size="lg">{unfinished ? 'Continuar' : 'Jugar solo'}</LinkButton>}
          </div>
          {!hasSolo(game) && <p className="text-muted">Se juega en sala, de {MIN_PLAYERS} a {MAX_PLAYERS} personas.</p>}
        </div>
        <div className="flex flex-wrap justify-center gap-x-4 md:justify-start">
          {daily && <Link to={`/${game}/diario`} className={LINK}><CalendarDays className="size-5" aria-hidden /> Reto diario</Link>}
          <Link to={`/estadisticas/${game}`} className={LINK}><ChartNoAxesColumn className="size-5" aria-hidden /> Estadísticas</Link>
        </div>
      </div>
    </div>
  );
}
