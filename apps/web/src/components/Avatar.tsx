import type { ReactNode } from 'react';

type Face = 'smile' | 'wink' | 'wow' | 'cool' | 'sleepy' | 'tongue';
type Topping = 'straw' | 'leaf' | 'bow' | 'cherry' | 'cap' | 'star';

interface AvatarStyle {
  name: string;
  backdrop: string;
  drink: string;
  accent: string;
  face: Face;
  topping: Topping;
}

/** El índice se guarda en perfiles y en el servidor: añade al final, no reordenes. */
export const AVATARS: readonly AvatarStyle[] = [
  { name: 'Taro', backdrop: '#ffd97d', drink: '#a985e8', accent: '#ff7e70', face: 'smile', topping: 'straw' },
  { name: 'Matcha', backdrop: '#ffc9c2', drink: '#7fd39f', accent: '#2f9e63', face: 'wink', topping: 'leaf' },
  { name: 'Mango', backdrop: '#a9d0ff', drink: '#ffc53d', accent: '#ff7e70', face: 'tongue', topping: 'bow' },
  { name: 'Fresa', backdrop: '#c9f0d6', drink: '#ff9d92', accent: '#d9304f', face: 'wow', topping: 'cherry' },
  { name: 'Flor azul', backdrop: '#ffe4a3', drink: '#7db6ff', accent: '#3b57c4', face: 'cool', topping: 'cap' },
  { name: 'Leche', backdrop: '#cdb6f5', drink: '#f7ead8', accent: '#ffc53d', face: 'sleepy', topping: 'star' },
  { name: 'Té negro', backdrop: '#ffd97d', drink: '#c58a5c', accent: '#5cc98a', face: 'cool', topping: 'leaf' },
  { name: 'Uva', backdrop: '#c9f0d6', drink: '#8a5fe0', accent: '#ffc53d', face: 'wow', topping: 'bow' },
  { name: 'Durazno', backdrop: '#cdb6f5', drink: '#ffb48a', accent: '#5cc98a', face: 'smile', topping: 'cherry' },
  { name: 'Menta', backdrop: '#ffc9c2', drink: '#8fe3d3', accent: '#7b4fd0', face: 'tongue', topping: 'cap' },
  { name: 'Limón', backdrop: '#a9d0ff', drink: '#e4e667', accent: '#d9304f', face: 'wink', topping: 'straw' },
  { name: 'Mora', backdrop: '#ffe4a3', drink: '#d680c9', accent: '#3b57c4', face: 'sleepy', topping: 'star' },
];

const INK = '#2e1f47';
const line = { stroke: INK, strokeWidth: 2.4, strokeLinecap: 'round', fill: 'none' } as const;

const FACES: Readonly<Record<Face, ReactNode>> = {
  smile: (<><circle cx="26" cy="35" r="2.400" fill={INK} /><circle cx="38" cy="35" r="2.400" fill={INK} /><path d="M28 40q4 4 8 0" {...line} /></>),
  wink: (<><circle cx="26" cy="35" r="2.400" fill={INK} /><path d="M35 35.500q3-2.500 6 0M28 40q4 4 8 0" {...line} /></>),
  wow: (<><circle cx="26" cy="34" r="2.400" fill={INK} /><circle cx="38" cy="34" r="2.400" fill={INK} /><ellipse cx="32" cy="41" rx="2.600" ry="3.200" fill={INK} /></>),
  cool: (<><path d="M20 32h24v2a5 5 0 0 1-10 1h-4a5 5 0 0 1-10-1Z" fill={INK} /><path d="M29 42q4 2 6-1" {...line} /></>),
  sleepy: (<><path d="M23 35q3 2.500 6 0M35 35q3 2.500 6 0M30 41h4" {...line} /></>),
  tongue: (<><circle cx="26" cy="35" r="2.400" fill={INK} /><circle cx="38" cy="35" r="2.400" fill={INK} /><path d="M31 41h6v2.500a3 3 0 0 1-6 0Z" fill="#f0506a" /><path d="M27 40.500h11" {...line} /></>),
};

function toppingShape(topping: Topping, accent: string): ReactNode {
  switch (topping) {
    case 'straw': return <path d="M37 20 41 5" stroke={accent} strokeWidth="5" strokeLinecap="round" />;
    case 'leaf': return <path d="M32 19C31 9 38 5 46 6c0 8-5 13-14 13ZM32 19C32 12 27 9 20 10c0 6 5 9 12 9Z" fill={accent} />;
    case 'bow': return <><path d="m32 14-11-6v12Zm0 0 11-6v12Z" fill={accent} /><circle cx="32" cy="14" r="3.500" fill={INK} /></>;
    case 'cherry': return <><path d="M32 12q1-6 7-8" {...line} /><circle cx="32" cy="14" r="6" fill={accent} /><circle cx="30" cy="12" r="1.500" fill="#fff" /></>;
    case 'cap': return <path d="M20 19a12 12 0 0 1 24 0h8a2 2 0 0 1 0 1H20Z" fill={accent} />;
    case 'star': return <path d="m32 3 3 6.500 7 .8-5.200 4.700 1.500 7L32 18.500 25.700 22l1.500-7L22 10.300l7-.8Z" fill={accent} />;
  }
}

interface AvatarProps {
  index: number;
  size?: number;
  dimmed?: boolean;
  className?: string;
}

export function Avatar({ index, size = 48, dimmed = false, className = '' }: AvatarProps) {
  const style = AVATARS[index] ?? AVATARS[0];
  if (!style) return null;
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      className={`shrink-0 transition-[filter,opacity] ${dimmed ? 'opacity-45 grayscale' : ''} ${className}`}
    >
      <circle cx="32" cy="32" r="32" fill={style.backdrop} />
      {toppingShape(style.topping, style.accent)}
      <path d="M17 23h30l-3.500 30a5 5 0 0 1-5 4.500h-13a5 5 0 0 1-5-4.500Z" fill={style.drink} />
      <g fill={INK}><circle cx="25.500" cy="53" r="3" /><circle cx="32" cy="53.500" r="3" /><circle cx="38.500" cy="53" r="3" /><circle cx="28.800" cy="48" r="3" /><circle cx="35.200" cy="48" r="3" /></g>
      <rect x="13" y="18.500" width="38" height="7" rx="3.500" fill="#fff" />
      {FACES[style.face]}
    </svg>
  );
}
