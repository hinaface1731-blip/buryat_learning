import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { Fragment, useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getCourse } from '@/content/course';
import { progressOf } from '@/engine/session';
import { Notebook, type Page } from '@/features/path/Notebook';
import { edge, Friend, mint, PathStep } from '@/features/path/PathStep';
import { pathFor } from '@/features/path/beta';
import { dateKey } from '@/lib/dates';
import { totalXp } from '@/store/achievements';
import { useAppStore } from '@/store/app-store';
import { streak } from '@/store/logic';
import { latestSavedLesson, useSessionStore } from '@/store/session-store';
import { decodeLook } from '@/store/wardrobe';
import { Avatar } from '@/ui/Avatar';
import { Button, Row, T } from '@/ui/components';
import { days } from '@/ui/labels';
import { useReduceMotion } from '@/ui/motion';
import { fonts, useTheme } from '@/ui/theme';

const curve = [0, -0.14, -0.2, -0.14, 0, 0.14, 0.2, 0.14];

function Stats({ completed, total }: { completed: number; total: number }) {
  const router = useRouter();
  const { c, scheme } = useTheme();
  const progress = useAppStore(s => s.progress);
  const { avatar, dailyGoal } = useAppStore(s => s.settings);
  const run = streak(progress, dailyGoal, dateKey());
  const xp = totalXp(progress);
  const screen = useWindowDimensions().width;
  const compact = screen < 365;
  return <Row style={styles.stats} gap={4}>
    <Pressable onPress={() => router.navigate('/profile')} accessibilityRole="button" accessibilityLabel={screen >= 540 ? 'Сайн! Мой профиль' : 'Мой профиль'}>
      <Row>
        <Avatar id={avatar} size={44} />
        {screen >= 540 && <T v="heading" color={c.primary} style={{ fontFamily: fonts.bold }}>Сайн!</T>}
      </Row>
    </Pressable>
    <Row gap={5}>
      <Image source={require('../../../assets/sain/path/flag.svg')} accessibilityLabel="Бурятский" style={styles.statIcon} />
      <T v="label" style={styles.number}>{completed}/{total}</T>
    </Row>
    <View accessible accessibilityLabel={days(run) + ' подряд'}>
      <Row gap={3}>
        <Image source={require('../../../assets/sain/path/flame.svg')} accessibilityLabel="" style={styles.statIcon} />
        <T v="label" color={scheme === 'dark' ? '#FFAA52' : '#AD450F'} style={styles.number}>{run}</T>
      </Row>
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={xp + ' XP, задания'} hitSlop={8} onPress={() => router.navigate('/quests')}>
      <Row gap={3}>
        <Image source={require('../../../assets/sain/path/bolt.svg')} accessibilityLabel="" style={styles.statIcon} />
        <T v="label" color={scheme === 'dark' ? '#FFDA4D' : c.accent} style={styles.number}>{xp}{!compact && ' XP'}</T>
      </Row>
    </Pressable>
  </Row>;
}

