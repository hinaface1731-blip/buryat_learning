import { Tabs } from 'expo-router/js-tabs';
import { SymbolView, type SymbolViewProps } from 'expo-symbols';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, useWindowDimensions, type ColorValue } from 'react-native';

import { fonts, useTheme } from '@/ui/theme';

// SF Symbols на iOS, Ionicons в вебе и на Android.
function TabIcon({ name, fallback, color }: { name: SymbolViewProps['name']; fallback: IoniconName; color: ColorValue }) {
  return <SymbolView name={name} tintColor={color} size={24} fallback={<Ionicons name={fallback} size={24} color={color as string} />} />;
}

type IoniconName = keyof typeof Ionicons.glyphMap;

export default function TabsLayout() {
  const { c } = useTheme();
  const compact = useWindowDimensions().width < 365;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.textMuted,
        // В вебе нет безопасной зоны снизу: без отступа подписи упираются в край окна.
        tabBarStyle: { backgroundColor: c.surface, borderTopColor: c.border, ...(Platform.OS === 'web' ? { height: 72, paddingBottom: 9, paddingTop: 6 } : {}) },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
        sceneStyle: { backgroundColor: c.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: "Учиться", tabBarIcon: ({ color }) => <TabIcon name="map" fallback="map-outline" color={color} /> }} />
      <Tabs.Screen name="practice" options={{ title: 'Повторение', tabBarLabel: compact ? 'Повтор' : 'Повторение', tabBarIcon: ({ color }) => <TabIcon name="dumbbell" fallback="barbell-outline" color={color} /> }} />
      <Tabs.Screen name="dictionary" options={{ title: 'Словарь', tabBarIcon: ({ color }) => <TabIcon name="character.book.closed" fallback="book-outline" color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль', tabBarIcon: ({ color }) => <TabIcon name="person.crop.circle" fallback="person-circle-outline" color={color} /> }} />
    </Tabs>
  );
}
