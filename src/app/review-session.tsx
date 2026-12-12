import { useLastResult } from '@/store/last-result';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import { getCourse, reviewableDueIds } from '@/content/course';
import { buildReview } from '@/engine/lesson';
import { SessionGate } from '@/features/session/SessionGate';
import { dateKey } from '@/lib/dates';
import { useAppStore } from '@/store/app-store';
import { isResumableSession, REVIEW_SESSION_KEY, useSessionStore } from '@/store/session-store';
import { Button, Screen, T } from '@/ui/components';

function buildDueQueue(errors?: string[]) {
  const { cards } = useAppStore.getState().progress;
  const ids = errors ?? reviewableDueIds(cards, dateKey(), 20);
  const { content, pools, hasAudio } = getCourse();
  const repsById = Object.fromEntries(ids.map((id) => [id, cards[id]?.reps ?? 0]));
  return buildReview(ids, content, pools, { hasAudio, repsById, seed: Date.now() >>> 0 });
}

export default function ReviewSession() {
  const router = useRouter();
  const { mistakes } = useLocalSearchParams<{ mistakes?: string }>();
  const [errors] = useState(() => mistakes === '1' ? [...new Set(useLastResult.getState().result?.mistakes ?? [])] : undefined);
  const key = errors ? 'practice-errors-' + errors.join('-') : REVIEW_SESSION_KEY;
  const build = () => buildDueQueue(errors);
  // Проверка при открытии: оценки в ходе сессии не должны её закрывать.
  const [hasWork] = useState(() => build().length > 0 || isResumableSession(useSessionStore.getState().saved[key], getCourse().stamp));

  if (!hasWork) {
    return (
      <Screen>
        <T v="heading">Сейчас нечего повторять</T>
        <Button title="Назад" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      </Screen>
    );
  }
  return <SessionGate sessionKey={key} kind="review" title="Повторение" build={build} />;
}
