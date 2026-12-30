import { motion } from 'motion/react';
import { TileShape } from '../domino/Tile';

/** El doble seis en la mesa, con una ficha que llega por cada lado. */
export function DominoArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 5.6 5.6" className={`h-auto w-full ${className}`} role="img" aria-label="El doble seis con una ficha a cada lado">
      <rect x="0.1" y="0.1" width="5.4" height="5.4" rx="0.7" fill="#1f6b47" />
      <g transform="translate(2.3 1.8)"><TileShape faces={[6, 6]} /></g>
      <motion.g initial={{ x: -0.7, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.25, duration: 0.25 }}>
        <g transform="translate(0.3 2.3)"><TileShape faces={[3, 6]} vertical={false} /></g>
      </motion.g>
      <motion.g initial={{ x: 0.7, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.5, duration: 0.25 }}>
        <g transform="translate(3.3 2.3)"><TileShape faces={[6, 5]} vertical={false} /></g>
      </motion.g>
    </svg>
  );
}
