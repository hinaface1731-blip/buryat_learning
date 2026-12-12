import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialSettings, persistedStateSchema, STORE_KEY, useAppStore } from '../app-store';
import { initialProgress } from '../logic';
import { exportProgress } from '../merge';
import { discardBrokenSessions, restoreBackup } from '../recovery';
import { useSessionStore } from '../session-store';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const progress = initialProgress('2026-12-10');
beforeEach(async () => { await AsyncStorage.clear(); jest.clearAllMocks(); });

it('validates current-version progress and rejects bad settings before mounting the UI', () => {
  expect(persistedStateSchema.safeParse({ settings: initialSettings, progress }).success).toBe(true);
  expect(persistedStateSchema.safeParse({ settings: { ...initialSettings, theme: 'broken' }, progress }).success).toBe(false);
  expect(persistedStateSchema.safeParse({ settings: initialSettings, progress: { ...progress, cards: null } }).success).toBe(false);
});

it('refuses malformed backups without changing existing data', async () => {
  await AsyncStorage.setItem(STORE_KEY, 'original');
  await expect(restoreBackup('{}')).rejects.toThrow();
  expect(await AsyncStorage.getItem(STORE_KEY)).toBe('original');
});

it('archives damaged bytes before restoring a valid backup', async () => {
  await AsyncStorage.setItem(STORE_KEY, '{damaged');
  await restoreBackup(exportProgress(progress));
  const keys = await AsyncStorage.getAllKeys();
  const recovery = keys.find((key) => key.startsWith(`${STORE_KEY}/recovery-`))!;
  expect(await AsyncStorage.getItem(recovery)).toBe('{damaged');
  expect(useAppStore.getState().progress).toEqual(progress);
  expect(useAppStore.persist.hasHydrated()).toBe(true);
});

it('keeps the original when archiving fails', async () => {
  await AsyncStorage.setItem(STORE_KEY, 'original');
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('quota'));
  await expect(restoreBackup(exportProgress(progress))).rejects.toThrow('quota');
  expect(await AsyncStorage.getItem(STORE_KEY)).toBe('original');
});

it('can restart damaged sessions without touching completed progress', async () => {
  await AsyncStorage.setItem(STORE_KEY, 'progress-untouched');
  await AsyncStorage.setItem('buryat-mvp/sessions', '{broken');
  await discardBrokenSessions();
  expect(await AsyncStorage.getItem(STORE_KEY)).toBe('progress-untouched');
  expect(useSessionStore.getState().saved).toEqual({});
  expect(useSessionStore.persist.hasHydrated()).toBe(true);
});
