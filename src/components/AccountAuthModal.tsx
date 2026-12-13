import React, { useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  Cloud,
  Crown,
  Download,
  ExternalLink,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Terminal,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { ToeflPlans } from './ToeflPlans';
import type { Lang } from '../types/bandon';
import type { LocalLlmStatus } from '../engines/localLlm';
import {
  getAiRuntimePrefs,
  setAiRuntimePrefs,
  type ByokProviderChoice,
  type LocalCliChoice,
} from '../engines/aiRuntimePrefs';
import type { PlanTier } from '../engines/planTier';
import {
  isSupabaseConfigured,
  linkGoogleIdentity,
  signInWithEmailPassword,
  signInWithGoogle,
  signOutAccount,
  signUpWithEmailPassword,
} from '../engines/supabaseSync';

interface AccountAuthModalProps {
  lang: Lang;
  open: boolean;
  initialTab?: 'account' | 'ai_engine' | 'plans';
  planTier?: PlanTier;
  onChangePlanTier?: (tier: PlanTier) => void;
  onClose: () => void;
  user: User | null;
  syncStatus: string | null;
  localLlmStatus: LocalLlmStatus | null;
  onSyncNow: () => void;
  onWithdrawBenchmark?:()=>void;
  onExportBackup: () => void;
  onImportBackup: (jsonText: string) => void;
  onUserChanged: (user: User | null) => void;
  onAiPrefsChanged?: () => void;
}

export const AccountAuthModal: React.FC<AccountAuthModalProps> = ({
  lang,
  open,
  initialTab = 'account',
  onClose,
  user,
  syncStatus,
  localLlmStatus,
  onSyncNow,
  onWithdrawBenchmark,
  onExportBackup,
  onImportBackup,
  onUserChanged,
  onAiPrefsChanged,
}) => {
  const [tab, setTab] = useState<'account' | 'ai_engine' | 'plans'>(initialTab);
  const [copiedMcp, setCopiedMcp] = useState(false);

  const T=(ko:string,en:string)=>lang==='ko'?ko:en;
  const panelRef=useRef<HTMLDivElement>(null);
  const closeRef=useRef<HTMLButtonElement>(null);
  const backupRef=useRef<HTMLInputElement>(null);
  const onCloseRef=useRef(onClose);
  onCloseRef.current=onClose;
  useEffect(()=>{
    if(!open)return;
    setTab(initialTab);
    setPassword('');
    setAuthMsg(null);
    setEmailMode(null);
  },[open,initialTab]);
  useEffect(()=>{
    if(!open)return;
    const previous=document.activeElement as HTMLElement|null;
    closeRef.current?.focus();
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.key==='Escape'){event.preventDefault();onCloseRef.current();return;}
      if(event.key!=='Tab'||!panelRef.current)return;
      const controls=[...panelRef.current.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')]
        .filter(element=>!element.hasAttribute('disabled')&&element.getClientRects().length>0);
      if(!controls.length){event.preventDefault();return;}
      const active=document.activeElement;
      const index=controls.indexOf(active as HTMLElement);
      if(index===-1||(event.shiftKey&&index===0)||(!event.shiftKey&&index===controls.length-1)){
        event.preventDefault();controls[event.shiftKey?controls.length-1:0].focus();
      }
    };
    document.addEventListener('keydown',onKeyDown);
    return ()=>{document.removeEventListener('keydown',onKeyDown);previous?.focus();};
  },[open]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailMode,setEmailMode] = useState<'signin'|'signup'|null>(null);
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

  const friendlyAuthError=(code?:string)=>({
    email_not_confirmed:T('확인 메일을 연 뒤 다시 로그인해 주세요.','Open your verification email and sign in again.'),
    invalid_credentials:T('이메일 또는 비밀번호를 확인해 주세요.','Check the email and password you entered.'),
    provider_disabled:T('이 배포에서는 Google 로그인이 아직 설정되지 않았어요.','Google sign-in has not been configured for this deployment.'),
    manual_linking_disabled:T('이 배포에서는 Google 계정 연결을 아직 켜지 않았어요.','Google identity linking is not enabled for this deployment.'),
    identity_already_exists:T('다른 계정에 이미 연결된 Google 계정이에요. 기존 계정에 로그인해 주세요.','That Google identity is already linked to another account. Sign in to the existing account.'),
    over_email_send_rate_limit:T('확인 메일 요청이 너무 잦아요. 잠시 뒤 다시 시도해 주세요.','Too many email requests. Try again later.'),
    weak_password:T('더 길거나 복잡한 비밀번호를 입력해 주세요.','Choose a longer or stronger password.'),
    network:T('계정 서비스에 연결하지 못했어요. 로컬 기록은 그대로입니다.','Could not reach the account service. Local records are unchanged.'),
    not_configured:T('이 작업본은 게스트 모드로 실행 중이에요.','This build is currently running in guest mode.'),
  } as Record<string,string>)[code??'']??T('계정 요청을 완료하지 못했어요. 잠시 뒤 다시 시도해 주세요.','The account request did not complete. Try again in a moment.');

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if(!supaReady||busy||!emailMode)return;
    const signup=emailMode==='signup';
    if (!email.trim() || password.length < (signup?8:1)) {
      setAuthMsg(signup?T('이메일과 8자 이상 비밀번호를 입력해 주세요.','Enter an email and a password with at least 8 characters.')
        :T('이메일과 비밀번호를 입력해 주세요.','Enter your email and password.'));
      return;
    }
    setBusy(true);
    setAuthMsg(null);
    try{
      const res = signup
        ? await signUpWithEmailPassword(email.trim(), password)
        : await signInWithEmailPassword(email.trim(), password);
      if (!res.ok) {setAuthMsg(friendlyAuthError(res.code));return;}
      setPassword('');
      if (res.user) onUserChanged(res.user);
      setAuthMsg(res.needsEmailVerification
        ? T('확인 메일을 열어 가입을 완료해 주세요. 현재 브라우저의 게스트 기록은 그대로입니다.','Open your verification email to finish signing up. Your local guest records are unchanged.')
        : T('로그인했어요. 이 브라우저 기록을 옮기려면 아래의 기록 합치기를 선택해 주세요.','Signed in. Choose Merge records below to bring in your local study history.'));
    }catch{setAuthMsg(friendlyAuthError('network'));}
    finally{setBusy(false);}
  };

  const handleGoogle = async (link:boolean) => {
    if (!supaReady||busy)return;
    setBusy(true);setAuthMsg(null);
    try {
      const res=link?await linkGoogleIdentity():await signInWithGoogle();
      if(!res.ok)setAuthMsg(friendlyAuthError(res.code));
      else setAuthMsg(T('Google 인증으로 이동합니다. 기록은 자동으로 전송되지 않아요.','Continuing to Google. Your study records are not sent automatically.'));
    }catch{setAuthMsg(friendlyAuthError('network'));}
    finally{setBusy(false);}
  };

  const handleSignOut = async()=>{
    if(busy)return;
    setBusy(true);setAuthMsg(null);
    try{
      if(await signOutAccount()){
        onUserChanged(null);
        setAuthMsg(T('이 브라우저에서 로그아웃했어요. 저장된 기록은 지우지 않았어요.','Signed out in this browser. Your saved records were not deleted.'));
      }else setAuthMsg(friendlyAuthError('network'));
    }finally{setBusy(false);}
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
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="account-auth-title" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-stone-300 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <UserIcon className="h-4 w-4 text-[#1B365D]" />
            <h2 id="account-auth-title" className="text-base font-bold text-stone-900">
              {lang === 'ko' ? '계정 동기화 & AI 엔진 설정' : 'Account Sync & AI Engine'}
            </h2>
          </div>
          <button ref={closeRef} aria-label={T('닫기','Close')} type="button" onClick={onClose} className="rounded p-1 text-stone-500 hover:bg-stone-100">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex border-b border-stone-200 bg-stone-50 px-5 pt-2 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setTab('account')}
            aria-pressed={tab==='account'}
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
            aria-pressed={tab==='plans'}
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
            aria-pressed={tab==='ai_engine'}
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
            <ToeflPlans lang={lang} compact isSignedIn={Boolean(user)} onAccount={()=>setTab('account')} />
          ) : tab === 'account' ? (
            <>
              {user ? (
                <>
                  <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-emerald-950">{T('연결된 계정','Connected account')}</div>
                        <div className="mt-1 break-all text-sm font-semibold text-emerald-950">{user.email??T('이메일 정보 없음','Email unavailable')}</div>
                        <div className="mt-1 text-[11px] text-emerald-800">
                          {user.identities?.some(i=>i.provider==='google')?T('Google 연결됨','Google linked')
                            :user.identities?.some(i=>i.provider==='email')?T('이메일 로그인 사용 중','Email sign-in enabled')
                            :T('사용자 인증됨','Account authenticated')}
                        </div>
                      </div>
                      <button type="button" disabled={busy} onClick={()=>void handleSignOut()}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50">
                        <LogOut className="h-3.5 w-3.5" />{T('로그아웃','Sign out')}
                      </button>
                    </div>
                    <p className="leading-relaxed text-emerald-950">{T('로그인만으로 게스트 기록을 전송하지 않아요. 원할 때 이 브라우저와 계정의 기록을 합치세요. 녹음 원본은 보내지 않아요.','Sign-in alone does not upload guest records. Merge the browser and account when you’re ready. Original recordings are not sent.')}</p>
                    <button type="button" onClick={onSyncNow}
                      className="w-full rounded-lg bg-[#1B365D] px-3 py-2 font-semibold text-white hover:bg-[#142947]">
                      {T('브라우저와 계정 기록 합치기','Merge Browser and Account Records')}
                    </button>
                    {syncStatus&&<div role="status" className="text-[11px] text-emerald-900">{syncStatus}</div>}
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {supaReady&&Boolean(user.identities?.length)&&!user.identities?.some(i=>i.provider==='google')&&
                      <button type="button" disabled={busy} onClick={()=>void handleGoogle(true)} className="rounded-md border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 disabled:opacity-50">
                        {T('이 계정에 Google 연결','Link Google to this account')}
                      </button>}
                    {onWithdrawBenchmark&&<button type="button" className="text-xs underline text-stone-600" onClick={onWithdrawBenchmark}>{T('사용자 평균 통계 참여 철회','Withdraw benchmark contribution')}</button>}
                  </div>
                </>
              ) : (
                <section className="space-y-3 rounded-xl border border-stone-200 bg-[#FAF9F6] p-4">
                  <div>
                    <h3 className="font-semibold text-stone-900">{T('게스트로 이용 중입니다.','You’re using guest mode.')}</h3>
                    <p className="mt-1.5 leading-relaxed text-stone-700">{supaReady
                      ?T('다른 기기에서도 이어 공부하려면 로그인하세요. 로그인 후에 이 브라우저 기록을 합칠지 직접 고를 수 있어요.','Sign in to continue on other devices. You choose whether to merge this browser’s records after signing in.')
                      :T('현재 기록과 템플릿은 이 브라우저에 저장돼요. 이 작업본은 계정 서비스가 연결되지 않아 로그인 대신 JSON 백업을 사용할 수 있어요.','Your records and templates stay in this browser. An account service is not connected here; you can still use JSON backups.')}</p>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button type="button" disabled={!supaReady||busy} onClick={()=>void handleGoogle(false)}
                      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-2 font-semibold text-stone-800 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50">
                      <strong aria-hidden="true" className="text-[#1B365D]">G</strong>{T('Google로 계속하기','Continue with Google')}
                    </button>
                    <button type="button" disabled={!supaReady||busy} aria-expanded={Boolean(emailMode)} onClick={()=>{setEmailMode(emailMode?null:'signin');setAuthMsg(null);}}
                      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-2 font-semibold text-stone-800 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50">
                      <Mail className="h-3.5 w-3.5"/>{T('이메일로 계속하기','Continue with email')}
                    </button>
                  </div>
                  {supaReady&&emailMode&&(
                    <form onSubmit={handleEmailAuth} className="space-y-2.5 rounded-lg border border-stone-200 bg-white p-3">
                      <label className="block space-y-1">
                        <span className="font-semibold text-stone-800">{T('이메일 주소','Email address')}</span>
                        <input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email"
                          className="w-full rounded-md border border-stone-300 px-3 py-2 text-xs"/>
                      </label>
                      <label className="block space-y-1">
                        <span className="font-semibold text-stone-800">{T('비밀번호','Password')}</span>
                        <input type="password" required value={password} onChange={e=>setPassword(e.target.value)}
                          minLength={emailMode==='signup'?8:undefined} autoComplete={emailMode==='signup'?'new-password':'current-password'}
                          className="w-full rounded-md border border-stone-300 px-3 py-2 text-xs"/>
                      </label>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button type="button" disabled={busy} onClick={()=>{setEmailMode(emailMode==='signup'?'signin':'signup');setPassword('');setAuthMsg(null);}}
                          className="text-[11px] font-semibold text-[#1B365D] underline">
                          {emailMode==='signup'?T('이미 계정이 있나요? 로그인','Already have an account? Sign in'):T('처음인가요? 이메일 회원가입','New here? Sign up with email')}
                        </button>
                        <button type="submit" disabled={busy} className="rounded-md bg-[#1B365D] px-4 py-1.5 font-semibold text-white disabled:opacity-40">
                          {busy?T('확인 중…','Checking…'):emailMode==='signup'?T('이메일로 가입','Sign up with email'):T('이메일 로그인','Sign in with email')}
                        </button>
                      </div>
                    </form>
                  )}
                </section>
              )}
              {authMsg&&<div role="status" className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">{authMsg}</div>}

              <section className="border-t border-stone-200 pt-3">
                <h3 className="font-bold text-stone-800">{T('이 브라우저의 기록 보관','Keep a local copy')}</h3>
                <p className="mb-2 mt-1 leading-relaxed text-stone-600">{T('계정 연결 전에도 답안과 템플릿을 JSON 파일로 보관할 수 있어요. 공유 컴퓨터에서는 백업을 먼저 내려받으세요.','Export your answers and templates even without an account. On a shared device, download a backup first.')}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={onExportBackup} className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-50">
                    <Download className="h-3.5 w-3.5" />{T('내 기록 파일로 백업','Export JSON backup')}
                  </button>
                  <button type="button" onClick={()=>backupRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-50">
                    <Upload className="h-3.5 w-3.5"/>{T('백업 파일 불러오기','Import JSON backup')}
                  </button>
                  <input ref={backupRef} type="file" accept=".json,application/json" className="hidden"
                    onChange={async e=>{
                      const f=e.target.files?.[0];
                      e.target.value='';
                      if(!f)return;
                      try {
                        if(f.size>20*1024*1024)throw new Error('backup exceeds size limit');
                        const raw=await f.text(),data=JSON.parse(raw);
                        if(!data||typeof data!=='object'||!Array.isArray(data.attempts)||!Array.isArray(data.personalTemplates))throw new Error('not a BandOn backup');
                        if(!window.confirm(T('이 브라우저의 현재 기록을 백업 파일로 복원할까요? 먼저 현재 기록을 백업하면 돌아올 수 있어요.','Restore this browser from that backup? Export your current records first if you need a copy.')))return;
                        onImportBackup(raw);
                      }catch{setAuthMsg(T('BandOn JSON 백업만 불러올 수 있어요. 파일을 확인해 주세요.','Only BandOn JSON backups can be imported. Check the file.'));}
                    }}
                  />
                </div>
              </section>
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
