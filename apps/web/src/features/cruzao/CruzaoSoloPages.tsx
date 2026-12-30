import { CROSSWORD_HELP_COST, CROSSWORD_LEVELS, CROSSWORD_THEMES } from '@sopa/crossword-engine';
import type { CrosswordLevel, CrosswordTheme } from '@sopa/crossword-engine';
import { SCORE_DURATIONS } from '@sopa/shared';
import { ChevronDown, Eraser, Flag, Lightbulb, Share2, Undo2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Button, Card, INPUT, LinkButton, Modal, Segmented } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { formatClock, formatDuration, plural } from '../../services/format';
import { LEVEL_LABELS } from '../../services/labels';
import { shareText } from '../../services/share';
import { playSound } from '../../services/sound';
import { elapsedOf, usePlayClock } from '../../stores/clock';
import { crosswordOf, loadBank, themeName, useCruzao } from '../../stores/cruzao';
import type { CruzaoEnding } from '../../stores/cruzao';
import { recordText } from '../../stores/stats';
import { toast } from '../../stores/toasts';
import { Stat } from '../gameplay/GameLayout';
import { APP_NAME } from '../games';
import { Countdown } from '../multiplayer/Countdown';
import { SoloSummary } from '../results/SoloSummary';
import { TOOL } from '../suquika/SuquikaTable';
import { CrosswordTable } from './CrosswordTable';

const PLAY = '/cruzao/solo/jugar';
const LEVEL_HINTS: Readonly<Record<CrosswordLevel, string>> = {
  facil: 'Ocho palabras de todos los días.',
  media: 'Trece palabras, algunas con más miga.',
  dificil: 'Hasta dieciocho palabras y pistas menos directas.',
};

export function CruzaoFields({ level, theme, onLevel, onTheme }: { level: CrosswordLevel; theme: CrosswordTheme; onLevel: (level: CrosswordLevel) => void; onTheme: (theme: CrosswordTheme) => void }) {
  return (
    <>
      <div>
        <Segmented label="Dificultad" value={level} onChange={onLevel} options={CROSSWORD_LEVELS.map((value) => ({ value, label: LEVEL_LABELS[value] }))} />
        <p className="mt-3 text-muted">{LEVEL_HINTS[level]}</p>
      </div>
      <label className="block">
        <span className="mb-2 block font-medium text-muted">Tema</span>
        <span className="relative block">
          <select value={theme} onChange={(e) => onTheme(e.target.value as CrosswordTheme)} className={`${INPUT} appearance-none pr-12`}>
            <option value="todos">Todos los temas</option>
            {CROSSWORD_THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
        </span>
      </label>
    </>
  );
}

/** Arma un crucigrama nuevo y entra en él. La primera vez hay que descargar el banco de pistas. */
function useNewGame(): { busy: boolean; play: (level: CrosswordLevel, theme: CrosswordTheme, limitMs: number | null) => Promise<void> } {
  const navigate = useNavigate();
  const start = useCruzao((s) => s.start);
  const [busy, setBusy] = useState(false);
  // Se adelanta la descarga; si falla, se reintenta al jugar.
  useEffect(() => void loadBank().catch(() => undefined), []);
  return {
    busy,
    play: async (level, theme, limitMs) => {
      setBusy(true);
      try {
        await start(level, theme, limitMs);
        void navigate(PLAY);
      } catch {
        toast('No se pudieron cargar las pistas. Revisa tu conexión y prueba otra vez.', 'bad');
        setBusy(false);
      }
    },
  };
}

export function CruzaoSetupPage() {
  const game = useCruzao((s) => s.game);
  const { busy, play } = useNewGame();
  const [kind, setKind] = useState<'classic' | 'timed'>('classic');
  const [limit, setLimit] = useState<number>(SCORE_DURATIONS[1]);
  const [level, setLevel] = useState<CrosswordLevel>('facil');
  const [theme, setTheme] = useState<CrosswordTheme>('todos');
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Cruzao en solitario</h1>
      {game && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">Tienes un crucigrama a medias.</p>
          <LinkButton to={PLAY} tone="mango">Continuar</LinkButton>
        </Card>
      )}
      <Card className="grid gap-6">
        <div>
          <Segmented label="Modo" value={kind} onChange={setKind} options={[{ value: 'classic', label: 'Individual' }, { value: 'timed', label: 'Contrarreloj' }]} />
          <p className="mt-3 text-muted">{kind === 'classic' ? 'Sin prisa. Puedes dejarlo y seguir otro día.' : 'Resuelve todo lo que puedas antes de que se acabe el tiempo. El reloj no se detiene.'}</p>
        </div>
        {kind === 'timed' && <Segmented label="Tiempo" value={limit} onChange={setLimit} options={SCORE_DURATIONS.map((s) => ({ value: s as number, label: `${s / 60} min` }))} />}
        <CruzaoFields level={level} theme={theme} onLevel={setLevel} onTheme={setTheme} />
        <p className="border-t-2 border-line pt-4 text-pretty">Las tildes dan igual, la Ñ no. Hay ayudas si te atascas, pero restan puntos.</p>
        <p className="text-sm text-muted text-pretty">
          Casi 30.000 pistas. Las que ya te salieron no vuelven mientras queden nuevas que encajen. Las de vocabulario vienen de <a className="underline" href="https://es.wiktionary.org" target="_blank" rel="noreferrer">Wikcionario</a> (<a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>), recortadas, y muchas de cultura y lugares, de <a className="underline" href="https://www.wikidata.org" target="_blank" rel="noreferrer">Wikidata</a>.
        </p>
      </Card>
      <Button size="lg" busy={busy} onClick={() => void play(level, theme, kind === 'timed' ? limit * 1000 : null)}>Jugar</Button>
    </div>
  );
}

