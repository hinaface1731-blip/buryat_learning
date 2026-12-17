import { Crystals } from '@/features/character/Studio';
import { rewards } from '@/store/wardrobe';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EventBanner } from '@/features/path/EventBanner';
import { dateKey } from '@/lib/dates';
import { useAppStore } from '@/store/app-store';
import { dailyQuests, weeklyChallenge } from '@/store/quests';
import { Row, T } from '@/ui/components';
import { days } from '@/ui/labels';
import { Appear, useReduceMotion } from '@/ui/motion';
import { fonts, useTheme } from '@/ui/theme';

const chests = [
  require('../../../assets/sain/path/sky.svg'),
  require('../../../assets/sain/path/iris.svg'),
  require('../../../assets/sain/path/sun.svg'),
];

function Meter({ value, target, label, weekly = false }: { value: number; target: number; label: string; weekly?: boolean }) {
  const { scheme } = useTheme();
  const dark = weekly || scheme === 'dark';
  const track = dark ? '#334858' : '#DFEBF2';
  const ink = dark ? '#DBE9F1' : '#335067';
  const color = weekly ? '#BC93FF' : '#46E7AE';
  const reduce = useReduceMotion();
  const [fill] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animation = Animated.timing(fill, { toValue: value / target, duration: reduce ? 0 : 460, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [value, target, fill, reduce]);

  return <View accessibilityRole={weekly ? 'progressbar' : undefined} accessibilityLabel={weekly ? label : undefined}
    aria-valuemin={weekly ? 0 : undefined} aria-valuemax={weekly ? target : undefined} aria-valuenow={weekly ? value : undefined}
    style={{ backgroundColor: track, borderRadius: 16, height: weekly ? 22 : 24, justifyContent: 'center' }}>
    <Animated.View style={{
      position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 16, overflow: 'hidden', backgroundColor: color,
      width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
    }}>
      <View style={{ marginHorizontal: 8, marginTop: 4, height: 4, borderRadius: 4, backgroundColor: '#ffffff55' }} />
    </Animated.View>
    {weekly ? [1, 2, 3].map(i => {
      const n = Math.round(i * target / 3);
      return <View key={n} style={[styles.tick, { right: `${(3-i)*100/3}%`, backgroundColor: value >= n ? color : track }]}>
        <T v="caption" color={value >= n ? '#291643' : ink} style={styles.bold}>{n}</T>
      </View>;
    }) : <View style={{ alignSelf: 'center', backgroundColor: value === target ? color : track, borderRadius: 11, paddingHorizontal: 6 }}>
      <T v="caption" color={value === target ? '#093F39' : ink} style={styles.bold}>{value} / {target}</T>
    </View>}
  </View>;
}

export default function Quests() {
  const { c } = useTheme();
  const router = useRouter();
  const compact = useWindowDimensions().height < 720;
  const progress = useAppStore(s => s.progress);
  const { gems, active: puzzle } = rewards(progress);
  const goal = useAppStore(s => s.settings.dailyGoal);
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    const update = () => setNow(new Date());
    update();
    const timer = setInterval(update, 10000);
    return () => clearInterval(timer);
  }, []));
  const today = dateKey(now);
  const quests = dailyQuests(progress, today, goal);
  const week = weeklyChallenge(progress, today);
  const minutes = Math.ceil((new Date(now).setHours(24, 0, 0, 0) - now.getTime()) / 60000);
  const clock = minutes >= 60 ? Math.floor(minutes / 60) + ' ч ' + (minutes % 60) + ' мин' : minutes + ' мин';

  return <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top']}>
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ backgroundColor: '#703FBB' }}>
        <View style={[styles.column, { paddingTop: compact ? 4 : 20, paddingBottom: compact ? 17 : 28 }]}>
          <Row gap={0}>
            <View style={{ flex: 1, gap: 7 }}>
              <T v="title" color="white" style={{ fontSize: 26, lineHeight: 32 }}>Цель недели</T>
              <Row gap={6}>
                <Ionicons name={week.done ? 'checkmark-circle' : 'time-outline'} color="white" size={18} />
                <T v="label" color="white">{week.done ? 'Выполнено' : 'Ещё ' + days(week.daysLeft)}</T>
              </Row>
            </View>
            <View style={{ height: 95, width: 94 }}>
              <Image source={require('../../../assets/sain/path/pup.svg')} accessibilityLabel="" style={{ width: 95, height: 106, transform: [{rotate: '10deg'}] }} contentFit="contain" />
            </View>
          </Row>
          <View style={{ backgroundColor: '#122333', paddingHorizontal: 18, paddingTop: 17, paddingBottom: 26, gap: 17, borderRadius: 20 }}>
            <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <T v="label" color="white" style={styles.bold}>Наберите {week.target} XP</T>
              <T v="label" color="#D6B2FF" style={styles.bold}>{week.value} / {week.target}</T>
            </Row>
            <Meter weekly {...week} label="Опыт за неделю" />
          </View>
        </View>
      </View>
      <View style={[styles.column, { gap: compact ? 10 : 22, paddingTop: compact ? 16 : 28 }]}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <T v="heading" style={styles.bold}>Задания дня</T>
          <Row gap={4}>
            <Ionicons name="time-outline" size={17} color={c.textMuted} />
            <T v="caption" muted style={styles.bold}>{clock}</T>
          </Row>
        </Row>
        {quests.map((q, i) => <Pressable key={q.id} accessibilityRole="button"
          onPress={() => router.navigate(q.id === 'review' ? '/practice/words' : '/')}
          style={({pressed}) => ({ opacity: pressed ? 0.7 : 1, paddingVertical: 5 })}>
          <Row gap={15}>
            <View style={{ flex: 1, gap: 11 }}>
              <T v="label" style={{ fontSize: 18, lineHeight: 25, fontFamily: fonts.semibold }}>{q.title}</T>
              <Meter {...q} label={q.title} />
            </View>
            <View>
              <Image source={chests[i]} style={{ width: 58, height: 58 }} accessibilityLabel="" />
              {q.done && <Appear kind="pop" style={{ position: 'absolute', right: -3, bottom: -3, backgroundColor: c.bg, borderRadius: 20 }}>
                <Ionicons aria-hidden name="checkmark-circle" size={26} color={c.success} />
              </Appear>}
            </View>
          </Row>
        </Pressable>)}
        <Row style={{justifyContent:'space-between'}}><T v="label" color={c.primary}>Все три за день · +15 💎</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Гардероб" onPress={()=>router.push('/wardrobe')}><Crystals value={gems} /></Pressable>
        </Row>
        <Pressable accessibilityRole="button" accessibilityLabel={'Пазл '+puzzle.title} onPress={()=>router.push('/puzzle')}
          style={{backgroundColor:c.surfaceAlt,borderRadius:18,padding:12}}>
          <Row><Ionicons name="extension-puzzle" color={c.primary} size={36}/>
            <View style={{flex:1}}><T v="heading">Пазл «{puzzle.title}»</T><T muted>{puzzle.solved ? 'Все пазлы собраны' : puzzle.pieces===4 ? 'Соберите картинку' : 'Детали за уроки · '+puzzle.pieces+'/4'}</T></View>
            <Ionicons name="chevron-forward" size={22} color={c.textMuted}/></Row>
        </Pressable>
        <EventBanner today={today} />
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: 610, paddingHorizontal: 22, alignSelf: 'center' },
  bold: { fontFamily: fonts.semibold },
  tick: { position: 'absolute', width: 34, height: 34, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
});
