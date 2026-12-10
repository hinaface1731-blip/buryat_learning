import AsyncStorage from '@react-native-async-storage/async-storage';
import { dateKey } from '@/lib/dates';
import { initialSettings, STORE_KEY, useAppStore } from './app-store';
import { parseProgressFile } from './merge';
import { useSessionStore } from './session-store';

/** Keep the original bytes before replacing a broken save. Never recover from invalid input. */
export async function restoreBackup(text: string): Promise<void> {
  const parsed = parseProgressFile(text);
  if ('error' in parsed) throw new Error(parsed.error);
  const previous = await AsyncStorage.getItem(STORE_KEY);
  if (previous !== null) await AsyncStorage.setItem(`${STORE_KEY}/recovery-${Date.now()}`, previous);
  await AsyncStorage.setItem(STORE_KEY, JSON.stringify({ version: 7, state: {
    settings: { ...initialSettings, onboarded: true }, progress: parsed.progress,
  } }));
  await useAppStore.persist.rehydrate();
}

export async function discardBrokenSessions(): Promise<void> {
  const key = 'buryat-mvp/sessions';
  const previous = await AsyncStorage.getItem(key);
  if (previous !== null) await AsyncStorage.setItem(`${key}/recovery-${dateKey()}-${Date.now()}`, previous);
  await AsyncStorage.setItem(key, JSON.stringify({ version: 1, state: { saved: {} } }));
  await useSessionStore.persist.rehydrate();
}
