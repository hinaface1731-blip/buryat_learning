import * as Haptics from 'expo-haptics';

import { playSfx } from '@/audio/sfx';
import { useRouter } from 'expo-router';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getCourse } from '@/content/course';
import { EXPLAIN_RETRY } from '@/engine/feedback';
import { accuracy, advance, currentExercise, isFinished, isGraded, progressOf, sessionXp, startSession, type SessionState } from '@/engine/session';
import type { Exercise, Outcome } from '@/engine/types';
import { dateKey } from '@/lib/dates';
import { isUnitDone, newlyUnlocked } from '@/store/achievements';
import { useAppStore } from '@/store/app-store';
import { useLastResult } from '@/store/last-result';
import { heartsToday, MASTERY_THRESHOLD } from '@/store/logic';
import { useSessionStore } from '@/store/session-store';
import { CharacterPose, type PoseId } from '@/ui/Character';
import { Button, ProgressBar, Row, Screen, T } from '@/ui/components';
import { Mascot, type MascotMood } from '@/ui/Mascot';
import { Appear, Celebration } from '@/ui/motion';
import { fonts, space, useTheme } from '@/ui/theme';
import { useWebKeys } from '@/ui/useWebKeys';

import {
  BuildSentenceView,
  CategorizeView,
  DialogueView,
  IntroView,
  ListenView,
  MatchPairsView,
  MinimalPairView,
  MultipleChoiceView,
  NoteView,
  PictureChoiceView,
  SpeakView,
  SpellWordView,
  TypeAnswerView,
  type Feedback,
} from './exercise-views';
import { ConversationView } from './ConversationView';

type Props = {
  queue: Exercise[];
  /** Сохранённое состояние, если занятие продолжается. */
  initial?: SessionState;
  kind: 'lesson' | 'review';
  lessonId?: string;
  title: string;
  /** Ключ сохранения; без него занятие не сохраняется. */
  sessionKey?: string;
  /** Свободная практика: без сердечек, урок не засчитывается. */
  practice?: boolean;
  /** Чему учит урок: показывается в итоге. */
  skill?: string;
  /** Вызывается после засчитанного конца занятия (например, участие в событии). */
  onComplete?: () => void;
};

const FEEDBACK_TEXT: Record<Feedback['result'], string> = { correct: 'Верно', almost: 'Почти верно', wrong: 'Неверно' };

const FEEDBACK_MOOD: Record<Feedback['result'], MascotMood> = { correct: 'happy', almost: 'think', wrong: 'support' };

/** В сцене реагируют сами герои, а не талисман. */
const FEEDBACK_POSE: Record<Feedback['result'], PoseId> = { correct: 'bair-wave', almost: 'seseg-think', wrong: 'bair-think' };