export default function PathScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const look = decodeLook(useAppStore(s=>s.settings.avatar));
  const span = Math.min(width, 550);
  const done = useAppStore(s => s.progress.completedLessons);
  const { units, lessons, next, allowed } = pathFor(done);
  const saved = useSessionStore(s => s.saved);
  const stamp = getCourse().stamp;
  const draft = latestSavedLesson(saved, stamp);
  const stale = next && saved[next.id] && saved[next.id].stamp !== stamp;
  const resume = draft && allowed(draft) ? lessons.find(l => l.id === draft) : undefined;
  const current = resume ?? next;
  const chapter = units.find(u => current && u.lessons.includes(current));
  const count = lessons.filter(l => done[l.id]).length;
  const [page, show] = useState<Page | null>(null);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const anchor = useRef(0);
  const reduce = useReduceMotion();
  const currentId = current?.id;
  const jump = useCallback((animated: boolean) => {
    scroll.current?.scrollTo({ y: Math.max(0, anchor.current - 6), animated });
  }, []);
  useFocusEffect(useCallback(() => {
    jump(false);
  }, [jump]));

  function open(id: string) {
    if (!useAppStore.getState().settings.onboarded && count === 0 && !resume) {
      router.push('/onboarding');
      return;
    }
    useAppStore.getState().updateSettings({ onboarded: true });
    router.push({ pathname: '/lesson/[id]', params: { id } });
  }

  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
    <View style={styles.header}>
      <Stats completed={count} total={lessons.length} />
      {current && chapter ? <View style={styles.banner}>
        <Pressable style={styles.lesson} accessibilityRole="button" accessibilityHint="К текущему уроку" onPress={() => jump(!reduce)}>
          <T v="caption" color="#08483E" style={styles.eyebrow}>ГЛАВА {units.indexOf(chapter) + 1}  •  УРОК {chapter.lessons.indexOf(current) + 1} ИЗ {chapter.lessons.length}</T>
          <T v="title" color="#073731" style={styles.title}>{current.title}</T>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Слова урока" onPress={() => show({ title: current.title, ids: current.wordIds })}
          style={({pressed}) => [styles.notebook, pressed && { backgroundColor: '#00664F36' }]}>
          <Ionicons name="book" color="#064A40" size={27} />
        </Pressable>
      </View> : <View style={{ alignItems: 'center', gap: 8 }}>
        <T v="title">Курс завершён!</T>
        <Button title="Открыть повторение" onPress={() => router.navigate('/practice')} />
      </View>}
      {stale && <T muted v="caption">Задания обновились. Урок начнётся заново.</T>}
    </View>
    <ScrollView ref={scroll} contentContainerStyle={styles.route}>
      {lessons.map((lesson, i) => {
        const unit = units.find(u => u.lessons.includes(lesson))!;
        const active = lesson.id === currentId;
        const available = allowed(lesson.id);
        const action = !active ? undefined : resume ? 'Продолжить урок' : count ? 'Следующий урок' : 'Начать';
        const chest = (i + 1) % 4 === 0;
        const batch = chest ? lessons.slice(i - 3, i + 1) : [];
        const collected = batch.filter(l => done[l.id]).length;
        const step = i + Math.floor(i / 4);
        const x = curve[step % curve.length] * span;
        const decoration = step % 4 === 2;
        const size = Math.min(span * 0.32, 142);
        return <Fragment key={lesson.id}>
          {i > 0 && unit.lessons[0] === lesson && <Row style={styles.divider} gap={14}>
            <View style={{ height: 2, flex: 1, backgroundColor: c.border }} />
            <T v="label" muted>{units.indexOf(unit) + 1}. {unit.title}</T>
            <View style={{ height: 2, flex: 1, backgroundColor: c.border }} />
          </Row>}
          <View style={styles.row} onLayout={active ? e => {
            anchor.current = e.nativeEvent.layout.y;
            jump(false);
          } : undefined}>
            {decoration && <View pointerEvents="none" style={{ position: 'absolute', transform: [{ translateX: -x * 1.08 }] }}>
              {step % 8 === 2
                ? <Friend size={size} look={look} />
                : <Image source={require('../../../assets/sain/path/lake.svg')} style={{ width: size, height: size }} contentFit="contain" accessibilityLabel="" />}
            </View>}
            <View style={{ transform: [{ translateX: x }], maxWidth: span - Math.abs(x) * 2 - 12 }}>
              <PathStep title={lesson.title} done={!!done[lesson.id]} action={action} available={available}
                fraction={active && resume ? progressOf(saved[lesson.id].session) : 0}
                onPress={() => available ? open(lesson.id) : show({ title: lesson.title, locked: 'Сначала пройдите «' + next?.title + '»' })} />
            </View>
          </View>
          {chest && <View style={styles.row}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Сундук слов, уроки ${i-2}–${i+1}`}
              onPress={() => show({ title: `Слова из уроков ${i-2}–${i+1}`, ids: batch.flatMap(l => l.wordIds),
                locked: collected < 4 ? `Пройдено уроков — ${collected} из 4` : undefined })}
              style={({pressed}) => ({ transform: [{ translateX: curve[(step+1) % curve.length] * span }, { scale: pressed ? 0.93 : 1 }] })}>
              <Image source={require('../../../assets/sain/path/sun.svg')} style={{ width: 79, height: 79 }} accessibilityLabel="" />
              {collected === 4 && <View style={{ position: 'absolute', right: -4, bottom: 1, borderRadius: 16, backgroundColor: c.bg }}>
                <Ionicons name="checkmark-circle" size={30} color={c.success} />
              </View>}
            </Pressable>
          </View>}
        </Fragment>;
      })}
    </ScrollView>
    {page && <Notebook page={page} close={() => show(null)} />}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  header: { alignSelf: 'center', width: '100%', maxWidth: 610, paddingHorizontal: 18, paddingBottom: 6 },
  stats: { justifyContent: 'space-between', flexWrap: 'wrap', paddingHorizontal: 4, paddingVertical: 11 },
  statIcon: { width: 28, height: 28 },
  number: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 23 },
  banner: { flexDirection: 'row', borderRadius: 18, overflow: 'hidden', backgroundColor: mint, borderBottomWidth: 5, borderColor: edge },
  lesson: { paddingHorizontal: 16, paddingVertical: 11, flex: 1, gap: 3 },
  eyebrow: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 0.65 },
  title: { fontSize: 21, lineHeight: 26 },
  notebook: { alignItems: 'center', justifyContent: 'center', width: 56, borderLeftWidth: 2, borderLeftColor: '#0AB88D' },
  route: { paddingTop: 12, paddingBottom: 52, alignItems: 'center' },
  row: { width: '100%', alignItems: 'center', justifyContent: 'center', minHeight: 92, paddingVertical: 3 },
  divider: { width: '88%', maxWidth: 480, paddingVertical: 24 },
});
