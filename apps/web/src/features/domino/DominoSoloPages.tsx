import { SEATS, viewFrom } from '@sopa/domino-engine';
import { DOMINO_BOTS } from '@sopa/shared';
import type { DominoSeat } from '@sopa/shared';
import { Flag, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, Card, LinkButton, Modal } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock, formatDuration, plural } from '../../services/format';
import { shareText } from '../../services/share';
import { playSound } from '../../services/sound';
import { elapsedOf, usePlayClock } from '../../stores/clock';
import { isPassing, isWaiting, SOLO_SEAT, useDomino } from '../../stores/domino';
import { useProfile } from '../../stores/profile';
import { toast } from '../../stores/toasts';
import { Stat } from '../gameplay/GameLayout';
import { APP_NAME } from '../games';
import { SoloSummary } from '../results/SoloSummary';
import { DominoFields, DominoRules } from './DominoFields';
import { DominoTable } from './DominoTable';

const PLAY = '/domino/solo/jugar';
const BOT_MS = 1100;
const PASS_MS = 900;
const noLimit = (): void => undefined;

export function DominoSetupPage() {
  const navigate = useNavigate();
  const { game, start, prefs, setPrefs } = useDomino();
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Dominó contra la máquina</h1>
      {game && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">Tienes una partida a medias.</p>
          <LinkButton to={PLAY} tone="mango">Continuar</LinkButton>
        </Card>
      )}
      <Card className="grid gap-6">
        <DominoFields {...prefs} onGoal={(goal) => setPrefs({ goal })} onBonuses={(bonuses) => setPrefs({ bonuses })} />
        <div className="grid gap-3 border-t-2 border-line pt-4">
          <p className="text-pretty">La máquina ocupa las otras tres sillas: tu frente y los dos rivales. No ve tus fichas ni las de los demás.</p>
          <DominoRules />
        </div>
      </Card>
      <Button size="lg" onClick={() => { start(); void navigate(PLAY); }}>Jugar</Button>
    </div>
  );
}

export function DominoGamePage() {
  const { game, outcome, play, advance, next, finish, resume, pause } = useDomino();
  const { nickname, avatar } = useProfile();
  const now = useNow(250, game !== null);
  const [leaving, setLeaving] = useState(false);
  usePlayClock(game, { resume, pause, expire: noLimit });
  const match = game?.match;
  const table = useMemo(() => match && viewFrom(match, SOLO_SEAT), [match]);

  useEffect(() => {
    if (!match || isWaiting(match) || leaving) return;
    const timer = setTimeout(advance, isPassing(match) ? PASS_MS : BOT_MS);
    return () => clearTimeout(timer);
  }, [match, advance, leaving]);
  useEffect(() => {
    if (match?.winner === 0) playSound('win');
  }, [match?.winner]);

  if (!game || !table) return <Navigate to={outcome ? '/domino/solo/resultado' : '/domino/solo'} replace />;
  const seats = SEATS.map((s): DominoSeat => (s === SOLO_SEAT ? { playerId: null, nickname, avatar, bot: false } : { playerId: null, nickname: DOMINO_BOTS[s] ?? 'Máquina', avatar: 8 + s, bot: true }));
  return (
    <>
      <DominoTable
        table={table} seats={seats} onPlay={play}
        top={
          <div className="flex items-center justify-between gap-3 pt-3">
            <Button tone="plain" size="sm" onClick={() => setLeaving(true)}><Flag className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Terminar</span></Button>
            <div className="flex items-center gap-4 sm:gap-8">
              <Stat label="Tiempo" testId="clock">{formatClock(elapsedOf(game, now))}</Stat>
              <Stat label="Nosotros" testId="progress">{table.points[0]}/{table.goal}</Stat>
              <Stat label="Ellos" testId="theirs">{table.points[1]}/{table.goal}</Stat>
            </div>
          </div>
        }
        next={<Button onClick={next}>{table.winner === null ? 'Siguiente mano' : 'Ver resultado'}</Button>}
      />
      <Modal open={leaving} title="¿Terminar la partida?" onClose={() => setLeaving(false)}>
        <p className="mb-6 text-muted">Si solo quieres parar, déjala para luego: podrás continuarla. Terminar la cierra como está.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setLeaving(false)}>Seguir jugando</Button>
          <LinkButton to="/domino" tone="mango">Dejarla para luego</LinkButton>
          <Button tone="quiet" onClick={finish}>Terminar</Button>
        </div>
      </Modal>
    </>
  );
}

export function DominoResultPage() {
  const navigate = useNavigate();
  const { outcome, game, start } = useDomino();
  if (!outcome) return <Navigate to={game ? PLAY : '/domino/solo'} replace />;
  const { result, points, hands, isRecord, previousBest } = outcome;
  const lost = points[1] >= result.total;
  const share = async (): Promise<void> => {
    const sent = await shareText(`Dominó a ${result.total}\n${result.completed ? 'Ganamos' : 'Quedamos'} ${points[0]} a ${points[1]} en ${plural(hands, 'mano', 'manos')}\nEn ${APP_NAME}:`, location.origin + location.pathname);
    if (sent === 'copied') toast('Resultado copiado', 'good');
    if (sent === 'failed') toast('No se pudo copiar', 'bad');
  };
  return (
    <SoloSummary
      label={`Dominó · ${result.label}`} title={result.completed ? '¡Ganaron la partida!' : lost ? 'Ganaron ellos' : 'Partida sin terminar'} celebrate={result.completed}
      figures={[['Nosotros', points[0]], ['Ellos', points[1]], ['Manos', hands], ['Tiempo', formatDuration(result.elapsedMs)]]}
      record={isRecord ? (previousBest ? '¡Es tu victoria más rápida!' : 'Es tu primera victoria a estos puntos.') : previousBest ? `Tu victoria más rápida: ${formatDuration(previousBest.elapsedMs)}` : 'Gana una partida para marcar tu primer récord.'}
      actions={
        <>
          <Button onClick={() => { start(); void navigate(PLAY); }}>Jugar otra vez</Button>
          <Button tone="mango" onClick={() => void share()}><Share2 className="size-5" aria-hidden /> Compartir</Button>
          <LinkButton to="/domino" tone="plain">Volver a Dominó</LinkButton>
        </>
      }
    />
  );
}
