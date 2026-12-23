import { motion } from 'motion/react';
import { useEffect } from 'react';
import { useNow } from '../../hooks/useNow';
import { playSound } from '../../services/sound';
import { useRoom } from '../../stores/room';

export function Countdown() {
  const { startsAt, clockOffset } = useRoom();
  const now = useNow(100);
  const left = startsAt === null ? 0 : Math.ceil((startsAt - now - clockOffset) / 1000);
  const label = left > 0 ? String(left) : '¡Ya!';
  useEffect(() => {
    playSound('tick');
  }, [label]);
  return (
    <div role="timer" aria-live="assertive" className="fixed inset-0 z-40 grid place-items-center bg-night/80">
      <motion.span
        key={label}
        initial={{ scale: 0.4, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 16 }}
        className="grid size-52 place-items-center rounded-full bg-mango pt-4 font-display text-8xl font-extrabold text-night"
      >
        {label}
      </motion.span>
    </div>
  );
}
