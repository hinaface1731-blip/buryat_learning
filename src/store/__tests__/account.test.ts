import { supabase } from '@/lib/supabase';
import { dateKey } from '@/lib/dates';
import { startAccount, syncProgress, useAccount } from '../account';
import { useAppStore } from '../app-store';
import { initialProgress } from '../logic';
jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@/lib/supabase', () => ({ supabase: {
  auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }), onAuthStateChange: jest.fn() },
  from: jest.fn(),
} }));

beforeAll(async () => { await useAppStore.persist.rehydrate(); startAccount(); await Promise.resolve(); });
beforeEach(() => {
  jest.useFakeTimers();
  useAppStore.setState({ progress: initialProgress(dateKey()) });
  useAccount.setState({ session: { user: { id: 'test-user' } } as never, syncing: false, error: null });
});
afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

function server(data: unknown) {
  const read = jest.fn().mockResolvedValue({ data: { data }, error: null });
  const upsert = jest.fn().mockResolvedValue({ error: null });
  jest.mocked(supabase!.from).mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: read }) }), upsert,
    update: () => ({ eq: () => Promise.resolve({ error: null }) }) } as never);
  return { read, upsert };
}

it('does not schedule an endless upload when remote progress changes local state', async () => {
  const api = server({ ...initialProgress(dateKey()), xpByDate: { [dateKey()]: 20 } });
  await syncProgress();
  expect(useAppStore.getState().progress.xpByDate[dateKey()]).toBe(20);
  await jest.advanceTimersByTimeAsync(15000);
  expect(api.read).toHaveBeenCalledTimes(1);
  expect(api.upsert).toHaveBeenCalledTimes(1);
});

it('rejects invalid server data without replacing or uploading local progress', async () => {
  const original = useAppStore.getState().progress;
  const api = server({ cards: null });
  await syncProgress();
  expect(useAppStore.getState().progress).toBe(original);
  expect(api.upsert).not.toHaveBeenCalled();
  expect(useAccount.getState().error).toBeTruthy();
});
