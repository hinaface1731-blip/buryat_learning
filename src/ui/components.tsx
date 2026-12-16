import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useAppStore } from '@/store/app-store';

import { usePressMotion, useReduceMotion } from './motion';
import { fonts, radius, space, useTheme } from './theme';

type TextVariant = 'title' | 'heading' | 'body' | 'caption' | 'buryat' | 'buryatLarge' | 'label';

const textStyles: Record<TextVariant, TextStyle> = {
  title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 36 },
  heading: { fontFamily: fonts.semibold, fontSize: 21, lineHeight: 27 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23 },
  caption: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: fonts.medium, fontSize: 16, lineHeight: 21 },
  buryat: { fontFamily: fonts.semibold, fontSize: 22, lineHeight: 30 },
  buryatLarge: { fontFamily: fonts.bold, fontSize: 32, lineHeight: 40 },
};

export function T({ v = 'body', muted, color, style, children, ...rest }: { v?: TextVariant; muted?: boolean; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; selectable?: boolean; numberOfLines?: number }) {
  const { c } = useTheme();
  return (
    <Text accessibilityRole={v === 'title' ? 'header' : undefined} style={[textStyles[v], { color: color ?? (muted ? c.textMuted : c.text) }, style]} {...rest}>
      {children}
    </Text>
  );
}

export function Screen({ children, scroll = false, edges, wide = false }: { wide?: boolean; children: ReactNode; scroll?: boolean; edges?: ('top' | 'bottom')[] }) {
  const { c } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={edges ?? ['top']}>
      {scroll ? (
        <ScrollView contentContainerStyle={[styles.screenPad, wide && { maxWidth: 1080 }]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.screenPad, { flex: 1 }]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, style]}>{children}</View>;
}

type ButtonKind = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({ title, onPress, kind = 'primary', disabled, style, accessibilityLabel }: { title: string; onPress: () => void; kind?: ButtonKind; disabled?: boolean; style?: StyleProp<ViewStyle>; accessibilityLabel?: string }) {
  const { c } = useTheme();
  const bg = { primary: c.primary, secondary: c.surfaceAlt, ghost: 'transparent', danger: c.errorBg }[kind];
  const fg = { primary: c.onPrimary, secondary: c.text, ghost: c.primary, danger: c.error }[kind];
  const motion = usePressMotion();
  return (
    <Animated.View style={motion.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={motion.onPressIn}
        onPressOut={motion.onPressOut}
        style={({ pressed }) => [styles.button, { backgroundColor: disabled ? c.surfaceAlt : bg,
          borderBottomColor: kind === 'primary' && !disabled ? c.edge : c.border,
          borderBottomWidth: kind === 'ghost' ? 0 : pressed ? 1 : 4,
          marginTop: pressed && kind !== 'ghost' ? 3 : 0,
          minHeight: pressed && kind !== 'ghost' ? 49 : 52 }, style]}>
        <Text style={[textStyles.label, { fontFamily: fonts.semibold, fontSize: 17, color: disabled ? c.textMuted : fg, textAlign: 'center' }]}>{title}</Text>
      </Pressable>
    </Animated.View>
  );
}

export type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'dim';

export function OptionButton({ label, state = 'idle', onPress, disabled, buryat }: { label: string; state?: OptionState; onPress: () => void; disabled?: boolean; buryat?: boolean }) {
  const { c } = useTheme();
  const palette = {
    idle: { bg: c.surface, border: c.border, fg: c.text },
    selected: { bg: c.surfaceAlt, border: c.primary, fg: c.text },
    correct: { bg: c.successBg, border: c.success, fg: c.text },
    wrong: { bg: c.errorBg, border: c.error, fg: c.text },
    dim: { bg: c.surface, border: c.border, fg: c.textMuted },
  }[state];
  const motion = usePressMotion(state === 'correct' ? 'bounce' : null);
  return (
    <Animated.View style={motion.style}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled, selected: state === 'selected' }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={motion.onPressIn}
        onPressOut={motion.onPressOut}
        style={({ pressed }) => [styles.option, { backgroundColor: palette.bg, borderColor: palette.border, borderBottomWidth: pressed ? 2 : 4, paddingTop: pressed ? 13 : 11, opacity: pressed ? 0.85 : 1 }]}>
        <Text style={[buryat ? textStyles.buryat : textStyles.body, { flexShrink: 1, fontFamily: fonts.semibold, color: palette.fg, fontSize: buryat ? 19 : 17 }]}>{label}</Text>
        {(state === 'correct' || state === 'wrong') && <Text style={{ color: palette.border, fontSize: 19, marginLeft: 6 }}>{state === 'correct' ? '✓' : '×'}</Text>}
      </Pressable>
    </Animated.View>
  );
}

export function ProgressBar({ value, color }: { value: number; color?: string }) {
  const { c } = useTheme();
  const reduce = useReduceMotion();
  const clamped = Math.max(0, Math.min(1, value));
  const [fill] = useState(() => new Animated.Value(clamped));
  useEffect(() => {
    // Ширину нативный драйвер анимировать не умеет.
    const anim = Animated.timing(fill, { toValue: clamped, duration: reduce ? 0 : 320, useNativeDriver: false });
    anim.start();
    return () => anim.stop();
  }, [fill, clamped, reduce]);
  const width = fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.progressTrack, { backgroundColor: c.surfaceAlt }]} accessibilityRole="progressbar" accessibilityLabel="Прогресс" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped * 100)}>
      <Animated.View style={[styles.progressFill, { width, backgroundColor: color ?? c.primary }]} />
    </View>
  );
}

/** Показывать ли пометку «не проверено» (всегда в dev, в релизе — по настройке). */
export function useShowUnverified(): boolean {
  const setting = useAppStore((s) => s.settings.showUnverified);
  return __DEV__ || setting;
}

export function UnverifiedBadge({ verified, label = 'не проверено носителем' }: { verified: boolean; label?: string }) {
  const { c } = useTheme();
  const show = useShowUnverified();
  if (verified || !show) return null;
  return (
    <View style={[styles.badge, { backgroundColor: c.warningBg }]} accessibilityLabel={label}>
      <Text style={[textStyles.caption, { color: c.warning }]}>{label}</Text>
    </View>
  );
}

export function Row({ children, style, gap = space.sm }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  screenPad: { alignSelf: 'center', width: '100%', maxWidth: 740, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.xl, gap: space.lg },
  card: { borderRadius: radius.lg, borderWidth: 1.5, padding: space.lg, gap: space.sm },
  button: { borderRadius: radius.md, paddingVertical: 11, paddingHorizontal: space.lg, minHeight: 50, justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', borderRadius: radius.md, borderWidth: 1.5, paddingVertical: 11, paddingHorizontal: space.lg, minHeight: 54, justifyContent: 'space-between' },
  progressTrack: { height: 12, borderRadius: 8, overflow: 'hidden', flexGrow: 1, flexShrink: 1 },
  progressFill: { height: 12, borderRadius: 8 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.sm },
});
