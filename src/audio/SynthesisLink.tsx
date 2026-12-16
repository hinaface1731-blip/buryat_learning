import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { T } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { hasSample } from './AudioButton';

// Only fixed course content is sent on an explicit click. No API tokens, voice or user input.
export function SynthesisLink({ id, phrase }: { id: string; phrase: string }) {
  const { c } = useTheme();
  const [failed, setFailed] = useState(false);
  if (hasSample(id)) return null;
  const url = 'https://translate.yandex.ru/?source_lang=bua&target_lang=ru&text=' + encodeURIComponent(phrase);
  const label = 'Послушать в Яндексе · синтез речи ↗';
  const title = <T v="label" color={c.primary}>{label}</T>;
  return (
    <View style={{ minHeight: 44, justifyContent: 'center' }}>
      {Platform.OS === 'web' ? (
        <a href={url} target="_blank" rel="noopener noreferrer" style={{ paddingBlock: 12, color: c.primary }}>{title}</a>
      ) : (
        <Pressable accessibilityRole="link" hitSlop={10} onPress={() => {
          setFailed(false);
          void Linking.openURL(url).catch(() => setFailed(true));
        }}>{title}</Pressable>
      )}
      {failed && <T v="caption" muted>Не удалось открыть переводчик. Продолжайте по тексту.</T>}
    </View>
  );
}
