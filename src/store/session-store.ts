import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { savedSessionSchema } from './session-schema';
import { hydrationHandler, reliableStorage } from './storage-health';

import type { SessionState } from '@/engine/session';

// Незавершённые занятия: очередь, позиция и ответы. Отдельно от прогресса, потому что пишется
// после каждого шага и весит заметно больше.

export const REVIEW_SESSION_KEY = 'review';
/** Тренировки Практикума: сохраняются, но на «Пути» как незавершённый урок не показываются. */
export const PRACTICE_PREFIX = 'practice-';

export type SavedSession = {
  /** Отпечаток контента: после обновления курса старую очередь не продолжаем. */
  stamp: string;
  savedAt: number;
  session: SessionState;
};

type State = {
  saved: Record<string, SavedSession>;
  save: (key: string, session: SessionState, stamp: string) => void;
  clear: (key: string) => void;
  clearAll: () => void;
};

export const useSessionStore = create<State>()(
  persist(
    (set) => ({
      saved: {},
      save: (key, session, stamp) => set((s) => ({ saved: { ...s.saved, [key]: { stamp, savedAt: Date.now(), session } } })),
      clear: (key) =>
        set((s) => {
          const { [key]: _removed, ...saved } = s.saved;
          return { saved };
        }),
      clearAll: () => set({ saved: {} }),
    }),
    {
      name: 'buryat-mvp/sessions',
      version: 1,
      storage: createJSONStorage(() => reliableStorage(AsyncStorage, 'sessions')),
      onRehydrateStorage: hydrationHandler<State>('sessions'),
      partialize: (s) => ({ saved: s.saved }),
      merge: (persisted, current) => {
        if (persisted === undefined) return current;
        const saved = (persisted as { saved?: unknown } | null)?.saved;
        if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw new Error('Повреждено сохранение занятия');
        return { ...current, saved: saved as State['saved'] };
      },
    },
  ),
);

/** Самый свежий незавершённый урок (не повторение и не тренировка). */
export function latestSavedLesson(saved: Record<string, SavedSession>, stamp: string): string | null {
  const lessons = Object.entries(saved).filter(([key, s]) => key !== REVIEW_SESSION_KEY && !key.startsWith(PRACTICE_PREFIX) && isResumableSession(s, stamp));
  lessons.sort(([, a], [, b]) => b.savedAt - a.savedAt);
  return lessons[0]?.[0] ?? null;
}

/** A changed course, completed queue or corrupt cursor must never open an empty runner. */
export function isResumableSession(saved: SavedSession | undefined, stamp: string): saved is SavedSession {
  if (!saved || saved.stamp !== stamp) return false;
  const parsed = savedSessionSchema.safeParse(saved);
  if (!parsed.success) return false;
  const s = parsed.data.session;
  return s.queue.length > 0 && s.index < s.queue.length && s.correct <= s.answered;
}
