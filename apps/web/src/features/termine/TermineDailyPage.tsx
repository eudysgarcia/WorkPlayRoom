import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../../components/ui';
import { useNow } from '../../hooks/useNow';
import { playSound } from '../../services/sound';
import { useDraft, useDrafts } from '../../stores/drafts';
import { OnlineDaily } from '../daily/OnlineDaily';
import type { DailyRun } from '../daily/OnlineDaily';
import { AnswerSheet } from './AnswerSheet';

export function TermineDailyPage() {
  return (
    <OnlineDaily game="termine" play={(run) => <DailySheet run={run} />}>
      <p className="text-lg text-pretty">La misma letra y las mismas seis categorías para todo el mundo, en 90 segundos. Cien puntos por cada respuesta distinta que empiece por la letra; a igualdad, gana quien acabe antes. Nadie revisa las respuestas: juega limpio.</p>
    </OnlineDaily>
  );
}

function DailySheet({ run }: { run: DailyRun<'termine'> }) {
  const { letter, categories, durationSec } = run.challenge;
  const id = `diario|termine|${run.day}`;
  const draft = useDraft(id);
  const answers = categories.map((_, i) => draft[i] ?? '');
  const now = useNow(200);
  const deadline = run.startedAt + durationSec * 1000;
  const [failed, setFailed] = useState(false);
  const latest = useRef<() => void>(() => undefined);
  const send = async (): Promise<void> => {
    setFailed(false);
    const accepted = await run.submit(answers);
    if (accepted) playSound('win');
    else setFailed(true);
  };
  useEffect(() => {
    latest.current = () => void send();
  });
  const sendLatest = useCallback(() => latest.current(), []);
  useEffect(() => {
    const timer = setTimeout(sendLatest, Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [deadline, sendLatest]);

  return (
    <div className="grid gap-4">
      <h1 className="sr-only">Reto diario de Termine</h1>
      <AnswerSheet
        letter={letter} categories={categories} answers={answers} disabled={run.sending || now >= deadline} clock={Math.max(0, deadline - now)} info={run.sending ? 'Corrigiendo…' : 'Reto diario'}
        onWrite={(i, text) => useDrafts.getState().save(id, { ...draft, [i]: text })} onDone={sendLatest}
      />
      {failed && <Button className="mx-auto" onClick={sendLatest}>Enviar otra vez</Button>}
    </div>
  );
}
