import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { useAppStore } from '@/store/app-store';
import { activeEvent } from '@/store/events';
import { ART } from '@/ui/art';
import { Button, Card, Row, T } from '@/ui/components';
import { days } from '@/ui/labels';
import { space, useTheme } from '@/ui/theme';

/** Баннер сезонного события с тематической тренировкой. */
export function EventBanner({ today }: { today: string }) {
  const { c } = useTheme();
  const router = useRouter();
  const joined = useAppStore((s) => s.progress.events);
  const active = activeEvent(today);
  if (!active) return null;
  const { event, season, daysLeft } = active;
  return (
    <Card style={{ borderColor: c.accent, borderWidth: 1.5 }}>
      <Row gap={space.md}>
        <Image source={ART[event.badge]} style={{ width: 56, height: 56 }} contentFit="contain" loading="eager" accessibilityLabel="" accessible={false} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="caption" color={c.accent}>
            Событие · ещё {days(daysLeft)}
          </T>
          <T v="heading">{event.title}</T>
          <T v="caption" muted>
            {event.description}
          </T>
        </View>
      </Row>
      <Button
        kind={joined[season] ? 'secondary' : 'primary'}
        title={joined[season] ? 'Повторить слова праздника' : 'Праздничная тренировка'}
        onPress={() => router.push({ pathname: '/practice/[section]', params: { section: 'event', d: event.id } })}
      />
    </Card>
  );
}
