import { EngineError } from '@sopa/engine';
import { SCORE_DURATIONS } from '@sopa/shared';
import type { PuzzleConfig } from '@sopa/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { presetConfig, PuzzleFields } from '../../components/PuzzleFields';
import { Button, Card, LinkButton, Segmented } from '../../components/ui';
import { useSolo } from '../../stores/solo';
import { toast } from '../../stores/toasts';

const minutes = SCORE_DURATIONS.map((s) => ({ value: s as number, label: `${s / 60} min` }));

export function SoloSetupPage() {
  const navigate = useNavigate();
  const { start, game } = useSolo();
  const [kind, setKind] = useState<'classic' | 'timed'>('classic');
  const [config, setConfig] = useState<PuzzleConfig>(() => presetConfig('media'));
  const [classicLimit, setClassicLimit] = useState(0);
  const [timedLimit, setTimedLimit] = useState<number>(SCORE_DURATIONS[0]);

  const play = (): void => {
    const seconds = kind === 'timed' ? timedLimit : classicLimit;
    try {
      start(kind, config, seconds > 0 ? seconds * 1000 : null);
      void navigate('/sopa-boba/solo/jugar');
    } catch (error) {
      if (!(error instanceof EngineError)) throw error;
      toast(error.message, 'bad');
    }
  };

  return (
    <div className="mx-auto grid max-w-2xl gap-5">
      <h1 className="text-4xl">Jugar solo</h1>
      {game && (
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-medium">Tienes una partida a medias.</p>
          <LinkButton to="/sopa-boba/solo/jugar" tone="mango">Continuar</LinkButton>
        </Card>
      )}
      <Card className="grid gap-6">
        <Segmented label="Modo" value={kind} onChange={setKind} options={[{ value: 'classic', label: 'Clásica' }, { value: 'timed', label: 'Contrarreloj' }]} />
        <p className="-mt-3 text-muted">
          {kind === 'classic' ? 'Encuentra todas las palabras del tablero.' : 'Todas las que puedas: al completar un tablero aparece otro, hasta que se acabe el tiempo.'}
        </p>
        {kind === 'timed'
          ? <Segmented label="Tiempo" value={timedLimit} onChange={setTimedLimit} options={minutes} />
          : <Segmented label="Límite de tiempo" value={classicLimit} onChange={setClassicLimit} options={[{ value: 0, label: 'Sin límite' }, ...minutes]} />}
        <PuzzleFields value={config} onChange={setConfig} />
      </Card>
      <Button onClick={play} size="lg">Jugar</Button>
    </div>
  );
}
