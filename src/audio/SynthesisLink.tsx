import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';

import { Row, T } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { hasSample } from './AudioButton';

// Only fixed course content is sent on an explicit click. No API tokens, voice or user input.
export function SynthesisLink({ id, phrase }: { id: string; phrase: string }) {
  const { c } = useTheme();
  const [failed, setFailed] = useState(false);
  if (hasSample(id)) return null;
  const url = 'https://translate.yandex.ru/?source_lang=bua&target_lang=ru&text=' + encodeURIComponent(phrase);
  const label = 'Яндекс · послушать синтез речи';
  const title = <Row gap={6}>
    <Ionicons aria-hidden name="volume-high" size={19} color={c.primary} />
    <T v="caption" color={c.primary}>Яндекс</T>
    <Ionicons aria-hidden name="open-outline" size={15} color={c.primary} />
  </Row>;
  return (
    <View style={{ minHeight: 44, justifyContent: 'center' }}>
      {Platform.OS === 'web' ? (
        <a aria-label={label} title={label} href={url} target="_blank" rel="noopener noreferrer" style={{ paddingBlock: 12, textDecoration: 'none', color: c.primary }}>{title}</a>
      ) : (
        <Pressable accessibilityRole="link" accessibilityLabel={label} hitSlop={10} onPress={() => {
          setFailed(false);
          void Linking.openURL(url).catch(() => setFailed(true));
        }}>{title}</Pressable>
      )}
      {failed && <T v="caption" muted>Не удалось открыть переводчик. Продолжайте по тексту.</T>}
    </View>
  );
}
