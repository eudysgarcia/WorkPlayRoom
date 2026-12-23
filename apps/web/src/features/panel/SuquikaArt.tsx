import { motion } from 'motion/react';

const TILES = [
  ['5', 'var(--surface)'], ['', 'var(--sunken)'], ['9', 'var(--mango)'],
  ['', 'var(--sunken)'], ['2', 'var(--coral)'], ['7', 'var(--surface)'],
  ['8', 'var(--matcha)'], ['4', 'var(--surface)'], ['', 'var(--sunken)'],
] as const;

/** Una caja de sudoku a medio resolver. */
export function SuquikaArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 220" className={`h-auto w-full ${className}`} role="img" aria-label="Caja de sudoku a medio resolver">
      <rect width="220" height="220" rx="34" fill="var(--pea-deep)" />
      {TILES.map(([digit, fill], i) => {
        const [x, y] = [14 + (i % 3) * 66, 14 + Math.floor(i / 3) * 66];
        const dark = fill === 'var(--surface)';
        return (
          <motion.g key={i} initial={{ scale: 0.3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.05 * i }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            <rect x={x} y={y} width="60" height="60" rx="15" fill={fill} opacity={digit ? 1 : 0.55} />
            {digit && <text x={x + 30} y={y + 44} textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="42" fill={dark ? 'var(--ink)' : '#2e1f47'}>{digit}</text>}
          </motion.g>
        );
      })}
    </svg>
  );
}
