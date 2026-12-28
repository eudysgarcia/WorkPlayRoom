import { emptyCells, HINT_COST, MAX_HINTS, nextStep, SUDOKU_LEVELS } from '@sopa/sudoku-engine';
import type { HintKind, Step, SudokuLevel } from '@sopa/sudoku-engine';
import { SCORE_DURATIONS } from '@sopa/shared';
import { Flag, Lightbulb, ListChecks, Share2 } from 'lucide-react';
import { useCallback, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, Card, LinkButton, Modal, Segmented } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock, formatDuration, plural } from '../../services/format';
import { LEVEL_LABELS } from '../../services/labels';
import { shareText } from '../../services/share';
import { playSound } from '../../services/sound';
import { elapsedOf, usePlayClock } from '../../stores/clock';
import { recordText } from '../../stores/stats';
import { correctCells, soundGrid, sudokuOf, useSuquika } from '../../stores/suquika';
import type { SuquikaEnding } from '../../stores/suquika';
import { toast } from '../../stores/toasts';
import { Stat } from '../gameplay/GameLayout';
import { APP_NAME } from '../games';
import { Countdown } from '../multiplayer/Countdown';
import { SoloSummary } from '../results/SoloSummary';
import { describeStep } from './hints';
import { LIVES_OPTIONS, LivesStat, mistakeText, SuquikaTable, TOOL } from './SuquikaTable';

const PLAY = '/suquika/solo/jugar';
export const SUQUIKA_LEVEL_OPTIONS = SUDOKU_LEVELS.map((value) => ({ value, label: LEVEL_LABELS[value] }));
const minutes = SCORE_DURATIONS.map((s) => ({ value: s as number, label: `${s / 60} min` }));

const LEVEL_HINTS: Readonly<Record<SudokuLevel, string>> = {
  facil: 'Muchas pistas. Bueno para calentar.',
  media: 'Menos pistas, pero siempre hay una casilla que sale directa.',
  dificil: 'Tendrás que descartar candidatos y buscar parejas.',
  experto: 'Tríos y patrones entre filas. Las notas son tus amigas.',
  extremo: 'Cadenas de tres casillas y patrones de tres líneas. Para quien ya vio de todo.',
};

export function SuquikaSetupPage() {
  const navigate = useNavigate();
  const { game, start, prefs, setPrefs } = useSuquika();
  const [level, setLevel] = useState<SudokuLevel>('facil');
  const [kind, setKind] = useState<'classic' | 'timed'>('classic');
  const [limit, setLimit] = useState<number>(SCORE_DURATIONS[2]);
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Suquika en solitario</h1>
      {game && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">Tienes una partida a medias.</p>
          <LinkButton to={PLAY} tone="mango">Continuar</LinkButton>
        </Card>
      )}
      <Card className="grid gap-6">
        <div>
          <Segmented label="Modo" value={kind} onChange={setKind} options={[{ value: 'classic', label: 'Individual' }, { value: 'timed', label: 'Contrarreloj' }]} />
          <p className="mt-3 text-muted">{kind === 'classic' ? 'Sin prisa. Puedes dejarla y seguir otro día.' : 'Complétalo antes de que se acabe el tiempo. El reloj no se detiene.'}</p>
        </div>
        {kind === 'timed' && <Segmented label="Tiempo" value={limit} onChange={setLimit} options={minutes} />}
        <div>
          <Segmented label="Dificultad" value={level} onChange={setLevel} options={SUQUIKA_LEVEL_OPTIONS} />
          <p className="mt-3 text-muted">{LEVEL_HINTS[level]}</p>
        </div>
        <div>
          <Segmented label="Vidas" value={prefs.lives ? 'con' : 'sin'} onChange={(v) => setPrefs({ lives: v === 'con' })} options={LIVES_OPTIONS} />
          <p className="mt-3 text-muted">{prefs.lives ? 'Al tercer error se acaba la partida.' : 'Puedes equivocarte las veces que haga falta. Los errores se cuentan y restan puntos. Tiene sus propios récords.'}</p>
        </div>
        <div>
          <Segmented label="Mostrar errores" value={prefs.feedback} onChange={(feedback) => setPrefs({ feedback })} options={[{ value: 'instant', label: 'Al momento' }, { value: 'verify', label: 'Al verificar' }]} />
          <p className="mt-3 text-muted">{prefs.feedback === 'instant' ? 'Sabrás enseguida si un número está mal.' : `Cada número equivocado ${prefs.lives ? 'gasta una vida' : 'cuenta como error'} cuando verificas o al llenar el tablero.`}</p>
        </div>
        <Segmented label="Limpiar notas al poner un número" value={prefs.autoNotes ? 'si' : 'no'} onChange={(v) => setPrefs({ autoNotes: v === 'si' })} options={[{ value: 'si', label: 'Sí' }, { value: 'no', label: 'No, lo hago yo' }]} />
        <p className="border-t-2 border-line pt-4 text-pretty">Todos los tableros se resuelven razonando, sin adivinar.</p>
      </Card>
      <Button size="lg" onClick={() => { start(level, kind === 'timed' ? limit * 1000 : null); void navigate(PLAY); }}>Jugar</Button>
    </div>
  );
}

