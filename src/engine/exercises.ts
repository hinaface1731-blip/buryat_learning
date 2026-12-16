import type { Dialogue, MinimalPair, Sentence, VowelRowId, VowelRows, Word } from '@/content/schema';

import { normalizeAnswer } from './check';
import { shuffle, type Rng } from './rng';
import type { DialogueLine, Exercise, Stage, StudyItem } from './types';
import { vowelRowOf } from './vowels';

// Генераторы упражнений. Каждый берёт данные только из пулов курса и возвращает null,
// если для упражнения не хватает данных (нет аудио, нет перевода, мало дистракторов).

// Replies that can serve the same purpose in a scene must not compete as wrong answers.
const intent: Record<string, string> = {
  'sayn-bayna': 'hello', 'amgalan-ueder': 'hello',
  'khen-gezhe-nereteysh': 'name', 'shinii-nereshni-khen-be': 'name',
  bayartay: 'bye', 'uulzataraa-bayartay': 'bye',
};

const meaningsOverlap = (a: StudyItem, b: StudyItem) => {
  if (intent[a.id] && intent[a.id] === intent[b.id]) return true;
  const set = new Set(a.accepted.map(normalizeAnswer));
  return b.accepted.some((m) => set.has(normalizeAnswer(m)));
};

const sameBuryat = (a: StudyItem, b: StudyItem) => normalizeAnswer(a.buryat) === normalizeAnswer(b.buryat);

/** Дистракторы: сначала из юнита, затем из всего курса; без синонимов и омографов цели. */
export function pickDistractors(target: StudyItem, pools: StudyItem[][], n: number, rng: Rng, field: 'buryat' | 'russian'): StudyItem[] {
  const chosen: StudyItem[] = [];
  const used = new Set([normalizeAnswer(target[field])]);
  for (const pool of pools) {
    const candidates = shuffle(
      pool.filter((it) => it.kind === target.kind && it.id !== target.id && !meaningsOverlap(it, target) && !sameBuryat(it, target)),
      rng,
    );
    const lengthGap = (it: StudyItem) => Math.abs(it[field].split(/\s+/).length - target[field].split(/\s+/).length);
    for (const c of candidates.sort((a, b) => lengthGap(a) - lengthGap(b))) {
      if (chosen.length >= n) return chosen;
      const k = normalizeAnswer(c[field]);
      if (used.has(k) || chosen.some(d => meaningsOverlap(d, c) || sameBuryat(d, c))) continue;
      used.add(k);
      chosen.push(c);
    }
  }
  return chosen;
}

const MIN_DISTRACTORS = 2;

export function multipleChoice(
  item: StudyItem,
  direction: 'bur-ru' | 'ru-bur',
  pools: StudyItem[][],
  rng: Rng,
  stage: Stage,
): Exercise | null {
  const field = direction === 'bur-ru' ? 'russian' : 'buryat';
  const distractors = pickDistractors(item, pools, 3, rng, field);
  if (distractors.length < MIN_DISTRACTORS) return null;
  const answer = item[field];
  return {
    key: `mc-${direction}-${item.id}`,
    stage,
    type: 'multiple_choice',
    item,
    direction,
    prompt: direction === 'bur-ru' ? item.buryat : item.russian,
    options: shuffle([answer, ...distractors.map((d) => d[field])], rng),
    answer,
  };
}

export function matchPairs(items: StudyItem[], rng: Rng, stage: Stage): Exercise | null {
  const picked: StudyItem[] = [];
  for (const it of shuffle(items, rng)) {
    if (picked.length >= 5) break;
    if (picked.some((p) => sameBuryat(p, it) || meaningsOverlap(p, it) || normalizeAnswer(p.russian) === normalizeAnswer(it.russian))) continue;
    picked.push(it);
  }
  if (picked.length < 3) return null;
  return {
    key: `match-${picked.map((p) => p.id).join('+')}`,
    stage,
    type: 'match_pairs',
    items: picked,
    left: shuffle(picked.map((p) => p.buryat), rng),
    right: shuffle(picked.map((p) => p.russian), rng),
  };
}

