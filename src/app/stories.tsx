import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { playSfx } from '@/audio/sfx';
import { getCourse } from '@/content/course';
import { Cover, Stars, type Story } from '@/features/stories/StoryShelf';
import { useAppStore } from '@/store/app-store';
import { CharacterFace } from '@/ui/Character';
import { Button, OptionButton, ProgressBar, Row, Screen, T } from '@/ui/components';
import { Mascot } from '@/ui/Mascot';
import { Appear, Celebration } from '@/ui/motion';
import { Phrase } from '@/ui/Phrase';
import { fonts, radius, space, useTheme } from '@/ui/theme';

import stories from '../../content/stories.json';

export default function Stories() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const router = useRouter();
  const { c } = useTheme();
  const scores = useAppStore(s => s.progress.storyScores);
  const story = stories.find(s => s.id === id);
  const owner = useAppStore(s => s.owner);
  const { width } = useWindowDimensions();
  if (story) return <Reader key={story.id + '-' + owner} story={story} from={from} />;
  return <Screen scroll>
    <Row>
      <Pressable accessibilityRole="button" accessibilityLabel="К повторению" style={styles.close} onPress={() => router.navigate('/practice')}>
        <Ionicons name="arrow-back" size={26} color={c.textMuted} />
      </Pressable>
      <T v="title" style={{ flex: 1 }}>Истории</T>
      <Ionicons name="star" color="#F7A900" size={22} />
      <T v="label">{stories.reduce((acc, s) => acc + (scores[s.id] ?? 0), 0)}/{stories.length * 3}</T>
    </Row>
    <View style={styles.grid}>
      {stories.map((s, i) => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={'Читать · ' + s.title}
        onPress={() => router.push({ pathname: '/stories', params: { id: s.id, from: 'library' } })}
        style={({ pressed }) => [styles.book, { backgroundColor: c.surface, borderColor: c.border,
          width: width < 360 ? '100%' : '48%', transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <Cover story={s} height={width > 640 ? 148 : 112} />
        <T v="label" style={{ flex: 1, fontFamily: fonts.bold }}>{s.title}</T>
        <Row style={{ justifyContent: 'space-between' }}>
          <Stars score={scores[s.id] ?? 0} />
          <T v="caption" muted>{scores[s.id] !== undefined ? '✓' : String(i + 1).padStart(2, '0')}</T>
        </Row>
      </Pressable>)}
    </View>
  </Screen>;
}

function Reader({ story, from }: { story: Story; from?: string }) {
  const router = useRouter();
  const { c } = useTheme();
  const { height, width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [reward, setReward] = useState(0);
  const scores = useAppStore(s => s.progress.storyScores);
  const { pools } = getCourse();
  const scene = story.pages[page];
  const answered = choice !== null;
  const library = () => from === 'library' && router.canGoBack() ? router.back() : router.replace('/stories');
  if (!scene) {
    const next = stories.find(s => scores[s.id] === undefined);
    return <Screen scroll edges={['top', 'bottom']}>
      <Appear kind="pop" style={{ gap: space.lg, alignItems: 'center', paddingVertical: 24 }}>
        <Mascot mood={score === 3 ? 'star' : 'happy'} size={134} />
        <Stars score={score} size={43} />
        {score === 3 && <Celebration />}
        <T v="title" style={{ textAlign: 'center' }}>{story.title}</T>
        <T style={{ textAlign: 'center', maxWidth: 410 }}>{story.ending}</T>
        <T v="heading" color={c.primary}>{score} из 3{reward ? '  ·  +' + reward + ' XP  ·  +' + (reward/3*2) + ' 💎' : ''}</T>
      </Appear>
      {next && <Button title={'Дальше · ' + next.title} onPress={() => router.replace({ pathname: '/stories', params: { id: next.id, from: from ?? '' } })} />}
      <Button title="Прочитать снова" kind="secondary" onPress={() => { setChoice(null); setPage(0); setScore(0); }} />
      <Button title="Все истории" kind="ghost" onPress={library} />
    </Screen>;
  }
  const lines = scene.lines.map(l => ({ speaker: l.speaker, item: pools.itemById.get(l.id)! }));
  function choose(i: number) {
    if (answered) return;
    setChoice(i);
    playSfx(i === scene.answer ? 'correct' : 'wrong');
  }
  function advance() {
    if (!answered) return;
    const points = score + Number(choice === scene.answer);
    if (page + 1 === story.pages.length) {
      const current = useAppStore.getState();
      setReward(Math.max(0, points - (current.progress.storyScores[story.id] ?? 0)) * 3);
      current.finishStory(story.id, points);
      playSfx('lessonDone');
    }
    setScore(points);
    setChoice(null);
    setPage(page + 1);
  }
  const correct = choice === scene.answer;
  return <SafeAreaView style={{ flex: 1 }}>
    <View style={styles.frame}>
      <Row>
        <Pressable accessibilityRole="button" accessibilityLabel="Закрыть историю" onPress={() => router.canGoBack() ? router.back() : library()} style={styles.close}>
          <Ionicons name="close" size={28} color={c.textMuted} />
        </Pressable>
        <View style={{ flex: 1 }}><ProgressBar value={(page + Number(answered)) / story.pages.length} color={c.hint} /></View>
        <T v="label">{page + 1} / {story.pages.length}</T>
      </Row>
      <ScrollView key={page} contentContainerStyle={{ paddingVertical: 10, gap: 13 }}>
        <Appear style={{ gap: 12 }}>
          {page === 0 && <Cover story={story} height={Math.min(width * 0.4, height * 0.19, 215)} />}
          <T v="heading">{story.title}</T>
          <T muted>{scene.lead}</T>
          {lines.map(({ speaker, item }, i) => {
            const left = speaker === 'seseg';
            return <Appear key={i} delay={100 + i * 120} style={[styles.line, { flexDirection: left ? 'row' : 'row-reverse' }]}>
              <CharacterFace id={left ? 'seseg' : 'bair'} />
              <View style={[styles.bubble, { backgroundColor: left ? c.surface : c.surfaceAlt, borderColor: c.border },
                left ? { borderBottomLeftRadius: 4 } : { borderBottomRightRadius: 4 }]}>
                <T v="caption" color={c.primary} style={{ fontFamily: fonts.bold }}>{left ? 'Сэсэг' : 'Баир'}</T>
                <Phrase item={item} translated={answered} />
              </View>
            </Appear>;
          })}
          <T v="heading">{scene.question}</T>
          {scene.options.map((o, i) => <OptionButton key={i} label={o} disabled={answered}
            state={!answered ? 'idle' : i === scene.answer ? 'correct' : i === choice ? 'wrong' : 'dim'} onPress={() => choose(i)} />)}
        </Appear>
      </ScrollView>
      {answered && <Appear style={{ paddingVertical: 10, gap: 10 }}>
        <View accessibilityLiveRegion="polite">
          <T v="label" color={correct ? c.success : c.error}>{correct ? 'Верно!' : 'Верный ответ — ' + scene.options[scene.answer]}</T>
        </View>
        <Button title={page + 1 === story.pages.length ? 'Финал' : 'Дальше'} onPress={advance} />
      </Appear>}
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 16 },
  book: { padding: 9, gap: 9, borderRadius: radius.lg, borderWidth: 2, borderBottomWidth: 5 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  frame: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 610, paddingHorizontal: space.lg, paddingTop: 6 },
  line: { gap: space.sm, alignItems: 'flex-end' },
  bubble: { borderRadius: 18, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, flexShrink: 1 },
});
