import { motion } from 'motion/react';
import { TileShape } from '../domino/Tile';

/** La mesa de madera con el doble seis y una ficha que llega por cada lado. */
export function DominoArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 5.6 5.6" className={`h-auto w-full ${className}`} role="img" aria-label="Mesa de dominó con el doble seis y una ficha a cada lado">
      <rect x="0.1" y="0.25" width="5.4" height="5.3" rx="0.7" fill="#4b230f" />
      <rect x="0.1" y="0.1" width="5.4" height="5.25" rx="0.7" fill="#a9632f" />
      <path d="M0.4 0.3H5.2M0.3 0.42H4.2M1.5 5.18H5.2M0.4 5.08H3.8" stroke="#4b230f" strokeOpacity="0.45" strokeWidth="0.04" strokeLinecap="round" />
      <rect x="0.42" y="0.55" width="4.76" height="4.35" rx="0.34" fill="#0f4530" stroke="#f0c777" strokeWidth="0.09" />
      <rect x="0.5" y="0.68" width="4.6" height="4.15" rx="0.28" fill="#1c6a4a" />
      <g transform="translate(2.3 1.8)"><TileShape faces={[6, 6]} /></g>
      <motion.g initial={{ x: -0.7, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.25, duration: 0.25 }}>
        <g transform="translate(0.3 2.3) rotate(-1.5 1 0.5)"><TileShape faces={[3, 6]} vertical={false} /></g>
      </motion.g>
      <motion.g initial={{ x: 0.7, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.5, duration: 0.25 }}>
        <g transform="translate(3.3 2.3) rotate(2 1 0.5)"><TileShape faces={[6, 5]} vertical={false} /></g>
      </motion.g>
      <g transform="translate(4.55 0.98)">
        <circle cy="0.09" r="0.62" fill="#000" opacity="0.3" /><circle r="0.58" fill="#4f7d2c" /><circle r="0.49" fill="#79a63c" /><circle r="0.39" fill="#fffdf3" /><circle r="0.27" fill="#d9efe9" />
        <path d="M0.02 0.02-0.4-0.62" stroke="#ff7e70" strokeWidth="0.12" strokeLinecap="round" />
      </g>
    </svg>
  );
}
