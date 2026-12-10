// Offline inventory backed by the dated, source-specific evidence ledger.
import fs from 'node:fs';

import { contentPath, readCourse, readLetters, readSentences, readWords } from './lib/content-io';
import { toCsv } from './lib/csv';
import checks from '../content/review/source-checks.json';

const evidence = new Map(checks.entries.map((entry) => [entry.id, entry]));
const words = readWords();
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

// Every missing word gets a recording job, including dictionary-only words.
const audio = new Set(fs.readdirSync(contentPath('../assets/audio')).filter((f) => f.endsWith('.m4a')).map((f) => f.replace(/\.m4a$/, '')));
const lessonOrder = new Map<string, number>();
readCourse().units.flatMap((u) => u.lessons).forEach((lesson, index) => {
  lesson.wordIds.forEach((id) => { if (!lessonOrder.has(id)) lessonOrder.set(id, index); });
});
const recording = words.filter((w) => !audio.has(w.id)).sort((a, b) =>
  (lessonOrder.get(a.id) ?? 9999) - (lessonOrder.get(b.id) ?? 9999) || a.id.localeCompare(b.id),
).map((w) => ({
  id: w.id, buryat: w.buryat, russian: w.russian,
  firstLesson: lessonOrder.has(w.id) ? String(lessonOrder.get(w.id)! + 1) : 'dictionary',
  textStatus: evidence.has(w.id) ? 'source-checked; native review needed' : 'text review needed',
  excluded: String(w.excluded), file: `assets/audio/${w.id}.m4a`,
  existingAudioCandidates: words.filter((other) => audio.has(other.id) && other.buryat.trim().toLowerCase() === w.buryat.trim().toLowerCase()).map((other) => other.id).join(' | '),
  speaker: '', dialect: '', rights: '', reviewer: '', status: 'not-recorded',
}));
fs.writeFileSync(contentPath('review/recording-queue.csv'), toCsv(
  ['id', 'buryat', 'russian', 'firstLesson', 'textStatus', 'excluded', 'file', 'existingAudioCandidates', 'speaker', 'dialect', 'rights', 'reviewer', 'status'], recording,
));
console.log(JSON.stringify({ units: rows.length, sourceChecked: rows.filter((r) => !['not-reviewed', 'stale-evidence'].includes(r.status)).length,
  notReviewed: rows.filter((r) => r.status === 'not-reviewed').length, missingAudio: recording.length }, null, 2));
if (rows.some((r) => r.status === 'stale-evidence')) throw new Error('Evidence is stale; review changed text before release');
