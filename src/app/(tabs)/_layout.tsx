import { Image } from 'expo-image';
import { Tabs } from 'expo-router/js-tabs';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Appear } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

const tabs = [
  ['index', 'Учиться', require('../../../assets/sain/path/home.svg')],
  ['quests', 'Задания', require('../../../assets/sain/path/iris.svg')],
  ['practice', 'Повторение', require('../../../assets/sain/path/practice.svg')],
  ['dictionary', 'Словарь', require('../../../assets/sain/path/book.svg')],
  ['profile', 'Профиль', require('../../../assets/sain/path/profile.svg')],
] as const;

function TabIcon({ source, focused }: { source: number; focused: boolean }) {
  const { c, scheme } = useTheme();
  const icon = <Image source={source} accessible={false} accessibilityLabel="" style={{ width: 35, height: 35 }} contentFit="contain" />;
  return (
    <View style={{
      width: 51, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center',
      borderWidth: 2.5, borderColor: focused ? scheme === 'dark' ? '#58B8E7' : '#2284BC' : 'transparent',
      backgroundColor: focused ? c.surfaceAlt : 'transparent',
    }}>
      {focused ? <Appear kind="pop">{icon}</Appear> : icon}
    </View>
  );
}

export default function TabsLayout() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarShowLabel: false,
      tabBarStyle: {
        backgroundColor: c.bg, borderTopColor: c.border, borderTopWidth: 2,
        height: 70 + bottom, paddingBottom: bottom, paddingHorizontal: Math.max(4, (Math.min(width, 1100) - 620) / 2),
      },
      tabBarIconStyle: { width: 51, height: 50 },
      sceneStyle: { backgroundColor: c.bg },
    }}>
      {tabs.map(([name, title, source]) => (
        <Tabs.Screen key={name} name={name} options={{
          title, tabBarAccessibilityLabel: title,
          tabBarIcon: ({ focused }) => <TabIcon source={source} focused={focused} />,
        }} />
      ))}
    </Tabs>
  );
}
