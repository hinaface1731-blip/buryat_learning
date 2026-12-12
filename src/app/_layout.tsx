// Cyrillic and Latin subsets, regenerated with scripts/subset-fonts.py.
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
  NotoSans_400Regular: swap(require('../../assets/fonts/NotoSans_400Regular.ttf')),
  NotoSans_500Medium: swap(require('../../assets/fonts/NotoSans_500Medium.ttf')),
  NotoSans_600SemiBold: swap(require('../../assets/fonts/NotoSans_600SemiBold.ttf')),
  NotoSans_700Bold: swap(require('../../assets/fonts/NotoSans_700Bold.ttf')),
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

  useEffect(() => {
    if (ready && Platform.OS === 'web' && !__DEV__ && 'serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/buryat_learning/offline.js').catch(() => {
        // Online use remains available when browser storage is restricted.
      });
    }
  }, [ready]);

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
