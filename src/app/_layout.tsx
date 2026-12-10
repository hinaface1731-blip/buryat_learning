// Импорт по начертаниям: корневой модуль тянет в сборку все 18 файлов шрифта.
import { NotoSans_400Regular } from '@expo-google-fonts/noto-sans/400Regular';
import { NotoSans_500Medium } from '@expo-google-fonts/noto-sans/500Medium';
import { NotoSans_600SemiBold } from '@expo-google-fonts/noto-sans/600SemiBold';
import { NotoSans_700Bold } from '@expo-google-fonts/noto-sans/700Bold';
import { FontDisplay, useFonts } from 'expo-font';
import { Stack } from 'expo-router';

import { initReminders } from '@/lib/reminders';
import { startAccount } from '@/store/account';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useHydrated } from '@/store/app-store';
import { useStorageHealth } from '@/store/storage-health';
import { StartupStatus, StorageWarning } from '@/features/storage/StorageStatus';
import { useTheme } from '@/ui/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});
initReminders();


const swap = (uri: number) => ({ uri, display: FontDisplay.SWAP });
const FONTS = {
  NotoSans_400Regular: swap(NotoSans_400Regular),
  NotoSans_500Medium: swap(NotoSans_500Medium),
  NotoSans_600SemiBold: swap(NotoSans_600SemiBold),
  NotoSans_700Bold: swap(NotoSans_700Bold),
};

export default function RootLayout() {
  // Noto Sans корректно рисует Ү ү Ө ө Һ һ на всех платформах.
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const hydrated = useHydrated();
  const phases = useStorageHealth((s) => s.phases);
  const failed = phases.progress === 'error' || phases.sessions === 'error';
  const { c, scheme } = useTheme();
  // В вебе не ждём шрифты: сначала текст запасным шрифтом, Noto Sans подменит его после загрузки.
  const ready = hydrated && (Platform.OS === 'web' || fontsLoaded || !!fontError);

  useEffect(() => {
    if (ready || failed) SplashScreen.hideAsync().catch(() => {});
  }, [ready, failed]);

  useEffect(() => { if (hydrated) startAccount(); }, [hydrated]);

  if (!ready) return <StartupStatus failed={failed} />;

  return (
    <SafeAreaProvider>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {/* В вебе на широком экране приложение занимает центральную колонку, как на телефоне. */}
      <View style={[styles.frame, { backgroundColor: c.bg }]}>
        <View style={[styles.column, Platform.OS === 'web' && { borderColor: c.border, borderLeftWidth: 1, borderRightWidth: 1 }]}>
          <StorageWarning />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="lesson/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
            <Stack.Screen name="review-session" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
            <Stack.Screen name="practice/[section]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
            <Stack.Screen name="listen/[id]" />
            <Stack.Screen name="place/[id]" />
            <Stack.Screen name="chat" options={{ presentation: 'fullScreenModal' }} />
            <Stack.Screen name="result" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          </Stack>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 640 },
});
