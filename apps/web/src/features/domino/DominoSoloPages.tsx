import { RULES, seatsOf, viewFrom } from '@sopa/domino-engine';
import { DOMINO_BOTS } from '@sopa/shared';
import type { DominoSeat } from '@sopa/shared';
import { Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, Card, LinkButton, Modal, Segmented } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock, formatDuration, plural } from '../../services/format';
import { shareText } from '../../services/share';
import { playSound } from '../../services/sound';
import { elapsedOf, usePlayClock } from '../../stores/clock';
import { delayOf, isWaiting, SOLO_SEAT, useDomino } from '../../stores/domino';
import { useProfile } from '../../stores/profile';
import { toast } from '../../stores/toasts';
import { APP_NAME } from '../games';
import { SoloSummary } from '../results/SoloSummary';
import { DominoFields, DominoRules } from './DominoFields';
import { DominoTable } from './DominoTable';

const PLAY = '/domino/solo/jugar';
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
        <DominoFields {...prefs} onMode={(mode) => setPrefs({ mode })} onGoal={(goal) => setPrefs({ goal })} onBonuses={(bonuses) => setPrefs({ bonuses })} />
        <Segmented label="Ritmo de la máquina" value={prefs.pace} onChange={(pace) => setPrefs({ pace })} options={[{ value: 'tranquilo', label: 'Tranquilo' }, { value: 'normal', label: 'Normal' }, { value: 'rapido', label: 'Rápido' }]} />
        <div className="grid gap-3 border-t-2 border-line pt-4">
          <p className="text-pretty">{RULES[prefs.mode].pairs ? 'La máquina ocupa las otras tres sillas: tu frente y los dos rivales.' : 'La máquina ocupa las demás sillas.'} No ve tus fichas ni las de los demás.</p>
          <DominoRules mode={prefs.mode} />
        </div>
      </Card>
      <Button size="lg" onClick={() => { start(); void navigate(PLAY); }}>Jugar</Button>
    </div>
  );
}

export function DominoGamePage() {
  const { game, outcome, play, advance, next, finish, resume, pause, prefs: { pace } } = useDomino();
  const { nickname, avatar } = useProfile();
  const now = useNow(250, game !== null);
  const [leaving, setLeaving] = useState(false);
  usePlayClock(game, { resume, pause, expire: noLimit });
  const match = game?.match;
  const table = useMemo(() => match && viewFrom(match, SOLO_SEAT), [match]);

  useEffect(() => {
    if (!match || isWaiting(match) || leaving) return;
    const timer = setTimeout(advance, delayOf(match, pace));
    return () => clearTimeout(timer);
  }, [match, advance, leaving, pace]);
  useEffect(() => {
    if (match && match.winner === SOLO_SEAT) playSound('win');
  }, [match]);

  if (!game || !table) return <Navigate to={outcome ? '/domino/solo/resultado' : '/domino/solo'} replace />;
  const seats = seatsOf(table.mode).map((s): DominoSeat => (s === SOLO_SEAT ? { playerId: null, nickname, avatar, bot: false } : { playerId: null, nickname: DOMINO_BOTS[s] ?? 'Máquina', avatar: 8 + s, bot: true }));
  return (
    <>
      <DominoTable
        table={table} seats={seats} onPlay={play}
        clock={formatClock(elapsedOf(game, now))} onLeave={() => setLeaving(true)} leaveLabel="Terminar"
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
  const { result, mode, points, hands, winner, isRecord, previousBest } = outcome;
  const { pairs } = RULES[mode];
  const names = pairs ? ['Nosotros', 'Ellos'] : seatsOf(mode).map((s) => (s === SOLO_SEAT ? 'Tú' : (DOMINO_BOTS[s] ?? 'Máquina')));
  const title = result.completed ? (pairs ? '¡Ganaron la partida!' : '¡Ganaste la partida!') : winner === null ? 'Partida sin terminar' : pairs ? 'Ganaron ellos' : `Ganó ${names[winner] ?? 'la máquina'}`;
  const share = async (): Promise<void> => {
    const sent = await shareText(`Dominó · ${result.label}\n${names.map((n, i) => `${n} ${points[i] ?? 0}`).join(' · ')}\nEn ${plural(hands, 'mano', 'manos')}. ${APP_NAME}:`, location.origin + location.pathname);
    if (sent === 'copied') toast('Resultado copiado', 'good');
    if (sent === 'failed') toast('No se pudo copiar', 'bad');
  };
  return (
    <SoloSummary
      label={`Dominó · ${result.label}`} title={title} celebrate={result.completed}
      figures={[...names.map((n, i) => [n, points[i] ?? 0] as const), ['Manos', hands], ['Tiempo', formatDuration(result.elapsedMs)]]}
      record={isRecord ? (previousBest ? '¡Es tu victoria más rápida!' : 'Es tu primera victoria en este modo y a estos puntos.') : previousBest ? `Tu victoria más rápida: ${formatDuration(previousBest.elapsedMs)}` : 'Gana una partida para marcar tu primer récord.'}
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
