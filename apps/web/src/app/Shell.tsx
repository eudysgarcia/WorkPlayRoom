import { ArrowLeft, Settings } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Avatar } from '../components/Avatar';
import { Toasts } from '../components/Toasts';
import { APP_NAME, asGameId, GAMES } from '../features/games';
import { useProfile } from '../stores/profile';

/** Pantallas de juego: sin cabecera, para darle todo el alto al tablero. */
const isImmersive = (path: string): boolean => path.startsWith('/room/') || path.endsWith('/solo/jugar');

/** Un nivel arriba: de las pantallas de un juego a su portada, y de ahí al panel. */
function parentOf(path: string): { to: string; label: string } {
  const [first, second] = path.split('/').slice(1);
  const game = second ? (asGameId(first) ?? (first === 'crear' || first === 'estadisticas' ? asGameId(second) : null)) : null;
  return game ? { to: `/${game}`, label: GAMES[game].name } : { to: '/', label: APP_NAME };
}

export function Shell() {
  const { pathname } = useLocation();
  const { nickname, avatar } = useProfile();
  useEffect(() => {
    // Con llaves: en navegadores recientes scrollTo devuelve una promesa y React la tomaría por limpieza.
    void scrollTo(0, 0);
  }, [pathname]);
  const isHome = pathname === '/';
  const parent = parentOf(pathname);

  return (
    <div className="flex min-h-dvh flex-col px-4 pb-10 sm:px-6">
      {!isImmersive(pathname) && (
        <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-2 py-4">
          {isHome ? <span /> : (
            <Link to={parent.to} className="inline-flex min-h-11 min-w-0 shrink items-center gap-2 rounded-full pr-1 font-display text-xl font-extrabold">
              <ArrowLeft className="size-5 shrink-0" aria-hidden /> <span className="truncate pt-1">{parent.label}</span>
            </Link>
          )}
          <nav aria-label="Cuenta" className="flex min-w-0 items-center gap-2">
            <Link to="/perfil" className="flex min-h-11 min-w-0 items-center gap-2 rounded-full bg-surface py-1 pl-1 pr-4 font-medium">
              <Avatar index={avatar} size={36} /> <span className="max-w-36 truncate">{nickname}</span>
            </Link>
            <Link to="/ajustes" aria-label="Ajustes" title="Ajustes" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface"><Settings className="size-5" /></Link>
          </nav>
        </header>
      )}
      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex-1"
      >
        <Outlet />
      </motion.main>
      <Toasts />
    </div>
  );
}
