import type { CSSProperties, ReactNode } from 'react';

const pearl = (x: number, y: number) => <circle key={`${x}${y}`} cx={x} cy={y} r="6.5" fill="#2a1420" />;

const BOBA = (
  <svg viewBox="0 0 100 100" aria-hidden>
    <circle cx="50" cy="50" r="49" fill="#fdf5ff" /><circle cx="50" cy="50" r="42" fill="#c79a6b" /><circle cx="50" cy="50" r="42" fill="#8a5fe0" opacity="0.28" />
    {[[30, 34], [44, 26], [66, 32], [74, 50], [62, 68], [40, 72], [26, 56], [48, 46]].map(([x = 0, y = 0]) => pearl(x, y))}
    <path d="M50 50 86 6" stroke="#ff7e70" strokeWidth="11" strokeLinecap="round" /><path d="M50 50 86 6" stroke="#fff" strokeOpacity="0.45" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
const COCONUT = (
  <svg viewBox="0 0 100 100" aria-hidden>
    <circle cx="50" cy="50" r="49" fill="#4f7d2c" /><circle cx="50" cy="50" r="42" fill="#79a63c" /><circle cx="50" cy="50" r="34" fill="#fffdf3" /><circle cx="50" cy="50" r="23" fill="#d9efe9" /><circle cx="50" cy="50" r="23" fill="none" stroke="#c9d8c0" strokeWidth="3" />
    <path d="M52 52 20 4" stroke="#fff" strokeWidth="9" strokeLinecap="round" /><path d="M46 43 40 34M36 28l-6-9" stroke="#e0475b" strokeWidth="9" />
  </svg>
);
const COFFEE = (
  <svg viewBox="0 0 100 100" aria-hidden>
    <rect x="74" y="40" width="26" height="20" rx="10" fill="none" stroke="#fff" strokeWidth="7" /><circle cx="46" cy="50" r="42" fill="#fff" /><circle cx="46" cy="50" r="35" fill="#3a1a0c" /><circle cx="46" cy="50" r="35" fill="none" stroke="#a5683a" strokeWidth="4" /><path d="M28 38q12-14 30-8" stroke="#fff" strokeOpacity="0.4" strokeWidth="4" fill="none" strokeLinecap="round" />
  </svg>
);

const cup = (drink: ReactNode, size: number, place: CSSProperties): ReactNode => <div className="dm-cup" style={{ width: size, height: size, ...place }}>{drink}</div>;

/** Lo que cada quien tiene al lado, en las esquinas de la mesa. */
export function Cups({ size }: { size: number }) {
  const edge = size * 0.1;
  return (
    <>
      {cup(COCONUT, size, { left: edge, top: edge })}
      {cup(COFFEE, size * 0.82, { right: edge * 1.6, top: edge * 1.6 })}
      {cup(BOBA, size, { right: edge, bottom: edge })}
    </>
  );
}
