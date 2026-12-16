import { canLookup } from '@/content/burlang';
import { getCourse, findLesson } from '@/content/course';
import { dailyWord, examplesFor } from '@/content/examples';
import { newCard, review } from '@/srs/sm2';
import { completeStory, initialProgress } from '@/store/logic';
import { exportProgress, mergeProgress, parseProgressFile } from '@/store/merge';
import { progressSchema } from '@/store/progress-schema';
import links from '../../../content/examples.json';
import glosses from '../../../content/glosses.json';
import stories from '../../../content/stories.json';
import { buildMistakes, pendingMistakes } from '../practice';

const day = '2026-12-16';
const { pools, content } = getCourse();

it('uses available lessons, words and unambiguous options in every story', () => {
  expect(new Set(stories.map(s => s.id)).size).toBe(stories.length);
  for (const story of stories) {
    expect(findLesson(story.after)?.unit.locked).toBe(false);
    expect(story.pages).toHaveLength(3);
    for (const scene of story.pages) {
      expect(scene.options).toHaveLength(3);
      expect(new Set(scene.options).size).toBe(3);
      expect(scene.options[scene.answer]).toBeTruthy();
      expect(scene.lines.length).toBeGreaterThan(0);
      for (const line of scene.lines) {
        expect(['seseg', 'bair']).toContain(line.speaker);
        const item = pools.itemById.get(line.id);
        expect(item?.russian).toBeTruthy();
        if (item?.buryat.includes(' ')) expect(glosses).toHaveProperty(line.id);
      }
    }
  }
});

it('loads old saves and rewards only improvements, including after import', () => {
  const start = progressSchema.parse({ ...initialProgress(day), storyScores: undefined });
  expect(start.storyScores).toEqual({});
  const zero = completeStory(start, 'tea', 0, day, 10);
  expect(zero.storyScores.tea).toBe(0);
  const two = completeStory(zero, 'tea', 2, day, 10);
  const three = completeStory(two, 'tea', 3, day, 10);
  expect(three.xpByDate[day]).toBe(9);
  expect(completeStory(three, 'tea', 1, day, 10)).toBe(three);
  expect(mergeProgress(three, two, day)).toEqual(three);
  const parallel = completeStory(start, 'tea', 3, day, 10);
  expect(mergeProgress(parallel, two, day).xpByDate[day]).toBe(9);
  expect(parseProgressFile(exportProgress(three))).toEqual({ progress: three });
  expect(progressSchema.safeParse({ ...start, storyScores: { tea: 4 } }).success).toBe(false);
});

it('links examples to usable cards and rotates the daily word', () => {
  for (const [id, ids] of Object.entries(links)) {
    expect(pools.itemById.has(id)).toBe(true);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    for (const phrase of ids) expect(glosses).toHaveProperty(phrase);
    expect(examplesFor(id).map(it => it.id)).toEqual(ids);
  }
  expect(dailyWord(day)).toBeDefined();
  expect(dailyWord(day)?.id).not.toBe(dailyWord('2026-12-17')?.id);
});

it('restricts optional online lookups to single words', () => {
  expect(['нохой', 'һү', 'Улаан-Үдэ', 'собака'].every(canLookup)).toBe(true);
  expect(['', 'моя собака', '123', 'name@example.com', 'а'.repeat(49)].some(canLookup)).toBe(false);
});

it('reconstructs the missed word on the second visit and retires it after success', () => {
  const wrong = review(newCard(day), 'wrong', day);
  const one = review(wrong, 'correct', day);
  const cards = { removed: wrong, nokhoy: one };
  expect(pendingMistakes(content, pools, cards)).toEqual(['nokhoy']);
  expect(buildMistakes(content, pools, { cards, seed: 1, hasAudio: () => false })[0].type).toBe('spell_word');
  expect(pendingMistakes(content, pools, { nokhoy: review(one, 'correct', day) })).toEqual([]);
});
