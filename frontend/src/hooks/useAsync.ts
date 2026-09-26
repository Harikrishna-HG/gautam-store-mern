import { useCallback, useEffect, useRef, useState } from 'react';

interface AsyncState<T> {
  data: T | null;
  error: unknown;
  isLoading: boolean;
  /** Lets a component re-run the fetch, e.g. after a mutation. */
  reload: () => void;
  setData: (value: T) => void;
}

export interface AsyncOptions {
  /** When false the loader never runs, which avoids firing a request that the
   *  server would reject anyway (an admin page opened by a signed-out visitor). */
  enabled?: boolean;
}

/**
 * Runs an async loader and keeps only the latest result.
 *
 * The AbortController matters here: a shopper typing in the search box fires
 * several requests, and without cancellation a slow early response can land
 * after a fast later one and overwrite the newer results.
 */
export const useAsync = <T>(
  loader: (signal: AbortSignal) => Promise<T>,
  deps: unknown[],
  { enabled = true }: AsyncOptions = {},
): AsyncState<T> => {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [isLoading, setIsLoading] = useState(enabled);
  const [nonce, setNonce] = useState(0);

  // Keeps the latest loader without making it a dependency of the effect.
  const loaderRef = useRef(loader);
  loaderRef.current = loader;

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    setIsLoading(true);
    setError(null);

    loaderRef
      .current(controller.signal)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((caught: unknown) => {
        // An abort is an expected outcome, not something to surface.
        if (active && !(caught instanceof DOMException && caught.name === 'AbortError')) {
          setError(caught);
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, enabled]);

  const reload = useCallback(() => setNonce((value) => value + 1), []);

  return { data, error, isLoading, reload, setData };
};
