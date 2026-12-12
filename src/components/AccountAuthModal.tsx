import React, { useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Check,
  Cloud,
  Crown,
  Download,
  ExternalLink,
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
  FREE_DAILY_AI_LIMIT,
  getRemainingFreeAiCalls,
  PLAN_FEATURE_COMPARISON,
  type PlanTier,
} from '../engines/planTier';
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
  initialTab?: 'account' | 'ai_engine' | 'plans';
  planTier: PlanTier;
  onChangePlanTier: (tier: PlanTier) => void;
  onClose: () => void;
  user: User | null;
  syncStatus: string | null;
  localLlmStatus: LocalLlmStatus | null;
  onSyncNow: () => void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onUserChanged: (user: User | null) => void;
  onAiPrefsChanged?: () => void;
}

export const AccountAuthModal: React.FC<AccountAuthModalProps> = ({
  lang,
  open,
  initialTab = 'account',
  planTier,
  onChangePlanTier,
  onClose,
  user,
  syncStatus,
  localLlmStatus,
  onSyncNow,
  onExportBackup,
  onImportBackup,
  onUserChanged,
  onAiPrefsChanged,
}) => {
  const [tab, setTab] = useState<'account' | 'ai_engine' | 'plans'>(initialTab);
  const [copiedMcp, setCopiedMcp] = useState(false);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);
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
    onAiPrefsChanged?.();
    setPrefsSavedMsg(
      lang === 'ko'
        ? '적용 완료 (입력한 키는 이 탭의 메모리에만 유지되며 서버·저장소에 절대 저장되지 않습니다).'
        : 'Applied (keys live strictly in browser RAM and are never stored).'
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
            onClick={() => setTab('plans')}
            className={`border-b-2 px-3 py-2 ${
              tab === 'plans'
                ? 'border-[#1B365D] text-[#1B365D]'
                : 'border-transparent text-stone-500 hover:text-stone-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Crown className="h-3.5 w-3.5 text-amber-600" />
              {lang === 'ko' ? '무료 · Pro 플랜' : 'Free & Pro Plans'}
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
              {lang === 'ko' ? '외부 AI · 구독 연동' : 'External AI & MCP'}
            </span>
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {tab === 'plans' ? (
            <div className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                {/* FREE PLAN CARD */}
                <div
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    planTier === 'free'
                      ? 'border-[#1B365D] bg-[#EFF4FA]/40 ring-1 ring-[#1B365D]/30'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                        Free
                      </span>
                      {planTier === 'free' && (
                        <span className="rounded-full bg-[#1B365D] px-2 py-0.5 text-[10px] font-bold text-white">
                          {lang === 'ko' ? '현재 플랜' : 'Current'}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-serif text-2xl font-bold text-stone-900">
                      {lang === 'ko' ? '₩0' : '$0'}
                      <span className="ml-1 font-sans text-xs font-normal text-stone-500">
                        / {lang === 'ko' ? '평생 무료' : 'forever'}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-stone-600">
                      {lang === 'ko'
                        ? `3개 시험 핵심 학습, 기본 모의 10세트, 개인화 FSRS 단어장, 일일 AI ${FREE_DAILY_AI_LIMIT}회 무료 제공`
                        : `All 3 exams, 10 built-in mocks, adaptive FSRS vocab, and ${FREE_DAILY_AI_LIMIT} free AI calls/day.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={planTier === 'free'}
                    onClick={() => onChangePlanTier('free')}
                    className="mt-3 w-full rounded-lg border border-stone-300 bg-white py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 disabled:opacity-50"
                  >
                    {planTier === 'free'
                      ? lang === 'ko'
                        ? '무료 플랜 사용 중'
                        : 'Active Free Plan'
                      : lang === 'ko'
                        ? '무료 플랜으로 전환'
                        : 'Switch to Free'}
                  </button>
                </div>

                {/* PRO PLAN CARD */}
                <div
                  className={`flex flex-col justify-between rounded-xl border p-4 ${
                    planTier === 'pro'
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : 'border-stone-300 bg-[#FAF9F6]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider ${
                          planTier === 'pro' ? 'text-amber-300' : 'text-[#1B365D]'
                        }`}
                      >
                        <Crown className="h-3.5 w-3.5" />
                        BandOn Pro
                      </span>
                      {planTier === 'pro' && (
                        <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-stone-950">
                          {lang === 'ko' ? 'PRO 활성' : 'PRO ACTIVE'}
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 font-serif text-2xl font-bold ${
                        planTier === 'pro' ? 'text-white' : 'text-stone-900'
                      }`}
                    >
                      {lang === 'ko' ? '₩14,900' : '$12'}
                      <span
                        className={`ml-1 font-sans text-xs font-normal ${
                          planTier === 'pro' ? 'text-white/75' : 'text-stone-500'
                        }`}
                      >
                        / {lang === 'ko' ? '월' : 'month'}
                      </span>
                    </div>
                    <p
                      className={`mt-1.5 text-[11px] leading-relaxed ${
                        planTier === 'pro' ? 'text-white/85' : 'text-stone-600'
                      }`}
                    >
                      {lang === 'ko'
                        ? '무제한 AI 전 영역 모의고사·내 자료 시험 변환·심층 120B AI·Whisper 정밀 음향 분석·클라우드 동기화'
                        : 'Unlimited All-Skills AI Mocks, Material Converter, Deep 120B AI, Whisper Acoustic STT & Cloud Sync.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangePlanTier(planTier === 'pro' ? 'free' : 'pro')}
                    className={`mt-3 w-full rounded-lg py-2 text-xs font-semibold transition ${
                      planTier === 'pro'
                        ? 'bg-white text-[#1B365D] hover:bg-stone-100'
                        : 'bg-[#1B365D] text-white hover:bg-[#142947]'
                    }`}
                  >
                    {planTier === 'pro'
                      ? lang === 'ko'
                        ? 'Pro 체험 사용 중 (클릭 시 Free 전환)'
                        : 'Pro Active (Switch to Free)'
                      : lang === 'ko'
                        ? 'Pro 7일 무료 체험 즉시 활성화'
                        : 'Activate 7-Day Pro Preview'}
                  </button>
                </div>
              </div>

              {/* Current Daily Quota Pill */}
              <div className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3.5 py-2 text-[11px]">
                <span className="font-semibold text-stone-700">
                  {lang === 'ko' ? '오늘의 AI 생성·첨삭 잔여 한도' : 'Today’s AI Generation & Grading Quota'}
                </span>
                <span className="font-mono font-bold text-[#1B365D]">
                  {(() => {
                    const rem = getRemainingFreeAiCalls(planTier);
                    return rem === 'unlimited'
                      ? lang === 'ko'
                        ? '무제한 (Pro)'
                        : 'Unlimited (Pro)'
                      : `${rem} / ${FREE_DAILY_AI_LIMIT}`;
                  })()}
                </span>
              </div>

              {/* Clean Feature Comparison Table */}
              <div className="overflow-hidden rounded-lg border border-stone-200">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-stone-50 text-stone-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">{lang === 'ko' ? '기능' : 'Feature'}</th>
                      <th className="px-3 py-2 font-semibold">Free</th>
                      <th className="px-3 py-2 font-semibold text-[#1B365D]">Pro</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 bg-white">
                    {PLAN_FEATURE_COMPARISON.map((row) => (
                      <tr key={row.featureEn}>
                        <td className="px-3 py-2 font-medium text-stone-800">
                          {lang === 'ko' ? row.featureKo : row.featureEn}
                        </td>
                        <td className="px-3 py-2 text-stone-600">
                          {lang === 'ko' ? row.freeKo : row.freeEn}
                        </td>
                        <td className="px-3 py-2 font-semibold text-[#1B365D]">
                          <span className="inline-flex items-center gap-1">
                            <Check className="h-3 w-3 text-emerald-600" />
                            {lang === 'ko' ? row.proKo : row.proEn}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : tab === 'account' ? (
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
                    <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3 text-[11px] leading-relaxed text-stone-700">
                      {lang === 'ko'
                        ? '현재 공개 체험 버전에서는 로그인 없이도 모든 학습 기록·FSRS 단어장·개인 템플릿이 이 브라우저에 자동 저장되며, 아래에서 백업 파일로 언제든 옮길 수 있습니다.'
                        : 'In this public preview, your study history, FSRS deck, and templates save automatically in this browser—and you can transfer them anytime via JSON backup below.'}
                    </div>
                  )}

                  {supaReady && (
                    <>
                      <div className="grid gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => void signInWithGoogle()}
                          className="rounded border border-stone-300 bg-white py-2 font-bold text-stone-900 hover:bg-stone-50"
                        >
                          {lang === 'ko' ? 'G Google로 계속하기' : 'Continue with Google'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void signInWithApple()}
                          className="rounded bg-stone-900 py-2 font-bold text-white hover:bg-stone-800"
                        >
                          {lang === 'ko' ? ' Apple로 계속하기' : 'Continue with Apple'}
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
                    </>
                  )}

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
              {/* 1. Claude / ChatGPT Subscription App Connection via MCP (Public Web Official Method) */}
              <div className="rounded border border-purple-200 bg-purple-50/60 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-stone-900">
                    {lang === 'ko'
                      ? 'Claude Pro · ChatGPT Plus 구독 앱에서 바로 연동 (MCP)'
                      : 'Connect from Claude Pro / ChatGPT Plus App (MCP)'}
                  </strong>
                  <button
                    type="button"
                    onClick={() => {
                      const mcpUrl = `${window.location.origin}/mcp`;
                      void navigator.clipboard?.writeText(mcpUrl);
                      setCopiedMcp(true);
                      window.setTimeout(() => setCopiedMcp(false), 1800);
                    }}
                    className="rounded bg-[#6D28D9] px-2.5 py-1 text-[10px] font-bold text-white hover:bg-[#5B21B6]"
                  >
                    {copiedMcp
                      ? lang === 'ko'
                        ? 'MCP 주소 복사됨!'
                        : 'Copied!'
                      : lang === 'ko'
                        ? 'MCP 주소 복사'
                        : 'Copy MCP URL'}
                  </button>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-stone-700">
                  {lang === 'ko'
                    ? 'Claude/ChatGPT 앱 설정의 커스텀 커넥터(MCP)에 아래 주소를 추가하면 추가 API 요금 없이 본인 구독 모델로 BandOn 캘린더·오픈사전·취약점 분석을 바로 쓸 수 있습니다.'
                    : 'Add this URL to your Claude/ChatGPT custom MCP connector to use BandOn tools with your existing subscription.'}
                </p>
                <div className="mt-1.5 rounded border border-purple-200 bg-white px-2.5 py-1 font-mono text-[11px] text-purple-950">
                  {typeof window !== 'undefined' ? `${window.location.origin}/mcp` : 'https://bandon-ten.vercel.app/mcp'}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px]">
                  <span className="font-semibold text-stone-600">
                    {lang === 'ko' ? '구독 웹 바로 열기:' : 'Open subscription app:'}
                  </span>
                  {(
                    [
                      ['ChatGPT', 'https://chatgpt.com/'],
                      ['Claude', 'https://claude.ai/'],
                      ['Gemini', 'https://gemini.google.com/'],
                      ['DeepSeek', 'https://chat.deepseek.com/'],
                    ] as const
                  ).map(([name, href]) => (
                    <a
                      key={name}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-purple-200 bg-white px-2 py-0.5 font-semibold text-purple-900 hover:bg-purple-100"
                    >
                      {name}
                      <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  ))}
                </div>
              </div>

              {/* 2. Local-Only Personal Subscription CLI Bridge (Hidden on public cloud unless local!) */}
              {!isCloud && (
                <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="inline-flex items-center gap-1.5 text-stone-900">
                      <Terminal className="h-3.5 w-3.5 text-[#1B365D]" />
                      {lang === 'ko'
                        ? '내 PC 로컬 구독 CLI 직접 연결 (Claude / Codex / Gemini)'
                        : 'Local Personal Subscription CLI Bridge'}
                    </strong>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                      {availableClis.length} CLI Ready
                    </span>
                  </div>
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
                              ? '기본 엔진 (무료 오픈 모델)'
                              : 'Default Free Engine'
                            : cli === 'claude'
                              ? 'Claude CLI'
                              : cli === 'codex'
                                ? 'Codex CLI'
                                : 'Gemini (agy) CLI'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Ephemeral In-Memory BYOK (ChatGPT / Claude / Gemini / Groq) */}
              <div className="rounded border border-stone-200 bg-white p-3.5">
                <div className="flex items-center gap-1.5 font-bold text-stone-900">
                  <KeyRound className="h-3.5 w-3.5 text-[#6D28D9]" />
                  {lang === 'ko'
                    ? '외부 AI 직접 연결 (ChatGPT · Claude · Gemini · DeepSeek · Groq)'
                    : 'Connect External AI (ChatGPT · Claude · Gemini · DeepSeek · Groq)'}
                </div>
                <p className="mt-1 text-[11px] text-stone-600">
                  {lang === 'ko'
                    ? '기본 무료 AI(빠른 20B · 심층 120B) 외에 원하시는 AI의 API 키를 임시 연결할 수 있습니다. 키는 이 탭 메모리에만 유지됩니다.'
                    : 'Optionally connect OpenAI, Anthropic, Gemini, DeepSeek, or Groq. Keys stay strictly in tab memory.'}
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-3">
                  <select
                    value={byokProvider}
                    onChange={(e) => setByokProvider(e.target.value as ByokProviderChoice)}
                    className="rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                  >
                    <option value="">{lang === 'ko' ? '기본 무료 AI 사용' : 'Use Default Free AI'}</option>
                    <option value="openai">ChatGPT (OpenAI)</option>
                    <option value="anthropic">Claude (Anthropic)</option>
                    <option value="gemini">Gemini (Google)</option>
                    <option value="deepseek">DeepSeek (deepseek-chat)</option>
                    <option value="groq">Groq</option>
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
