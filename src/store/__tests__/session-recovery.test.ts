import { getContent } from '@/content/load';
import { buildLesson } from '@/engine/lesson';
import { buildPools } from '@/engine/pool';
import { startSession } from '@/engine/session';
import { isResumableSession, latestSavedLesson, type SavedSession } from '../session-store';

jest.mock('@react-native-async-storage/async-storage', () => jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const content = getContent();
const pools = buildPools(content);
const saved = (id: string): SavedSession => ({ stamp: 'current', savedAt: 1,
  session: startSession(buildLesson(id, content, pools, { hasAudio: () => false, seed: 1 })) });

it('accepts generated queues for every lesson', () => {
  for (const unit of content.course.units) for (const lesson of unit.lessons) {
    expect(isResumableSession(saved(lesson.id), 'current')).toBe(true);
  }
});

it('rejects stale, empty, completed and corrupt saved sessions', () => {
  const s = saved(content.course.units[0].lessons[0].id);
  expect(isResumableSession(s, 'updated')).toBe(false);
  expect(isResumableSession({ ...s, session: { ...s.session, index: s.session.queue.length } }, 'current')).toBe(false);
  expect(isResumableSession({ ...s, session: { ...s.session, queue: [] } }, 'current')).toBe(false);
  expect(isResumableSession({ ...s, session: { ...s.session, index: -1 } }, 'current')).toBe(false);
  expect(isResumableSession({ ...s, session: { ...s.session, queue: [{ type: 'intro' }] } } as SavedSession, 'current')).toBe(false);
  expect(isResumableSession(null as unknown as SavedSession, 'current')).toBe(false);
});

it('does not recommend broken or stale sessions on the home screen', () => {
  const s = saved(content.course.units[0].lessons[0].id);
  expect(latestSavedLesson({ review: s, 'practice-test': s, stale: { ...s, stamp: 'old' } }, 'current')).toBeNull();
  expect(latestSavedLesson({ lesson: s }, 'current')).toBe('lesson');
});
