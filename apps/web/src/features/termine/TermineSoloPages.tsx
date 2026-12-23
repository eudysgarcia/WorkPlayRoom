import { TERMINE_DURATIONS } from '@sopa/shared';
import { Share2 } from 'lucide-react';
import { useEffect } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, Card, LinkButton, Segmented } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock, formatDuration } from '../../services/format';
import { shareText } from '../../services/share';
import { playSound } from '../../services/sound';
import { useTermine } from '../../stores/termine';
import { toast } from '../../stores/toasts';
import { APP_NAME } from '../games';
import { Countdown } from '../multiplayer/Countdown';
import { SoloSummary } from '../results/SoloSummary';
import { AnswerSheet } from './AnswerSheet';
import { CategoryPicker, durationLabel } from './CategoryFields';
import { SheetReview } from './SheetReview';

const PLAY = '/termine/solo/jugar';

export function TermineSetupPage() {
  const navigate = useNavigate();
  const { prefs, setPrefs, start, game } = useTermine();
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Termine en solitario</h1>
      {game && <Card className="flex flex-wrap items-center justify-between gap-3"><p className="font-medium">Tienes una ronda en marcha.</p><LinkButton to={PLAY} tone="mango">Continuar</LinkButton></Card>}
      <Card className="grid gap-6">
        <p className="text-lg text-pretty">Sale una letra al azar. Escribe una respuesta por categoría que empiece por ella.</p>
        <CategoryPicker value={prefs.categories} onChange={(categories) => setPrefs({ categories })} />
        <Segmented label="Tiempo" value={prefs.durationSec} onChange={(durationSec) => setPrefs({ durationSec })} options={TERMINE_DURATIONS.map((s) => ({ value: s as number, label: durationLabel(s) }))} />
        <p className="border-t-2 border-line pt-4 text-pretty">Al terminar, tú decides cuánto vale cada respuesta: 0, 25, 50 o 100 puntos.</p>
      </Card>
      <Button size="lg" onClick={() => { start(); void navigate(PLAY); }}>Jugar</Button>
    </div>
  );
}

export function TermineGamePage() {
  const { game, outcome, write, close, mark, finish } = useTermine();
  const now = useNow(200, game !== null && game.review === null);
  const deadline = game && !game.review && game.durationSec > 0 ? game.startsAt + game.durationSec * 1000 : null;
  useEffect(() => {
    if (deadline === null) return;
    const timer = setTimeout(() => { playSound('miss'); close(); }, Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [deadline, close]);
  if (!game) return <Navigate to={outcome ? '/termine/solo/resultado' : '/termine/solo'} replace />;
  if (game.review) {
    const { points } = game.review;
    return (
      <div className="mx-auto grid max-w-2xl grid-cols-1 gap-5 pt-2">
        <div>
          <h1 className="text-4xl">¿Cuánto vale cada una?</h1>
          <p className="mt-2 text-lg text-muted text-pretty">Corrígete con honestidad: baja los puntos de las que no encajen en su categoría.</p>
        </div>
        <SheetReview letter={game.letter} categories={game.categories} answers={game.answers} points={points} seed={game.startsAt % 97} onMark={mark} />
        <Button size="lg" onClick={() => { playSound('win'); finish(); }}>Guardar {points.reduce<number>((sum, p) => sum + p, 0)} puntos</Button>
      </div>
    );
  }
  const starting = now < game.startsAt;
  return (
    <div className="pt-2">
      {starting && <Countdown startsAt={game.startsAt} />}
      <AnswerSheet
        key={game.id} letter={starting ? '?' : game.letter} categories={game.categories} answers={game.answers} disabled={starting}
        clock={deadline === null ? formatClock(Math.max(0, now - game.startsAt)) : Math.min(game.durationSec * 1000, Math.max(0, deadline - now))}
        info={`${game.answers.filter((a) => a.trim()).length} de ${game.categories.length}`} onWrite={write} onDone={close} onPass={close}
      />
    </div>
  );
}

export function TermineResultPage() {
  const navigate = useNavigate();
  const { outcome, game, start } = useTermine();
  if (!outcome) return <Navigate to={game ? PLAY : '/termine/solo'} replace />;
  const { result, letter, categories, answers, points, isRecord, previousBest } = outcome;
  const share = async (): Promise<void> => {
    const sent = await shareText(`Termine · letra ${letter}\n${result.found} de ${result.total} en ${formatDuration(result.elapsedMs)} · ${result.score} puntos\nEn ${APP_NAME}:`, location.origin + location.pathname);
    if (sent === 'copied') toast('Resultado copiado', 'good');
    if (sent === 'failed') toast('No se pudo copiar', 'bad');
  };
  return (
    <SoloSummary
      label={`Termine · ${result.label}`} title={result.completed ? '¡Ronda perfecta!' : result.found > 0 ? `${result.found} de ${result.total}` : 'Esa letra se resistió'} celebrate={result.completed}
      figures={[['Letra', letter], ['Con puntos', `${result.found}/${result.total}`], ['Tiempo', formatDuration(result.elapsedMs)]]}
      score={result.score}
      record={isRecord ? (previousBest ? '¡Superaste tu récord personal!' : 'Es tu primer récord con estos ajustes.') : previousBest ? `Tu récord: ${previousBest.score} puntos` : 'Suma puntos para marcar tu primer récord.'}
      actions={
        <>
          <Button onClick={() => { start(); void navigate(PLAY); }}>Otra letra</Button>
          <Button tone="mango" onClick={() => void share()}><Share2 className="size-5" aria-hidden /> Compartir</Button>
          <LinkButton to="/termine" tone="plain">Volver a Termine</LinkButton>
        </>
      }
    >
      <SheetReview letter={letter} categories={categories} answers={answers} points={points} seed={result.finishedAt % 97} />
    </SoloSummary>
  );
}
