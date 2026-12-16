import type { Exercise } from './types';

/** Rehearse new lines in context before the final conversation, without scoring them. */
export function rehearseScene(queue: Exercise[], familiar: Iterable<string>): Exercise[] {
  const known = new Set(familiar);
  return queue.flatMap((step): Exercise[] => {
    if (step.type === 'intro') known.add(step.item.id);
    if (step.type !== 'dialogue') return [step];
    const preview: Exercise[] = [];
    for (const { item, role } of step.lines) {
      if (known.has(item.id)) continue;
      known.add(item.id);
      preview.push({
        type: 'intro', stage: 'intro', key: 'preview-' + step.key + '-' + item.id, item,
        opening: { speaker: role === 'partner' ? 'seseg' : 'bair', scene: preview.length ? undefined : step.scene },
      });
    }
    return [...preview, step];
  });
}
