import stories from '../../content/stories.json';
import { pathFor } from '@/features/path/beta';
import { useAppStore } from '@/store/app-store';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { playSfx } from '@/audio/sfx';
import { getCourse } from '@/content/course';
import type { LastResult } from '@/store/last-result';
import { useLastResult } from '@/store/last-result';
import { MASTERY_THRESHOLD } from '@/store/logic';
import { ART } from '@/ui/art';
import { Button, Card, ProgressBar, Row, Screen, T } from '@/ui/components';
import { Mascot } from '@/ui/Mascot';
import { Appear, Celebration } from '@/ui/motion';
import { space, useTheme } from '@/ui/theme';

function headline(r: LastResult): { title: string; note?: string } {
  const threshold = Math.round(MASTERY_THRESHOLD * 100);
  if (r.outOfHearts) return { title: 'Сердечки закончились', note: 'Урок не засчитан. Сердечки восстановятся завтра; повторять можно без ограничений.' };
  if (r.practice) return { title: 'Практика завершена', note: 'Урок не засчитан, но слова уже в повторении.' };
  if (r.kind === 'review') return { title: 'Повторение завершено' };
  if (r.mastered) return { title: r.skill ? `Теперь вы умеете ${r.skill}` : 'Урок освоен' };
  return { title: 'Занятие завершено', note: r.skill ? `Ещё немного — и вы уверенно сможете ${r.skill}. Следующий урок открыт, а короткое повторение ошибок закрепит этот.` : `Следующий урок открыт, но этот пока не закреплён: точность ниже ${threshold}%. Короткое повторение ошибок поможет.` };
}

export default function ResultScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const result = useLastResult((s) => s.result);
  const { pools, content } = getCourse();
  const { next } = pathFor(useAppStore(s => s.progress.completedLessons));
  const rewarded = !!result?.chapter || !!result?.achievements.length;

  const finished = !!result && !result.outOfHearts;
  useEffect(() => {
    if (finished) playSfx(rewarded ? 'reward' : 'lessonDone');
    if (rewarded && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }, [finished, rewarded]);

  if (!result) {
    return (
      <Screen>
        <Button title="На главную" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  const story = !result.practice && !result.outOfHearts && stories.find(s => s.after === result.lessonId);
  const mistakes = result.mistakes.map((id) => {
    const item = pools.itemById.get(id);
    if (item) return { id, buryat: item.buryat, russian: item.russian };
    const s = content.sentenceById.get(id);
    return { id, buryat: s?.buryat ?? id, russian: s?.translation ?? '' };
  });
  const { title, note } = headline(result);

  return (
    <Screen scroll edges={['top', 'bottom']}>
      <View style={{ gap: space.xs, marginTop: space.md, alignItems:'center' }}>
        <Appear kind="pop">
          {finished && result.mastered && <Celebration />}
          <Mascot mood={result.outOfHearts || !result.mastered ? 'support' : result.kind === 'lesson' && !result.practice ? 'star' : 'happy'} size={132} />
        </Appear>
        <T v="title" style={{textAlign:"center"}}>{title}</T>
        <T muted>{result.title}</T>
      </View>
      {result.crystals > 0 && <Button kind="secondary"
        title={'+' + result.crystals + ' 💎  ·  ' + (result.newPiece ? 'Пазл ' + result.newPiece + '/4' : 'Гардероб')}
        onPress={() => router.push(result.newPiece === 4 ? '/puzzle' : '/wardrobe')} />}
      {result.chapter && (
        <Appear kind="pop" delay={200}>
          <Card style={{ alignItems: 'center', borderColor: c.accent, borderWidth: 2 }}>
            <Image source={ART[result.chapter.badge ?? 'mascot-graduate']} style={{ width: 112, height: 112 }} contentFit="contain" loading="eager" accessibilityLabel="" accessible={false} />
            <T v="caption" muted>
              Глава пройдена
            </T>
            <T v="heading" style={{ textAlign: 'center' }}>
              {result.chapter.title}
            </T>
          </Card>
        </Appear>
      )}
      {result.achievements.length > 0 && (
        <Appear delay={350}>
          <Card>
            <T v="label">{result.achievements.length === 1 ? 'Новое достижение' : 'Новые достижения'}</T>
            {result.achievements.map((a) => (
              <Row key={a.id} gap={space.md}>
                <Image source={ART[a.art]} style={{ width: 44, height: 44 }} contentFit="contain" loading="eager" accessibilityLabel="" accessible={false} />
                <T style={{ flex: 1 }}>{a.title}</T>
              </Row>
            ))}
          </Card>
        </Appear>
      )}
      {result.first && result.first.answered > 0 && <Card>
        <T v="label" color={c.primary}>Самостоятельно с первой попытки · {result.first.correct} из {result.first.answered}</T>
        <ProgressBar value={result.first.correct / result.first.answered} />
        {!!result.first.assisted && <T muted>С подсказкой · {result.first.assisted}</T>}
        {!!result.first.recovered && <T muted>Получилось при повторении · {result.first.recovered}</T>}
      </Card>}
      <Row gap={space.md}>
        <Card style={{ flex: 1 }}>
          <T v="caption" muted>
            Точность
          </T>
          <T v="title">{Math.round(result.accuracy * 100)}%</T>
        </Card>
        <Card style={{ flex: 1 }}>
          <T v="caption" muted>
            Опыт
          </T>
          <T v="title" color={c.accent}>
            +{result.xp} XP
          </T>
        </Card>
      </Row>
      {note && <T muted>{note}</T>}
      {mistakes.length > 0 ? (
        <Card>
          <T v="label">Ошибки — уже добавлены в «Повторение»</T>
          {mistakes.map((m) => (
            <Row key={m.id} style={{ justifyContent: 'space-between' }}>
              <T v="buryat">{m.buryat}</T>
              <T muted>{m.russian}</T>
            </Row>
          ))}
        </Card>
      ) : (
        <T muted>Без ошибок.</T>
      )}
      {mistakes.length > 0 && <Button title="Повторить ошибки" kind="secondary" onPress={() => router.replace({ pathname: '/review-session', params: { mistakes: '1' } })} />}
      {!next && <T v="heading">Все главы бета-курса пройдены!</T>}
      {result.outOfHearts || !next ? <Button title="К тренировкам" onPress={() => router.replace('/practice')} /> :
        <Button title={`Следующий урок · ${next.title}`} onPress={() => router.replace({ pathname: '/lesson/[id]', params: { id: next.id } })} />}
      {story && <Button kind="secondary" title={'История · ' + story.title} onPress={() => router.replace({ pathname: '/stories', params: { id: story.id } })} />}
      <Button kind="ghost" title="К курсу" onPress={() => router.replace('/')} />
    </Screen>
  );
}
