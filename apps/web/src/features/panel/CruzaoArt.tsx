import { motion } from 'motion/react';

const WORDS = [[0, 1, 'C'], [1, 1, 'R'], [2, 1, 'U'], [3, 1, 'Z'], [1, 0, 'A'], [1, 2, 'M'], [1, 3, 'O'], [3, 2, 'O'], [3, 3, 'O']] as const;
const FILLS = ['var(--mango)', 'var(--surface)', 'var(--surface)', 'var(--matcha)', 'var(--surface)', 'var(--surface)', 'var(--pea)', 'var(--surface)', 'var(--surface)'] as const;

/** Tres palabras cruzadas: CRUZ, ARMO y ZOO. */
export function CruzaoArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 220" className={`h-auto w-full ${className}`} role="img" aria-label="Tres palabras cruzadas">
      {WORDS.map(([row, col, letter], i) => (
        <motion.g key={i} initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.05 * i }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
          <rect x={col * 54 + 3} y={row * 54 + 3} width="51" height="51" rx="11" fill={FILLS[i]} stroke="var(--coral-deep)" strokeWidth="5" />
          <text x={col * 54 + 28.500} y={row * 54 + 42} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="36" fill={FILLS[i] === 'var(--surface)' ? 'var(--ink)' : '#2e1f47'}>{letter}</text>
        </motion.g>
      ))}
    </svg>
  );
}
