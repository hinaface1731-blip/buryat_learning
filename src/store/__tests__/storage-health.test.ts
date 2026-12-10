import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist } from 'zustand/middleware';
import { hydrationHandler, reliableStorage, useStorageHealth } from '../storage-health';

beforeEach(() => useStorageHealth.setState({ phases: { progress: 'loading', sessions: 'loading' }, writeErrors: { progress: false, sessions: false } }));

it('surfaces failed reads and can hydrate again without deleting the save', async () => {
  const getItem = jest.fn().mockRejectedValueOnce(new Error('denied')).mockResolvedValue(JSON.stringify({ state: { value: 42 }, version: 0 }));
  const storage = { getItem, setItem: jest.fn(), removeItem: jest.fn() };
  const store = createStore(persist(() => ({ value: 0 }), {
    name: 'test', skipHydration: true, storage: createJSONStorage(() => reliableStorage(storage, 'progress')),
    onRehydrateStorage: hydrationHandler<{ value: number }>('progress'),
  }));
  await store.persist.rehydrate();
  expect(useStorageHealth.getState().phases.progress).toBe('error');
  expect(store.persist.hasHydrated()).toBe(false);
  await store.persist.rehydrate();
  expect(store.getState().value).toBe(42);
  expect(useStorageHealth.getState().phases.progress).toBe('ready');
  expect(storage.removeItem).not.toHaveBeenCalled();
});

it('shows quota errors and clears the warning after a successful retry', async () => {
  const storage = reliableStorage({ getItem: () => null, removeItem: jest.fn(), setItem: jest.fn().mockRejectedValueOnce(new Error('quota')).mockResolvedValue(undefined) }, 'progress');
  await storage.setItem('test', 'one');
  expect(useStorageHealth.getState().writeErrors.progress).toBe(true);
  await storage.setItem('test', 'two');
  expect(useStorageHealth.getState().writeErrors.progress).toBe(false);
});

it('keeps the newest write last even when the earlier write is slow', async () => {
  let release!: () => void;
  const writes: string[] = [];
  const storage = reliableStorage({ getItem: () => null, removeItem: jest.fn(), setItem: async (_key, value) => {
    if (value === 'old') await new Promise<void>((r) => { release = r; });
    writes.push(value);
  } }, 'sessions');
  const first = storage.setItem('test', 'old');
  const second = storage.setItem('test', 'new');
  await Promise.resolve();
  expect(writes).toEqual([]);
  release();
  await Promise.all([first, second]);
  expect(writes).toEqual(['old', 'new']);
});
