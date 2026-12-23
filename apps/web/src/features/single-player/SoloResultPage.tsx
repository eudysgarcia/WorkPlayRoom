import { EngineError } from '@sopa/engine';
import { Share2 } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router';
import { BobaCup } from '../../components/BobaCup';
import { PearlRain } from '../../components/PearlRain';
import { Button, Card, LinkButton } from '../../components/ui';
import { formatDuration, plural } from '../../services/format';
import { shareText } from '../../services/share';
import { useSolo } from '../../stores/solo';
import type { SoloOutcome } from '../../stores/solo';
import { toast } from '../../stores/toasts';

async function share({ result, dailyDate }: SoloOutcome): Promise<void> {
  const heading = dailyDate ? `Sopa Boba · desafío del ${dailyDate}` : `Sopa Boba · ${result.label}`;
  const pearls = '🟣'.repeat(Math.min(result.found, 20)) + '⚪'.repeat(Math.min(result.total - result.found, 20));
  const text = `${heading}\n${pearls}\n${plural(result.found, 'palabra', 'palabras')} en ${formatDuration(result.elapsedMs)} · ${result.score} puntos\n`;
  const outcome = await shareText(text, location.origin + location.pathname);
  if (outcome === 'copied') toast('Resultado copiado', 'good');
  if (outcome === 'failed') toast('No se pudo copiar', 'bad');
}

export function SoloResultPage() {
  const navigate = useNavigate();
  const { outcome, game, start } = useSolo();
  if (!outcome) return <Navigate to={game ? '/sopa-boba/solo/jugar' : '/sopa-boba/solo'} replace />;
  const { result, isRecord, previousBest, pending, dailyDate, config, durationMs } = outcome;
  const best = isRecord ? result : previousBest;

  const again = (): void => {
    try {
      start(result.kind === 'timed' ? 'timed' : 'classic', config, durationMs);
      void navigate('/sopa-boba/solo/jugar');
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      toast(error.message, 'bad');
    }
  };

  const title = result.completed ? '¡Tablero limpio!' : result.kind === 'timed' ? '¡Se acabó el tiempo!' : 'Hasta aquí llegaste';
  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      {(result.completed || isRecord) && <PearlRain />}
      <div className="flex items-end gap-5">
        <BobaCup value={result.found} total={result.total} height={120} />
        <div className="pb-2">
          <p className="mb-2 text-muted">{result.label}</p>
          <h1 className="text-4xl sm:text-5xl">{title}</h1>
        </div>
      </div>
      <Card>
        <dl className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          {[
            ['Puntuación', result.score], ['Tiempo', formatDuration(result.elapsedMs)], ['Encontradas', result.found], ['Pendientes', result.total - result.found],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-muted">{label}</dt><dd className="font-display text-3xl font-extrabold tabular-nums">{value}</dd></div>
          ))}
        </dl>
        <p className="mt-5 border-t-2 border-line pt-4 font-medium" data-testid="record">
          {isRecord ? (previousBest ? '¡Superaste tu récord personal!' : 'Es tu primer récord en este modo.') : best
            ? `Tu récord: ${result.kind === 'timed' ? `${best.score} puntos` : formatDuration(best.elapsedMs)}`
            : 'Completa el tablero para marcar tu primer récord.'}
        </p>
      </Card>
      {pending.length > 0 && (
        <Card><h2 className="mb-3 text-2xl">Te faltaron</h2><p className="text-lg text-muted">{pending.join(' · ')}</p></Card>
      )}
      <div className="flex flex-wrap gap-4">
        {dailyDate ? <LinkButton to="/sopa-boba/solo">Jugar otra</LinkButton> : <Button onClick={again}>Jugar otra vez</Button>}
        <Button tone="mango" onClick={() => void share(outcome)}><Share2 className="size-5" aria-hidden /> Compartir</Button>
        <LinkButton to="/sopa-boba" tone="plain">Volver a Sopa Boba</LinkButton>
      </div>
    </div>
  );
}
