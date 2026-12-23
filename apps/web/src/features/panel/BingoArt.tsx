import { motion } from 'motion/react';

const BALLS = [['B', 'var(--pea)', 58, 66], ['I', 'var(--coral)', 158, 52], ['N', 'var(--mango)', 108, 116], ['G', 'var(--matcha)', 50, 166], ['O', 'var(--taro)', 166, 162]] as const;

/** Cinco bolas de bombo que forman la palabra. */
export function BingoArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 220" className={`h-auto w-full ${className}`} role="img" aria-label="Cinco bolas con las letras de bingo">
      {BALLS.map(([letter, fill, x, y], i) => (
        <motion.g key={letter} initial={{ y: -60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 13, delay: 0.07 * i }}>
          <circle cx={x} cy={y} r="42" fill={fill} />
          <circle cx={x} cy={y} r="27" fill="#fff" />
          <text x={x} y={y + 13} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="38" fill="#2e1f47">{letter}</text>
        </motion.g>
      ))}
    </svg>
  );
}
