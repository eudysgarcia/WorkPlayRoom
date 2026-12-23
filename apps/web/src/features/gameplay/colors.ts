const WORD_COLORS = ['var(--mango)', 'var(--matcha)', 'var(--coral)', 'var(--pea)', '#c79bff', '#ffa85c', '#6fd6cf', '#f29ad6'] as const;

/** Color estable por palabra, según su posición en la lista. */
export function wordColor(index: number): string {
  return WORD_COLORS[index % WORD_COLORS.length] ?? 'var(--mango)';
}