export function typeAnswer(item: StudyItem, stage: Stage): Exercise | null {
  if (item.kind !== 'word') return null;
  return { key: `type-${item.id}`, stage, type: 'type_answer', item, prompt: item.russian, answers: [item.buryat, ...(item.word.acceptedBuryat ?? [])] };
}

// Пары, которые новичок путает: лишняя буква-двойник учит различать ү/у, ө/о, һ/х.
const TWINS: Record<string, string> = { ү: 'у', у: 'ү', ө: 'о', о: 'ө', һ: 'х', х: 'һ' };
const MAX_SPELL_LETTERS = 12;
const SPELL_DECOYS = 3;

/** Слово из букв: буквы слова вперемешку плюс несколько лишних. Только для слов в одно слово. */
export function spellWord(item: StudyItem, pools: StudyItem[][], rng: Rng, stage: Stage): Exercise | null {
  if (item.kind !== 'word') return null;
  const tokens = sentenceTokens(item.buryat);
  if (tokens.length !== 1) return null;
  const answer = Array.from(tokens[0].toLowerCase()).filter((ch) => /\p{L}/u.test(ch));
  if (answer.length < 2 || answer.length > MAX_SPELL_LETTERS) return null;
  const inWord = new Set(answer);
  const decoys: string[] = [];
  const add = (ch: string) => {
    if (decoys.length < SPELL_DECOYS && !inWord.has(ch) && !decoys.includes(ch) && /\p{L}/u.test(ch)) decoys.push(ch);
  };
  for (const ch of shuffle([...inWord], rng)) if (TWINS[ch] && decoys.length < 2) add(TWINS[ch]);
  for (const pool of pools) for (const other of shuffle(pool, rng)) for (const ch of Array.from(other.buryat.toLowerCase())) add(ch);
  let tiles = shuffle([...answer, ...decoys], rng);
  if (tiles.slice(0, answer.length).join('') === answer.join('')) tiles = [...tiles].reverse();
  return { key: `spell-${item.id}`, stage, type: 'spell_word', item, prompt: item.russian, tiles, answer: item.buryat };
}

export function minimalPairChoose(pair: MinimalPair, words: Map<string, Word>, rng: Rng, stage: Stage): Exercise | null {
  if (!pair.usable || !pair.a || !pair.b) return null;
  const a = words.get(pair.a);
  const b = words.get(pair.b);
  if (!a || !b || a.excluded || b.excluded) return null;
  const [target, other] = rng() < 0.5 ? [a, b] : [b, a];
  return {
    key: `mp-${pair.id}-${target.id}`,
    stage,
    type: 'minimal_pair_choose',
    pair,
    target,
    other,
    prompt: target.russian,
    options: shuffle([target.buryat, other.buryat], rng),
    answer: target.buryat,
  };
}

export function listenAndChoose(item: StudyItem, hasAudio: (id: string) => boolean, pools: StudyItem[][], rng: Rng, stage: Stage): Exercise | null {
  if (!hasAudio(item.id)) return null;
  const distractors = pickDistractors(item, pools, 3, rng, 'buryat');
  if (distractors.length < MIN_DISTRACTORS) return null;
  return {
    key: `listen-${item.id}`,
    stage,
    type: 'listen_and_choose',
    item,
    audioId: item.id,
    options: shuffle([item.buryat, ...distractors.map((d) => d.buryat)], rng),
    answer: item.buryat,
  };
}

export function speakRepeat(item: StudyItem, hasAudio: (id: string) => boolean, stage: Stage): Exercise | null {
  if (!hasAudio(item.id)) return null;
  return { key: `speak-${item.id}`, stage, type: 'speak_repeat', item, audioId: item.id };
}

