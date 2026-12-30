import { useSyncExternalStore } from 'react';

const query = matchMedia('(min-width: 768px)');
const subscribe = (onChange: () => void): (() => void) => {
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

/** Pantalla de tableta en horizontal o mayor. */
export const useWide = (): boolean => useSyncExternalStore(subscribe, () => query.matches);
