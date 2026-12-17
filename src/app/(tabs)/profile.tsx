import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, TextInput, View } from 'react-native';

import { pathFor } from '@/features/path/beta';
import { useAccount } from '@/store/account';
import { getCourse } from '@/content/course';
import { cancelReminder, REMINDERS_SUPPORTED, scheduleReminder } from '@/lib/reminders';
import { SERVER_ENABLED } from '@/lib/supabase';
import { dateKey } from '@/lib/dates';
import { achievementsOf, totalXp, type Achievement } from '@/store/achievements';
import { useAppStore, type ThemePref } from '@/store/app-store';
import { DAILY_GOALS, streak } from '@/store/logic';
import { useSessionStore } from '@/store/session-store';
import { ART } from '@/ui/art';
import { rewards } from '@/store/wardrobe';
import { Crystals } from '@/features/character/Studio';
import { Avatar, AVATAR_IDS, avatarLabel } from '@/ui/Avatar';
import { Button, Card, OptionButton, ProgressBar, Row, Screen, T } from '@/ui/components';
import { GOAL_LABELS } from '@/ui/labels';
import { fonts, space, useTheme } from '@/ui/theme';

const REMINDER_HOURS = [8, 12, 19, 21];

const THEMES: [ThemePref, string][] = [
  ['system', 'Как в системе'],
  ['light', 'Светлая'],
  ['dark', 'Тёмная'],
];

