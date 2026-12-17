import type { Word } from '@/content/schema';
import { normalizeAnswer } from './check';
import { createRng, shuffle } from './rng';

export type ListeningRound = { word: Word; target: 'buryat' | 'russian'; options: Word[] };

// Keep sample answers separate from mastery, assessment and spaced repetition.
export function listeningRounds(words: Word[], recorded: (id: string) => boolean, seen: Set<string>, seed: number) {
  const rng = createRng(seed);
  const known = new Set<string>();
  const pool = shuffle(words.filter(w => recorded(w.id) && !w.possible_typo && !w.excluded && w.russian.trim()), rng)
    .sort((a,b)=>Number(seen.has(b.id))-Number(seen.has(a.id)))
    .filter(w => {
      const key = normalizeAnswer(w.buryat);
      if (known.has(key)) return false;
      known.add(key);
      return true;
    });
  const result: ListeningRound[] = [];
  for (const word of pool.slice(0,5)) {
    const target = result.length<3 ? 'buryat' : 'russian';
    const used = new Set<string>();
    const options: Word[] = [];
    for (const o of [word, ...shuffle(pool,rng)]) {
      const forms = [o.russian, ...o.alternatives].map(normalizeAnswer).filter(Boolean);
      if (forms.some(f=>used.has(f))) continue;
      forms.forEach(f=>used.add(f));
      options.push(o);
      if (options.length===3) break;
    }
    if (options.length===3) result.push({word, target, options:shuffle(options,rng)});
  }
  return result;
}
