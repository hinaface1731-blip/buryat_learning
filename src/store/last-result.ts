import { create } from 'zustand';

import type { Achievement } from './achievements';

/** Итог последней сессии для экрана результата (не сохраняется между запусками). */
export type LastResult = {
  kind: 'lesson' | 'review';
  lessonId?: string;
  title: string;
  accuracy: number;
  first?: { correct: number; answered: number; assisted: number; recovered: number };
  xp: number;
  crystals: number;
  newPiece?: number;
  /** id единиц с ошибками — уйдут в «Повторение». */
  mistakes: string[];
  outOfHearts: boolean;
  practice: boolean;
  /** Точность не ниже порога: материал освоен, а не просто пройден. */
  mastered: boolean;
  /** Разговорный урок: чему человек научился («здороваться»). */
  skill?: string;
  /** Занятие завершило главу: награда на экране итога. */
  chapter?: { title: string; badge?: string };
  /** Достижения, полученные этим занятием. */
  achievements: Achievement[];
};

export const useLastResult = create<{ result: LastResult | null; set: (r: LastResult) => void }>()((set) => ({
  result: null,
  set: (result) => set({ result }),
}));
