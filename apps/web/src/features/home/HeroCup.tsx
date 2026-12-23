import { motion } from 'motion/react';

const PEARLS = [
  ['S', 76, 262], ['O', 116, 268], ['P', 156, 268], ['A', 196, 262],
  ['B', 92, 226], ['O', 134, 230], ['B', 176, 226], ['A', 113, 190],
] as const;

/** La firma del juego: un vaso de boba donde cada perla es una letra. */
export function HeroCup() {
  return (
    <svg viewBox="0 -8 272 320" className="mx-auto h-auto w-full max-w-[19rem]" role="img" aria-label="Vaso de té con perlas que forman las palabras Sopa Boba">
      <path d="M160 66 182 6" stroke="var(--coral)" strokeWidth="20" strokeLinecap="round" />
      <path d="M36 78h200l-20 206a26 26 0 0 1-26 24H82a26 26 0 0 1-26-24Z" fill="var(--surface)" />
      <path d="M41 124c26-14 46 12 74 2s44-12 66 0 34 8 50-2l-15 160a26 26 0 0 1-26 24H82a26 26 0 0 1-26-24Z" fill="var(--mango)" />
      <path d="M46 168c22-10 40 8 64 0s46-8 68 2 32 4 48-4l-10 118a26 26 0 0 1-26 24H82a26 26 0 0 1-26-24Z" fill="#ffab5e" opacity=".55" />
      <rect x="20" y="56" width="232" height="30" rx="15" fill="var(--taro)" />
      {PEARLS.map(([letter, x, y], i) => (
        <motion.g key={i} initial={{ y: -170, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 170, damping: 15, delay: 0.12 + i * 0.06 }}>
          <circle cx={x} cy={y} r="20" fill="#2e1f47" />
          <text x={x} y={y + 8.500} textAnchor="middle" fill="#fff" fontFamily="var(--font-display)" fontWeight="800" fontSize="24">{letter}</text>
        </motion.g>
      ))}
    </svg>
  );
}
