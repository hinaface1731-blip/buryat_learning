import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { chooseBackup } from '@/lib/backup-web';
import { discardBrokenSessions, restoreBackup } from '@/store/recovery';
import { useAppStore } from '@/store/app-store';
import { useSessionStore } from '@/store/session-store';
import { useStorageHealth } from '@/store/storage-health';
import { useTheme } from '@/ui/theme';

export async function retryHydration(): Promise<void> {
  await Promise.all([useAppStore.persist.rehydrate(), useSessionStore.persist.rehydrate()]);
}

/** Uses system fonts and no navigation: must work before fonts, storage and Router are ready. */
export function StartupStatus({ failed }: { failed: boolean }) {
  const { c } = useTheme();
  const phases = useStorageHealth((s) => s.phases);
  const [backup, setBackup] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const recover = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    try { await action(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Не удалось восстановить данные.'); }
    finally { setBusy(false); }
  };
  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.start}>
      <Text style={[styles.title, { color: c.text }]}>{failed ? 'Не удалось открыть сохранение' : 'Открываем ваш курс…'}</Text>
      {failed ? <>
        <Text style={{ color: c.text, textAlign: 'center', lineHeight: 24 }}>Сохранённые данные не удалены. Разрешите хранение данных для сайта и попробуйте ещё раз. Если ошибка повторяется, сохраните данные браузера перед очисткой.</Text>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void recover(retryHydration)} style={[styles.button, { backgroundColor: c.primary }]}>
          <Text style={{ color: c.onPrimary }}>Попробовать снова</Text>
        </Pressable>
        {phases.progress === 'error' && <>
          <Text style={{ color: c.text }}>Есть резервная копия? Восстановите прогресс из неё. Исходное сохранение останется в хранилище для восстановления; настройки вернутся к начальным.</Text>
          {Platform.OS === 'web' && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void recover(async () => {
            const data = await chooseBackup(); if (data !== null) await restoreBackup(data);
          })}><Text style={{ color: c.primary }}>Выбрать резервную копию</Text></Pressable>}
          <TextInput accessibilityLabel="Резервная копия прогресса" placeholder="Или вставьте текст резервной копии" multiline value={backup} onChangeText={setBackup}
            style={{ color: c.text, borderColor: c.border, borderWidth: 1, minHeight: 80, width: '100%', padding: 12 }} />
          <Pressable accessibilityRole="button" disabled={busy || !backup.trim()} onPress={() => void recover(() => restoreBackup(backup))}>
            <Text style={{ color: c.primary }}>Восстановить из текста</Text>
          </Pressable>
        </>}
        {phases.sessions === 'error' && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void recover(discardBrokenSessions)}>
          <Text style={{ color: c.primary }}>Начать незавершённые занятия заново (прогресс сохранится)</Text>
        </Pressable>}
        {!!message && <Text accessibilityRole="alert" style={{ color: c.error }}>{message}</Text>}
      </> : <ActivityIndicator color={c.primary} accessibilityLabel="Загрузка курса" />}
    </ScrollView>
  );
}

export function StorageWarning() {
  const errors = useStorageHealth((s) => s.writeErrors);
  const { c } = useTheme();
  if (!errors.progress && !errors.sessions) return null;
  const retry = () => {
    // A persist write of the current in-memory state, never a read of an older disk state.
    useAppStore.setState({});
    useSessionStore.setState({});
  };
  return (
    <View accessibilityRole="alert" style={{ padding: 12, gap: 8, backgroundColor: c.warningBg }}>
      <Text style={{ color: c.text }}>Не удалось сохранить изменения на устройстве. Не закрывайте приложение; освободите место или выгрузите прогресс в профиле.</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()}>
        <Text style={{ color: c.primary, fontWeight: '700' }}>Повторить сохранение</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  start: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 28, gap: 20 },
  title: { fontSize: 24, fontWeight: '700', textAlign: 'center' },
  button: { padding: 16, borderRadius: 12, minHeight: 48 },
});
