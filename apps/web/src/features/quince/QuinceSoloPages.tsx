import { inPlace, tileCount } from '@sopa/fifteen-engine';
import type { SlideSize } from '@sopa/fifteen-engine';
import { Flag, Share2 } from 'lucide-react';
import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, Card, LinkButton, Modal } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock, formatDuration, plural } from '../../services/format';
import { shareText } from '../../services/share';
import { playSound } from '../../services/sound';
import { elapsedOf, usePlayClock } from '../../stores/clock';
import { useQuince } from '../../stores/quince';
import { recordText } from '../../stores/stats';
import { toast } from '../../stores/toasts';
import { GameLayout, Stat } from '../gameplay/GameLayout';
import { APP_NAME } from '../games';
import { SoloSummary } from '../results/SoloSummary';
import { SizeField } from './SizeField';
import { SlideBoard, SlideHelp } from './SlideBoard';

const PLAY = '/quince/solo/jugar';

export function QuinceSetupPage() {
  const navigate = useNavigate();
  const { game, start, size: last } = useQuince();
  const [size, setSize] = useState<SlideSize>(last);
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Quince en solitario</h1>
      {game && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">Tienes una partida a medias.</p>
          <LinkButton to={PLAY} tone="mango">Continuar</LinkButton>
        </Card>
      )}
      <Card className="grid gap-6">
        <SizeField value={size} onChange={setSize} />
        <SlideHelp />
        <p className="border-t-2 border-line pt-4 text-pretty">Juegas contra tu mejor tiempo en cada tablero. Puedes dejarlo y seguir otro día: el reloj se detiene.</p>
      </Card>
      <Button size="lg" onClick={() => { start(size); void navigate(PLAY); }}>Jugar</Button>
    </div>
  );
}

const noLimit = (): void => undefined;

export function QuinceGamePage() {
  const { game, outcome, tap, finish, resume, pause } = useQuince();
  const now = useNow(250, game !== null);
  const [leaving, setLeaving] = useState(false);
  usePlayClock(game, { resume, pause, expire: noLimit });
  if (!game) return <Navigate to={outcome ? '/quince/solo/resultado' : '/quince/solo'} replace />;
  const { tiles, size, moves } = game;
  return (
    <>
      <GameLayout
        size={9} reserve="9rem"
        top={
          <div className="flex items-center justify-between gap-3 pt-3">
            <Button tone="plain" size="sm" onClick={() => setLeaving(true)}><Flag className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Terminar</span></Button>
            <div className="flex items-center gap-4 sm:gap-8">
              <Stat label="Tiempo" testId="clock">{formatClock(elapsedOf(game, now))}</Stat>
              <Stat label="En su sitio" testId="progress">{inPlace(tiles)}/{tileCount(size)}</Stat>
              <Stat label="Movim." testId="moves">{moves}</Stat>
            </div>
          </div>
        }
        board={<SlideBoard tiles={tiles} size={size} onTap={(cell) => { const ok = tap(cell); if (!useQuince.getState().game) playSound('win'); return ok; }} />}
        words={<SlideHelp />}
      />
      <Modal open={leaving} title="¿Terminar la partida?" onClose={() => setLeaving(false)}>
        <p className="mb-6 text-muted">Si solo quieres parar, déjala para luego: podrás continuarla. Terminar la cierra como está.</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setLeaving(false)}>Seguir jugando</Button>
          <LinkButton to="/quince" tone="mango">Dejarla para luego</LinkButton>
          <Button tone="quiet" onClick={finish}>Terminar</Button>
        </div>
      </Modal>
    </>
  );
}

export function QuinceResultPage() {
  const navigate = useNavigate();
  const { outcome, game, start } = useQuince();
  if (!outcome) return <Navigate to={game ? PLAY : '/quince/solo'} replace />;
  const { result, size, moves, isRecord, previousBest } = outcome;

  const share = async (): Promise<void> => {
    const summary = result.completed ? `Ordenado en ${formatDuration(result.elapsedMs)} y ${plural(moves, 'movimiento', 'movimientos')}` : `${result.found} de ${result.total} fichas en su sitio`;
    const sent = await shareText(`Quince · ${size}×${size}\n${summary}\nEn ${APP_NAME}:`, location.origin + location.pathname);
    if (sent === 'copied') toast('Resultado copiado', 'good');
    if (sent === 'failed') toast('No se pudo copiar', 'bad');
  };

  return (
    <SoloSummary
      label={`Quince · ${result.label}`} title={result.completed ? '¡Todo en orden!' : 'Hasta aquí llegaste'} celebrate={result.completed}
      figures={[['Tiempo', formatDuration(result.elapsedMs)], ['Movimientos', moves], ['En su sitio', `${result.found}/${result.total}`]]}
      record={recordText(result, isRecord, previousBest)}
      actions={
        <>
          <Button onClick={() => { start(size); void navigate(PLAY); }}>Jugar otra vez</Button>
          <Button tone="mango" onClick={() => void share()}><Share2 className="size-5" aria-hidden /> Compartir</Button>
          <LinkButton to="/quince" tone="plain">Volver a Quince</LinkButton>
        </>
      }
    />
  );
}
