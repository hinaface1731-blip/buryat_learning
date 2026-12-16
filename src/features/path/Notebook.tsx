import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { getCourse } from '@/content/course';
import { Bookmark } from '@/ui/Phrase';
import { Row, T } from '@/ui/components';
import { useReduceMotion } from '@/ui/motion';
import { useTheme } from '@/ui/theme';

export type Page = { title: string; ids?: string[]; locked?: string };

export function Notebook({ page, close }: { page: Page; close: () => void }) {
  const { c } = useTheme();
  const reduce = useReduceMotion();
  const { wordById } = getCourse().content;
  return <Modal transparent onRequestClose={close} animationType={reduce ? 'none' : 'fade'}>
    <View style={{ flex: 1, backgroundColor: '#00182799', justifyContent: 'center', padding: 18 }}>
      <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
      <View accessibilityViewIsModal style={{ backgroundColor: c.bg, alignSelf: 'center', width: '100%', maxWidth: 480, maxHeight: '80%', borderRadius: 24, padding: 18 }}>
        <Row>
          {page.locked && <Ionicons name="lock-closed" size={24} color={c.textMuted} />}
          <T v="heading" style={{ flex: 1 }}>{page.title}</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Закрыть" onPress={close} style={{ padding: 11 }}>
            <Ionicons name="close" size={22} color={c.textMuted} />
          </Pressable>
        </Row>
        {page.locked ? <T muted>{page.locked}</T> : <ScrollView>
          {[...new Set(page.ids)].map(id => {
            const word = wordById.get(id);
            if (!word || word.excluded) return null;
            return <Row key={id} style={{ paddingVertical: 10, borderTopWidth: 1, borderColor: c.border }}>
              <View style={{ flex: 1 }}>
                <T v="heading" color={c.hint}>{word.buryat}</T>
                <T>{word.russian}</T>
              </View>
              <Bookmark id={id} title={word.buryat} />
            </Row>;
          })}
        </ScrollView>}
      </View>
    </View>
  </Modal>;
}
