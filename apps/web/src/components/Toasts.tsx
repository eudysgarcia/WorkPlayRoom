import { AnimatePresence, motion } from 'motion/react';
import { useToasts } from '../stores/toasts';

const TONES = { info: 'bg-night text-white dark:bg-white dark:text-night', good: 'bg-matcha text-night', bad: 'bg-coral text-night' } as const;

export function Toasts() {
  const { toasts, dismiss } = useToasts();
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 grid justify-items-center gap-2 px-4">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9 }}
            onClick={() => dismiss(t.id)}
            className={`pointer-events-auto max-w-full rounded-2xl px-5 py-3 text-left font-medium ${TONES[t.tone]}`}
          >
            {t.text}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}