const HINTS: readonly { kind: HintKind; title: string; text: string }[] = [
  { kind: 'candidates', title: 'Anotar candidatos', text: 'Apunta en la casilla elegida los números que caben.' },
  { kind: 'logic', title: 'Siguiente paso', text: 'Te explica dónde mirar y por qué.' },
  { kind: 'reveal', title: 'Revelar la casilla', text: 'Pone el número correcto en la casilla elegida.' },
];

export function SuquikaGamePage() {
  const { game, outcome, place, note, erase, undo, verify, hint, finish, resume, pause } = useSuquika();
  const now = useNow(250, game !== null);
  const [modal, setModal] = useState<'quit' | 'hint' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const expire = useCallback(() => finish('time'), [finish]);
  usePlayClock(game, { resume, pause, expire });

  if (!game) return <Navigate to={outcome ? '/suquika/solo/resultado' : '/suquika/solo'} replace />;
  const { puzzle } = sudokuOf(game);
  const isInstant = game.feedback === 'instant';
  const elapsed = elapsedOf(game, now);
  const clock = game.limitMs === null ? elapsed : game.limitMs - elapsed;
  const starting = game.limitMs !== null && now < game.startsAt;
  // Sin feedback inmediato, el contador no puede delatar cuántos números están bien.
  const filled = isInstant ? correctCells(game).length : Object.keys(game.entries).length;
  const say = (text: string | null): void => { setMessage(text); setStep(null); };

  const askHint = (kind: HintKind, cell: number): void => {
    setModal(null);
    const next = kind === 'logic' ? nextStep(soundGrid(game)) : null;
    if (!hint(kind, cell)) return say('Esa casilla ya está resuelta. Elige una vacía.');
    say(next ? describeStep(next) : kind === 'candidates' ? 'Estos son los números que caben ahí.' : 'Casilla revelada.');
    setStep(next);
  };
  const onVerify = (): void => {
    const wrong = verify();
    if (!useSuquika.getState().game) return;
    playSound(wrong > 0 ? 'miss' : 'found');
    say(wrong > 0 ? `Hay ${plural(wrong, 'número equivocado', 'números equivocados')}, ya marcados.` : 'Todo bien hasta aquí.');
  };

  return (
    <>
      {starting && <Countdown startsAt={game.startsAt} />}
      <SuquikaTable
        key={game.id} puzzle={puzzle} entries={game.entries} notes={game.notes} wrong={game.flagged} marked={step?.cells ?? []} disabled={starting}
        onPlace={(cell, digit) => {
          const result = place(cell, digit);
          if (result === 'ignored') return;
          const after = useSuquika.getState().game;
          playSound(result === 'wrong' ? 'miss' : after ? 'found' : 'win');
          say(result === 'wrong' && after ? mistakeText(after.missed.length, after.lives) : null);
        }}
        onNote={note} onErase={(cell) => { erase(cell); say(null); }} onUndo={() => { undo(); say(null); }} canUndo={game.past.length > 0}
        tools={(cell) => (
          <>
            {!isInstant && <button type="button" disabled={starting || filled === 0} onClick={onVerify} className={`${TOOL} bg-surface`}><ListChecks className="size-5" aria-hidden />Verificar</button>}
            <button type="button" disabled={starting || game.hints.length >= MAX_HINTS} onClick={() => setModal('hint')} className={`${TOOL} bg-surface`}><Lightbulb className="size-5" aria-hidden />Pista ({MAX_HINTS - game.hints.length})</button>
            <Modal open={modal === 'hint'} title="¿Qué pista quieres?" onClose={() => setModal(null)}>
              <p className="mb-4 text-muted">Te {MAX_HINTS - game.hints.length === 1 ? 'queda 1' : `quedan ${MAX_HINTS - game.hints.length}`}. Cada una resta puntos.</p>
              <ul className="grid gap-2">
                {HINTS.map((h) => (
                  <li key={h.kind}>
                    <button type="button" onClick={() => askHint(h.kind, cell)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 rounded-2xl bg-sunken p-4 text-left transition-transform active:scale-98">
                      <span className="font-display text-xl font-bold leading-tight">{h.title}</span>
                      <span className="row-span-2 font-medium text-coral-text">−{HINT_COST[h.kind] * 100} %</span>
                      <span className="text-muted">{h.text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Modal>
          </>
        )}
        message={message ?? (isInstant && game.streak >= 3 ? <span key={game.streak} className="inline-block animate-pop text-matcha-text">Racha de {game.streak}</span> : null)}
        top={
          <div className="flex items-center justify-between gap-3 pt-3">
            <Button tone="plain" size="sm" onClick={() => setModal('quit')}><Flag className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Terminar</span></Button>
            <div className="flex items-center gap-4 sm:gap-8">
              <Stat label={game.limitMs === null ? 'Tiempo' : 'Quedan'} testId="clock"><span className={game.limitMs !== null && clock < 20_000 ? 'text-coral-text' : ''}>{formatClock(clock)}</span></Stat>
              <Stat label="Casillas" testId="progress">{filled}/{emptyCells(puzzle)}</Stat>
              <LivesStat mistakes={game.missed.length} lives={game.lives} />
            </div>
          </div>
        }
      />
      <Modal open={modal === 'quit'} title="¿Terminar la partida?" onClose={() => setModal(null)}>
        <p className="mb-6 text-muted">{game.limitMs === null ? 'Si solo quieres parar, vuelve al inicio: podrás continuarla después. Terminar la cierra con lo que llevas.' : 'Se guardará lo que llevas hasta ahora.'}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setModal(null)}>Seguir jugando</Button>
          {game.limitMs === null && <LinkButton to="/suquika" tone="mango">Dejarla para luego</LinkButton>}
          <Button tone="quiet" onClick={() => finish('quit')}>Terminar</Button>
        </div>
      </Modal>
    </>
  );
}

const TITLES: Readonly<Record<SuquikaEnding, string>> = {
  solved: '¡Resuelto!', mistakes: 'Se acabaron las vidas', time: '¡Se acabó el tiempo!', quit: 'Hasta aquí llegaste',
};

export function SuquikaResultPage() {
  const navigate = useNavigate();
  const { outcome, game, start } = useSuquika();
  if (!outcome) return <Navigate to={game ? PLAY : '/suquika/solo'} replace />;
  const { result, ending, mistakes, hints, lines, isRecord, previousBest, level, limitMs } = outcome;
  const perfect = ending === 'solved' && mistakes === 0 && hints === 0;

  const share = async (): Promise<void> => {
    const summary = result.completed ? `Resuelto en ${formatDuration(result.elapsedMs)}` : `${result.found} de ${result.total} casillas`;
    const text = `Suquika · ${result.label}\n${summary} · ${plural(mistakes, 'error', 'errores')} · ${result.score} puntos\nEn ${APP_NAME}:`;
    const sent = await shareText(text, location.origin + location.pathname);
    if (sent === 'copied') toast('Resultado copiado', 'good');
    if (sent === 'failed') toast('No se pudo copiar', 'bad');
  };

  return (
    <SoloSummary
      label={`Suquika · ${result.label}`} title={perfect ? '¡Tablero perfecto!' : TITLES[ending]} celebrate={result.completed}
      figures={[['Tiempo', formatDuration(result.elapsedMs)], ['Casillas', `${result.found}/${result.total}`], ['Errores', mistakes], ['Pistas', hints]]}
      lines={lines} score={result.score} record={recordText(result, isRecord, previousBest)}
      actions={
        <>
          <Button onClick={() => { start(level, limitMs); void navigate(PLAY); }}>Jugar otra vez</Button>
          <Button tone="mango" onClick={() => void share()}><Share2 className="size-5" aria-hidden /> Compartir</Button>
          <LinkButton to="/suquika" tone="plain">Volver a Suquika</LinkButton>
        </>
      }
    />
  );
}
