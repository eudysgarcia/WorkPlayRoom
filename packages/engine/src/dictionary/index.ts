import { normalizeWord } from '../normalize';
import { WORDS } from './words-es';

export const CATEGORIES = [
  { id: 'animales', label: 'Animales' },
  { id: 'comida', label: 'Comida' },
  { id: 'deportes', label: 'Deportes' },
  { id: 'paises', label: 'Países' },
  { id: 'ciudades', label: 'Ciudades' },
  { id: 'tecnologia', label: 'Tecnología' },
  { id: 'profesiones', label: 'Profesiones' },
  { id: 'naturaleza', label: 'Naturaleza' },
  { id: 'entretenimiento', label: 'Entretenimiento' },
  { id: 'cultura', label: 'Cultura general' },
  { id: 'variadas', label: 'Palabras variadas' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];
export type WordLevel = 'facil' | 'media' | 'dificil';

export interface DictionaryEntry {
  readonly display: string;
  readonly letters: string;
  readonly category: CategoryId;
  readonly length: number;
  readonly level: WordLevel;
  readonly available: boolean;
}

/** Palabras retiradas del juego sin borrarlas del diccionario (formas normalizadas). */
const DISABLED: ReadonlySet<string> = new Set<string>();

export const DICTIONARY: readonly DictionaryEntry[] = CATEGORIES.flatMap(({ id }) =>
  (['facil', 'media', 'dificil'] as const).flatMap((level) =>
    WORDS[id][level]
      .trim()
      .split(/\s+/)
      .map((text) => {
        const letters = normalizeWord(text);
        return {
          display: text.normalize('NFC').toLocaleUpperCase('es'),
          letters,
          category: id,
          length: letters.length,
          level,
          available: !DISABLED.has(letters),
        };
      }),
  ),
);
