import { MAX_PLAYERS, MIN_PLAYERS } from '@sopa/shared';
import type { GameId } from '@sopa/shared';
import { ChartNoAxesColumn } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { LinkButton } from '../../components/ui';
import { plural } from '../../services/format';
import { hasSolo, STATS } from '../../stores/stats';
import type { SoloGameId } from '../../stores/stats';
import { isMultiplayerConfigured } from '../../services/config';
import { APP_NAME, GAME_LIST, GAMES } from '../games';
import { HeroCup } from '../home/HeroCup';
import { JoinForm } from '../multiplayer/JoinPage';
import { BingoArt } from './BingoArt';
import { CruzaoArt } from './CruzaoArt';
import { DominoArt } from './DominoArt';
import { QuinceArt } from './QuinceArt';
import { SuquikaArt } from './SuquikaArt';
import { TermineArt } from './TermineArt';

const LOOK: Readonly<Record<GameId, { card: string; art: ReactNode }>> = {
  'sopa-boba': { card: 'bg-taro/20', art: <HeroCup /> },
  suquika: { card: 'bg-pea/25', art: <SuquikaArt className="-rotate-6" /> },
  cruzao: { card: 'bg-coral/20', art: <CruzaoArt className="rotate-3" /> },
  termine: { card: 'bg-matcha/25', art: <TermineArt /> },
  bingo: { card: 'bg-mango/30', art: <BingoArt /> },
  quince: { card: 'bg-surface', art: <QuinceArt className="rotate-3" /> },
  domino: { card: 'bg-coral/20', art: <DominoArt className="-rotate-3" /> },
};

const STATUS = { available: 'Disponible', development: 'En desarrollo', soon: 'Próximamente' } as const;

/** Estado del juego y, solo si las hay, partidas jugadas en solitario. */
function Activity({ id }: { id: SoloGameId }) {
  const games = STATS[id]((s) => s.games);
  return <p className="mt-3 text-sm font-medium">{STATUS[GAMES[id].status]}{games > 0 && ` · ${plural(games, 'partida jugada', 'partidas jugadas')}`}</p>;
}

export function PanelPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-8">
      <div className="grid items-end gap-6 lg:grid-cols-[1fr_auto]">
        <div>
          <h1 className="text-[clamp(2.6rem,12vw,5.5rem)] tracking-tight">Work<span className="text-taro-text">Play</span>Room</h1>
          <p className="mt-2 max-w-md text-lg text-muted text-pretty">Juegos rápidos para la pausa. Solo o con tu equipo, sin registro.</p>
        </div>
        {isMultiplayerConfigured && <JoinForm compact />}
      </div>

      <ul aria-label={`Juegos de ${APP_NAME}`} className="grid gap-5 md:grid-cols-2">
        {GAME_LIST.map(({ id, name, tagline }) => (
          <li key={id} data-testid={`game-${id}`} className={`grid grid-cols-[minmax(0,1fr)_7rem] content-between gap-5 rounded-card p-5 md:last:odd:col-span-2 sm:grid-cols-[minmax(0,1fr)_10rem] sm:p-7 md:grid-cols-[minmax(0,1fr)_7rem] lg:grid-cols-[minmax(0,1fr)_10rem] ${LOOK[id].card}`}>
            <div>
              <h2 className="text-4xl sm:text-5xl"><Link to={`/${id}`} className="rounded-lg">{name}</Link></h2>
              <p className="mt-3 text-pretty">{tagline}</p>
              {hasSolo(id) ? <Activity id={id} /> : <p className="mt-3 text-sm font-medium">{STATUS[GAMES[id].status]} · en sala, de {MIN_PLAYERS} a {MAX_PLAYERS} personas</p>}
            </div>
            <Link to={`/${id}`} aria-hidden tabIndex={-1} className="self-center">{LOOK[id].art}</Link>
            <LinkButton to={`/${id}`} size="lg" className="col-span-2 sm:justify-self-start sm:px-8">Jugar ahora</LinkButton>
          </li>
        ))}
      </ul>

      <Link to="/estadisticas" className="inline-flex min-h-12 items-center gap-2 justify-self-start rounded-full px-1 font-medium text-taro-text underline-offset-4 hover:underline">
        <ChartNoAxesColumn className="size-5" aria-hidden /> Estadísticas
      </Link>
    </div>
  );
}
