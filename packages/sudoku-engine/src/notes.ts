import { PEERS } from './constants';

/** Candidatos apuntados por el jugador. No cuentan como cifras, errores ni avance. */
export type Notes = Readonly<Record<number, readonly number[]>>;
export const NO_NOTES: Notes = {};

export function toggleNote(notes: Notes, cell: number, digit: number): Notes {
  const now = notes[cell] ?? [];
  return { ...notes, [cell]: now.includes(digit) ? now.filter((d) => d !== digit) : [...now, digit].sort((a, b) => a - b) };
}

export function clearNotes(notes: Notes, cell: number): Notes {
  return Object.fromEntries(Object.entries(notes).filter(([c]) => Number(c) !== cell));
}

/** Al colocar una cifra, deja de ser candidata en su fila, columna y bloque. */
export function pruneNotes(notes: Notes, cell: number, digit: number): Notes {
  const peers = new Set(PEERS[cell]);
  return Object.fromEntries(
    Object.entries(clearNotes(notes, cell)).map(([c, marks]) => [c, peers.has(Number(c)) ? marks.filter((d) => d !== digit) : marks]),
  );
}
