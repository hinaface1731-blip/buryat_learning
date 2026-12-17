import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { dateKey } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

import { useAppStore } from './app-store';
import { mergeProgress } from './merge';
import { weekStart } from './quests';
import { exchange } from './cloud-progress';
import { initialProgress } from './logic';
import { useSessionStore } from './session-store';
import { useLastResult } from './last-result';

// Необязательный аккаунт: вход по коду из письма, синхронизация прогресса, друзья, рейтинг.
// Все функции безопасны без сервера — просто ничего не делают.

type AccountState = { session: Session | null; syncing: boolean; lastSync: string | null; error: string | null };

export const useAccount = create<AccountState>(() => ({ session: null, syncing: false, lastSync: null, error: null }));

let started = false;
let applyingRemote = false;

let generation = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let pending = false;
let restoreProfile = false;

export function changeSession(session: Session | null) {
  const id = session?.user.id;
  const state = useAppStore.getState();
  if (state.owner === id && useAccount.getState().session?.user.id === id) {
    useAccount.setState({ session });
    return;
  }
  generation++;
  clearTimeout(timer);
  pending = false;
  useAccount.setState({ session, syncing: false, lastSync: null, error: null });
  if (state.owner !== id) {
    const accounts = { ...state.accounts };
    if (state.owner) {
      accounts[state.owner] = { progress: state.progress, name: state.settings.name, avatar: state.settings.avatar };
      useSessionStore.getState().clearAll();
      useLastResult.setState({ result: null });
    }
    const saved = id ? accounts[id] : undefined;
    restoreProfile = !!id && !saved;
    if (id) delete accounts[id];
    const local = state.owner ? initialProgress(dateKey()) : state.progress;
    const progress = saved ? mergeProgress(local, saved.progress, dateKey()) : local;
    const name = saved?.name ?? (state.owner ? '' : state.settings.name);
    const avatar = saved?.avatar ?? (state.owner ? 'seal' : state.settings.avatar);
    applyingRemote = true;
    try { useAppStore.setState({ owner: id, accounts, progress, settings: { ...state.settings, name, avatar, onboarded: !!id && (!!name || !!Object.keys(progress.completedLessons).length) } }); }
    finally { applyingRemote = false; }
  }
  if (id) timer = setTimeout(() => void syncProgress(), 0);
}

export function startAccount(): void {
  if (!supabase || started || !useAppStore.persist.hasHydrated()) return;
  started = true;
  supabase.auth.onAuthStateChange((_event, session) => changeSession(session));
  if (typeof window !== 'undefined') window.addEventListener?.('online', () => void syncProgress());
  useAppStore.subscribe((s, prev) => {
    if (applyingRemote || (s.progress === prev.progress && s.settings.name === prev.settings.name && s.settings.avatar === prev.settings.avatar) || !useAccount.getState().session) return;
    clearTimeout(timer);
    timer = setTimeout(() => void syncProgress(), 5000);
  });
}

export async function sendCode(email: string): Promise<string | null> {
  if (!supabase) return 'Сервер не настроен.';
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true } });
  return error ? 'Не удалось отправить письмо. Проверьте адрес и попробуйте ещё раз.' : null;
}

export async function verifyCode(email: string, token: string): Promise<string | null> {
  if (!supabase) return 'Сервер не настроен.';
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'email' });
  return error ? 'Код не подошёл или устарел. Запросите новый.' : null;
}

export async function signOut(): Promise<void> {
  const result = await supabase?.auth.signOut({ scope: 'local' });
  if (result?.error) useAccount.setState({ error: 'Не удалось выйти. Проверьте сеть и повторите.' });
}

/** Забрать прогресс с сервера, объединить с локальным и отправить результат обратно. */
export async function syncProgress(): Promise<void> {
  const session = useAccount.getState().session;
  if (!supabase || !session || !useAppStore.persist.hasHydrated()) return;
  if (useAccount.getState().syncing) { pending = true; return; }
  const token = generation;
  const id = session.user.id;
  const local = () => {
    if (token !== generation || useAppStore.getState().owner !== id) throw new Error('Session changed');
    return useAppStore.getState().progress;
  };
  useAccount.setState({ syncing: true, error: null });
  try {
    const merged = await exchange(supabase, id, local, dateKey());
    const progress = mergeProgress(local(), merged, dateKey());
    applyingRemote = true;
    try { useAppStore.setState({ progress }); } finally { applyingRemote = false; }
    const { name, avatar } = useAppStore.getState().settings;
    if (session.user.email && (restoreProfile || (!name.trim() && avatar === 'seal'))) {
      const remote = await supabase.from('profiles').select('name,avatar').eq('id', id).maybeSingle();
      if (token !== generation) return;
      const current = useAppStore.getState();
      if (remote.error) throw remote.error;
      const profile = remote.data?.name ? remote.data : session.user.user_metadata;
      restoreProfile = false;
      if (typeof profile?.name === 'string' && profile.name && current.settings.name === name && current.settings.avatar === avatar) {
        applyingRemote = true;
        try { current.updateSettings({ name: profile.name.slice(0,24), avatar: typeof profile.avatar === 'string' ? profile.avatar.slice(0,32) : 'seal', onboarded: true }); }
        finally { applyingRemote = false; }
      }
    }
    const selected = useAppStore.getState().settings;
    if (selected.name.trim()) {
      const profile = await supabase.from('profiles').update({ name: selected.name.trim().slice(0, 24), avatar:selected.avatar }).eq('id', id);
      if (profile.error) throw profile.error;
    }
    if (token === generation) useAccount.setState({ lastSync: new Date().toISOString() });
  } catch {
    if (token === generation) useAccount.setState({ error: 'Изменения остались на устройстве. Проверьте сеть и нажмите «Синхронизировать».' });
  } finally {
    if (token === generation) {
      useAccount.setState({ syncing: false });
      if (pending) { pending = false; void syncProgress(); }
    }
  }
}

export type LeaderRow = { user_id: string; name: string; avatar: string; xp: number; me: boolean };

export async function myFriendCode(): Promise<string | null> {
  const session = useAccount.getState().session;
  if (!supabase || !session) return null;
  const { data } = await supabase.from('profiles').select('friend_code').eq('id', session.user.id).maybeSingle();
  return data?.friend_code ?? null;
}

export async function addFriend(code: string): Promise<string> {
  if (!supabase) return 'Сервер не настроен.';
  const { data, error } = await supabase.rpc('add_friend', { code });
  if (error) return 'Не удалось добавить. Попробуйте позже.';
  return { ok: 'Друг добавлен!', not_found: 'Такого кода нет.', self: 'Это ваш собственный код.' }[data as string] ?? 'Готово.';
}

export async function leaderboard(): Promise<LeaderRow[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('weekly_leaderboard', { week_start: weekStart(dateKey()) });
  return error ? [] : (data as LeaderRow[]);
}

export type ChatTurn = { role: 'user' | 'assistant'; content: string };

export async function askTutor(messages: ChatTurn[]): Promise<{ reply: string; left?: number } | { error: string }> {
  if (!supabase) return { error: 'Сервер не настроен.' };
  const { data, error } = await supabase.functions.invoke('chat', { body: { messages } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    return { error: status === 429 ? 'На сегодня сообщения закончились — возвращайтесь завтра.' : 'Собеседник сейчас недоступен. Попробуйте позже.' };
  }
  return data as { reply: string; left?: number };
}
