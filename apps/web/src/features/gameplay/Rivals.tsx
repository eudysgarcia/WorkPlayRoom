import type { RoomView } from '@sopa/shared';
import { AnimatePresence, motion } from 'motion/react';
import { Avatar } from '../../components/Avatar';
import { BobaCup } from '../../components/BobaCup';
import { useRoom } from '../../stores/room';
import { countUnits } from '../games';

export function Rivals({ room, total }: { room: RoomView; total: number }) {
  const { you, reactions } = useRoom();
  const showScore = room.config.mode === 'score';
  const rivals = room.players
    .filter((p) => p.id !== you)
    .sort((a, b) => (showScore ? b.score - a.score : b.found - a.found));
  return (
    <ul aria-label="Rivales" className="flex gap-2 overflow-x-auto pb-1 pt-3 lg:grid lg:pt-0 lg:overflow-visible">
      {rivals.map((p) => (
        <motion.li layout="position" key={p.id} data-testid="rival" className="relative flex shrink-0 items-center gap-2 rounded-2xl bg-surface py-1.5 pl-2 pr-3 lg:gap-3">
          <Avatar index={p.avatar} size={38} dimmed={!p.connected} />
          <div className="min-w-0 flex-1">
            <p className="max-w-24 truncate text-sm font-medium lg:max-w-none lg:text-base">{p.nickname}</p>
            <p className={`text-sm ${p.status === 'finished' ? 'text-matcha-text' : p.connected ? 'text-muted' : 'text-coral-text'}`}>
              {p.status === 'abandoned' ? 'Se fue' : p.status === 'out' ? 'Sin vidas' : p.status === 'finished' ? '¡Terminó!' : !p.connected ? 'Reconectando…' : showScore ? `${p.score} puntos` : `${p.found} de ${total}`}
            </p>
          </div>
          {room.config.game === 'sopa-boba'
            ? <BobaCup value={p.found} total={total} height={44} />
            : (
              <span role="img" aria-label={`${p.found} de ${countUnits(room.config.game, total)}`} className="flex h-10 w-2.5 items-end overflow-hidden rounded-full bg-sunken">
                <span className="w-full rounded-full bg-pea transition-[height] duration-500" style={{ height: `${(p.found / total) * 100}%` }} />
              </span>
            )}
          <AnimatePresence>
            {reactions.filter((r) => r.playerId === p.id).map((r) => (
              <motion.span key={r.id} aria-hidden className="absolute left-6 top-0 text-3xl" initial={{ y: 6, scale: 0.4, opacity: 0 }} animate={{ y: -8, scale: 1, opacity: 1 }} exit={{ y: -30, opacity: 0 }}>{r.emoji}</motion.span>
            ))}
          </AnimatePresence>
        </motion.li>
      ))}
    </ul>
  );
}
