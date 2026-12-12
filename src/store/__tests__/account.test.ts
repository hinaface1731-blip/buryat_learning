import { supabase } from '@/lib/supabase';
import { dateKey } from '@/lib/dates';
import { changeSession, startAccount, syncProgress, useAccount } from '../account';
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
  useAppStore.setState({ owner: 'test-user', progress: initialProgress(dateKey()) });
  useAccount.setState({ session: { user: { id: 'test-user' } } as never, syncing: false, error: null });
});
afterEach(() => { jest.clearAllTimers(); jest.useRealTimers(); });

function server(data: unknown) {
  const read = jest.fn().mockResolvedValue({ data: { data, updated_at: new Date().toISOString() }, error: null });
  const upsert = jest.fn().mockResolvedValue({ data: [{}], error: null });
  jest.mocked(supabase!.from).mockReturnValue({ select: () => ({ eq: () => ({ maybeSingle: read }) }), upsert,
    update: () => ({ eq: () => ({ eq: () => ({ select: upsert }) }) }) } as never);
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

it('keeps pending progress separate across logout and a second login', () => {
  useAppStore.setState({ progress: { ...initialProgress(dateKey()), xpByDate: { [dateKey()]: 25 } } });
  changeSession(null);
  changeSession({ user: { id: 'other' } } as never);
  expect(useAppStore.getState().progress.xpByDate).toEqual({});
  changeSession({ user: { id: 'test-user' } } as never);
  expect(useAppStore.getState().progress.xpByDate[dateKey()]).toBe(25);
});
