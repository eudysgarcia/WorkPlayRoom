import { useNavigate } from 'react-router';
import { themeLabel } from '../../components/PuzzleFields';
import { Button, Card, LinkButton } from '../../components/ui';
import { formatDuration, localDateKey } from '../../services/format';
import { useSolo } from '../../stores/solo';
import { useStats } from '../../stores/stats';
import { dailyConfig } from '../single-player/puzzle';

export function DailyPage() {
  const navigate = useNavigate();
  const date = localDateKey();
  const done = useStats((s) => s.daily[date]);
  const { game, startDaily } = useSolo();
  const config = dailyConfig(date);
  const today = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const isRunning = game?.dailyDate === date;

  return (
    <div className="mx-auto grid max-w-xl gap-5">
      <div>
        <h1 className="text-4xl">Desafío diario</h1>
        <p className="mt-2 text-lg text-muted first-letter:uppercase">{today}</p>
      </div>
      <Card className="grid gap-5">
        <p className="text-lg text-pretty">
          Un tablero de {config.size}×{config.size} igual para todo el mundo, con un solo intento. Tema de hoy: <strong>{themeLabel(config.theme).toLowerCase()}</strong>.
        </p>
        {done ? (
          <>
            <p className="text-lg">Ya jugaste: <strong>{done.found} de {done.total}</strong> palabras en <strong>{formatDuration(done.elapsedMs)}</strong>. Mañana hay otro.</p>
            <LinkButton to="/sopa-boba/solo" className="justify-self-start">Jugar solo</LinkButton>
          </>
        ) : (
          <>
            {game && !isRunning && <p className="text-muted">Al empezar se descarta la partida que tienes a medias.</p>}
            <Button className="justify-self-start" onClick={() => { startDaily(); void navigate('/sopa-boba/solo/jugar'); }}>{isRunning ? 'Continuar' : 'Empezar'}</Button>
          </>
        )}
      </Card>
      <p className="px-2 text-muted">Por ahora tu resultado queda en este navegador y puedes compartirlo. La clasificación entre todos todavía no está disponible.</p>
    </div>
  );
}