export function categorize(items: StudyItem[], vowelRows: VowelRows, rng: Rng, stage: Stage): Exercise | null {
  const classified: { item: StudyItem; row: VowelRowId }[] = [];
  for (const item of shuffle(items, rng)) {
    const row = item.kind === 'word' ? vowelRowOf(item.buryat, vowelRows) : null;
    if (row) classified.push({ item, row });
  }
  const picked = classified.slice(0, 6);
  const rows = [...new Set(picked.map((p) => p.row))];
  if (picked.length < 4 || rows.length < 2) return null;
  const order = ['back', 'front', 'neutral'] as const;
  return {
    key: `cat-${picked.map((p) => p.item.id).join('+')}`,
    stage,
    type: 'categorize',
    items: picked,
    rows: order.filter((r) => rows.includes(r)),
  };
}

export function sentenceTokens(text: string): string[] {
  return text
    .split(/\s+/)
    .map((t) => t.replace(/^[«"(—–]+|[.,!?;:»")]+$/g, ''))
    .filter((t) => t && !/^[—–-]$/.test(t));
}

/** Сборка разговорной реплики из слов. */
export function buildPhrase(item: StudyItem, rng: Rng, stage: Stage): Exercise | null {
  if (item.kind !== 'word') return null;
  const answer = sentenceTokens(item.buryat);
  if (answer.length < 2) return null;
  let tokens = shuffle(answer, rng);
  if (tokens.join(' ') === answer.join(' ')) tokens = [...answer].reverse();
  return { key: `phrase-${item.id}`, stage, type: 'build_sentence', sentence: { id: item.id, buryat: item.buryat, verified: item.verified }, prompt: item.russian, tokens, answer };
}

/** Итоговая сцена: партнёр говорит, ученик выбирает свою реплику. */
export function dialogueScene(dialogue: Dialogue, itemById: Map<string, StudyItem>, pools: StudyItem[][], rng: Rng): Exercise | null {
  const lines: DialogueLine[] = [];
  for (const line of dialogue.lines) {
    const card = itemById.get(line.wordId);
    if (!card) return null;
    // Keep the dictionary form for review and use complete utterances in the conversation.
    const utterance = (text: string) => line.punctuation
      ? text.charAt(0).toUpperCase() + text.slice(1).replace(/[.!?]+$/, '') + line.punctuation
      : text;
    const item = { ...card, buryat: utterance(card.buryat), russian: utterance(card.russian) };
    if (line.role === 'partner') {
      lines.push({ role: 'partner', item, options: [] });
      continue;
    }
    const others = pickDistractors(item, pools, 2, rng, 'buryat');
    if (others.length < 1) return null;
    lines.push({ role: 'learner', item, options: shuffle([item.buryat, ...others.map((o) => utterance(o.buryat))], rng) });
  }
  return { key: `dialogue-${dialogue.id}`, stage: 'control', type: 'dialogue', title: dialogue.title, scene: dialogue.scene, art: dialogue.art, lines };
}

/** Картинка → бурятское слово: без русского посредника. */
export function pictureChoice(item: StudyItem, pools: StudyItem[][], rng: Rng, stage: Stage): Exercise | null {
  const image = item.kind === 'word' ? item.word.image : undefined;
  if (!image) return null;
  const distractors = pickDistractors(item, pools, 3, rng, 'buryat');
  if (distractors.length < MIN_DISTRACTORS) return null;
  return { key: `pic-${item.id}`, stage, type: 'picture_choice', item, image, options: shuffle([item.buryat, ...distractors.map((d) => d.buryat)], rng), answer: item.buryat };
}

export function buildSentence(sentence: Sentence, rng: Rng, stage: Stage): Exercise | null {
  if (sentence.translation === null || sentence.excluded) return null;
  const answer = sentenceTokens(sentence.buryat);
  if (answer.length < 2) return null;
  let tokens = shuffle(answer, rng);
  if (tokens.join(' ') === answer.join(' ')) tokens = [...answer].reverse();
  return { key: `sent-${sentence.id}`, stage, type: 'build_sentence', sentence, prompt: sentence.translation, tokens, answer };
}