export default function ProfileScreen() {
  const { c } = useTheme();
  const router = useRouter();
  const settings = useAppStore((s) => s.settings);
  const progress = useAppStore((s) => s.progress);
  const update = useAppStore((s) => s.updateSettings);
  const resetProgress = useAppStore((s) => s.resetProgress);
  const clearSessions = useSessionStore((s) => s.clearAll);
  const reset = () => {
    clearSessions();
    resetProgress();
  };
  const { content } = getCourse();
  const unverified = content.words.filter((w) => !w.verified && !w.excluded).length;
  const signedIn = useAccount(s => !!s.session);
  const achievements = achievementsOf(progress, pathFor(progress.completedLessons).units)
    .filter(a => a.unlocked || !['listen-5', 'event-1', 'quests-7'].includes(a.id));
  const unlocked = achievements.filter((a) => a.unlocked).length;
  const [picking, setPicking] = useState(false);
  const since = Object.keys(progress.xpByDate).sort()[0];
  const stats = [
    { label: 'Дней подряд', value: String(streak(progress, settings.dailyGoal, dateKey())), art: 'badge-flame' },
    { label: 'Всего XP', value: String(totalXp(progress)), art: 'badge-numbers' },
    { label: 'Уроков', value: String(Object.keys(progress.completedLessons).length), art: 'badge-journey' },
    { label: 'В повторении', value: String(Object.keys(progress.cards).length), art: 'mascot-book' },
  ];

  const confirmReset = () => {
    const msg = 'Удалить гостевой прогресс на устройстве — XP, серию, пройденные уроки карточки, кристаллы и наряды? Персонаж тоже сбросится.';
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(msg)) reset();
      return;
    }
    Alert.alert('Сбросить прогресс?', msg, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Сбросить', style: 'destructive', onPress: reset },
    ]);
  };

  return (
    <Screen scroll>
      <T v="title">Профиль</T>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Аватар: ${avatarLabel(settings.avatar)}. Изменить`} onPress={() => router.push('/wardrobe')}>
          <Avatar id={settings.avatar} size={112} />
          <View style={[styles.editMark, { backgroundColor: c.primary, borderColor: c.bg }]}>
            <Ionicons name="pencil" size={15} color={c.onPrimary} />
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: picking }} onPress={() => setPicking(!picking)} style={{padding:10}}>
          <T v="label" color={c.primary}>{picking?'Скрыть':'Готовые аватары'}</T>
        </Pressable>
        {picking && (
          <View style={styles.avatarGrid}>
            {AVATAR_IDS.map((id) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityLabel={avatarLabel(id)}
                accessibilityState={{ selected: settings.avatar === id }}
                onPress={() => {
                  update({ avatar: id });
                  setPicking(false);
                }}>
                <Avatar id={id} size={64} selected={settings.avatar === id} />
              </Pressable>
            ))}
          </View>
        )}
        <TextInput
          value={settings.name}
          onChangeText={(name) => update({ name })}
          placeholder="Ваше имя"
          placeholderTextColor={c.textMuted}
          maxLength={24}
          autoCorrect={false}
          returnKeyType="done"
          accessibilityLabel="Имя"
          style={[styles.nameInput, { color: c.text, borderColor: c.border }]}
        />
        {since && (
          <T v="caption" muted>
            Учит бурятский с {monthYear(since)}
          </T>
        )}
      </View>

      <Pressable accessibilityRole="button" accessibilityLabel="Гардероб" onPress={()=>router.push('/wardrobe')}
        style={{padding:14,borderRadius:18,backgroundColor:c.surface,borderWidth:2,borderBottomWidth:5,borderColor:c.border}}>
        <Row><Ionicons name="shirt" size={29} color={c.primary} /><T v="heading" style={{flex:1}}>Гардероб</T>
          <Crystals value={rewards(progress).gems} /><Ionicons name="chevron-forward" size={21} color={c.textMuted} /></Row>
      </Pressable>
      {!signedIn && SERVER_ENABLED && <Button title="Создать аккаунт" onPress={()=>router.push({pathname:'/onboarding',params:{mode:'register'}})} />}
      <View style={styles.statGrid}>
        {stats.map((s) => (
          <Card key={s.label} style={styles.stat}>
            <Image source={ART[s.art]} style={{ width: 36, height: 36 }} contentFit="contain" loading="eager" accessibilityLabel="" accessible={false} />
            <View style={{ flex: 1 }}>
              <T v="heading">{s.value}</T>
              <T v="caption" muted>
                {s.label}
              </T>
            </View>
          </Card>
        ))}
      </View>

      <T v="title" style={{ marginTop: space.md }}>
        Настройки
      </T>
      <View style={{ gap: space.sm }}>
        <T v="heading">Цель на день</T>
        {DAILY_GOALS.map((g) => (
          <OptionButton key={g} label={GOAL_LABELS[g]} state={settings.dailyGoal === g ? 'selected' : 'idle'} onPress={() => update({ dailyGoal: g })} />
        ))}
      </View>

      <View style={{ gap: space.sm }}>
        <T v="heading">Тема</T>
        <Row gap={space.sm}>
          {THEMES.map(([value, label]) => (
            <View key={value} style={{ flex: 1 }}>
              <OptionButton label={label} state={settings.theme === value ? 'selected' : 'idle'} onPress={() => update({ theme: value })} />
            </View>
          ))}
        </Row>
      </View>

      {REMINDERS_SUPPORTED && (
        <View style={{ gap: space.sm }}>
          <T v="heading">Напоминание</T>
          <Row gap={space.sm}>
            {[null, ...REMINDER_HOURS].map((h) => (
              <View key={String(h)} style={{ flex: 1 }}>
                <OptionButton
                  label={h === null ? 'Нет' : `${h}:00`}
                  state={settings.reminderHour === h ? 'selected' : 'idle'}
                  onPress={async () => {
                    if (h === null) {
                      await cancelReminder();
                      update({ reminderHour: null });
                      return;
                    }
                    if (await scheduleReminder(h)) update({ reminderHour: h });
                    else Alert.alert('Нет разрешения', 'Разрешите уведомления для приложения в настройках телефона.');
                  }}
                />
              </View>
            ))}
          </Row>
          <T v="caption" muted>
            Каждый день в выбранный час — уведомление на этом телефоне.
          </T>
        </View>
      )}

      <Card>
        <SettingSwitch label="Уменьшить движение" hint="Оставить только статичные подсказки и отметки ответа. Также учитывается настройка устройства." value={!!settings.reduceMotion} onChange={(v) => update({ reduceMotion: v })} />
        <SettingSwitch label="Звуки" hint="Верный и неверный ответ, конец урока, награды." value={settings.sound} onChange={(v) => update({ sound: v })} />
        <SettingSwitch label="Сердечки" hint="5 в день; ошибка в уроке отнимает одно. Повторение без ограничений." value={settings.heartsEnabled} onChange={(v) => update({ heartsEnabled: v })} />
        <SettingSwitch
          label="Показывать непроверенное"
          hint={`Пометка на единицах, которые ещё не сверил носитель (сейчас таких слов: ${unverified}).${__DEV__ ? ' В режиме разработки пометки видны всегда.' : ''}`}
          value={settings.showUnverified}
          onChange={(v) => update({ showUnverified: v })}
        />
      </Card>

      <Card>
        <T v="label">Источники</T>
        <T v="caption" muted>
          «Учебник бурятского языка» (уроки 1–4 и введение), разговорник Burlang.Zugaa, часть фраз — машинный перевод; справочно — «Грамматика бурятского языка. Фонетика и морфология» (1962). Короткие записи из «Буряад FM» и детского аудиокурса доступны для ознакомления. Лицензия источников не подтверждена. Все слова и фразы ждут сверки с носителем языка.
        </T>
      </Card>

      <Button kind="secondary" title="О курсе, источниках и данных" onPress={() => router.push('/about')} />
      {SERVER_ENABLED && <Button kind="secondary" title="Аккаунт и синхронизация" onPress={() => router.push('/account')} />}
      <Button kind="secondary" title="Перенос прогресса на другое устройство" onPress={() => router.push('/backup')} />
      <View style={{ gap: space.sm }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="heading">Достижения</T>
          <T v="label" muted>
            {unlocked} из {achievements.length}
          </T>
        </Row>
        <View style={styles.achievementGrid}>
          {achievements.map((a) => (
            <AchievementTile key={a.id} achievement={a} />
          ))}
        </View>
      </View>

      {!signedIn && <Button kind="danger" title="Сбросить прогресс на устройстве" onPress={confirmReset} />}
      <T v="caption" color={c.textMuted}>
        {SERVER_ENABLED ? 'Прогресс хранится на устройстве; после входа в аккаунт он также синхронизируется с сервером.' : 'Прогресс хранится на этом устройстве. Сохраните резервную копию перед очисткой браузера.'}
      </T>
    </Screen>
  );
}

const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

function monthYear(day: string): string {
  const [year, month] = day.split('-');
  return `${MONTHS[Number(month) - 1]} ${year}`;
}

function AchievementTile({ achievement: a }: { achievement: Achievement }) {
  const { c } = useTheme();
  return (
    <View style={styles.achievement} accessible accessibilityLabel={`${a.title}. ${a.unlocked ? 'Получено' : `${a.hint}. ${a.value} из ${a.target}`}`}>
      <View style={{ opacity: a.unlocked ? 1 : 0.28 }}>
        <Image source={ART[a.art]} style={{ width: 64, height: 64 }} contentFit="contain" loading="eager" accessibilityLabel="" accessible={false} />
      </View>
      <T v="caption" color={a.unlocked ? c.text : c.textMuted} style={{ textAlign: 'center', fontFamily: fonts.medium }} numberOfLines={2}>
        {a.title}
      </T>
      {!a.unlocked &&
        (a.target > 1 ? (
          <View style={{ alignSelf: 'stretch', flexDirection: 'row' }}>
            <ProgressBar value={a.value / a.target} color={c.accent} />
          </View>
        ) : (
          <T v="caption" muted style={{ textAlign: 'center', fontSize: 11, lineHeight: 14 }} numberOfLines={2}>
            {a.hint}
          </T>
        ))}
    </View>
  );
}

function SettingSwitch({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }} gap={space.md}>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="label">{label}</T>
        <T v="caption" muted>
          {hint}
        </T>
      </View>
      <Switch value={value} onValueChange={onChange} accessibilityLabel={label} />
    </Row>
  );
}

const styles = StyleSheet.create({
  editMark: { position: 'absolute', right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.md, paddingVertical: space.sm },
  nameInput: { alignSelf: 'stretch', textAlign: 'center', fontFamily: fonts.bold, fontSize: 22, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  stat: { flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', padding: space.sm },
  achievementGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg },
  achievement: { width: '33.33%', alignItems: 'center', gap: space.xs, paddingHorizontal: space.xs },
});
