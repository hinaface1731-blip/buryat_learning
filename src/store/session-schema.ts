import { z } from 'zod';
import { Conversation, Letter, MinimalPair, Note, VowelRowId, Word } from '@/content/schema';

const strings = z.array(z.string());
const common = { id: z.string(), buryat: z.string(), russian: z.string(), accepted: strings, verified: z.boolean() };
const item = z.discriminatedUnion('kind', [
  z.object({ ...common, kind: z.literal('word'), word: Word }),
  z.object({ ...common, kind: z.literal('letter'), letter: Letter }),
]);
const base = z.object({ key: z.string(), stage: z.enum(['intro', 'training', 'application', 'control']) });
const exercise = z.discriminatedUnion('type', [
  base.extend({ type: z.literal('note'), note: Note }),
  base.extend({ type: z.literal('intro'), item, opening: z.object({ speaker: z.enum(['seseg', 'bair']), art: z.string().optional(), scene: z.string().optional() }).optional() }),
  base.extend({ type: z.literal('multiple_choice'), item, direction: z.enum(['bur-ru', 'ru-bur']), prompt: z.string(), options: strings, answer: z.string() }),
  base.extend({ type: z.literal('picture_choice'), item, image: z.string(), options: strings, answer: z.string() }),
  base.extend({ type: z.literal('match_pairs'), items: z.array(item), left: strings, right: strings }),
  base.extend({ type: z.literal('type_answer'), item, prompt: z.string(), answers: strings }),
  base.extend({ type: z.literal('spell_word'), item, prompt: z.string(), tiles: strings, answer: z.string() }),
  base.extend({ type: z.literal('minimal_pair_choose'), pair: MinimalPair, target: Word, other: Word, prompt: z.string(), options: strings, answer: z.string() }),
  base.extend({ type: z.literal('listen_and_choose'), item, audioId: z.string(), options: strings, answer: z.string() }),
  base.extend({ type: z.literal('speak_repeat'), item, audioId: z.string() }),
  base.extend({ type: z.literal('categorize'), items: z.array(z.object({ item, row: VowelRowId })), rows: z.array(VowelRowId) }),
  base.extend({ type: z.literal('build_sentence'), sentence: z.object({ id: z.string(), buryat: z.string(), verified: z.boolean() }), prompt: z.string(), tokens: strings, answer: strings }),
  base.extend({ type: z.literal('dialogue'), title: z.string(), scene: z.string(), art: z.string().optional(), lines: z.array(z.object({ role: z.enum(['partner', 'learner']), item, options: strings })) }),
  base.extend({ type: z.literal('conversation'), conv: Conversation }),
]);
const count = z.number().int().nonnegative();
export const savedSessionSchema = z.object({
  stamp: z.string(), savedAt: z.number().finite(),
  session: z.object({ queue: z.array(exercise).max(200), index: count, answered: count, correct: count,
    hinted: z.boolean().optional(), assisted: count.optional(), recovered: count.optional(),
    requeued: strings, mistakes: strings, itemGrades: z.record(z.string(), z.enum(['correct', 'almost', 'wrong'])) }),
});
