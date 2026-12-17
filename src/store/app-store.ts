import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { dateKey } from '@/lib/dates';
import type { Grade } from '@/srs/sm2';

import {
  completeLesson,
  completeListening,
  completeReview,
  completeStory,
  goalDaysFromXp,
  initialProgress,
  joinEvent,
  loseHeart,
  type DailyGoal,
  type ProgressState,
} from './logic';
import { allQuestsDone } from './quests';
import { z } from 'zod';
import { progressSchema } from './progress-schema';
import { hydrationHandler, reliableStorage } from './storage-health';
import { useSessionStore } from './session-store';

export type ThemePref = 'system' | 'light' | 'dark';

export type Settings = {
  onboarded: boolean;
  dailyGoal: DailyGoal;
  heartsEnabled: boolean;
  theme: ThemePref;
  /** Пометка «не проверено» на единицах с verified:false. В dev-сборке видна всегда. */
  showUnverified: boolean;
  /** Имя в профиле: хранится только на устройстве, может быть пустым. */
  name: string;
  /** Ключ аватара из src/ui/Avatar.tsx. */
  avatar: string;
  /** Звуки интерфейса: ответ, конец урока, награда. */
  sound: boolean;
  reduceMotion?: boolean;
  bookmarks?: Record<string, string[]>;
  /** Час ежедневного напоминания (локальное уведомление) или null — выключено. */
  reminderHour: number | null;
};

export const initialSettings: Settings = {
  name: '',
  avatar: 'seal',
  onboarded: false,
  dailyGoal: 20,
  heartsEnabled: false,
  theme: 'system',
  showUnverified: false,
  sound: true,
  reminderHour: null,
};

// Validate same-version saves too: migrate is not called for them.
export const persistedStateSchema = z.object({
  settings: z.object({
    onboarded: z.boolean(), dailyGoal: z.union([z.literal(10), z.literal(20), z.literal(30), z.literal(50)]),
    heartsEnabled: z.boolean(), theme: z.enum(['system', 'light', 'dark']),
    showUnverified: z.boolean(), name: z.string().max(24), avatar: z.string(), sound: z.boolean(), reduceMotion: z.boolean().optional(),
    bookmarks: z.record(z.string(), z.array(z.string().max(200)).max(5000)).optional(),
    reminderHour: z.number().int().min(0).max(23).nullable().optional(),
  }),
  progress: progressSchema,
  owner: z.string().optional(),
  accounts: z.record(z.string(), z.object({ progress: progressSchema, name: z.string(), avatar: z.string() })).optional(),
});

type AppState = {
  owner?: string;
  accounts?: Record<string, { progress: ProgressState; name: string; avatar: string }>;
  settings: Settings;
  progress: ProgressState;
  updateSettings: (patch: Partial<Settings>) => void;
  finishLesson: (r: { lessonId: string; accuracy: number; xp: number; grades: Record<string, Grade> }) => void;
  finishReview: (r: { xp: number; grades: Record<string, Grade> }) => void;
  spendHeart: () => void;
  finishListening: (lessonId: string) => void;
  finishStory: (id: string, score: number) => void;
  finishEvent: (season: string) => void;
  resetProgress: () => void;
};

export const STORE_KEY = 'buryat-mvp/v1';

/** После каждого занятия: если все задания дня выполнены, день отмечается для достижения. */
function withQuests(p: ProgressState, goal: number): ProgressState {
  const today = dateKey();
  return !p.questDays[today] && allQuestsDone(p, today, goal) ? { ...p, questDays: { ...p.questDays, [today]: true } } : p;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      settings: initialSettings,
      progress: initialProgress(dateKey()),
      updateSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch } })),
      finishLesson: (r) => set((s) => ({ progress: withQuests(completeLesson(s.progress, r, dateKey(), s.settings.dailyGoal), s.settings.dailyGoal) })),
      finishReview: (r) => set((s) => ({ progress: withQuests(completeReview(s.progress, r, dateKey(), s.settings.dailyGoal), s.settings.dailyGoal) })),
      finishStory: (id, score) => set((s) => ({ progress: withQuests(completeStory(s.progress, id, score, dateKey(), s.settings.dailyGoal), s.settings.dailyGoal) })),
      finishEvent: (season) => set((s) => ({ progress: joinEvent(s.progress, season, dateKey()) })),
      spendHeart: () => set((s) => ({ progress: loseHeart(s.progress, dateKey()) })),
      finishListening: (lessonId) => set((s) => ({ progress: withQuests(completeListening(s.progress, lessonId, dateKey(), s.settings.dailyGoal), s.settings.dailyGoal) })),
      // Сброс прогресса не трогает настройки (цель, тема), кроме онбординга.
      resetProgress: () => set((s) => ({ progress: initialProgress(dateKey()), settings: { ...s.settings, onboarded: false, avatar: 'seal' } })),
    }),
    {
      name: STORE_KEY,
      version: 7,
      storage: createJSONStorage(() => reliableStorage(AsyncStorage, 'progress')),
      onRehydrateStorage: hydrationHandler<AppState>('progress'),
      merge: (persisted, current) => {
        if (persisted === undefined) return current;
        const parsed = persistedStateSchema.parse(persisted);
        return { ...current, owner: parsed.owner, accounts: parsed.accounts, settings: { ...initialSettings, ...parsed.settings }, progress: parsed.progress };
      },
      partialize: (s) => ({ settings: s.settings, progress: s.progress, owner: s.owner, accounts: s.accounts }),
      // Дополняем старые версии; неизвестные не перезаписываем значениями по умолчанию.
      migrate: (persisted, version) => {
        const p = (persisted ?? {}) as Partial<Pick<AppState, 'settings' | 'progress'>>;
        if (version < 1 || version > 7) throw new Error('Неподдерживаемая версия сохранения');
        const settings = { ...initialSettings, ...p.settings };
        const progress = { ...initialProgress(dateKey()), ...p.progress };
        if (version < 2) progress.goalMetDays = goalDaysFromXp(progress.xpByDate, settings.dailyGoal);
        return { settings, progress };
      },
    },
  ),
);

/** true после восстановления состояния из AsyncStorage. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const a = useAppStore.persist.onFinishHydration(onChange);
      const b = useSessionStore.persist.onFinishHydration(onChange);
      return () => {
        a();
        b();
      };
    },
    () => useAppStore.persist.hasHydrated() && useSessionStore.persist.hasHydrated(),
    () => false, // статическая сборка веба: состояние появляется только в браузере
  );
}
