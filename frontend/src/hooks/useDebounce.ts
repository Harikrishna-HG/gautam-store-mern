import { useEffect, useState } from 'react';

/** Delays a rapidly changing value, e.g. a search box, to limit requests. */
export const useDebounce = <T>(value: T, delayMs = 350): T => {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
};
