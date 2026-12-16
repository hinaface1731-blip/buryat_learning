import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { View, useWindowDimensions } from 'react-native';

import { Row, T } from './components';
import { useReduceMotion } from './motion';
import { fonts, useTheme } from './theme';

export function Brand({ label }: { label?: string }) {
  const { c } = useTheme();
  return <Row style={{ flexWrap: 'wrap' }}>
    <Image source={require('../../assets/sain/sun.svg')} style={{ width: 43, height: 40 }} accessibilityLabel="" />
    <T v="title" color={c.primary} style={{ letterSpacing: -1.5, transform: [{ rotate: '-4deg' }] }}>Сайн!</T>
    {label && <T v="caption" muted style={{ fontFamily: fonts.medium, marginLeft: 5 }}>{label}</T>}
  </Row>;
}

/** Extra sky above the drawing keeps long utterances clear of the seal. */
export function Baikal({ children, compact = false }: { children?: ReactNode; compact?: boolean }) {
  const still = useReduceMotion();
  const { width, height } = useWindowDimensions();
  const large = width >= 820;
  const h = large ? compact ? 208 : 264 : Math.min(height < 710 ? 124 : 171, (width - 32) * 0.49);
  return <View style={{ backgroundColor: '#c6f2ff', borderRadius: large ? 30 : 23, overflow: 'hidden' }}>
    {children && <View style={{ alignSelf: 'center', alignItems: 'center', maxWidth: '100%', paddingHorizontal: 12, paddingTop: 16 }}>
      <View style={{ backgroundColor: 'white', borderRadius: 19, paddingHorizontal: 15, paddingVertical: 5, borderBottomWidth: 3, borderBottomColor: '#A5DCF1' }}>
        {children}
      </View>
      <View style={{ backgroundColor: 'white', width: 17, height: 17, marginTop: -13, transform: [{rotate: '45deg'}] }} />
    </View>}
    <Image accessibilityLabel="" source={still ? require('../../assets/sain/quiet.svg') : require('../../assets/sain/bay.svg')}
      style={{ height: Math.max(h, 108), width: '100%', marginTop: 6 }} contentFit="cover" loading="eager" />
  </View>;
}