export function SessionRunner({ queue, initial, kind, lessonId, title, sessionKey, practice, skill, onComplete }: Props) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const router = useRouter();
  const { pools, stamp } = getCourse();
  const [session, setSession] = useState(() => initial ?? startSession(queue));
  const [pending, setPending] = useState<{ outcome: Outcome; feedback: Feedback; combo: number; retry: boolean } | null>(null);
  const [combo, setCombo] = useState(0);
  const heartsEnabled = useAppStore((s) => s.settings.heartsEnabled);
  const hearts = useAppStore((s) => heartsToday(s.progress, dateKey()));
  const { finishLesson, finishReview, spendHeart } = useAppStore.getState();
  const { save, clear } = useSessionStore.getState();
  const setLastResult = useLastResult((s) => s.set);
  const useHearts = heartsEnabled && kind === 'lesson' && !practice;

  const ex = currentExercise(session);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [session.index]);
  const help = () => {
    if (pending || session.hinted || !ex || !isGraded(ex)) return;
    const updated = { ...session, hinted: true };
    if (sessionKey) save(sessionKey, updated, stamp);
    setSession(updated);
  };

  const finish = (s: SessionState, outOfHearts: boolean) => {
    const counts = kind === 'lesson' && !!lessonId && !outOfHearts && !practice;
    const xp = outOfHearts ? s.correct : sessionXp(s, counts ? 'lesson' : 'review');
    const before = useAppStore.getState().progress;
    if (counts) finishLesson({ lessonId: lessonId!, accuracy: accuracy(s), xp, grades: s.itemGrades });
    else finishReview({ xp, grades: s.itemGrades }); // ответы идут в SRS, урок не засчитывается
    if (!outOfHearts) onComplete?.();
    const after = useAppStore.getState().progress;
    const units = getCourse().content.course.units;
    const unit = units.find((u) => u.lessons.some((l) => l.id === lessonId));
    if (sessionKey) clear(sessionKey);
    setLastResult({
      kind,
      lessonId,
      title,
      accuracy: accuracy(s),
      first: { correct: s.correct, answered: s.answered, assisted: s.assisted ?? 0, recovered: s.recovered ?? 0 },
      xp,
      mistakes: s.mistakes,
      outOfHearts,
      practice: !!practice,
      mastered: accuracy(s) >= MASTERY_THRESHOLD,
      skill: counts ? skill : undefined,
      chapter: unit && isUnitDone(unit, after) && !isUnitDone(unit, before) ? { title: unit.title, badge: unit.badge } : undefined,
      // Награду за главу экран итога показывает отдельно, второй раз её не перечисляем.
      achievements: newlyUnlocked(before, after, units).filter((a) => a.id !== `chapter-${unit?.id}`),
    });
    router.replace('/result');
  };

  const next = () => {
    const after = advance(session, pending?.outcome);
    const wrong = pending?.outcome.result === 'wrong';
    setPending(null);
    const noHearts = useHearts && wrong && hearts - 1 <= 0;
    if (wrong && useHearts) spendHeart();
    if (noHearts) return finish(after, true);
    if (isFinished(after)) return finish(after, false);
    if (sessionKey) save(sessionKey, after, stamp);
    setSession(after);
  };

  const onResult = (outcome: Outcome, feedback: Feedback) => {
    const nextCombo = outcome.result === 'correct' && !session.hinted ? combo + 1 : 0;
    setCombo(nextCombo);
    setPending({ outcome, feedback, combo: nextCombo, retry: !!ex?.key.endsWith('~retry') });
    playSfx(feedback.result);
    if (Platform.OS === 'web') return; // в браузере вибрации нет
    const type = { correct: Haptics.NotificationFeedbackType.Success, almost: Haptics.NotificationFeedbackType.Warning, wrong: Haptics.NotificationFeedbackType.Error }[feedback.result];
    Haptics.notificationAsync(type).catch(() => {});
  };

  // Урок мог открыться по прямой ссылке (веб) — тогда «назад» некуда, идём на главную.
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const canContinue = !!ex && (!isGraded(ex) || pending !== null);
  useWebKeys((key) => {
    if (key === 'Enter' && canContinue) next();
    if (key === 'Escape') close();
  });

  if (!ex) return (
    <Screen>
      <T v="heading">Сейчас нечего повторять</T>
      <T muted>Материал обновился или занятие уже закончено. Выберите следующий урок или тренировку.</T>
      <Button title="На главную" onPress={() => router.replace('/')} />
    </Screen>
  );
  const answered = pending !== null;
  const viewProps = { answered, onResult, onHelp: help, courseForms: pools.courseForms };
  const result = pending?.feedback.result;
  const celebrate = pending && pending.combo >= 3;
  const detail = pending?.feedback.detail ?? (result === 'wrong' && pending?.retry ? EXPLAIN_RETRY : undefined);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Закрыть урок" onPress={close} style={{width: 44, height: 44, alignItems:'center', justifyContent:'center'}}>
            <Text style={{ fontSize: 22, color: c.textMuted, fontFamily: fonts.regular }}>✕</Text>
          </Pressable>
          <ProgressBar value={progressOf(session)} />
          <T v="caption" muted>{session.index + 1} / {session.queue.length}</T>
          {useHearts && <T v="label" color={c.error}>♥ {hearts}</T>}
        </View>
        <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Appear key={ex.key} style={{ gap: space.md, width:'100%', maxWidth: ex.type === 'multiple_choice' || ex.type === 'intro' && ex.opening ? 1020 : 680, alignSelf: 'center' }}>
            <ExerciseView ex={ex} {...viewProps} />
            {session.hinted && !answered && <T v="caption" color={c.hint}>С подсказкой · в конце попробуем ещё раз</T>}
          </Appear>
        </ScrollView>
        <View style={[styles.footer, { borderColor: c.border, backgroundColor: result ? { correct: c.successBg, almost: c.warningBg, wrong: c.errorBg }[result] : c.bg }]}>
          {pending && result && ex.type !== 'conversation' && (
            <Appear>
              <Row gap={space.md} style={{ alignItems: 'center' }}>
                <Appear kind="pop">{celebrate && pending.combo % 3 === 0 && <Celebration />}{ex.type === 'dialogue' ? <CharacterPose pose={FEEDBACK_POSE[result]} height={84} /> : <Mascot mood={FEEDBACK_MOOD[result]} size={64} />}</Appear>
                <View accessibilityLiveRegion="polite" style={{ flex: 1, gap: space.xs }}>
                <T v="heading" color={{ correct: c.success, almost: c.warning, wrong: c.error }[result]}>
                  {session.hinted && result === 'correct' ? 'Верно с подсказкой' : celebrate ? `${FEEDBACK_TEXT[result]} · ${pending.combo} подряд!` : FEEDBACK_TEXT[result]}
                </T>
                {detail && <T>{detail}</T>}
                {result !== 'correct' && pending.feedback.correctAnswer && <T>Правильно: {pending.feedback.correctAnswer}</T>}
                </View>
              </Row>
            </Appear>
          )}
          {canContinue && <Button title="Дальше" onPress={next} />}
          {Platform.OS === 'web' && width >= 640 && (
            <T v="caption" muted style={{ textAlign: 'center' }}>
              {[canContinue ? 'Enter — дальше' : ex.type === 'spell_word' ? 'Буквы — с клавиатуры, Enter — проверить' : ex.type === 'speak_repeat' ? null : 'Клавиши 1–4 — выбор ответа', 'Esc — выйти, прогресс сохранится'].filter(Boolean).join(' · ')}
            </T>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function ExerciseView({ ex, ...p }: { ex: Exercise; answered: boolean; onHelp: () => void; onResult: (o: Outcome, f: Feedback) => void; courseForms: ReadonlySet<string> }) {
  switch (ex.type) {
    case 'note':
      return <NoteView ex={ex} />;
    case 'intro':
      return <IntroView ex={ex} />;
    case 'multiple_choice':
      return <MultipleChoiceView ex={ex} {...p} />;
    case 'picture_choice':
      return <PictureChoiceView ex={ex} {...p} />;
    case 'match_pairs':
      return <MatchPairsView ex={ex} {...p} />;
    case 'type_answer':
      return <TypeAnswerView ex={ex} {...p} />;
    case 'spell_word':
      return <SpellWordView ex={ex} {...p} />;
    case 'minimal_pair_choose':
      return <MinimalPairView ex={ex} {...p} />;
    case 'listen_and_choose':
      return <ListenView ex={ex} {...p} />;
    case 'speak_repeat':
      return <SpeakView ex={ex} {...p} />;
    case 'categorize':
      return <CategorizeView ex={ex} {...p} />;
    case 'build_sentence':
      return <BuildSentenceView ex={ex} {...p} />;
    case 'dialogue':
      return <DialogueView ex={ex} {...p} />;
    case 'conversation':
      return <ConversationView ex={ex} {...p} />;
  }
}

const styles = StyleSheet.create({
  header: { width: '100%', maxWidth: 1052, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: 6 },
  body: { padding: space.lg, gap: space.lg, flexGrow: 1, justifyContent: 'center' },
  footer: { width: '100%', alignSelf: 'center', maxWidth: 720, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
});
