import courseGlosses from '../../content/glosses.json';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import type { StudyItem } from '@/engine/types';
import { useBookmarks } from '@/store/bookmarks';

import { Row, T } from './components';
import { Appear } from './motion';
import { fonts, useTheme } from './theme';

// Editorial drafts only. Fall back to the full contextual meaning instead of guessing at morphology.
const glosses: Record<string, string[]> = courseGlosses;

export function Bookmark({ id, title }: { id: string; title: string }) {
  const { ids, toggle } = useBookmarks();
  const { c } = useTheme();
  const saved = ids.includes(id);
  const label = saved ? 'Убрать из закладок' : 'В закладки';
  return <Pressable accessibilityRole="button" accessibilityLabel={label + ' · ' + title} accessibilityState={{ selected: saved }}
    onPress={() => toggle(id)} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
    <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={23} color={saved ? c.hint : c.textMuted} />
  </Pressable>;
}

export function Phrase({ item, bubble = false, translated = false, onHelp, onToggle }: { item: StudyItem; bubble?: boolean; translated?: boolean; onHelp?: () => void; onToggle?: (expanded: boolean) => void }) {
  const [index, select] = useState<number | null>(null);
  const { c } = useTheme();
  const ink = bubble ? '#193650' : c.text;
  const words = item.buryat.trim().split(/\s+/);
  const meaning = index === null ? null : glosses[item.id]?.[index];
  function choose(i: number) {
    if (i !== index) onHelp?.();
    onToggle?.(i !== index);
    select(i === index ? null : i);
  }
  return <View style={{ alignItems: 'center', maxWidth: '100%' }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
      {words.map((word, i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={word + ' · показать перевод'}
        accessibilityState={{ expanded: index === i }} onPress={() => choose(i)}
        style={{ minHeight: 44, justifyContent: 'center', maxWidth: '100%', paddingHorizontal: 3, borderRadius: 9, backgroundColor: index === i ? bubble ? '#F2E9FF' : c.hintBg : 'transparent' }}>
        <Text style={{ color: index === i ? (bubble ? '#7435BE' : c.hint) : ink, fontFamily: fonts.bold, fontSize: item.buryat.length > 23 ? 20 : 24, textDecorationLine: translated && index !== i ? 'none' : 'underline', textDecorationStyle: index === i ? 'solid' : 'dotted', ...(Platform.OS === 'web' && { textUnderlineOffset: 4 }) }}>{word}{i < words.length - 1 ? ' ' : ''}</Text>
      </Pressable>)}
    </View>
    {translated && index === null && <T muted style={{ textAlign: 'center' }}>{item.russian}</T>}
    {index !== null && <Appear key={index} style={{ alignSelf: 'stretch' }}>
      <View accessibilityLiveRegion="polite" style={{ backgroundColor: c.hintBg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7, marginVertical: 6 }}>
        <Row>
          <View style={{ flexShrink: 1, flexGrow: 1 }}>
            {meaning && <T v="caption" color={c.hint}>{words[index]} — {meaning}</T>}
            <T v="label">{item.russian}</T>
          </View>
          {item.kind === 'word' && <Bookmark id={item.id} title={item.buryat} />}
          <Pressable accessibilityRole="button" accessibilityLabel="Скрыть перевод" onPress={() => choose(index)} style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={21} color={c.text} />
          </Pressable>
        </Row>
      </View>
    </Appear>}
  </View>;
}
