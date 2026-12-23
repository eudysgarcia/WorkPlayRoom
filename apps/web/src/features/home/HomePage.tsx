import { CalendarDays, ChartNoAxesColumn } from 'lucide-react';
import { Link } from 'react-router';
import { LinkButton } from '../../components/ui';
import { localDateKey } from '../../services/format';
import { useSolo } from '../../stores/solo';
import { useStats } from '../../stores/stats';
import { HeroCup } from './HeroCup';

export function HomePage() {
  const unfinished = useSolo((s) => s.game !== null);
  const dailyDone = useStats((s) => localDateKey() in s.daily);
  const secondary = 'inline-flex min-h-12 items-center gap-2 rounded-full px-3 font-medium text-taro-text underline-offset-4 hover:underline';

  return (
    <div className="mx-auto grid max-w-4xl items-center gap-x-16 gap-y-6 md:min-h-[70dvh] md:grid-cols-[1fr_1.1fr]">
      <div className="mx-auto w-44 sm:w-56 md:w-full"><HeroCup /></div>
      <div className="grid gap-6 text-center md:text-left">
        <div>
          <h1 className="text-6xl tracking-tight sm:text-7xl md:text-8xl"><span className="block">Sopa</span> <span className="block text-taro-text">Boba</span></h1>
          <p className="mx-auto mt-3 max-w-sm text-lg text-muted text-pretty md:mx-0">Sopa de letras entre amigos: las mismas palabras, un tablero distinto para cada quien.</p>
        </div>
        <div className="grid gap-4">
          <LinkButton to="/crear/sopa-boba" size="lg">Crear una sala</LinkButton>
          <div className="grid grid-cols-2 gap-4">
            <LinkButton to="/unirse" tone="coral" size="lg">Unirme</LinkButton>
            <LinkButton to={unfinished ? '/sopa-boba/solo/jugar' : '/sopa-boba/solo'} tone="mango" size="lg">{unfinished ? 'Continuar' : 'Jugar solo'}</LinkButton>
          </div>
        </div>
        <nav aria-label="Más" className="flex flex-wrap justify-center gap-x-4 md:justify-start">
          <Link to="/sopa-boba/diario" className={secondary}><CalendarDays className="size-5" aria-hidden /> Desafío diario{dailyDone && ' · hecho'}</Link>
          <Link to="/estadisticas/sopa-boba" className={secondary}><ChartNoAxesColumn className="size-5" aria-hidden /> Estadísticas</Link>
        </nav>
      </div>
    </div>
  );
}
