import { motion } from 'motion/react';

/** La letra de la ronda, con el reloj encima. */
export function TermineArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 220 220" className={`h-auto w-full ${className}`} role="img" aria-label="Una letra A con un cronómetro">
      <rect x="14" y="34" width="160" height="172" rx="28" fill="var(--matcha-deep)" />
      <rect x="14" y="24" width="160" height="172" rx="28" fill="var(--surface)" />
      <motion.text x="94" y="158" textAnchor="middle" fontFamily="var(--font-display)" fontWeight="800" fontSize="150" fill="var(--ink)" initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 240, damping: 14 }} style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>A</motion.text>
      <rect x="156" y="2" width="20" height="16" rx="5" fill="var(--coral-deep)" />
      <circle cx="166" cy="56" r="42" fill="var(--coral)" stroke="var(--coral-deep)" strokeWidth="6" />
      <motion.path d="M166 56V30" stroke="#2e1f47" strokeWidth="8" strokeLinecap="round" initial={{ rotate: -120 }} animate={{ rotate: 45 }} transition={{ duration: 0.9, ease: 'easeOut' }} style={{ transformOrigin: '166px 56px' }} />
      <circle cx="166" cy="56" r="6" fill="#2e1f47" />
    </svg>
  );
}
