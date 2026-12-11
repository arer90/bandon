/**
 * Supabase Auth + Multi-Device Cloud State Sync (Optional — Zero-Crash when unconfigured)
 * Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel / Render / `.env` to activate!
 */
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { HermesMemoryState, PersonalizationPolicy } from '../types/bandon';
import type { AttemptRecord, ExamSection } from '../data/examBank';
import type { PersonalTemplateItem, SpokenAttemptLog } from './personalCoachTools';

export interface BandOnCloudPayload {
  exam: PersonalizationPolicy['exam'];
  policy: PersonalizationPolicy;
  focusSections: ExamSection[];
  attempts: AttemptRecord[];
  memory: HermesMemoryState;
  personalTemplates: PersonalTemplateItem[];
  spokenLogs: SpokenAttemptLog[];
}

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim();

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedClient;
}

export async function getCurrentUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data } = await client.auth.getUser();
  return data.user ?? null;
}

export async function signInWithGoogle(): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function signInWithApple(): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };
  const { error } = await client.auth.signInWithOAuth({
    provider: 'apple',
    options: { redirectTo: window.location.origin },
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function signInWithEmailPassword(
  email: string,
  password: string
): Promise<{ ok: boolean; user?: User; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, user: data.user ?? undefined };
}

export async function signUpWithEmailPassword(
  email: string,
  password: string
): Promise<{ ok: boolean; user?: User; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };
  const { data, error } = await client.auth.signUp({ email, password });
  if (error) return { ok: false, error: error.message };
  return { ok: true, user: data.user ?? undefined };
}

export async function signOutAccount(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
}

export async function pullCloudUserState(userId: string): Promise<BandOnCloudPayload | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('bandon_user_state')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    exam: (data.exam as PersonalizationPolicy['exam']) ?? 'ielts',
    policy: data.policy_json as PersonalizationPolicy,
    focusSections: (data.focus_sections as ExamSection[]) ?? [],
    attempts: (data.attempts_json as AttemptRecord[]) ?? [],
    memory: data.fsrs_memory_json as HermesMemoryState,
    personalTemplates: (data.templates_json as PersonalTemplateItem[]) ?? [],
    spokenLogs: (data.spoken_logs_json as SpokenAttemptLog[]) ?? [],
  };
}

export async function pushCloudUserState(
  userId: string,
  payload: BandOnCloudPayload
): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured' };
  const todayIso = new Date().toISOString().slice(0, 10);
  const { error } = await client.from('bandon_user_state').upsert(
    {
      user_id: userId,
      exam: payload.exam,
      policy_json: payload.policy,
      focus_sections: payload.focusSections,
      attempts_json: payload.attempts.slice(0, 300),
      fsrs_memory_json: payload.memory,
      templates_json: payload.personalTemplates.slice(0, 100),
      spoken_logs_json: payload.spokenLogs.slice(0, 30),
      last_study_date: todayIso,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}
