import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { getCourse, reviewableDueIds } from '@/content/course';
import { pathFor } from '@/features/path/beta';
import { WorldMap } from '@/features/world/WorldMap';
import { currentPlaceId, placeStates } from '@/features/world/world';
import { dateKey } from '@/lib/dates';
import { useAppStore } from '@/store/app-store';
import { latestSavedLesson, useSessionStore } from '@/store/session-store';
import { Button, Card, ProgressBar, Row, Screen, T } from '@/ui/components';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Brand, Baikal } from '@/ui/Baikal';
import { Appear } from '@/ui/motion';
import { QuestsCard } from '@/features/path/QuestsCard';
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
  const { width, fontScale } = useWindowDimensions();
  const wide = width >= 820 && fontScale < 1.4;
  const [map, showMap] = useState(false);
  return <Screen scroll wide>
    <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginVertical: 6 }}>
      <Brand label="Бурятский · Бета" />
      {wide && <T v="label" muted>{count} из {lessons.length} уроков</T>}
    </Row>
    <View style={{ flexDirection: wide ? 'row' : 'column', gap: wide ? 32 : 20 }}>
      <View style={{ ...(wide && { flex: 1 }), gap: 16 }}>
        <Baikal />
        <View style={{ gap: 9 }}>
          <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <T v="label" color={c.primary}>{review ? 'Сегодня' : chapter?.title ?? 'Все главы пройдены'}</T>
            {!wide && <T v="caption" muted>{count} из {lessons.length}</T>}
          </Row>
          <ProgressBar value={count / lessons.length} />
        </View>
        <View style={{ gap: space.sm }}>
          <T v="title">{review ? 'Вспомним слова' : current?.title ?? 'Курс завершён!'}</T>
          <T muted>{review ? `Карточек на занятие — ${due}. После них продолжим курс.` : current?.id === 'route-l1' ? 'На встрече с Сэсэг научимся здороваться и отвечать на приветствие.' : current ? `Задача — ${current.skill}.` : 'Закрепите слова в разговорных сценах или повторите любимый урок.'}</T>
        </View>
        <Button title={review ? 'Повторить сейчас' : resume ? 'Продолжить урок' : !current ? 'Открыть повторение' : count ? 'Следующий урок' : 'Начать'} onPress={() => review ? router.push('/review-session') : current ? open(current.id) : router.push('/practice')} />
        {stale && <T muted>Задания обновились. Этот урок начнётся заново, пройденные уроки и баллы сохранены.</T>}
        <T v="caption" muted>Тексты и озвучка проходят сверку. Записи доступны в словаре по фильтру «С записью».</T>
        {wide && <QuestsCard today={dateKey()} />}
      </View>
      <View style={{ ...(wide && { flex: 1 }), gap: space.md }}>
        <Row style={{ borderRadius: 18, backgroundColor: c.surfaceAlt, padding: 4 }}>
          {['Главы', 'По Бурятии'].map((title, i) => {
            const active = map === !!i;
            return <Pressable key={title} accessibilityRole="button" accessibilityState={{selected: active}} onPress={() => showMap(!!i)}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 45, borderRadius: 15, backgroundColor: active ? c.surface : 'transparent' }}>
              <T v="label" color={active ? c.primary : c.textMuted}>{title}</T>
            </Pressable>;
          })}
        </Row>
        {map ? <WorldMap states={places} current={location} /> : units.map((u, i) => {
          const n = u.lessons.filter(l => done[l.id]).length;
          const visible = expanded === u.id || (expanded === null && chapter === u);
          return <Card key={u.id} style={{ padding: 12 }}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: visible }} onPress={() => expand(visible ? '' : u.id)}>
              <Row style={{ minHeight: 46 }}>
                <T v="label" color={c.primary} style={{ flex: 1 }}>{i + 1}. {u.title}</T>
                <T v="caption" muted>{n}/{u.lessons.length}</T>
                <Ionicons name={visible ? 'chevron-up' : 'chevron-down'} size={18} color={c.textMuted} />
              </Row>
            </Pressable>
            {visible && <Appear>{u.lessons.map((l,j) => {
              const available = allowed(l.id);
              const active = l === next;
              return <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={l.title} accessibilityHint={active ? 'Начать урок' : available ? 'Пройти ещё раз' : 'Сначала пройдите предыдущие уроки'}
                accessibilityState={{disabled: !available}} disabled={!available} onPress={() => open(l.id)}
                style={({pressed}) => ({ borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: pressed || active ? c.surfaceAlt : c.surface })}>
                <Row gap={13} style={{ minHeight: 42 }}>
                  <View style={{ alignItems: 'center', justifyContent: 'center', width: 34 }}>
                    {j > 0 && <View style={{ position:'absolute', height:20, bottom:'90%', width:3, backgroundColor:c.border }} />}
                    <View style={{ borderRadius: 18, width: 33, height: 33, alignItems:'center', justifyContent:'center', backgroundColor: active ? c.primary : available ? c.successBg : c.surfaceAlt }}>
                      <Ionicons name={active ? 'play' : available ? 'checkmark' : 'lock-closed-outline'} size={16} color={active ? c.onPrimary : available ? c.success : c.textMuted} />
                    </View>
                  </View>
                  <T v={available ? 'label' : 'body'} muted={!available} style={{flex:1}}>{l.title}</T>
                  {available && <Ionicons name={active ? 'chevron-forward' : 'refresh'} size={18} color={c.primary} />}
                </Row>
              </Pressable>;
            })}</Appear>}
          </Card>;
        })}
        {!wide && <QuestsCard today={dateKey()} />}
      </View>
    </View>
  </Screen>;
}
