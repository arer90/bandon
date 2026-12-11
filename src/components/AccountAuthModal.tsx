import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Cloud,
  Download,
  KeyRound,
  LogOut,
  ShieldCheck,
  Terminal,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { Lang } from '../types/bandon';
import type { LocalLlmStatus } from '../engines/localLlm';
import {
  getAiRuntimePrefs,
  setAiRuntimePrefs,
  type ByokProviderChoice,
  type LocalCliChoice,
} from '../engines/aiRuntimePrefs';
import {
  isSupabaseConfigured,
  signInWithApple,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmailPassword,
} from '../engines/supabaseSync';

interface AccountAuthModalProps {
  lang: Lang;
  open: boolean;
  onClose: () => void;
  user: User | null;
  syncStatus: string | null;
  localLlmStatus: LocalLlmStatus | null;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onUserChanged: (user: User | null) => void;
}

export const AccountAuthModal: React.FC<AccountAuthModalProps> = ({
  lang,
  open,
  onClose,
  user,
  syncStatus,
  localLlmStatus,
  onSyncNow,
  onExportBackup,
  onImportBackup,
  onUserChanged,
}) => {
  const [tab, setTab] = useState<'account' | 'ai_engine'>('account');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSignUp, setIsSignUp] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const initialPrefs = getAiRuntimePrefs();
  const [localCli, setLocalCli] = useState<LocalCliChoice>(initialPrefs.localCli);
  const [byokProvider, setByokProvider] = useState<ByokProviderChoice>(initialPrefs.byokProvider);
  const [byokKey, setByokKey] = useState<string>(initialPrefs.byokApiKey);
  const [prefsSavedMsg, setPrefsSavedMsg] = useState<string | null>(null);

  if (!open) return null;

  const supaReady = isSupabaseConfigured();
  const availableClis = localLlmStatus?.localSubscriptionClis ?? [];
  const isCloud = Boolean(localLlmStatus?.isCloudDeployment);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 6) {
      setAuthMsg(lang === 'ko' ? '이메일과 6자 이상 비밀번호를 입력해 주세요.' : 'Enter valid email and 6+ char password.');
      return;
    }
    setBusy(true);
    setAuthMsg(null);
    const res = isSignUp
      ? await signUpWithEmailPassword(email.trim(), password)
      : await signInWithEmailPassword(email.trim(), password);
    setBusy(false);
    if (!res.ok) {
      setAuthMsg(res.error ?? 'Authentication failed');
      return;
    }
    if (res.user) onUserChanged(res.user);
    setAuthMsg(
      isSignUp
        ? lang === 'ko'
          ? '가입 완료! 이메일 확인이 필요하면 메일함을 확인해 주세요.'
          : 'Account created! Check your inbox if email verification is enabled.'
        : lang === 'ko'
          ? '로그인되었습니다. 클라우드 학습 기록을 불러옵니다.'
          : 'Signed in. Syncing cloud study state.'
    );
  };

  const handleSaveAiPrefs = () => {
    setAiRuntimePrefs({
      localCli,
      byokProvider,
      byokApiKey: byokKey.trim(),
    });
    setPrefsSavedMsg(
      lang === 'ko'
        ? '적용 완료 (BYOK 키는 브라우저 메모리에만 유지되며 서버·저장소에 절대 저장되지 않습니다).'
        : 'Applied (BYOK keys live strictly in browser RAM and are never stored).'
    );
    window.setTimeout(() => setPrefsSavedMsg(null), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-lg rounded-lg border border-stone-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-[#1B365D]" />
            <h2 className="text-sm font-bold text-stone-900">
              {lang === 'ko' ? '계정 동기화 & AI 엔진 설정' : 'Account Sync & AI Engine'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-stone-500 hover:bg-stone-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex border-b border-stone-200 bg-stone-50 px-5 pt-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('account')}
            className={`border-b-2 px-3 py-2 ${
              tab === 'account'
                ? 'border-[#1B365D] text-[#1B365D]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Cloud className="h-3.5 w-3.5" />
              {lang === 'ko' ? '계정 로그인 · 클라우드 동기화' : 'Account & Cloud Sync'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTab('ai_engine')}
            className={`border-b-2 px-3 py-2 ${
              tab === 'ai_engine'
                ? 'border-[#1B365D] text-[#1B365D]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Terminal className="h-3.5 w-3.5" />
              {lang === 'ko' ? '구독 CLI · 개인 API 키 (BYOK)' : 'Subscription CLI & BYOK'}
            </span>
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {tab === 'account' ? (
            <>
              {user ? (
                <div className="space-y-3 rounded border border-emerald-200 bg-emerald-50/70 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-emerald-950">{user.email}</div>
                      <div className="mt-0.5 text-[11px] text-emerald-800">
                        {syncStatus || (lang === 'ko' ? '클라우드 자동 동기화 활성' : 'Cloud auto-sync active')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await signOutAccount();
                        onUserChanged(null);
                      }}
                      className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1.5 font-semibold text-stone-700 hover:bg-stone-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {lang === 'ko' ? '로그아웃' : 'Sign Out'}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={onSyncNow}
                    className="w-full rounded bg-[#1B365D] py-2 font-semibold text-white hover:bg-[#142947]"
                  >
                    {lang === 'ko' ? '지금 클라우드와 동기화' : 'Sync With Cloud Now'}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {!supaReady && (
                    <div className="rounded border border-amber-300 bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-950">
                      <strong>
                        {lang === 'ko'
                          ? '클라우드 로그인 활성화 안내 (무료 2분 설정):'
                          : 'Cloud Auth Setup (2-Min Free):'}
                      </strong>{' '}
                      {lang === 'ko'
                        ? '무료 Supabase에서 supabase/schema.sql 실행 후 Vercel 환경 변수에 VITE_SUPABASE_URL · VITE_SUPABASE_ANON_KEY를 넣으면 아래 Google · Apple(맥) · 이메일 로그인이 즉시 작동합니다.'
                        : 'Run supabase/schema.sql in Supabase and add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in Vercel to activate these buttons.'}
                    </div>
                  )}

                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!supaReady) {
                          setAuthMsg(
                            lang === 'ko'
                              ? 'Vercel 환경 변수에 VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY를 연결하면 Google 로그인이 바로 열립니다.'
                              : 'Add VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY in Vercel to activate Google Sign-In.'
                          );
                          return;
                        }
                        void signInWithGoogle();
                      }}
                      className="rounded border border-stone-300 bg-white py-2 font-bold text-stone-900 hover:bg-stone-50"
                    >
                      {lang === 'ko' ? 'G Google로 계속하기' : 'Continue with Google'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!supaReady) {
                          setAuthMsg(
                            lang === 'ko'
                              ? 'Supabase Authentication → Providers → Apple 활성화 후 Vercel에 키를 연결하면 Apple(맥) 로그인이 바로 열립니다.'
                              : 'Enable Apple provider in Supabase Auth & connect env vars in Vercel.'
                          );
                          return;
                        }
                        void signInWithApple();
                      }}
                      className="rounded bg-stone-900 py-2 font-bold text-white hover:bg-stone-800"
                    >
                      {lang === 'ko' ? ' Apple(맥)로 계속하기' : 'Continue with Apple'}
                    </button>
                  </div>

                  <div className="text-center text-[11px] text-stone-400">
                    {lang === 'ko' ? '또는 이메일로 로그인 / 회원가입' : 'or Sign In / Sign Up with Email'}
                  </div>
                  <form onSubmit={handleEmailAuth} className="space-y-2">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full rounded border border-stone-300 px-3 py-2 text-xs"
                    />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={lang === 'ko' ? '비밀번호 (6자 이상)' : 'Password (6+ chars)'}
                      className="w-full rounded border border-stone-300 px-3 py-2 text-xs"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setIsSignUp((v) => !v)}
                        className="text-[11px] font-semibold text-[#1B365D] underline"
                      >
                        {isSignUp
                          ? lang === 'ko'
                            ? '이미 계정이 있나요? 로그인'
                            : 'Have an account? Sign In'
                          : lang === 'ko'
                            ? '처음이신가요? 이메일 회원가입'
                            : 'New here? Sign Up with Email'}
                      </button>
                      <button
                        type="submit"
                        disabled={busy}
                        className="rounded bg-[#1B365D] px-4 py-1.5 font-semibold text-white disabled:opacity-40"
                      >
                        {isSignUp
                          ? lang === 'ko'
                            ? '이메일 가입하기'
                            : 'Sign Up'
                          : lang === 'ko'
                            ? '이메일 로그인'
                            : 'Sign In'}
                      </button>
                    </div>
                  </form>
                  {authMsg && (
                    <div className="rounded border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-950">
                      {authMsg}
                    </div>
                  )}
                </div>
              )}

              {/* Instant Local JSON Backup / Restore (Works Offline & Without Supabase!) */}
              <div className="border-t border-stone-200 pt-3">
                <div className="mb-2 font-bold text-stone-800">
                  {lang === 'ko' ? '로컬 학습 기록 백업 / 복원 (JSON)' : 'Local Study Backup / Restore (JSON)'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onExportBackup}
                    className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {lang === 'ko' ? '내 기록 파일로 백업' : 'Export JSON Backup'}
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-50">
                    <Upload className="h-3.5 w-3.5" />
                    {lang === 'ko' ? '백업 파일 불러오기' : 'Import JSON Backup'}
                    <input
                      type="file"
                      accept="application/json"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        void f.text().then(onImportBackup);
                      }}
                    />
                  </label>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {/* 1. Local-Only Personal Subscription CLI Bridge */}
              <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <strong className="inline-flex items-center gap-1.5 text-stone-900">
                    <Terminal className="h-3.5 w-3.5 text-[#1B365D]" />
                    {lang === 'ko'
                      ? '내 PC 로컬 구독 CLI 브리지 (Claude / Codex / Gemini)'
                      : 'Local-Only Personal Subscription CLI Bridge'}
                  </strong>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      !isCloud && availableClis.length > 0
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    {isCloud
                      ? lang === 'ko'
                        ? '클라우드 보안 잠금'
                        : 'Cloud Locked'
                      : availableClis.length > 0
                        ? `${availableClis.length} CLI Ready`
                        : 'Local Only'}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-600">
                  {isCloud
                    ? lang === 'ko'
                      ? '약관 보호를 위해 공개 서버에서는 구독 CLI 브리지가 자동 비활성화됩니다. Claude/ChatGPT 앱에서 BandOn MCP(/mcp)를 연결하거나 아래 BYOK/무료 엔진을 사용하세요.'
                      : 'Subscription CLI bridge is disabled on public cloud hosts for ToS safety. Connect BandOn MCP (/mcp) inside Claude/ChatGPT apps or use BYOK below.'
                    : lang === 'ko'
                      ? '내 컴퓨터에서 로컬 실행 중일 때 로그인된 Claude · Codex · Antigravity CLI를 직접 채점 엔진으로 사용할 수 있습니다.'
                      : 'When running locally on your computer, select your logged-in CLI to grade essays/speaking with your personal subscription.'}
                </p>
                {!isCloud && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {(['', 'claude', 'codex', 'agy'] as LocalCliChoice[]).map((cli) => {
                      const disabled = cli !== '' && !availableClis.includes(cli);
                      return (
                        <button
                          key={cli || 'auto'}
                          type="button"
                          disabled={disabled}
                          onClick={() => setLocalCli(cli)}
                          className={`rounded border px-2.5 py-1 font-semibold ${
                            localCli === cli
                              ? 'border-[#1B365D] bg-[#1B365D] text-white'
                              : 'border-stone-300 bg-white text-stone-700 disabled:opacity-40'
                          }`}
                        >
                          {cli === ''
                            ? lang === 'ko'
                              ? '기본 (Ollama / 무료 API)'
                              : 'Default (Ollama / Free)'
                            : cli === 'claude'
                              ? 'Claude CLI'
                              : cli === 'codex'
                                ? 'Codex CLI'
                                : 'Gemini (agy) CLI'}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 2. Ephemeral In-Memory BYOK */}
              <div className="rounded border border-stone-200 bg-white p-3.5">
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <KeyRound className="h-3.5 w-3.5 text-[#6D28D9]" />
                  {lang === 'ko' ? '개인 API 키 임시 연결 (BYOK · 메모리 전용)' : 'Bring Your Own Key (RAM-Only)'}
                </div>
                <p className="mt-1 text-[11px] text-stone-600">
                  {lang === 'ko'
                    ? '선택 사항입니다. 입력한 키는 이 탭의 메모리에만 유지되며 서버·DB·브라우저 저장소에 절대 기록되지 않습니다.'
                    : 'Optional. Your key stays strictly in tab memory and is never persisted or logged.'}
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  <select
                    value={byokProvider}
                    onChange={(e) => setByokProvider(e.target.value as ByokProviderChoice)}
                    className="rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="">{lang === 'ko' ? '사용 안 함 (무료 기본)' : 'Off (Free Default)'}</option>
                    <option value="groq">Groq</option>
                    <option value="gemini">Google Gemini</option>
                    <option value="openai">OpenAI</option>
                    <option value="anthropic">Anthropic Claude</option>
                  </select>
                  <input
                    type="password"
                    value={byokKey}
                    onChange={(e) => setByokKey(e.target.value)}
                    disabled={!byokProvider}
                    placeholder={lang === 'ko' ? 'API 키 입력 (새로고침 시 자동 삭제)' : 'Paste API key (ephemeral)'}
                    className="rounded border border-stone-300 px-3 py-1.5 text-xs sm:col-span-2 disabled:bg-stone-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] text-emerald-800">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {lang === 'ko' ? 'DLP 마스킹·인젝션 차단 항상 적용' : 'DLP & Injection guard always active'}
                </span>
                <button
                  type="button"
                  onClick={handleSaveAiPrefs}
                  className="rounded bg-[#1B365D] px-4 py-1.5 font-semibold text-white hover:bg-[#142947]"
                >
                  {lang === 'ko' ? 'AI 엔진 설정 적용' : 'Apply AI Engine'}
                </button>
              </div>
              {prefsSavedMsg && (
                <div className="rounded border border-emerald-200 bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-900">
                  {prefsSavedMsg}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
