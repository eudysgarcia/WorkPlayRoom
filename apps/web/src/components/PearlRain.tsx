import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';

const COLORS = ['var(--taro)', 'var(--mango)', 'var(--coral)', 'var(--matcha)', 'var(--pea)', 'var(--pearl)'];

/** Celebración: lluvia de perlas. No intercepta toques y no aparece con movimiento reducido. */
export function PearlRain() {
  const reduced = useReducedMotion();
  const [pearls] = useState(() =>
    Array.from({ length: 44 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      size: 12 + Math.random() * 20,
      delay: Math.random() * 0.9,
      duration: 1.7 + Math.random() * 1.3,
      color: COLORS[i % COLORS.length],
    })),
  );
  if (reduced) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
      {pearls.map((p) => (
        <motion.span
          key={p.id}
          className="absolute rounded-full"
          style={{ left: `${p.left}%`, top: -40, width: p.size, height: p.size, background: p.color }}
          initial={{ y: 0, opacity: 1 }}
          animate={{ y: '110vh', opacity: [1, 1, 0.9, 0] }}
          transition={{ duration: p.duration, delay: p.delay, ease: 'easeIn' }}
        />
      ))}
    </div>
  );
}
