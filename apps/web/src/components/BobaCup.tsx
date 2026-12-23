import { useId } from 'react';

interface BobaCupProps {
  value: number;
  total: number;
  color?: string;
  height?: number;
}

const PER_ROW = 3;

/** Progreso como vaso de boba: una perla por palabra y el nivel de té sube con ellas. */
export function BobaCup({ value, total, color = '#ffc53d', height = 64 }: BobaCupProps) {
  const clip = useId();
  const ratio = total === 0 ? 0 : Math.min(1, value / total);
  const rows = Math.max(1, Math.ceil(total / PER_ROW));
  const radius = Math.min(3.8, 36 / rows / 1.75);
  const top = 56 - ratio * 36;
  return (
    <svg viewBox="0 0 48 64" height={height} width={(height * 48) / 64} role="img" aria-label={`${value} de ${total} palabras`} className="shrink-0">
      <defs>
        <clipPath id={clip}><path d="M7 16h34l-3.500 41a5 5 0 0 1-5 4.500h-17a5 5 0 0 1-5-4.500Z" /></clipPath>
      </defs>
      <path d="M29 14 33 2" stroke="var(--coral)" strokeWidth="4.500" strokeLinecap="round" />
      <g clipPath={`url(#${clip})`}>
        <rect width="48" height="64" fill="var(--sunken)" />
        <rect x="0" width="48" height="64" y={ratio === 0 ? 64 : top} fill={color} style={{ transition: 'y .45s ease-out' }} />
        {Array.from({ length: value }, (_, i) => {
          const row = Math.floor(i / PER_ROW);
          const shift = row % 2 === 0 ? 0 : radius;
          return (
            <circle
              key={i}
              className="animate-pop origin-center [transform-box:fill-box]"
              cx={24 - (PER_ROW - 0.5) * radius + (i % PER_ROW) * radius * 2 + shift}
              cy={60 - radius - row * radius * 1.75}
              r={radius * 0.94}
              fill="#2e1f47"
            />
          );
        })}
      </g>
      <path d="M7 16h34l-3.500 41a5 5 0 0 1-5 4.500h-17a5 5 0 0 1-5-4.500Z" fill="none" stroke="var(--line)" strokeWidth="1.500" />
      <rect x="3.500" y="11.500" width="41" height="6.500" rx="3.250" fill="var(--taro)" />
    </svg>
  );
}
