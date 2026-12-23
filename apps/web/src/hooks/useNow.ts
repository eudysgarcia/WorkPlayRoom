import { useEffect, useState } from 'react';

/** Hora actual, renovada cada `interval` ms mientras `active`. */
export function useNow(interval = 250, active = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const update = (): void => setNow(Date.now());
    const first = setTimeout(update, 0);
    const timer = setInterval(update, interval);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [interval, active]);
  return now;
}
