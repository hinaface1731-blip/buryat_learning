import { getCourse } from '@/content/course';
import type { ProgressState } from '@/store/logic';

const chapters = ['route', 't-semya', 't-eda', 't-dom', 't-zhivotnye', 't-priroda', 't-shkola'];

export function pathFor(done: ProgressState['completedLessons']) {
  const units = getCourse().content.course.units.filter(u => chapters.includes(u.id) && !u.locked);
  const lessons = units.flatMap(u => u.lessons);
  const next = lessons.find(l => !done[l.id]);
  return { units, lessons, next, allowed: (id: string) => !!done[id] || next?.id === id };
}
