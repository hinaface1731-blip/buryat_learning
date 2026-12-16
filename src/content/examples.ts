import { diffDays } from '@/lib/dates';
import links from '../../content/examples.json';
import { getCourse } from './course';

const index: Record<string, string[]> = links;
const pool = Object.keys(index);

export function examplesFor(id: string) {
  const { pools } = getCourse();
  return (index[id] ?? []).flatMap(key => {
    const item = pools.itemById.get(key);
    return item ? [item] : [];
  });
}

export function dailyWord(day: string) {
  const n = diffDays(day, '2026-01-01');
  return getCourse().pools.itemById.get(pool[((n % pool.length) + pool.length) % pool.length]);
}
