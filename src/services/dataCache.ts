// Caché SWR en memoria con deduplicación de promesas e invalidación selectiva

type Listener = () => void;

interface CacheEntry<T> {
  data: T | undefined;
  updatedAt: number;
  error: Error | null;
}

class DataCacheService {
  private store = new Map<string, CacheEntry<unknown>>();
  private inflight = new Map<string, Promise<unknown>>();
  private listeners = new Map<string, Set<Listener>>();
  private globalListeners = new Set<Listener>();

  get<T>(key: string): CacheEntry<T> | undefined {
    return this.store.get(key) as CacheEntry<T> | undefined;
  }

  set<T>(key: string, data: T): void {
    this.store.set(key, {
      data,
      updatedAt: Date.now(),
      error: null,
    });
    this.notify(key);
  }

  setError(key: string, error: Error): void {
    const existing = this.store.get(key);
    this.store.set(key, {
      data: existing?.data,
      updatedAt: existing?.updatedAt ?? 0,
      error,
    });
    this.notify(key);
  }

  async fetchDedup<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
    const existingPromise = this.inflight.get(key) as Promise<T> | undefined;
    if (existingPromise) {
      return existingPromise;
    }

    const promise = fetcher()
      .then((result) => {
        this.set(key, result);
        return result;
      })
      .catch((err: unknown) => {
        const error = err instanceof Error ? err : new Error(String(err));
        this.setError(key, error);
        throw error;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }

  invalidate(keyOrPrefix: string): void {
    const keysToNotify: string[] = [];
    for (const k of this.store.keys()) {
      if (k === keyOrPrefix || k.startsWith(`${keyOrPrefix}:`)) {
        const entry = this.store.get(k);
        if (entry) {
          // Mantener datos anteriores en pantalla (SWR) marcando updatedAt=0 para revalidación
          this.store.set(k, { ...entry, updatedAt: 0 });
        }
        keysToNotify.push(k);
      }
    }
    for (const k of this.listeners.keys()) {
      if ((k === keyOrPrefix || k.startsWith(`${keyOrPrefix}:`)) && !keysToNotify.includes(k)) {
        keysToNotify.push(k);
      }
    }
    for (const k of keysToNotify) {
      this.notify(k);
    }
  }

  invalidateAll(): void {
    for (const [k, entry] of this.store.entries()) {
      this.store.set(k, { ...entry, updatedAt: 0 });
    }
    for (const k of this.listeners.keys()) {
      this.notify(k);
    }
    for (const fn of this.globalListeners) {
      fn();
    }
  }

  subscribe(key: string, listener: Listener): () => void {
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(listener);
    return () => {
      set?.delete(listener);
      if (set && set.size === 0) {
        this.listeners.delete(key);
      }
    };
  }

  subscribeGlobal(listener: Listener): () => void {
    this.globalListeners.add(listener);
    return () => {
      this.globalListeners.delete(listener);
    };
  }

  private notify(key: string): void {
    const set = this.listeners.get(key);
    if (set) {
      for (const fn of set) {
        fn();
      }
    }
    for (const fn of this.globalListeners) {
      fn();
    }
  }
}

export const dataCache = new DataCacheService();

export const CACHE_KEYS = {
  ganaderiaView: (id: string) => `ganaderia:${id}:view`,
  ganaderiaCounts: () => 'ganaderia:counts',
  pendingOps: () => 'sync:pendingOps',
} as const;
