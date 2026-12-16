// Offline inventory backed by the dated, source-specific evidence ledger.
import fs from 'node:fs';

import { contentPath, readCourse, readDialogues, readLetters, readSentences, readWords } from './lib/content-io';
import { toCsv } from './lib/csv';
import chapters from '../content/path.json';
import checks from '../content/review/source-checks.json';

const evidence = new Map(checks.entries.map((entry) => [entry.id, entry]));
const words = readWords();
const course = readCourse();
const published = course.units.filter(u => chapters.includes(u.id)).flatMap(u => u.lessons);
const units = [
  ...words.map((w) => ({ id: w.id, kind: 'word', buryat: w.buryat, russian: w.russian })),
  ...readSentences().map((s) => ({ id: s.id, kind: 'sentence', buryat: s.buryat, russian: s.translation ?? '' })),
  ...readLetters().map((l) => ({ id: l.id, kind: 'letter', buryat: l.upper, russian: l.name })),
];
const rows = units.map((unit) => {
  const found = evidence.get(unit.id);
  const current = found?.buryat === unit.buryat && found.russian === unit.russian;
  return { ...unit, status: found ? current ? found.status : 'stale-evidence' : 'not-reviewed',
    url: found?.url ?? '', checkedAt: found?.checkedAt ?? '', note: found?.note ?? '' };
});
const knownIds = new Set(units.map((u) => u.id));
if (evidence.size !== checks.entries.length || checks.entries.some((e) => !knownIds.has(e.id))) {
  throw new Error('Duplicate or unknown ID in source-checks.json');
}
fs.writeFileSync(contentPath('review/source-audit.csv'), toCsv(
  ['id', 'kind', 'buryat', 'russian', 'status', 'url', 'checkedAt', 'note'], rows,
));

// Include scene-only replies and keep the learner's lines in conversational order.
const byId = new Map(words.map(w => [w.id, w]));
const dialogueById = new Map(readDialogues().map(d => [d.id, d]));
const script = published.flatMap(lesson => {
  const dialogue = lesson.dialogueId ? dialogueById.get(lesson.dialogueId) : undefined;
  const lines = dialogue?.lines ?? [];
  const cards = lesson.wordIds.filter(id => !lines.some(line => line.wordId === id));
  return [...cards.map(wordId => ({ wordId, role: 'card', punctuation: undefined })), ...lines].map(({ wordId, role, punctuation }) => {
    const w = byId.get(wordId)!;
    const source = evidence.get(wordId);
    const utterance = (s: string) => punctuation ? s[0].toUpperCase() + s.slice(1).replace(/[.!?]+$/, '') + punctuation : s;
    return {
      lesson: lesson.id, goal: lesson.skill ?? '', scene: dialogue?.scene ?? lesson.challenge ?? '',
      role: lesson.challenge && wordId === lesson.wordIds.at(-1) ? 'answer' : role, id: wordId,
      text: utterance(w.buryat), meaning: utterance(w.russian), acceptedRu: w.alternatives.join(' | '),
      acceptedBuryat: w.acceptedBuryat?.join(' | ') ?? '', source: w.source.book, url: source?.url ?? '',
      sourceCheck: source?.status ?? 'not-reviewed', register: 'уточнить', dialect: 'литературный — проверить',
      nativeReview: w.verified ? 'verified' : 'pending', decision: 'hold',
    };
  });
});
fs.writeFileSync(contentPath('review/beta-script.csv'), toCsv(
  ['lesson', 'goal', 'scene', 'role', 'id', 'text', 'meaning', 'acceptedRu', 'acceptedBuryat', 'source',
    'url', 'sourceCheck', 'register', 'dialect', 'nativeReview', 'clipSeconds', 'speaker', 'rights', 'reviewer', 'decision'], script,
));

const checked = new Set(rows.filter(r => !['not-reviewed', 'stale-evidence', 'pattern'].includes(r.status)).map(r => r.id));

// Every missing word gets a recording job, including dictionary-only words.
const audio = new Set(fs.readdirSync(contentPath('../assets/audio')).filter((f) => f.endsWith('.m4a')).map((f) => f.replace(/\.m4a$/, '')));
const lessonOrder = new Map<string, number>();
course.units.flatMap((u) => u.lessons).forEach((lesson, index) => {
  const lines = dialogueById.get(lesson.dialogueId ?? '')?.lines ?? [];
  for (const id of [...lesson.wordIds, ...lines.map(line => line.wordId)]) {
    if (!lessonOrder.has(id)) lessonOrder.set(id, index);
  }
});
const recording = words.filter((w) => !audio.has(w.id)).sort((a, b) =>
  (lessonOrder.get(a.id) ?? 9999) - (lessonOrder.get(b.id) ?? 9999) || a.id.localeCompare(b.id),
).map((w) => ({
  id: w.id, buryat: w.buryat, russian: w.russian,
  firstLesson: lessonOrder.has(w.id) ? String(lessonOrder.get(w.id)! + 1) : 'dictionary',
  textStatus: checked.has(w.id) ? 'source-checked; native review needed' : 'text review needed',
  excluded: String(w.excluded), file: `assets/audio/${w.id}.m4a`,
  existingAudioCandidates: words.filter((other) => audio.has(other.id) && other.buryat.trim().toLowerCase() === w.buryat.trim().toLowerCase()).map((other) => other.id).join(' | '),
  speaker: '', dialect: '', rights: '', reviewer: '', status: 'not-recorded',
}));
fs.writeFileSync(contentPath('review/recording-queue.csv'), toCsv(
  ['id', 'buryat', 'russian', 'firstLesson', 'textStatus', 'excluded', 'file', 'existingAudioCandidates', 'speaker', 'dialect', 'rights', 'reviewer', 'status'], recording,
));
console.log(JSON.stringify({ units: rows.length, sourceChecked: checked.size,
  patterns: rows.filter(r => r.status === 'pattern').length, betaLessons: published.length,
  betaItems: new Set(script.map(r => r.id)).size,
  notReviewed: rows.filter((r) => r.status === 'not-reviewed').length, missingAudio: recording.length }, null, 2));
if (rows.some((r) => r.status === 'stale-evidence')) throw new Error('Evidence is stale; review changed text before release');
