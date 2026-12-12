import type { SupabaseClient } from '@supabase/supabase-js';

import type { ProgressState } from './logic';
import { mergeProgress } from './merge';
import { progressSchema } from './progress-schema';

// Each UPDATE is conditional on the version read. An empty RETURNING means a lost race.
export async function exchange(client: SupabaseClient, id: string, local: () => ProgressState, today: string,
  afterRead?: (attempt: number) => Promise<void>) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data: row, error } = await client.from('progress').select('data,updated_at').eq('user_id', id).maybeSingle();
    if (error) throw error;
    await afterRead?.(attempt);
    const snapshot = local();
    const data = row ? mergeProgress(snapshot, progressSchema.parse(row.data), today) : snapshot;
    const updated_at = new Date(Math.max(Date.now(), row ? Date.parse(row.updated_at) + 1 : 0)).toISOString();
    const result = row
      ? await client.from('progress').update({ data, updated_at }).eq('user_id', id).eq('updated_at', row.updated_at).select('user_id')
      : await client.from('progress').insert({ user_id: id, data, updated_at }).select('user_id');
    if (!row && result.error?.code === '23505') continue;
    if (result.error) throw result.error;
    if (result.data?.length === 1) return data;
  }
  throw new Error('Concurrent progress changes');
}
