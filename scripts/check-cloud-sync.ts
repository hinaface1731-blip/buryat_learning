// Real Supabase probe. No mocks, no service_role key, no production user data.
// Test writes require two dedicated accounts without an existing progress row.
import assert from 'node:assert/strict';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { initialProgress } from '../src/store/logic';
import { mergeProgress } from '../src/store/merge';
import { progressSchema } from '../src/store/progress-schema';

async function main() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.log('BLOCKED: Supabase URL/public key not configured. No cloud requests or writes performed.');
    process.exitCode = 2;
    return;
  }
  assert.equal(new URL(url).protocol, 'https:', 'Use an HTTPS Supabase project');
  assert(!key.startsWith('sb_secret_'), 'A server secret must not be used by this probe');
  if (key.split('.').length === 3) {
    assert.equal(JSON.parse(Buffer.from(key.split('.')[1], 'base64url').toString()).role, 'anon', 'Use the anon/public key only');
  }
  const client = () => createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(15000) }) },
  });
  const settings = await fetch(new URL('/auth/v1/settings', url), {
    headers: { apikey: key }, signal: AbortSignal.timeout(15000),
  });
  assert(settings.ok, `Auth endpoint HTTP ${settings.status}`);
  console.log('PASS: real Auth endpoint reachable');
  const names = ['CLOUD_TEST_EMAIL_A', 'CLOUD_TEST_PASSWORD_A', 'CLOUD_TEST_EMAIL_B', 'CLOUD_TEST_PASSWORD_B'] as const;
  if (process.env.CLOUD_SYNC_ALLOW_TEST_WRITES !== '1' || names.some((n) => !process.env[n])) {
    console.log('BLOCKED: authenticated round-trip needs two dedicated test accounts and CLOUD_SYNC_ALLOW_TEST_WRITES=1. Reachability alone is not a sync test.');
    process.exitCode = 2;
    return;
  }
  const a1 = client(), a2 = client(), b = client(), anonymous = client();
  async function login(c: SupabaseClient, suffix: 'A' | 'B') {
    const result = await c.auth.signInWithPassword({ email: process.env[`CLOUD_TEST_EMAIL_${suffix}`]!, password: process.env[`CLOUD_TEST_PASSWORD_${suffix}`]! });
    assert(!result.error, 'Test-account authentication failed');
    assert(result.data.user, 'No authenticated test user');
    return result.data.user.id;
  }
  const id = await login(a1, 'A');
  assert.equal(await login(a2, 'A'), id);
  const other = await login(b, 'B');
  assert.notEqual(id, other, 'RLS test needs different users');
  for (const [c, userId] of [[a1, id], [b, other]] as const) {
    const result = await c.from('progress').select('user_id').eq('user_id', userId);
    assert(!result.error, 'Cannot read own progress table; verify migrations');
    assert.equal(result.data?.length, 0, 'Use empty dedicated test accounts; existing progress will not be overwritten');
    const profile = await c.from('profiles').select('id').eq('id', userId);
    assert(!profile.error && profile.data?.length === 1, 'Registration trigger did not create an own profile');
  }
  const today = new Date().toISOString().slice(0, 10);
  const marker = `cloud-smoke-${Date.now()}`;
  const first = { ...initialProgress(today), completedLessons: { [marker]: { bestAccuracy: 1, lastCompleted: today } }, xpByDate: { [today]: 10 } };
  const inserted = await a1.from('progress').insert({ user_id: id, data: first });
  assert(!inserted.error, 'Device A insert failed');
  console.log(`Created dedicated test progress with marker ${marker}; it is retained for inspection.`);
  const read = await a2.from('progress').select('data').eq('user_id', id).single();
  assert(!read.error, 'Device B read failed');
  assert.deepEqual(progressSchema.parse(read.data?.data), first);
  const second = { ...initialProgress(today), completedLessons: { [`${marker}-second`]: { bestAccuracy: 0.8, lastCompleted: today } }, xpByDate: { [today]: 20 } };
  const merged = mergeProgress(second, progressSchema.parse(read.data?.data), today);
  const uploaded = await a2.from('progress').upsert({ user_id: id, data: merged, updated_at: new Date().toISOString() });
  assert(!uploaded.error, 'Device B upsert failed');
  const returned = await a1.from('progress').select('data').eq('user_id', id).single();
  assert(!returned.error, 'Device A read-back failed');
  assert.deepEqual(progressSchema.parse(returned.data?.data), merged);
  assert.equal(Object.keys(merged.completedLessons).length, 2);
  console.log('PASS: two independent clients read, merge, write, read back identical progress');
  for (const c of [b, anonymous]) {
    const hidden = await c.from('progress').select('data').eq('user_id', id);
    assert(hidden.error || hidden.data?.length === 0, 'FAIL: another identity can read test progress');
    const forbidden = await c.from('progress').upsert({ user_id: id, data: initialProgress(today) });
    assert(forbidden.error, 'FAIL: another identity can write test progress');
  }
  const unchanged = await a1.from('progress').select('data').eq('user_id', id).single();
  assert(!unchanged.error);
  assert.deepEqual(progressSchema.parse(unchanged.data?.data), merged);
  console.log('PASS: anonymous and another account cannot read/write the test progress');
  const anonymousRpc = await anonymous.rpc('weekly_leaderboard', { week_start: today });
  assert(anonymousRpc.error, 'FAIL: anonymous can execute weekly_leaderboard; apply the PUBLIC privilege migration');
  const ownRpc = await a1.rpc('weekly_leaderboard', { week_start: today });
  assert(!ownRpc.error, 'Authenticated leaderboard RPC failed');
  console.log('PASS: leaderboard RPC is callable by authenticated users only');
  console.log('PASS: real cloud data-path test. OTP email delivery, UI/offline retry and simultaneous-write conflicts require separate checks.');
}

main().catch((error: unknown) => {
  // Do not dump sessions, passwords, keys or raw service responses.
  console.error(error instanceof assert.AssertionError ? error.message : 'Cloud probe failed (network or service error); no credentials logged.');
  process.exitCode = 1;
});
