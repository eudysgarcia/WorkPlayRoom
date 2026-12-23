import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const MAX_DRAFTS = 6;
export type Cells = Readonly<Record<number, string>>;
export const NO_CELLS: Cells = {};

/** Escribe o borra (`null`) una casilla. */
export function withCell(cells: Cells, cell: number, letter: string | null): Cells {
  return letter ? { ...cells, [cell]: letter } : Object.fromEntries(Object.entries(cells).filter(([c]) => Number(c) !== cell));
}

interface DraftsState {
  items: { id: string; cells: Cells }[];
  save: (id: string, cells: Cells) => void;
}

/** Lo escrito y aún sin confirmar en salas y retos diarios: sobrevive a una recarga, solo en este navegador. */
export const useDrafts = create<DraftsState>()(
  persist(
    (set) => ({
      items: [],
      save: (id, cells) => set(({ items }) => ({ items: [{ id, cells }, ...items.filter((d) => d.id !== id)].slice(0, MAX_DRAFTS) })),
    }),
    { name: 'workplayroom:borradores', version: 1 },
  ),
);

export const useDraft = (id: string): Cells => useDrafts((s) => s.items.find((d) => d.id === id)?.cells) ?? NO_CELLS;
