import glosses from '../../../content/glosses.json';
import { typeAnswer } from '../exercises';
import chapters from '../../../content/path.json';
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
  const lessons = content.course.units.filter(u => chapters.includes(u.id)).flatMap(u => u.lessons);
  expect(lessons).toHaveLength(76);
  for (const lesson of lessons) {
    const steps = rehearseScene(build(lesson.id), known);
    expect(new Set(steps.map(s => s.key)).size).toBe(steps.length);
    for (const step of steps) {
      if (step.type === 'intro') known.add(step.item.id);
      if (step.type === 'dialogue') for (const line of step.lines) expect(known.has(line.item.id)).toBe(true);
    }
  }
});

const published = content.course.units.filter(u => chapters.includes(u.id));

it('keeps the path in order and ends each new lesson with a playable situation', () => {
  expect(published.map(u => u.id)).toEqual(chapters);
  for (const lesson of published.slice(7).flatMap(u => u.lessons)) {
    const queue = build(lesson.id);
    expect(queue.filter(e => e.type === 'intro').map(e => e.item.id)).toEqual(lesson.wordIds);
    const final = queue[queue.length - 1];
    if (lesson.challenge) {
      expect(final).toMatchObject({ prompt: lesson.challenge, stage: 'control' });
      const target = content.wordById.get(lesson.wordIds[lesson.wordIds.length - 1])!;
      if (final.type === 'build_sentence') {
        expect(final.sentence.id).toBe(target.id);
        expect([...final.tokens].sort()).toEqual([...final.answer].sort());
      } else if (final.type === 'spell_word') {
        expect(final.answer).toBe(target.buryat);
      } else throw new Error(lesson.id);
    } else {
      expect(final.type).toBe('dialogue');
      if (final.type === 'dialogue') {
        for (const line of final.lines) expect(lesson.wordIds).toContain(line.item.id);
      }
    }
    let session = startSession(queue);
    for (let i = 0; i < queue.length; i++) session = advance(session, { result: 'correct', perItem: {} });
    expect(session.index).toBe(queue.length);
    expect(accuracy(session)).toBe(1);
  }
});

it('aligns word hints with the actual tokens and covers every new phrase', () => {
  const hints: Record<string, string[]> = glosses;
  for (const [id, words] of Object.entries(hints)) {
    expect(words).toHaveLength(content.wordById.get(id)!.buryat.trim().split(/\s+/).length);
  }
  for (const id of published.slice(7).flatMap(u => u.lessons.flatMap(l => l.wordIds))) {
    if (content.wordById.get(id)!.buryat.includes(' ')) expect(hints[id]).toBeDefined();
  }
});

it('accepts both counting forms in free input without changing noun phrases', () => {
  const number = typeAnswer(pools.itemById.get('taba')!, 'control');
  const phrase = typeAnswer(pools.itemById.get('t-chisla-l1-w6')!, 'control');
  expect(number).toMatchObject({ answers: ['таба', 'табан'] });
  expect(phrase).toMatchObject({ answers: ['табан ном'] });
});
