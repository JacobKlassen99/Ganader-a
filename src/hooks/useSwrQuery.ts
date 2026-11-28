// Hook genérico SWR combinado con caché en memoria + IndexedDB
// Diferencia explícitamente datos aún no cargados (isLoading) de datos vacíos.

import { useEffect, useRef, useState } from 'react';
import { dataCache } from '../services/dataCache';

export interface SwrQueryResult<T> {
  data: T | undefined;
  isLoading: boolean;
  isValidating: boolean;
  error: Error | null;
  mutate: () => Promise<void>;
}

export function useSwrQuery<T>(
  key: string | null,
  fetcher: () => Promise<T>
): SwrQueryResult<T> {
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const [snapshot, setSnapshot] = useState<{
    data: T | undefined;
    error: Error | null;
    isValidating: boolean;
  }>(() => {
    const entry = key ? dataCache.get<T>(key) : undefined;
    return {
      data: entry?.data,
      error: entry?.error ?? null,
      isValidating: !entry,
    };
  });

  useEffect(() => {
    if (!key) return;
    let active = true;

    const revalidate = async () => {
      const current = dataCache.get<T>(key);
      if (active) {
        setSnapshot({
          data: current?.data,
          error: current?.error ?? null,
          isValidating: true,
        });
      }
      try {
        const result = await dataCache.fetchDedup(key, () => fetcherRef.current());
        if (active) {
          setSnapshot({ data: result, error: null, isValidating: false });
        }
      } catch (err) {
        if (active) {
          setSnapshot((prev) => ({
            data: prev.data,
            error: err instanceof Error ? err : new Error(String(err)),
            isValidating: false,
          }));
        }
      }
    };

    const entry = dataCache.get<T>(key);
    if (!entry || entry.updatedAt === 0) {
      void revalidate();
    } else {
      setSnapshot({
        data: entry.data,
        error: entry.error ?? null,
        isValidating: false,
      });
    }

    const unsubscribe = dataCache.subscribe(key, () => {
      const next = dataCache.get<T>(key);
      if (!active) return;
      if (!next || next.updatedAt === 0) {
        void revalidate();
      } else {
        setSnapshot({
          data: next.data,
          error: next.error ?? null,
          isValidating: false,
        });
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [key]);

  const mutate = async () => {
    if (!key) return;
    setSnapshot((prev) => ({ ...prev, isValidating: true }));
    try {
      const result = await dataCache.fetchDedup(key, () => fetcherRef.current());
      setSnapshot({ data: result, error: null, isValidating: false });
    } catch (err) {
      setSnapshot((prev) => ({
        data: prev.data,
        error: err instanceof Error ? err : new Error(String(err)),
        isValidating: false,
      }));
    }
  };

  return {
    data: snapshot.data,
    isLoading: snapshot.data === undefined && snapshot.isValidating,
    isValidating: snapshot.isValidating,
    error: snapshot.error,
    mutate,
  };
}
