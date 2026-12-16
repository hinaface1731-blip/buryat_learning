import { Baikal } from '@/ui/Baikal';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AudioButton, hasSample } from '@/audio/AudioButton';
import { getConversations } from '@/content/conversations';
import { getCourse, reviewableDueIds } from '@/content/course';
import { weakIds } from '@/engine/practice';
import { dateKey } from '@/lib/dates';
import { useAppStore } from '@/store/app-store';
import { useState } from "react";
import { Button, Card, Row, Screen, T } from '@/ui/components';
import { words } from '@/ui/labels';
import { fonts, radius, space, useTheme } from '@/ui/theme';

type IoniconName = keyof typeof Ionicons.glyphMap;

type Section = { title: string; hint: string; icon: IoniconName; href: Href; badge?: string; disabled?: boolean };

export default function PracticeTab() {
  const { c } = useTheme();
  const router = useRouter();
  const cards = useAppStore((s) => s.progress.cards);
  const { content, pools, hasAudio } = getCourse();
  const today = dateKey();
  const due = reviewableDueIds(cards, today, 1000).length;
  const total = Object.keys(cards).length;
  const audioWords = [...pools.itemById.values()].filter((it) => hasAudio(it.id)).length;
  const weak = weakIds(cards).length;
  const upcoming = Object.values(cards)
    .filter((card) => card.due > today)
    .sort((a, b) => (a.due < b.due ? -1 : 1))[0];

  const [clip, setClip] = useState(0);
  const samples = content.course.units.flatMap(unit => unit.lessons)
    .flatMap(lesson => lesson.wordIds).filter(hasSample);
  const ids = Array.from(new Set([...samples, ...content.words.map(w => w.id).filter(hasSample)]))
    .filter(id => !content.wordById.get(id)?.excluded);
  const word = content.wordById.get(ids[clip]);
  const [alphabet, showAlphabet] = useState(false);
  const [more, toggle] = useState(false);
  const sections: Section[] = [
    { title: 'Слова', hint: 'Короткая тренировка без ожидания повторения. Выбрать тему можно в словаре.', icon: 'albums-outline', href: '/practice/words' },
    { title: 'Аудирование', hint: `Слушать и узнавать: ${words(audioWords)} с записью`, icon: 'headset-outline', href: '/practice/listening', disabled: audioWords < 4 },
    { title: 'Произношение', hint: 'Послушать, записать себя, сравнить', icon: 'mic-outline', href: '/practice/speaking', disabled: audioWords === 0 },
    { title: 'Грамматика', hint: 'Правило, минимальные пары, ряды гласных', icon: 'school-outline', href: '/practice/grammar' },
    { title: 'Ошибки', hint: weak > 0 ? `Слабые места: ${words(weak)}` : 'Ошибок пока нет', icon: 'bandage-outline', href: '/practice/mistakes', badge: weak > 0 ? String(weak) : undefined, disabled: weak === 0 },
  ];

  return (
    <Screen scroll>
      <T v="title">Повторение</T>
      <Baikal compact />
      <Card style={{gap: space.md}}>
        <T v="heading">{due ? words(due) : total ? 'На сегодня всё' : 'Карточек пока нет'}</T>
        <T muted>{due ? 'Вспомните перевод до того, как откроете ответ.' : upcoming ? 'Следующее повторение — ' + upcoming.due : 'После урока слова появятся здесь, когда придёт время их повторить.'}</T>
        <Button title={due ? 'Повторить сейчас' : 'К урокам'} onPress={() => router.push(due ? '/review-session' : '/')} />
      </Card>
      {word && <Card style={{ gap: space.sm }}>
        <T v="label" color={c.primary}>Послушайте и повторите · {clip + 1}/{ids.length}</T>
        <T v="heading">{word.buryat}</T>
        <T>{word.russian}</T>
        <AudioButton key={word.id} id={word.id} size="lg" slow />
        <T v="caption" muted>Пробная запись. Повторите вслух в своём темпе, без оценки.</T>
        <Row>
          <View style={{ flex: 1 }}><Button kind="ghost" title="Назад" onPress={() => setClip((clip + ids.length - 1) % ids.length)} /></View>
          <View style={{ flex: 1 }}><Button kind="secondary" title="Дальше" onPress={() => setClip((clip + 1) % ids.length)} /></View>
        </Row>
      </Card>}
      <Button kind="secondary" title={more ? 'Скрыть тренировки' : 'Другие тренировки'} onPress={() => toggle(!more)} />
      {more && <>
      <Button kind="ghost" title={alphabet ? 'Скрыть алфавит' : 'Алфавит и названия букв'} onPress={() => showAlphabet(!alphabet)} />
      {alphabet && <Card style={{ gap: space.sm }}>
        <T v="heading">Бурятский алфавит</T>
        <T muted>Ү, Ө и Һ — самостоятельные буквы. Удвоенные гласные, например аа в «Баярлаа!», обозначают долготу.</T>
        <View style={styles.grid}>
          {content.letters.map(letter => (
            <View key={letter.id} style={{ width: '29%', gap: space.xs }}>
              <T v="heading" color={letter.special ? c.primary : c.text}>{letter.upper} {letter.lower}</T>
              <T muted>{letter.name}</T>
            </View>
          ))}
        </View>
      </Card>}
      <View style={styles.grid}>
        {sections.filter(s => !s.disabled).map((s) => (
          <Pressable
            key={s.title}
            accessibilityRole="button"
            accessibilityLabel={`${s.title}. ${s.hint}`}
            accessibilityState={{ disabled: !!s.disabled }}
            disabled={s.disabled}
            onPress={() => router.push(s.href)}
            style={({ pressed }) => [styles.tile, { backgroundColor: c.surface, borderColor: c.border, opacity: s.disabled ? 0.5 : pressed ? 0.8 : 1 }]}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Ionicons name={s.icon} size={28} color={c.primary} />
              {s.badge && (
                <View style={[styles.badge, { backgroundColor: c.accent }]}>
                  <T v="caption" color={c.onPrimary} style={{ fontFamily: fonts.bold }}>
                    {s.badge}
                  </T>
                </View>
              )}
            </Row>
            <T v="heading">{s.title}</T>
            <T v="caption" muted>
              {s.hint}
            </T>
          </Pressable>
        ))}
      </View>

      <T v="heading" style={{ marginTop: space.md }}>
        Разговоры
      </T>
      <T v="caption" muted>
        Сэсэг говорит — вы отвечаете. Ошибку объяснит нерпа, в конце — оценка.
      </T>
      <View style={styles.grid}>
        {getConversations().map((conv) => (
          <Pressable
            key={conv.id}
            accessibilityRole="button"
            accessibilityLabel={`${conv.title}. ${conv.scene}`}
            onPress={() => router.push({ pathname: '/practice/[section]', params: { section: 'talk', d: conv.id } })}
            style={({ pressed }) => [styles.talk, { backgroundColor: c.surface, borderColor: c.border, opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color={c.accent} />
            <T v="label">{conv.title}</T>
            <T v="caption" muted>
              {conv.scene}
            </T>
          </Pressable>
        ))}
      </View>


      <T v="heading" style={{ marginTop: space.md }}>
        Сцены из уроков
      </T>
      <T v="caption" muted>
        Короткие сцены с Сэсэг и Баиром: выберите свою реплику.
      </T>
      <Card style={{ gap: 0, paddingVertical: space.xs }}>
        {content.dialogues.map((d, i) => (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            onPress={() => router.push({ pathname: '/practice/[section]', params: { section: 'dialogues', d: d.id } })}
            style={({ pressed }) => [styles.row, { borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth, borderColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name="chatbubbles-outline" size={20} color={c.textMuted} />
            <View style={{ flex: 1 }}>
              <T v="label">{d.title}</T>
              {d.scene ? (
                <T v="caption" muted numberOfLines={1}>
                  {d.scene}
                </T>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
          </Pressable>
        ))}
      </Card>
      </>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { flexBasis: '47%', flexGrow: 1, gap: space.xs, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, minHeight: 128 },
  badge: { minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  talk: { flexBasis: '47%', flexGrow: 1, gap: space.xs, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
});
