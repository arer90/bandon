/**
 * Supabase Auth + Multi-Device Cloud State Sync (Optional — Zero-Crash when unconfigured)
 * Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel / Render / `.env` to activate!
 */
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import type { HermesMemoryState, PersonalizationPolicy } from '../types/bandon';
import type { AttemptRecord, ExamSection } from '../data/examBank';
import type { PersonalTemplateItem, SpokenAttemptLog } from './personalCoachTools';
import type { GrammarMistakeEntry } from './grammarMistakeLog';
import { FOCUS_AREAS, MINUTES_OPTIONS, validIsoDate, type ReviewSchedule } from './toeflPlanAccess';

export interface BandOnCloudPayload {
  exam: PersonalizationPolicy['exam'];
  policy: PersonalizationPolicy;
  focusSections: ExamSection[];
  attempts: AttemptRecord[];
  memory: HermesMemoryState;
  personalTemplates: PersonalTemplateItem[];
  spokenLogs: SpokenAttemptLog[];
  grammarMistakes?: GrammarMistakeEntry[];
}

const SUPABASE_URL = (import.meta.env?.VITE_SUPABASE_URL ?? '').trim();
const SUPABASE_ANON_KEY = (import.meta.env?.VITE_SUPABASE_ANON_KEY ?? '').trim();

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || typeof window === 'undefined' || window.location.protocol === 'file:') return false;
  try {
    const url = new URL(SUPABASE_URL);
    return url.protocol === 'https:' || (url.protocol === 'http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname));
  } catch { return false; }
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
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

type AuthResult = { ok: true; user?: User; needsEmailVerification?: boolean } | { ok: false; error: string; code?: string };
function authRedirectUrl() {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  return url.toString();
}
async function googleAuth(link: boolean): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured', code: 'not_configured' };
  try {
    const options = { redirectTo: authRedirectUrl() };
    const {error} = link
      ? await client.auth.linkIdentity({provider:'google',options})
      : await client.auth.signInWithOAuth({provider:'google',options});
    return error ? {ok:false,error:error.message,code:error.code} : {ok:true};
  } catch { return {ok:false,error:'Authentication temporarily unavailable',code:'network'}; }
}

export function signInWithGoogle(): Promise<AuthResult> { return googleAuth(false); }
export function linkGoogleIdentity(): Promise<AuthResult> { return googleAuth(true); }

export async function signInWithApple(): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured', code: 'not_configured' };
  const { error } = await client.auth.signInWithOAuth({
    provider: 'apple',
    options: { redirectTo: authRedirectUrl() },
  });
  return error ? { ok: false, error: error.message, code: error.code } : { ok: true };
}

export async function signInWithEmailPassword(email: string,password: string): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase not configured',code:'not_configured' };
  try {
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) return { ok: false, error: error.message,code:error.code };
    return data.session && data.user ? {ok:true,user:data.user} : {ok:false,error:'Session not available',code:'session_missing'};
  } catch { return {ok:false,error:'Authentication temporarily unavailable',code:'network'}; }
}

export async function signUpWithEmailPassword(email: string,password: string): Promise<AuthResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false,error:'Supabase not configured',code:'not_configured' };
  try {
    const { data,error } = await client.auth.signUp({email,password,options:{emailRedirectTo:authRedirectUrl()}});
    if (error) return {ok:false,error:error.message,code:error.code};
    // When confirmation is required GoTrue can return a user placeholder with no
    // active session. Do not show the account as signed in before confirmation.
    return data.session && data.user ? {ok:true,user:data.user} : {ok:true,needsEmailVerification:true};
  } catch { return {ok:false,error:'Authentication temporarily unavailable',code:'network'}; }
}

export async function signOutAccount(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const {error}=await client.auth.signOut({scope:'local'});
    return !error;
  } catch { return false; }
}

