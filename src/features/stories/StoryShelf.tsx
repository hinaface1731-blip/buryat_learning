import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAppStore } from '@/store/app-store';
import { ART } from '@/ui/art';
import { Row, T } from '@/ui/components';
import { fonts, radius, space, useTheme } from '@/ui/theme';

import stories from '../../../content/stories.json';

export type Story = (typeof stories)[number];

export function Stars({ score, size = 19 }: { score: number; size?: number }) {
  const { c } = useTheme();
  return <View accessible accessibilityLabel={'Звёзды ' + score + ' из 3'} style={{ flexDirection: 'row', gap: 3 }}>
    {[1, 2, 3].map(n => <Ionicons key={n} name={n <= score ? 'star' : 'star-outline'}
      color={n <= score ? '#F7A900' : c.textMuted} size={size} />)}
  </View>;
}

export function Cover({ story, height }: { story: Story; height: number }) {
  const scene = story.art.startsWith('scene-');
  return <View style={{ backgroundColor: story.color, height, overflow: 'hidden', borderRadius: radius.md }}>
    <Image source={ART[story.art]} style={{ width: '100%', height: scene ? height : height * 0.84, alignSelf: 'center', marginTop: scene ? 0 : height * 0.08 }}
      contentFit={scene ? 'cover' : 'contain'} accessibilityLabel="" />
  </View>;
}

export function StoryShelf() {
  const { c } = useTheme();
  const router = useRouter();
  const scores = useAppStore(s => s.progress.storyScores);
  const completed = stories.filter(s => scores[s.id] !== undefined).length;
  const featured = stories.find(s => scores[s.id] === undefined) ?? stories.find(s => scores[s.id] < 3) ?? stories[0];
  return <View style={{ gap: space.sm }}>
    <Row style={{ justifyContent: 'space-between' }}>
      <T v="heading">Истории</T>
      <Pressable accessibilityRole="button" onPress={() => router.push('/stories')} accessibilityLabel="Все истории"
        style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 }}>
        <T v="label" color={c.hint}>Все · {completed}/{stories.length}</T>
        <Ionicons name="chevron-forward" color={c.hint} size={18} />
      </Pressable>
    </Row>
    <Pressable accessibilityRole="button" accessibilityLabel={'Читать · ' + featured.title}
      onPress={() => router.push({ pathname: '/stories', params: { id: featured.id } })}
      style={({ pressed }) => [styles.banner, { backgroundColor: c.hintBg, borderBottomColor: c.border, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <View style={{ flex: 1.15 }}><Cover story={featured} height={138} /></View>
      <View style={{ flex: 1, gap: 9, paddingVertical: 6 }}>
        <T v="caption" color={c.hint} style={{ fontFamily: fonts.bold }}>3 СЦЕНЫ</T>
        <T v="heading" style={{ lineHeight: 24 }}>{featured.title}</T>
        <Row gap={5}><Ionicons name="play-circle" color={c.hint} size={24} /><T v="label" color={c.hint}>Читать</T></Row>
      </View>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 10, borderRadius: radius.lg, borderBottomWidth: 4 },
});
