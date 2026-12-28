import { motion } from 'motion/react';

/** El tablero a una jugada de terminar: la ficha 15 se desliza a su sitio. */
export function QuinceArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 220" className={`h-auto w-full ${className}`} role="img" aria-label="Tablero de quince fichas con un hueco">
      <rect x="10" y="10" width="200" height="200" rx="26" fill="#2e1f47" />
      {Array.from({ length: 15 }, (_, i) => {
        const [x, y] = [22 + (i % 4) * 45, 22 + Math.floor(i / 4) * 45];
        const last = i === 14;
        return (
          <motion.g key={i} initial={last ? { x: 45 } : false} animate={{ x: 0 }} transition={{ delay: 0.5, duration: 0.25 }}>
            <rect x={x} y={y} width="41" height="41" rx="10" fill={last ? 'var(--coral)' : 'var(--mango)'} />
            <text x={x + 20.5} y={y + 28.5} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="23" fill="#2e1f47">{i + 1}</text>
          </motion.g>
        );
      })}
    </svg>
  );
}
