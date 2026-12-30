import { memo } from 'react';
import type { TableTheme } from '../../stores/domino';

const SKY: Readonly<Record<TableTheme, readonly [string, string, string]>> = {
  colmado: ['#3b2a63', '#d8566a', '#ffc06b'],
  playa: ['#2f9bd6', '#8fd8ea', '#fdf0cf'],
  noche: ['#0a0a24', '#241a4d', '#5a3576'],
};

function Palm({ x, y, scale, flip = false, color }: { x: number; y: number; scale: number; flip?: boolean; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -scale : scale} ${scale})`} fill={color}>
      <path d="M-9 0C-4-110 4-200 34-300l12 5C22-200 14-110 12 0Z" />
      <g transform="translate(40 -298)">
        {[-172, -138, -100, -62, -28, 8, 40].map((angle) => (
          <path key={angle} transform={`rotate(${angle})`} d="M0 0C40-34 104-34 158 14 146 8 136 8 128 14 120 4 110 2 102 10 94-1 84-2 76 7 68-3 58-3 50 6 40-2 28-1 0 0Z" />
        ))}
        <circle cx="-6" cy="10" r="10" /><circle cx="10" cy="12" r="10" />
      </g>
    </g>
  );
}

function Bulbs({ y, lit }: { y: number; lit: string }) {
  return (
    <g>
      <path d={`M-20 ${y}Q300 ${y + 120} 610 ${y + 10}T1220 ${y - 10}`} fill="none" stroke="#1b1226" strokeWidth="3" />
      {Array.from({ length: 19 }, (_, i) => {
        const t = i / 18;
        const x = -20 + t * 1240;
        // Sobre las dos curvas del cable.
        const k = t < 0.508 ? t / 0.508 : (t - 0.508) / 0.492;
        const drop = t < 0.508 ? 2 * k * (1 - k) * 120 + k * k * 10 : 10 - 200 * k * (1 - k) * 0.5 - 20 * k * k;
        return <g key={i} className="dm-bulb" style={{ animationDelay: `${(i * 37) % 11 * -0.4}s` }}><circle cx={x} cy={y + drop + 12} r="22" fill={lit} opacity="0.22" /><circle cx={x} cy={y + drop + 12} r="7" fill={lit} /></g>;
      })}
    </g>
  );
}

/** El colmado de la esquina: techo de zinc, letrero, luz por dentro y sillas plásticas. */
function Colmado({ night }: { night: boolean }) {
  return (
    <g>
      <rect x="720" y="250" width="420" height="260" fill={night ? '#173a4a' : '#2a8c8c'} />
      <rect x="720" y="250" width="420" height="260" fill="#000" opacity="0.12" />
      <path d="M690 262 740 190H1130l44 72Z" fill={night ? '#4a5266' : '#a9b3bd'} />
      {Array.from({ length: 22 }, (_, i) => <path key={i} d={`M${747 + i * 17.6} 192 ${700 + i * 22} 260`} stroke="#000" strokeOpacity="0.2" strokeWidth="3" />)}
      <rect x="790" y="276" width="270" height="50" rx="7" fill="#f7d046" />
      <text x="925" y="313" textAnchor="middle" fontFamily="'Baloo 2 Variable', sans-serif" fontWeight="800" fontSize="36" letterSpacing="3" fill="#b3262e">COLMADO</text>
      <rect x="760" y="346" width="200" height="106" fill="#ffd98a" />
      {[0, 1].map((row) => Array.from({ length: 9 }, (_, i) => <rect key={`${row}${i}`} x={768 + i * 21} y={356 + row * 46} width="13" height="34" rx="4" fill={['#c8372d', '#2c7a4b', '#e58a1f', '#345fa8'][(i + row) % 4]} />))}
      <path d="M760 396H960M760 442H960" stroke="#7a4a21" strokeWidth="6" />
      <rect x="748" y="450" width="224" height="14" fill="#8b5a2b" />
      <rect x="1000" y="346" width="86" height="164" fill={night ? '#ffb85c' : '#7c3f1d'} />
      <path d="M1000 346h86v164" fill="none" stroke="#5b2c12" strokeWidth="6" />
      <ellipse cx="860" cy="520" rx="260" ry="30" fill="#ffcf70" opacity={night ? 0.35 : 0.18} />
    </g>
  );
}

/** Lo que rodea la mesa. Dibujado, sin imágenes que descargar. */
export const Backdrop = memo(function Backdrop({ theme }: { theme: TableTheme }) {
  const [top, middle, low] = SKY[theme];
  const isBeach = theme === 'playa';
  const night = theme === 'noche';
  const dark = isBeach ? '#1d5b3c' : night ? '#0a0818' : '#2a1533';
  const floor = isBeach ? ['#f6dfa8', '#d9b271'] : night ? ['#3a2a52', '#171029'] : ['#b5613f', '#5d2a2a'];
  return (
    <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden>
      <defs>
        <linearGradient id="dm-sky" x2="0" y2="1"><stop stopColor={top} /><stop offset="0.6" stopColor={middle} /><stop offset="1" stopColor={low} /></linearGradient>
        <linearGradient id="dm-floor" x2="0" y2="1"><stop stopColor={floor[0]} /><stop offset="1" stopColor={floor[1]} /></linearGradient>
        <radialGradient id="dm-sun"><stop stopColor="#fff6d8" /><stop offset="0.28" stopColor={night ? '#dcd6ff' : '#ffe39b'} /><stop offset="0.3" stopColor={night ? '#b9a8ff' : '#ffd27a'} stopOpacity="0.45" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
        <radialGradient id="dm-vignette" cy="0.45" r="0.75"><stop offset="0.45" stopOpacity="0" /><stop offset="1" stopOpacity="0.55" /></radialGradient>
      </defs>
      <rect width="1200" height="520" fill="url(#dm-sky)" />
      <circle cx={isBeach ? 880 : 380} cy={night ? 130 : isBeach ? 130 : 380} r={night ? 130 : 210} fill="url(#dm-sun)" />
      {night && Array.from({ length: 60 }, (_, i) => <circle key={i} cx={(i * 197) % 1200} cy={(i * 83) % 330} r={i % 5 === 0 ? 2.4 : 1.3} fill="#fff" opacity={0.35 + (i % 4) * 0.18} />)}
      {!night && [[150, 120, 1], [560, 90, 1.3], [1010, 210, 0.9]].map(([x = 0, y = 0, s = 1]) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`} fill="#fff" opacity={isBeach ? 0.85 : 0.28}><ellipse rx="86" ry="17" /><ellipse cx="-18" cy="-13" rx="38" ry="19" /><ellipse cx="26" cy="-9" rx="32" ry="15" /></g>)}
      {isBeach ? (
        <g>
          <rect y="400" width="1200" height="130" fill="#1c9fb8" />
          <rect y="400" width="1200" height="40" fill="#137f9e" />
          {[430, 456, 486].map((y, i) => <path key={y} d={`M${-40 + i * 30} ${y}q50-9 100 0t100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0 100 0`} fill="none" stroke="#d8f6f7" strokeOpacity="0.55" strokeWidth="3" />)}
          <path d="M610 400l0-74 52 62h-46M604 334v66h-34Z" fill="#fff" /><path d="M560 400h112l-16 20h-80Z" fill="#c8372d" />
        </g>
      ) : (
        <g>
          <path d="M0 520V360l70-22 60 30 90-46 80 40 84-24 96 48 90-20 150 34v120Z" fill={dark} opacity="0.55" />
          <Colmado night={night} />
        </g>
      )}
      <rect y="505" width="1200" height="295" fill="url(#dm-floor)" />
      {isBeach
        ? <path d="M0 505q150 26 300 8t300 6 300-8 300 4v14q-150 12-300 0t-300 8-300-4-300 2Z" fill="#fff" opacity="0.65" />
        : (
          <g stroke="#000" strokeOpacity="0.22" strokeWidth="3">
            {Array.from({ length: 25 }, (_, i) => <path key={i} d={`M${600 + (i - 12) * 62} 505 ${600 + (i - 12) * 230} 800`} />)}
            {[522, 546, 582, 636, 712].map((y) => <path key={y} d={`M0 ${y}H1200`} />)}
          </g>
        )}
      <Palm x={90} y={560} scale={1.35} color={dark} />
      <Palm x={250} y={530} scale={0.9} flip color={dark} />
      {isBeach && <Palm x={1110} y={560} scale={1.3} flip color={dark} />}
      {!isBeach && <Bulbs y={48} lit="#ffd877" />}
      <rect width="1200" height="800" fill="url(#dm-vignette)" />
    </svg>
  );
});
