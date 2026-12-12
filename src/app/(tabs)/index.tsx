import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { getCourse, reviewableDueIds } from '@/content/course';
import { pathFor } from '@/features/path/beta';
import { WorldMap } from '@/features/world/WorldMap';
import { currentPlaceId, placeStates } from '@/features/world/world';
import { dateKey } from '@/lib/dates';
import { useAppStore } from '@/store/app-store';
import { latestSavedLesson, useSessionStore } from '@/store/session-store';
import { Button, Card, ProgressBar, Row, Screen, T } from '@/ui/components';
import { Mascot } from '@/ui/Mascot';
import { space, useTheme } from '@/ui/theme';

export default function PathScreen() {
  const router = useRouter();
  const { c } = useTheme();
  const { completedLessons: done, cards } = useAppStore(s => s.progress);
  const { units, lessons, next, allowed } = pathFor(done);
  const saved = useSessionStore(s => s.saved);
  const draft = latestSavedLesson(saved, getCourse().stamp);
  const stale = next && saved[next.id] && saved[next.id].stamp !== getCourse().stamp;
  const resume = draft && allowed(draft) ? lessons.find(l => l.id === draft) : undefined;
  const current = resume ?? next;
  const chapter = units.find(u => current && u.lessons.includes(current));
  const [expanded, expand] = useState<string | null>(null);
  const count = lessons.filter(l => done[l.id]).length;
  const due = reviewableDueIds(cards, dateKey(), 20).length;
  const review = !resume && due > 0;
  const places = placeStates(units, done);
  const location = currentPlaceId(places, current?.id ?? null);
  function open(id: string) {
    useAppStore.getState().updateSettings({ onboarded: true });
    router.push({ pathname: '/lesson/[id]', params: { id } });
  }
  return <Screen scroll>
    <Row style={{ justifyContent: 'space-between' }}>
      <T v="heading">Бурятский · Бета</T>
      <T muted>{count} из {lessons.length}</T>
    </Row>
    <ProgressBar value={count / lessons.length} />
    <Card style={{ gap: space.md }}>
      <Row>
        <View style={{ flex: 1, gap: space.xs }}>
          <T v="label" color={c.primary}>{review ? 'Сегодня' : chapter?.title ?? 'Все главы пройдены'}</T>
          <T v="title">{review ? 'Вспомним слова' : current?.title ?? 'Курс завершён!'}</T>
        </View>
        <Mascot mood={count ? 'happy' : 'wave'} size={86} />
      </Row>
      <T>{review ? `Карточек на занятие — ${due}. После них продолжим курс.` : current?.id === 'route-l1' ? 'На встрече с Сэсэг научимся здороваться и отвечать на приветствие.' : current ? `Задача — ${current.skill}.` : 'Закрепите слова в разговорных сценах или повторите любимый урок.'}</T>
      <Button title={review ? 'Повторить сейчас' : resume ? 'Продолжить урок' : !current ? 'Открыть повторение' : count ? 'Следующий урок' : 'Начать'} onPress={() => review ? router.push('/review-session') : current ? open(current.id) : router.push('/practice')} />
    </Card>
    {stale && <T muted>Задания обновились. Этот урок начнётся заново, пройденные уроки и баллы сохранены.</T>}
    <T v="caption" muted>Тексты и озвучка проходят сверку. Записи есть у части слов. Найдите их в словаре по фильтру «С записью».</T>
    <T v="heading">Главы</T>
    <T v="caption" muted>Открываются по порядку. Знак ↻ означает, что урок можно пройти ещё раз.</T>
    {units.map((u, i) => {
      const n = u.lessons.filter(l => done[l.id]).length;
      const visible = expanded === u.id || (expanded === null && chapter === u);
      return <Card key={u.id} style={{ gap: space.sm }}>
        <Button kind="ghost" title={`${i + 1}. ${u.title} · ${n}/${u.lessons.length}  ${visible ? '−' : '+'}`} onPress={() => expand(visible ? '' : u.id)} />
        {visible && u.lessons.map(l => done[l.id] ?
          <Button key={l.id} kind="secondary" title={`↻ ${l.title}`} onPress={() => open(l.id)} /> :
          l === next && (review || resume && resume !== next) ? <Button key={l.id} kind="secondary" title={l.title} onPress={() => open(l.id)} /> :
          <T key={l.id} muted={l !== next}>{l === next ? '▶' : '·'}  {l.title}</T>)}
      </Card>;
    })}
    <T v="heading">По Бурятии</T>
    <T muted>Откройте место по пути, чтобы узнать о нём и найти связанные уроки.</T>
    <WorldMap states={places} current={location} />
  </Screen>;
}
