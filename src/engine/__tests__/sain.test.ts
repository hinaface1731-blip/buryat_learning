import { buildContent, rawContent } from '@/content/load';

import { buildLesson } from '../lesson';
import { buildPools } from '../pool';
import { rehearseScene } from '../rehearsal';
import { accuracy, advance, startSession } from '../session';

const content = buildContent(rawContent);
const pools = buildPools(content);
const build = (id: string) => buildLesson(id, content, pools, { seed: 1, hasAudio: () => false });
const queue = build('route-l1');

it.each(['dialogue', 'match_pairs'])('an error in %s excludes a perfect result', type => {
  const s = startSession(queue.filter(ex => ex.type === type));
  expect(s.queue).toHaveLength(1);
  const completed = advance(s, { result: 'almost', perItem: { a: 'correct', b: 'wrong' } });
  expect(accuracy(completed)).toBe(0);
  expect(completed.mistakes).toEqual(['b']);
});

it('keeps assistance and a successful retry separate from unaided accuracy', () => {
  const s = startSession(queue.filter(ex => ex.type === 'multiple_choice').slice(0, 1));
  const ok = { result: 'correct', perItem: { a: 'correct' } } as const;
  expect(accuracy(advance(s, ok))).toBe(1);
  const assisted = advance({ ...s, hinted: true }, ok);
  expect(assisted.queue).toHaveLength(2);
  const result = advance(assisted, ok);
  expect(result).toMatchObject({ answered: 1, assisted: 1, correct: 0, recovered: 1, itemGrades: { a: 'almost' } });
  expect(accuracy(result)).toBe(0);
});

it('presents every unfamiliar line before a response across the beta course', () => {
  const known = new Set<string>();
  const lessons = content.course.units.filter(u => ['route','t-semya','t-eda','t-dom','t-zhivotnye','t-priroda','t-shkola'].includes(u.id)).flatMap(u => u.lessons);
  expect(lessons).toHaveLength(24);
  for (const lesson of lessons) {
    const steps = rehearseScene(build(lesson.id), known);
    expect(new Set(steps.map(s => s.key)).size).toBe(steps.length);
    for (const step of steps) {
      if (step.type === 'intro') known.add(step.item.id);
      if (step.type === 'dialogue') for (const line of step.lines) expect(known.has(line.item.id)).toBe(true);
    }
  }
});
