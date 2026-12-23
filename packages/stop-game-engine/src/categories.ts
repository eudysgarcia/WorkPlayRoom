import { LISTS } from './lists';

export type StopCategoryId = keyof typeof LISTS;

export const STOP_CATEGORIES: readonly { id: StopCategoryId; label: string }[] = [
  { id: 'nombre', label: 'Nombre' },
  { id: 'apellido', label: 'Apellido' },
  { id: 'lugar', label: 'País o ciudad' },
  { id: 'animal', label: 'Animal' },
  { id: 'comida', label: 'Fruta o comida' },
  { id: 'color', label: 'Color' },
  { id: 'objeto', label: 'Objeto' },
  { id: 'profesion', label: 'Profesión' },
  { id: 'marca', label: 'Marca' },
  { id: 'pelicula', label: 'Película o serie' },
];

export const DEFAULT_CATEGORIES: readonly StopCategoryId[] = ['nombre', 'lugar', 'animal', 'comida', 'objeto', 'profesion'];
export const MIN_CATEGORIES = 3;
export const MAX_CATEGORIES = 10;
export const CATEGORY_MAX = 24;
export const ANSWER_MAX = 40;

/** Una categoría inventada por la sala es su propio texto. */
export const isKnownCategory = (category: string): category is StopCategoryId => Object.hasOwn(LISTS, category);
export const categoryLabel = (category: string): string => STOP_CATEGORIES.find((c) => c.id === category)?.label ?? category;
