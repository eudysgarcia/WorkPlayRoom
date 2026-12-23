import type { ReactNode } from 'react';

interface GameLayoutProps {
  top: ReactNode;
  board: ReactNode;
  words: ReactNode;
  side?: ReactNode;
  size: number;
}

/** Tablero protagonista: ocupa lo máximo posible sin obligar a desplazar la página para verlo entero. */
export function GameLayout({ top, board, words, side, size }: GameLayoutProps) {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-3 lg:grid-cols-[minmax(0,auto)_minmax(17rem,22rem)] lg:justify-center lg:gap-x-8">
      <div className="lg:col-span-2">{top}</div>
      <div className="mx-auto mt-6 w-full" style={{ maxWidth: `min(${size * 3.6}rem, calc(100dvh - 11rem))` }}>
        <div className="lg:w-[min(calc(100dvh-11rem),40rem)] lg:max-w-full">{board}</div>
      </div>
      <div className="grid content-start gap-5 lg:mt-6">
        {words}
        {side}
      </div>
    </div>
  );
}

export function Stat({ label, children, testId }: { label: string; children: ReactNode; testId?: string }) {
  return (
    <div className="grid justify-items-center">
      <span className="text-xs font-medium text-muted sm:text-sm">{label}</span>
      <span data-testid={testId} className="font-display text-2xl font-extrabold leading-none tabular-nums sm:text-3xl">{children}</span>
    </div>
  );
}
