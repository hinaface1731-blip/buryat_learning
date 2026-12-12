import { create } from 'zustand';
import type { StateStorage } from 'zustand/middleware';

type StoreName = 'progress' | 'sessions';
type Phase = 'loading' | 'ready' | 'error';
type Health = { phases: Record<StoreName, Phase>; writeErrors: Record<StoreName, boolean> };
export const useStorageHealth = create<Health>(() => ({
  phases: { progress: 'loading', sessions: 'loading' },
  writeErrors: { progress: false, sessions: false },
}));

export function hydrationHandler<T>(name: StoreName) {
  return () => {
    useStorageHealth.setState((s) => ({ phases: { ...s.phases, [name]: 'loading' } }));
    return (_state: T | undefined, error?: unknown) => {
      useStorageHealth.setState((s) => ({ phases: { ...s.phases, [name]: error ? 'error' : 'ready' } }));
    };
  };
}

/** Serialize writes so an older save cannot finish after a newer one. Keep failures visible,
 * but don't reject fire-and-forget writes from Zustand. Reads still reject for recovery UI. */
export function reliableStorage(storage: StateStorage, name: StoreName): StateStorage {
  let pending = Promise.resolve();
  const write = (action: () => unknown) => {
    pending = pending.then(async () => {
      try {
        await action();
        useStorageHealth.setState((s) => ({ writeErrors: { ...s.writeErrors, [name]: false } }));
      } catch {
        useStorageHealth.setState((s) => ({ writeErrors: { ...s.writeErrors, [name]: true } }));
      }
    });
    return pending;
  };
  return {
    getItem: (key) => storage.getItem(key),
    setItem: (key, value) => write(() => storage.setItem(key, value)),
    removeItem: (key) => write(() => storage.removeItem(key)),
  };
}