const TITLES: Readonly<Record<CruzaoEnding, string>> = { solved: '¡Crucigrama resuelto!', time: '¡Se acabó el tiempo!', quit: 'Hasta aquí llegaste' };

export function CruzaoGamePage() {
  const { game, outcome, write, clearWord, undo, check, revealLetter, revealWord, finish, resume, pause } = useCruzao();
  const now = useNow(250, game !== null);
  const [modal, setModal] = useState<'quit' | 'help' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const expire = useCallback(() => finish('time'), [finish]);
  usePlayClock(game, { resume, pause, expire });

  if (!game) return <Navigate to={outcome ? '/cruzao/solo/resultado' : '/cruzao/solo'} replace />;
  const { puzzle, solution } = crosswordOf(game);
  const filled = Object.keys(game.letters).length;
  const elapsed = elapsedOf(game, now);
  const clock = game.limitMs === null ? elapsed : game.limitMs - elapsed;
  const starting = game.limitMs !== null && now < game.startsAt;
  const help = (run: () => string | null): void => {
    setModal(null);
    setMessage(run());
    if (!useCruzao.getState().game) playSound('win');
  };

  return (
    <>
      {starting && <Countdown startsAt={game.startsAt} />}
      <CrosswordTable
        key={game.id} puzzle={puzzle} letters={game.letters} locked={new Set(game.revealed)} wrong={new Set(game.flagged)} disabled={starting}
        onWrite={(cell, letter) => {
          write(cell, letter);
          setMessage(null);
          const after = useCruzao.getState().game;
          if (!after) playSound('win');
          else if (letter && Object.keys(after.letters).length === solution.size) setMessage('El tablero está lleno, pero algo no cuadra. Repasa los cruces.');
        }}
        tools={(entry, cell) => (
          <>
            <button type="button" disabled={starting || game.past.length === 0} onClick={() => { undo(); setMessage(null); }} className={`${TOOL} bg-surface`}><Undo2 className="size-5" aria-hidden />Deshacer</button>
            <button type="button" disabled={starting} onClick={() => { clearWord(entry.id); setMessage(null); }} className={`${TOOL} bg-surface`}><Eraser className="size-5" aria-hidden />Borrar palabra</button>
            <button type="button" disabled={starting} onClick={() => setModal('help')} className={`${TOOL} bg-surface`}><Lightbulb className="size-5" aria-hidden />Ayuda</button>
            <Modal open={modal === 'help'} title="¿Qué ayuda quieres?" onClose={() => setModal(null)}>
              <p className="mb-4 text-muted">Para la {entry.number} {entry.direction === 'across' ? 'horizontal' : 'vertical'}: {entry.clue}</p>
              <ul className="grid gap-2">
                {([
                  ['Comprobar la palabra', 'Marca las letras equivocadas.', CROSSWORD_HELP_COST.check, () => {
                    const wrong = check(entry.id);
                    return wrong === null ? 'Escribe algo antes de comprobar.' : wrong === 0 ? 'Todo lo escrito está bien.' : `Hay ${plural(wrong, 'letra equivocada', 'letras equivocadas')}, ya marcadas.`;
                  }],
                  ['Revelar una letra', 'La de la casilla elegida.', CROSSWORD_HELP_COST.letter, () => (revealLetter(cell) ? 'Letra revelada.' : 'Esa letra ya está revelada.')],
                  ['Revelar la palabra', 'La pone entera. Esa palabra no dará puntos ni habrá récord de tiempo.', CROSSWORD_HELP_COST.word, () => (revealWord(entry.id) ? 'Palabra revelada.' : 'Esa palabra ya está bien.')],
                ] as const).map(([title, text, cost, run]) => (
                  <li key={title}>
                    <button type="button" onClick={() => help(run)} className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 rounded-2xl bg-sunken p-4 text-left transition-transform active:scale-98">
                      <span className="font-display text-xl font-bold leading-tight">{title}</span>
                      <span className="row-span-2 font-medium text-coral-text">−{cost}</span>
                      <span className="text-muted">{text}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Modal>
          </>
        )}
        message={message}
        top={
          <div className="flex items-center justify-between gap-3 pt-3">
            <Button tone="plain" size="sm" onClick={() => setModal('quit')}><Flag className="size-4" aria-hidden /> <span className="sr-only sm:not-sr-only">Terminar</span></Button>
            <div className="flex items-center gap-5 sm:gap-8">
              <Stat label={game.limitMs === null ? 'Tiempo' : 'Quedan'} testId="clock"><span className={game.limitMs !== null && clock < 20_000 ? 'text-coral-text' : ''}>{formatClock(clock)}</span></Stat>
              <Stat label="Casillas" testId="progress">{filled}/{solution.size}</Stat>
            </div>
          </div>
        }
      />
      <Modal open={modal === 'quit'} title="¿Terminar la partida?" onClose={() => setModal(null)}>
        <p className="mb-6 text-muted">{game.limitMs === null ? 'Si solo quieres parar, déjala para luego y podrás continuarla. Terminar la cierra y muestra las respuestas.' : 'Se guardará lo que llevas hasta ahora.'}</p>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setModal(null)}>Seguir jugando</Button>
          {game.limitMs === null && <LinkButton to="/cruzao" tone="mango">Dejarla para luego</LinkButton>}
          <Button tone="quiet" onClick={() => finish('quit')}>Terminar</Button>
        </div>
      </Modal>
    </>
  );
}

export function CruzaoResultPage() {
  const { outcome, game } = useCruzao();
  const { busy, play } = useNewGame();
  if (!outcome) return <Navigate to={game ? PLAY : '/cruzao/solo'} replace />;
  const { result, ending, helps, lines, missing, isRecord, previousBest, level, theme, limitMs } = outcome;

  const share = async (): Promise<void> => {
    const summary = ending === 'solved' ? `Resuelto en ${formatDuration(result.elapsedMs)}` : `${result.found} de ${result.total} palabras`;
    const sent = await shareText(`Cruzao · ${result.label}\n${summary} · ${plural(helps, 'ayuda', 'ayudas')} · ${result.score} puntos\nEn ${APP_NAME}:`, location.origin + location.pathname);
    if (sent === 'copied') toast('Resultado copiado', 'good');
    if (sent === 'failed') toast('No se pudo copiar', 'bad');
  };
  return (
    <SoloSummary
      label={`Cruzao · ${result.label} · ${themeName(theme)}`} title={TITLES[ending]} celebrate={ending === 'solved'}
      figures={[['Tiempo', formatDuration(result.elapsedMs)], ['Palabras', `${result.found}/${result.total}`], ['Ayudas', helps]]}
      lines={lines} score={result.score} record={recordText(result, isRecord, previousBest)}
      actions={
        <>
          <Button busy={busy} onClick={() => void play(level, theme, limitMs)}>Jugar otra vez</Button>
          <Button tone="mango" onClick={() => void share()}><Share2 className="size-5" aria-hidden /> Compartir</Button>
          <LinkButton to="/cruzao" tone="plain">Volver a Cruzao</LinkButton>
        </>
      }
    >
      {missing.length > 0 && (
        <Card>
          <h2 className="mb-3 text-2xl">Las que faltaron</h2>
          <dl className="grid gap-3">{missing.map((m) => <div key={m.display}><dt className="text-muted">{m.clue}</dt><dd className="font-display text-xl font-bold first-letter:uppercase">{m.display}</dd></div>)}</dl>
        </Card>
      )}
    </SoloSummary>
  );
}
