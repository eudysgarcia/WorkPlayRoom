import type { CSSProperties } from 'react';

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

type Faces = readonly [number, number];

/** Puntos hundidos, ranura y clavo de latón, en medias fichas. */
function Marks({ faces, vertical }: { faces: Faces; vertical: boolean }) {
  const [cx, cy] = vertical ? [0.5, 1] : [1, 0.5];
  return (
    <>
      <path d={vertical ? 'M0.14 1H0.86' : 'M1 0.14V0.86'} stroke="#8d7f68" strokeWidth="0.05" strokeLinecap="round" />
      <path d={vertical ? 'M0.14 1.035H0.86' : 'M1.035 0.14V0.86'} stroke="#fff" strokeWidth="0.02" strokeLinecap="round" />
      {faces.flatMap((n, i) => (DOTS[n] ?? []).map(([a, b]) => {
        // Acostada, los puntos giran con la ficha.
        const [x, y] = vertical ? [a, b + i] : [b + i, a];
        return (
          <g key={`${i}-${a}-${b}`}>
            <circle cx={x} cy={y + 0.018} r="0.105" fill="#fff" />
            <circle cx={x} cy={y} r="0.1" fill="#1c1526" />
            <circle cx={x} cy={y + 0.03} r="0.062" fill="#3d324d" />
          </g>
        );
      }))}
      <circle cx={cx} cy={cy} r="0.075" fill="#8a5a0c" />
      <circle cx={cx} cy={cy} r="0.058" fill="#e2ab38" />
      <circle cx={cx - 0.018} cy={cy - 0.018} r="0.02" fill="#fff3cf" />
    </>
  );
}

/** Ficha dentro de un dibujo, en medias fichas: 1×2 de pie, 2×1 acostada. */
export function TileShape({ faces, vertical = true }: { faces: Faces; vertical?: boolean }) {
  const [w, h] = vertical ? [1, 2] : [2, 1];
  return (
    <>
      <rect x="0.06" y="0.16" width={w - 0.04} height={h - 0.04} rx="0.17" fill="#000" opacity="0.3" />
      <rect x="0.02" y="0.09" width={w - 0.04} height={h - 0.04} rx="0.17" fill="#c9b892" />
      <rect x="0.02" y="0.02" width={w - 0.04} height={h - 0.04} rx="0.17" fill="#fffaf0" />
      <Marks faces={faces} vertical={vertical} />
    </>
  );
}

/** Ficha con volumen sobre la mesa: cara de arriba, canto y sombra. Mide `--u` por media ficha. */
export function TableTile({ faces, vertical, isLast }: { faces: Faces; vertical: boolean; isLast: boolean }) {
  return (
    <>
      <span className="dm-tile-shadow" />
      {[0, 1, 2, 3].map((layer) => <span key={layer} className="dm-tile-edge" style={{ '--z': layer } as CSSProperties} />)}
      <span className={`dm-tile-top ${isLast ? 'dm-tile-last' : ''}`}>
        <svg viewBox={vertical ? '0 0 1 2' : '0 0 2 1'} aria-hidden><Marks faces={faces} vertical={vertical} /></svg>
      </span>
    </>
  );
}

/** Ficha de pie, como en la mano. */
export function HandTile({ faces, className = '', style }: { faces: Faces; className?: string; style?: CSSProperties }) {
  return <span className={`dm-hand-tile ${className}`} style={style}><svg viewBox="0 0 1 2" aria-hidden><Marks faces={faces} vertical /></svg></span>;
}
