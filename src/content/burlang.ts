export type Definition = { language: 'Бурятский' | 'Русский'; meanings: string[] };

export const canLookup = (query: string) => /^[а-яёүөһ]{2,48}(?:-[а-яёүөһ]+)?$/iu.test(query.trim()) && query.trim().length <= 48;

// Dictionary requests are explicit, bounded and never enter the lesson or grading pools.
export async function lookupWord(query: string, signal: AbortSignal): Promise<Definition[]> {
  if (!canLookup(query)) return [];
  const word = query.trim().toLowerCase();
  const languages = /[үөһ]/.test(word) ? ['buryat'] : ['buryat', 'russian'];
  const results = await Promise.allSettled(languages.map(async lang => {
    const url = 'https://burlang.ru/api/v1/' + lang + '-word/translate?q=' + encodeURIComponent(word);
    const response = await fetch(url, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error('Burlang unavailable');
    const data = await response.json();
    if (!Array.isArray(data?.translations)) throw new Error('Unexpected dictionary response');
    const meanings = new Set<string>();
    for (const entry of data.translations) {
      if (typeof entry?.value === 'string' && entry.value.trim()) meanings.add(entry.value.trim().slice(0, 800));
      if (meanings.size >= 6) break;
    }
    const language: Definition['language'] = lang === 'buryat' ? 'Русский' : 'Бурятский';
    return meanings.size ? { language, meanings: [...meanings] } : null;
  }));
  const items = results.flatMap(r => r.status === 'fulfilled' && r.value ? [r.value] : []);
  if (!items.length && results.some(r => r.status === 'rejected')) throw new Error('Burlang unavailable');
  return items;
}
