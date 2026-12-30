/** Puntos de cada número, en una cara de 1×1. */
const DOTS: readonly (readonly (readonly [number, number])[])[] = [
  [],
  [[0.5, 0.5]],
  [[0.27, 0.27], [0.73, 0.73]],
  [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  [[0.27, 0.22], [0.73, 0.22], [0.27, 0.5], [0.73, 0.5], [0.27, 0.78], [0.73, 0.78]],
];

interface TileShapeProps {
  faces: readonly [number, number];
  vertical?: boolean;
  /** Recién puesta. */
  fresh?: boolean;
}

/** Ficha en medias fichas: 1×2 de pie, 2×1 acostada. */
export function TileShape({ faces, vertical = true, fresh = false }: TileShapeProps) {
  const [w, h] = vertical ? [1, 2] : [2, 1];
  return (
    <>
      <rect x="0.03" y="0.07" width={w - 0.06} height={h - 0.06} rx="0.17" fill="#0d2f1f" opacity="0.45" />
      <rect x="0.03" y="0.03" width={w - 0.06} height={h - 0.06} rx="0.17" fill="#fffaf0" stroke={fresh ? 'var(--mango)' : '#d9cdb8'} strokeWidth={fresh ? 0.1 : 0.03} />
      <path d={vertical ? 'M0.18 1H0.82' : 'M1 0.18V0.82'} stroke="#b9aa90" strokeWidth="0.045" strokeLinecap="round" />
      {faces.flatMap((n, i) => (DOTS[n] ?? []).map(([a, b]) => {
        // Acostada, los puntos giran con la ficha.
        const [x, y] = vertical ? [a, b + i] : [b + i, a];
        return <circle key={`${i}-${a}-${b}`} cx={x} cy={y} r="0.095" fill="#2e1f47" />;
      }))}
      {vertical ? <circle cx="0.5" cy="1" r="0.05" fill="#d99a10" /> : <circle cx="1" cy="0.5" r="0.05" fill="#d99a10" />}
    </>
  );
}

export function HandTile({ faces, className = '' }: { faces: readonly [number, number]; className?: string }) {
  return <svg viewBox="0 0 1 2.04" className={className} aria-hidden><TileShape faces={faces} /></svg>;
}