export async function pullCloudUserState(userId: string): Promise<BandOnCloudPayload | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from('bandon_user_state')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const rawMemory = (data.fsrs_memory_json ?? {}) as HermesMemoryState & {
    grammarMistakes?: GrammarMistakeEntry[];
  };
  const { grammarMistakes, ...cleanMemory } = rawMemory;
  return {
    exam: (data.exam as PersonalizationPolicy['exam']) ?? 'ielts',
    policy: data.policy_json as PersonalizationPolicy,
    focusSections: (data.focus_sections as ExamSection[]) ?? [],
    attempts: (data.attempts_json as AttemptRecord[]) ?? [],
    memory: cleanMemory as HermesMemoryState,
    personalTemplates: (data.templates_json as PersonalTemplateItem[]) ?? [],
    spokenLogs: (data.spoken_logs_json as SpokenAttemptLog[]) ?? [],
    grammarMistakes: Array.isArray(grammarMistakes) ? grammarMistakes : [],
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
      attempts_json: payload.attempts,
      fsrs_memory_json: {
        ...payload.memory,
        grammarMistakes: payload.grammarMistakes ?? [],
      },
      templates_json: payload.personalTemplates,
      spoken_logs_json: payload.spokenLogs,
      last_study_date: todayIso,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}

export interface ToeflCohort {
  n: number; reading_pct: number; listening_pct: number; writing_build_pct: number;
}
export async function readToeflCohort():Promise<ToeflCohort|null>{
  const client=getSupabaseClient();
  if(!client)return null;
  const {data,error}=await client.rpc('bandon_toefl_form_a_average');
  return !error&&Array.isArray(data)&&data.length&&data[0].n>=30?data[0] as ToeflCohort:null;
}
export async function addToeflBenchmark(r:number,l:number,w:number):Promise<'saved'|'exists'|'unavailable'>{
  const client=getSupabaseClient();if(!client)return 'unavailable';
  const {error}=await client.from('bandon_toefl_form_a_benchmark').insert({
    reading_raw:r,listening_raw:l,writing_build_raw:w,
  });
  return !error?'saved':error.code==='23505'?'exists':'unavailable';
}
export async function withdrawToeflBenchmark(userId:string):Promise<boolean>{
  const client=getSupabaseClient();if(!client)return false;
  const {error}=await client.from('bandon_toefl_form_a_benchmark').delete().eq('user_id',userId);
  return !error;
}

export type PlanGrant =
  | { state: 'unconfigured'|'unavailable'|'signed-out'|'free' }
  | { state: 'pro'; validUntil: string };

export async function getBandOnPlanGrant(): Promise<PlanGrant> {
  const client = getSupabaseClient();
  if (!client) return {state:'unconfigured'};
  const { data, error } = await client.auth.getUser();
  const id=data.user?.id;
  if (!id) return {state: error && error.name !== 'AuthSessionMissingError' ? 'unavailable' : 'signed-out'};
  const {data:grant,error:readError}=await client
    .from('bandon_plan_grants').select('plan,expires_at').eq('user_id',id).maybeSingle();
  if (readError) return {state:'unavailable'};
  const expiresAt = typeof grant?.expires_at === 'string' ? Date.parse(grant.expires_at) : NaN;
  if (grant?.plan !== 'pro' || !Number.isFinite(expiresAt) || expiresAt<=Date.now()) return {state:'free'};
  // The database enforces the same expiration on saving a Pro schedule.
  return {state:'pro',validUntil:grant.expires_at};
}

export async function getSavedProSchedule(): Promise<ReviewSchedule | null> {
  const client=getSupabaseClient();
  if(!client)return null;
  const {data,error}=await client.from('bandon_pro_review_schedule')
    .select('focus,minutes,start_date,days').maybeSingle();
  if(error||!data||data.days!==7||!FOCUS_AREAS.includes(data.focus)||!MINUTES_OPTIONS.includes(data.minutes)||!validIsoDate(data.start_date))return null;
  return {focus:data.focus,minutes:data.minutes,startDate:data.start_date,days:7};
}

export async function saveProSchedule(schedule: ReviewSchedule): Promise<'saved'|'not-entitled'|'unavailable'> {
  const client=getSupabaseClient();
  if(!client)return 'unavailable';
  if(schedule.days!==7||!FOCUS_AREAS.includes(schedule.focus)||!MINUTES_OPTIONS.includes(schedule.minutes)||!validIsoDate(schedule.startDate))return 'unavailable';
  const {data,error:userError}=await client.auth.getUser();
  if(userError||!data.user)return 'not-entitled';
  // RLS and a DB check constraint are still authoritative even if a malicious
  // client calls PostgREST directly or overrides frontend state.
  const {error}=await client.from('bandon_pro_review_schedule').upsert({
    user_id:data.user.id,focus:schedule.focus,minutes:schedule.minutes,start_date:schedule.startDate,days:7,
  },{onConflict:'user_id'});
  return !error?'saved':error.code==='42501'?'not-entitled':'unavailable';
}
