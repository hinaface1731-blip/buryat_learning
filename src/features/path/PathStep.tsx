import { Person } from '@/features/character/Person';
import { type Look } from '@/store/wardrobe';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/ui/components';
import { Appear, NATIVE_DRIVER, useReduceMotion } from '@/ui/motion';
import { fonts, useTheme } from '@/ui/theme';

export const mint = '#23D9A2';
export const edge = '#049174';

function LessonRing({ fraction }: { fraction: number }) {
  const { scheme } = useTheme();
  const track = scheme === 'dark' ? '#344D5C' : '#D5E4EA';
  // Six rounded sections, filled clockwise according to the saved exercise cursor.
  const point = (angle: number) => [54 + 49 * Math.sin(angle), 54 - 49 * Math.cos(angle)].join(' ');
  function arc(start: number, end: number, color: string) {
    return `<path d="M${point(start)} A49 49 0 0 1 ${point(end)}" stroke="${color}"/>`;
  }
  const segments = Array.from({ length: 6 }, (_, i) => {
    const start = i * Math.PI / 3 + 0.11;
    const end = (i + 1) * Math.PI / 3 - 0.11;
    const filled = Math.min(end, fraction * 2 * Math.PI);
    return arc(start, end, track) + (filled > start ? arc(start, filled, mint) : '');
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="108" height="108" fill="none" stroke-width="7" stroke-linecap="round">${segments.join('')}</svg>`;
  return <View style={StyleSheet.absoluteFill} accessibilityRole="progressbar" accessibilityLabel="Прогресс урока"
    aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}>
    <Image source={{ uri: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) }} style={StyleSheet.absoluteFill} accessibilityLabel="" />
  </View>;
}

export function Friend({ size, look }: { size: number; look?: Look | null }) {
  const reduce = useReduceMotion();
  const [offset] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduce) return;
    const float = Animated.loop(Animated.sequence([-5, 0].map(toValue =>
      Animated.timing(offset, { toValue, duration: 1450, useNativeDriver: NATIVE_DRIVER }))));
    float.start();
    return () => float.stop();
  }, [offset, reduce]);
  return <Animated.View style={{ transform: [{ translateY: reduce ? 0 : offset }] }}>
    {look ? <Person look={look} height={size} /> : <Image source={require('../../../assets/sain/path/pup.svg')} accessibilityLabel="" contentFit="contain" style={{ width: size, height: size }} />}
  </Animated.View>;
}

type StepProps = {
  title: string;
  action?: string;
  done: boolean;
  available: boolean;
  fraction: number;
  onPress: () => void;
};

export function PathStep({ title, action, done, available, fraction, onPress }: StepProps) {
  const { c, scheme } = useTheme();
  const dark = scheme === 'dark';
  const star = !!action || (!done && available);
  const face = star ? mint : done ? '#FFC338' : dark ? '#364C5A' : '#DCE7EC';
  const base = star ? edge : done ? '#E99B1A' : dark ? '#253947' : '#B8CED9';
  const icon = star ? 'star' : done ? 'checkmark' : 'lock-closed';
  return <View style={styles.center}>
    {action && <Appear kind="pop" style={{ alignItems: 'center', marginBottom: 4 }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={action} hitSlop={4}
        style={({pressed}) => [styles.callout, { backgroundColor: pressed ? c.surfaceAlt : c.surface, borderColor: c.border }]}>
        <T v="label" color={c.primary} style={{ textAlign: 'center', fontFamily: fonts.bold }}>{action}</T>
      </Pressable>
      <View pointerEvents="none" style={[styles.tail, { borderColor: c.border, backgroundColor: c.surface }]} />
    </Appear>}
    <View style={[styles.center, { height: action ? 108 : 88, width: 108 }]}>
      {action && <LessonRing fraction={fraction} />}
      <Pressable accessibilityRole="button" accessibilityLabel={title}
        accessibilityHint={action ?? (done ? 'Повторить урок' : available ? 'Начать урок' : 'Узнать, когда откроется урок')}
        onPress={onPress} style={({ pressed }) => [styles.step, { backgroundColor: face, borderBottomColor: base,
          borderBottomWidth: pressed ? 3 : 9, height: pressed ? 64 : 70, marginTop: pressed ? 6 : 0 }]}>
        {available && <View style={styles.shine} />}
        <Ionicons name={icon} size={available ? 37 : 29} color={available ? '#fff' : dark ? '#607B89' : '#92ABBA'} />
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  step: { width: 77, borderRadius: 43, alignItems: 'center', justifyContent: 'center' },
  shine: { position: 'absolute', top: 10, left: 10, width: 13, height: 6, borderRadius: 5, transform: [{ rotate: '-34deg' }], backgroundColor: '#ffffff65' },
  callout: { borderWidth: 2, borderRadius: 14, minHeight: 40, paddingHorizontal: 15, paddingVertical: 6, justifyContent: 'center' },
  tail: { width: 13, height: 13, borderRightWidth: 2, borderBottomWidth: 2, transform: [{ rotate: '45deg' }], marginTop: -7.5 },
});
