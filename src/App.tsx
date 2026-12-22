import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import {
  BookOpen,
  ClipboardCheck,
  Crown,
  FileText,
  LayoutDashboard,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Settings,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import type {
  ErrorFlagRecord,
  ExamTrack,
  FSRSCard,
  GatewayConfig,
  GatewayTraceEvent,
  HermesMemoryState,
  Lang,
  PersonalizationPolicy,
} from './types/bandon';
import type { VoiceAccent } from './engines/naturalSpeech';
import {
  DEFAULT_GATEWAY_CONFIG,
  DEFAULT_POLICY,
  INITIAL_HERMES_MEMORY,
} from './data/bandonData';
import type { AttemptRecord, ExamSection } from './data/examBank';
import {
  type PersonalTemplateItem,
  type SpokenAttemptLog,
  type TemplateSlotKind,
} from './engines/personalCoachTools';
import { useModel, usePersistentState } from './engines/flueSdk';
import { pick, UI_COPY } from './i18n/translations';
import { ExamOnboardingView } from './components/ExamOnboardingView';
import { DashboardView } from './components/DashboardView';
import { AccountAuthModal } from './components/AccountAuthModal';
import type { StudioTab } from './components/ToeflStudio';
import type { Track } from './data/toefl2026';
import { MicroSprintModal } from './components/MicroSprintModal';
import { getAiRuntimePrefs, setAiRuntimePrefs } from './engines/aiRuntimePrefs';
import { syncAttemptsIntoHermes, transferHermesStateToGRE } from './engines/hermesAgent';
import { mergeBandOnStudyState } from './engines/studyStateMerge';
import { ExamCriteriaGuide } from './components/ExamCriteriaGuide';
import { FloatingTutorWidget } from './components/FloatingTutorWidget';
import type { GrammarMistakeEntry } from './engines/grammarMistakeLog';
import {
  getSupabaseClient,
  pullCloudUserState,
  pushCloudUserState,
  withdrawToeflBenchmark,
} from './engines/supabaseSync';

const ToeflStudio = lazy(() => import('./components/ToeflStudio').then(m=>({default:m.ToeflStudio})));

const DiagnosticView = lazy(() =>
  import('./components/DiagnosticView').then((m) => ({ default: m.DiagnosticView }))
);
const ExamSectionPracticeView = lazy(() =>
  import('./components/ExamSectionPracticeView').then((m) => ({
    default: m.ExamSectionPracticeView,
  }))
);
const MockExamView = lazy(() =>
  import('./components/MockExamView').then((m) => ({ default: m.MockExamView }))
);
const WeaknessPrescriptionView = lazy(() =>
  import('./components/WeaknessPrescriptionView').then((m) => ({
    default: m.WeaknessPrescriptionView,
  }))
);

type TabId = StudioTab;

const ATTEMPTS_KEY = 'bandon_attempts_v3';
const EXAM_CHOSEN_KEY = 'bandon_exam_chosen_v3';
const THEME_KEY = 'bandon_theme_v3';
const FOCUS_KEY = 'bandon_focus_sections_v3';
const TEMPLATES_KEY = 'bandon_personal_templates_v3';
const SPOKEN_KEY = 'bandon_spoken_logs_v3';
const POLICY_KEY = 'bandon_policy_v3';
const MEMORY_KEY = 'bandon_memory_v3';
const GRAMMAR_MISTAKES_KEY = 'bandon_grammar_mistakes_v1';

const FRESH_LEARNER_MEMORY: HermesMemoryState = {
  ...INITIAL_HERMES_MEMORY,
  weaknesses: [],
  distilledSkills: [],
};

export default function App() {
  const [lang, setLang] = useState<Lang>('ko');
  const [fontScale, setFontScale] = useState<number>(1);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  // First-page Exam Selection state
  const [examSelected, setExamSelected] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(EXAM_CHOSEN_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [activeTab, setActiveTab] = useState<TabId>('board');
  const [navigationVersion,setNavigationVersion]=useState(0);
  const [runningDiagnostic, setRunningDiagnostic] = useState<boolean>(false);
  const [practiceTargetSection, setPracticeTargetSection] = useState<ExamSection | undefined>(
    undefined
  );

  // Flue React SDK `usePersistentState` hooks (durable cross-session persistence)
  const [focusSections, setFocusSections] = usePersistentState<ExamSection[]>(FOCUS_KEY, []);
  const [personalTemplates, setPersonalTemplates] = usePersistentState<PersonalTemplateItem[]>(
    TEMPLATES_KEY,
    []
  );
  const [spokenLogs, setSpokenLogs] = usePersistentState<SpokenAttemptLog[]>(SPOKEN_KEY, []);
  const [attempts, setAttempts] = usePersistentState<AttemptRecord[]>(ATTEMPTS_KEY, []);
  const [grammarMistakes, setGrammarMistakes] = usePersistentState<GrammarMistakeEntry[]>(
    GRAMMAR_MISTAKES_KEY,
    []
  );

  // Flue React SDK `useModel` hook (Strictly Top 2 Apache-2.0 Local Models: qwen3:8b & gpt-oss:20b)
  const { selectedModel, setSelectedModel, status: localLlmStatus } = useModel('qwen3:8b');
  const [accent, setAccent] = useState<VoiceAccent>('uk_female');
  const [focusMode, setFocusMode] = useState<boolean>(false);
  const [serverWaking, setServerWaking] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'account' | 'ai_engine' | 'plans'>('account');
  const [prefsOpen, setPrefsOpen] = useState<boolean>(false);
  const [aiPrefsTick, setAiPrefsTick] = useState<number>(0);
  const [toeflFocus, setToeflFocus] = useState(false);
  const [useLegacyClinic, setUseLegacyClinic] = useState(false);
  const [sprintOpen, setSprintOpen] = useState<boolean>(false);
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  // Persist Policy & Hermes FSRS Memory across browser reloads via Flue `usePersistentState`
  const [policy, setPolicy] = usePersistentState<PersonalizationPolicy>(POLICY_KEY, DEFAULT_POLICY);
  const isToefl = policy.exam === 'toefl2026';
  const [memory, setMemory] = usePersistentState<HermesMemoryState>(
    MEMORY_KEY,
    FRESH_LEARNER_MEMORY
  );
  const [gatewayConfig] = useState<GatewayConfig>(DEFAULT_GATEWAY_CONFIG);
  const [, setTraces] = useState<GatewayTraceEvent[]>([]);
  const [, setFlags] = useState<ErrorFlagRecord[]>([]);

  // Graceful Render Free Cold-Start Banner: show reassuring notice if initial status check takes > 2.2s
  useEffect(() => {
    if (localLlmStatus !== null) {
      setServerWaking(false);
      return;
    }
    const timer = window.setTimeout(() => setServerWaking(true), 2200);
    return () => window.clearTimeout(timer);
  }, [localLlmStatus]);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    let mounted = true;
    void client.auth.getSession().then(({data})=>{
      if(mounted) setCloudUser(data.session?.user??null);
    });
    const {data:{subscription}}=client.auth.onAuthStateChange((_event, session)=>{
      if(mounted){setCloudUser(session?.user??null);setSyncStatus(null);}
    });
    return ()=>{mounted=false;subscription.unsubscribe()};
  }, []);

  const syncNowToCloud = async (targetUser: User | null = cloudUser) => {
    if (!targetUser) return;
    if(!window.confirm(lang==='ko'?'이 계정과 현재 브라우저의 답안·오답·단어·템플릿을 합칠까요? 녹음 파일은 보내지 않습니다.':'Merge this browser’s answers, mistakes, vocabulary and templates with this account? Recordings are not sent.'))return;
    setSyncStatus(lang==='ko'?'동기화 중…':'Syncing…');
    try{
      const remote=await pullCloudUserState(targetUser.id);
      const merged=mergeBandOnStudyState(remote,{exam:policy.exam,policy,focusSections,attempts,memory,personalTemplates,spokenLogs,grammarMistakes});
      const res=await pushCloudUserState(targetUser.id,merged);
      if(!res.ok)throw Error('sync failed');
      setAttempts(merged.attempts);setPersonalTemplates(merged.personalTemplates);setSpokenLogs(merged.spokenLogs);setMemory(merged.memory);
      if (merged.grammarMistakes) setGrammarMistakes(merged.grammarMistakes);
      setSyncStatus(lang==='ko'?'계정과 브라우저 기록 병합 완료':'Account and browser records merged');
    }catch{
      setSyncStatus(lang==='ko'?'동기화 실패 · 브라우저 기록은 그대로입니다.':'Sync failed; browser records were not changed.');
    }
  };

  const handleExportLocalBackup = () => {
    let toeflFavorites = '';
    let universalCoachRaw: unknown = null;
    try {
      toeflFavorites = window.localStorage.getItem('bandon-toefl-favorites') ?? '';
      const rawU = window.localStorage.getItem('bandon-universal-v1');
      universalCoachRaw = rawU ? JSON.parse(rawU) : null;
    } catch {
      // ignore storage read errors
    }
    const blob = new Blob(
      [
        JSON.stringify(
          {
            version: 4,
            exportedAt: new Date().toISOString(),
            policy,
            focusSections,
            attempts,
            memory,
            personalTemplates,
            spokenLogs,
            grammarMistakes,
            toeflFavorites,
            universalCoach: universalCoachRaw,
          },
          null,
          2
        ),
      ],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bandon-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportLocalBackup = (jsonText: string) => {
    try {
      const parsed = JSON.parse(jsonText) as {
        policy?: PersonalizationPolicy;
        focusSections?: ExamSection[];
        attempts?: AttemptRecord[];
        memory?: HermesMemoryState;
        personalTemplates?: PersonalTemplateItem[];
        spokenLogs?: SpokenAttemptLog[];
        grammarMistakes?: GrammarMistakeEntry[];
        toeflFavorites?: string;
        universalCoach?: unknown;
      };
      if (parsed.policy) setPolicy(parsed.policy);
      if (Array.isArray(parsed.focusSections)) setFocusSections(parsed.focusSections);
      if (Array.isArray(parsed.attempts)) setAttempts(parsed.attempts);
      if (parsed.memory?.fsrsDeck) setMemory(parsed.memory);
      if (Array.isArray(parsed.personalTemplates)) setPersonalTemplates(parsed.personalTemplates);
      if (Array.isArray(parsed.spokenLogs)) setSpokenLogs(parsed.spokenLogs);
      if (Array.isArray(parsed.grammarMistakes)) setGrammarMistakes(parsed.grammarMistakes);
      try {
        if (typeof parsed.toeflFavorites === 'string') {
          window.localStorage.setItem('bandon-toefl-favorites', parsed.toeflFavorites);
        }
        if (parsed.universalCoach && typeof parsed.universalCoach === 'object') {
          window.localStorage.setItem('bandon-universal-v1', JSON.stringify(parsed.universalCoach));
        }
      } catch {
        // ignore storage errors
      }
      setAuthModalOpen(false);
    } catch {
      // ignore invalid JSON
    }
  };

  useEffect(() => {
    document.documentElement.style.setProperty('--bandon-font-scale', String(fontScale));
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      window.localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const appendAttempts = (newRecords: AttemptRecord[]) => {
    setAttempts((prev) => {const keys=new Set(newRecords.map(r=>r.id));return [...newRecords, ...prev.filter(r=>!keys.has(r.id))];});
    if (newRecords.length > 0) {
      setMemory((prev) => syncAttemptsIntoHermes(prev, newRecords, policy.masteryStreakTarget));
    }
  };

  const handleAddWordToFsrs = (card: FSRSCard) => {
    setMemory((prev) => {
      if (prev.fsrsDeck.some((c) => c.word.toLowerCase() === card.word.toLowerCase())) {
        return prev;
      }
      return { ...prev, fsrsDeck: [card, ...prev.fsrsDeck] };
    });
  };

  const handleSaveTemplate = (
    skill: 'writing' | 'speaking',
    slot: TemplateSlotKind,
    text: string
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setPersonalTemplates((prev) => {
      if (prev.some((t) => t.exam === policy.exam && t.skill === skill && t.text === trimmed)) {
        return prev;
      }
      return [
        {
          id: `tpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          exam: policy.exam,
          skill,
          slot,
          text: trimmed,
          createdAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        },
        ...prev,
      ];
    });
  };

  const handleDeleteTemplate = (id: string) => {
    setPersonalTemplates((prev) => prev.filter((t) => t.id !== id));
  };

  const handleLogGrammarMistake = (entry: GrammarMistakeEntry) => {
    setGrammarMistakes((prev) => {
      if (prev.some((m) => m.original.trim() === entry.original.trim() && m.skill === entry.skill)) {
        return prev;
      }
      return [entry, ...prev.slice(0, 29)];
    });
  };

  const handleResolveGrammarMistake = (id: string) => {
    setGrammarMistakes((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSaveSpokenLog = (prompt: string, transcript: string) => {
    const trimmed = transcript.trim();
    if (trimmed.length < 8) return;
    setSpokenLogs((prev) => [
      {
        id: `spk_${Date.now()}`,
        exam: policy.exam,
        prompt,
        transcript: trimmed,
        createdAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      },
      ...prev.slice(0, 19),
    ]);
  };

  const handleSelectExamOnLanding = (
    exam: ExamTrack,
    startDiag: boolean,
    chosenFocus: ExamSection[]
  ) => {
    setPolicy((prev) => ({ ...prev, exam }));
    if (exam === 'gre' && attempts.some((a) => a.exam === 'toefl2026' || a.exam === 'ielts')) {
      setMemory((prev) => transferHermesStateToGRE(prev));
    }
    setFocusSections(chosenFocus);
    setExamSelected(true);
    try {
      window.localStorage.setItem(EXAM_CHOSEN_KEY, 'true');
    } catch {
      // ignore
    }
    setActiveTab('board');
    setPracticeTargetSection(chosenFocus[0]);
    setRunningDiagnostic(startDiag && exam!=='toefl2026');
    if(startDiag && exam==='toefl2026')setActiveTab('practice');
  };

  const handleResetAllLocalData = () => {
    const msg =
      lang === 'ko'
        ? '이 브라우저에 저장된 모든 BandOn 학습 기록·템플릿·시험 선택을 초기화하고 첫 화면으로 돌아갈까요?'
        : 'Clear all local BandOn study history, templates, and exam selection in this browser?';
    if (!window.confirm(msg)) return;
    try {
      [
        ATTEMPTS_KEY,
        EXAM_CHOSEN_KEY,
        FOCUS_KEY,
        TEMPLATES_KEY,
        'bandon-toefl-favorites',
        'bandon-universal-v1',
        SPOKEN_KEY,
        POLICY_KEY,
        MEMORY_KEY,
        GRAMMAR_MISTAKES_KEY,
      ].forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // ignore
    }
    setAttempts([]);
    setFocusSections([]);
    setPersonalTemplates([]);
    setSpokenLogs([]);
    setGrammarMistakes([]);
    setPolicy(DEFAULT_POLICY);
    setMemory(FRESH_LEARNER_MEMORY);
    setRunningDiagnostic(false);
    setActiveTab('board');
    setExamSelected(false);
  };

  const openAccount = () => {setAuthModalTab('account');setAuthModalOpen(true);};
  const navigateTo = (tab:StudioTab) => {setUseLegacyClinic(false);setActiveTab(tab);setNavigationVersion(n=>n+1);};
  const navItems: {
    id: TabId;
    labelKo: string;
    labelEn: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'board', labelKo: '홈', labelEn: 'Home', Icon: LayoutDashboard },
    { id: 'practice', labelKo: '실전 학습', labelEn: 'Practice', Icon: FileText },
    { id: 'mock', labelKo: '모의고사', labelEn: 'Mock Exam', Icon: ClipboardCheck },
    { id: 'prescription', labelKo: '약점 처방', labelEn: 'Clinic', Icon: BookOpen },
    ...(isToefl ? [{id:'templates' as const,labelKo:'내 템플릿',labelEn:'My templates',Icon:FileText}] : []),
  ];

  return (
    <div className={`min-h-screen bg-[#F7F6F3] text-stone-900 transition-colors ${toeflFocus ? "bandon-active-exam" : ""}`}>
      {/* Minimalist Luxury Top Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex flex-wrap items-center gap-6">
            <button
              type="button"
              onClick={() => {
                setRunningDiagnostic(false);
                setExamSelected(false);
              }}
              className="flex items-center gap-2.5"
              title={lang === 'ko' ? '시험 선택 첫 화면으로 이동' : 'Back to Exam Selection Home'}
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1B365D] font-serif text-sm font-bold text-white shadow-sm">
                B
              </div>
              <span className="font-serif text-[17px] font-bold tracking-tight text-stone-900">
                BandOn
              </span>
            </button>

            {examSelected && !runningDiagnostic && !focusMode && (
              <nav className={`${isToefl ? "hidden md:flex" : "flex"} items-center gap-1 rounded-lg bg-stone-100/90 p-1`}>
                {navItems.map(({ id, labelKo, labelEn, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => navigateTo(id)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-white text-[#1B365D] shadow-sm'
                          : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {lang === 'ko' ? labelKo : labelEn}
                    </button>
                  );
                })}
              </nav>
            )}
            {focusMode && (
              <span className="rounded-full bg-[#EFF4FA] px-3 py-1 text-[11px] font-semibold text-[#1B365D]">
                {lang === 'ko' ? '집중 시험 모드' : 'Focus Mode'}
              </span>
            )}
          </div>

          {/* Right Controls: Clean 4-Element Executive Bar (Exam · AI · Account · Settings Popover) */}
          <div className="relative flex flex-wrap items-center gap-2">
            {examSelected && !runningDiagnostic && (activeTab === 'practice' || activeTab === 'mock') && (
              <button
                type="button"
                onClick={() => setFocusMode((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  focusMode
                    ? 'border-[#1B365D] bg-[#1B365D] text-white'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                }`}
                title={lang === 'ko' ? '풀이 집중 모드 전환' : 'Toggle Focus Mode'}
              >
                {focusMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                {focusMode ? (lang === 'ko' ? '집중 해제' : 'Exit') : lang === 'ko' ? '집중' : 'Focus'}
              </button>
            )}
            {examSelected && !focusMode && (
              <select
                aria-label={lang==='ko'?'시험 변경':'Switch exam'}
                value={policy.exam}
                onChange={(e) => {
                  const nextExam = e.target.value as ExamTrack;
                  setPolicy((prev) => ({ ...prev, exam: nextExam }));
                  if (
                    nextExam === 'gre' &&
                    (policy.exam !== 'gre' || attempts.some((a) => a.exam === 'toefl2026' || a.exam === 'ielts'))
                  ) {
                    setMemory((prev) => transferHermesStateToGRE(prev));
                  }
                  setActiveTab('board');
                  setUseLegacyClinic(false);
                  setFocusSections([]);
                  setRunningDiagnostic(false);
                }}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 hover:border-stone-300"
              >
                <option value="ielts">IELTS</option>
                <option value="toefl2026">TOEFL</option>
                <option value="gre">GRE</option>
              </select>
            )}

            {/* Clean AI Engine Pill (Crisp Active State — Deep AI = 120B Reasoning!) */}
            {!isToefl && (() => {
              void aiPrefsTick;
              const prefs = getAiRuntimePrefs();
              const customLabel = prefs.localCli
                ? prefs.localCli.toUpperCase()
                : prefs.byokProvider && prefs.byokApiKey
                  ? prefs.byokProvider.toUpperCase()
                  : null;
              return (
                <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-100/90 p-0.5 text-[11px]">
                  <span
                    className={`mx-1.5 h-1.5 w-1.5 rounded-full ${
                      localLlmStatus?.online || customLabel ? 'bg-emerald-500' : 'bg-amber-400'
                    }`}
                    title={localLlmStatus?.online ? 'AI ready' : 'Provider not confirmed'}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setAiRuntimePrefs({ localCli: '', byokProvider: '', byokApiKey: '' });
                      setAiPrefsTick((t) => t + 1);
                      setSelectedModel('qwen3:8b');
                    }}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${
                      !customLabel && selectedModel === 'qwen3:8b'
                        ? 'bg-[#1B365D] text-white shadow-sm'
                        : 'text-stone-700 hover:bg-white'
                    }`}
                    title={lang === 'ko' ? '빠른 응답 (20B 모델)' : 'Fast AI (20B)'}
                  >
                    {lang === 'ko' ? '빠른 AI' : 'Fast'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAiRuntimePrefs({ localCli: '', byokProvider: '', byokApiKey: '' });
                      setAiPrefsTick((t) => t + 1);
                      setSelectedModel('gpt-oss:20b');
                    }}
                    className={`rounded-md px-2.5 py-1 font-semibold transition ${
                      !customLabel && selectedModel === 'gpt-oss:20b'
                        ? 'bg-[#1B365D] text-white shadow-sm'
                        : 'text-stone-700 hover:bg-white'
                    }`}
                    title={lang === 'ko' ? '심층 추론 요청 (사용 모델은 제공 환경에 따라 달라집니다)' : 'Request deep AI (provider-dependent)'}
                  >
                    {lang === 'ko' ? '심층 AI' : 'Deep'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthModalTab('ai_engine');
                      setAuthModalOpen(true);
                    }}
                    className={`ml-0.5 rounded-md px-2 py-1 font-semibold transition ${
                      customLabel
                        ? 'bg-[#1B365D] text-white'
                        : 'text-[#1B365D] hover:bg-white'
                    }`}
                    title={lang === 'ko' ? 'ChatGPT · Claude · Gemini · DeepSeek · MCP 연동' : 'Connect GPT / Claude / Gemini / DeepSeek / MCP'}
                  >
                    {customLabel ? `✓ ${customLabel}` : lang === 'ko' ? '+ 외부 AI' : '+ Connect AI'}
                  </button>
                </div>
              );
            })()}

            {/* Compact External AI / MCP Connect Button in TOEFL Mode */}
            {isToefl && examSelected && !focusMode && (
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('ai_engine');
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1B365D] hover:border-[#1B365D]"
                title={lang === 'ko' ? 'ChatGPT · Claude · Gemini · DeepSeek · MCP 연동' : 'Connect External AI / MCP'}
              >
                {(() => {
                  void aiPrefsTick;
                  const prefs = getAiRuntimePrefs();
                  const customLabel = prefs.localCli
                    ? prefs.localCli.toUpperCase()
                    : prefs.byokProvider && prefs.byokApiKey
                      ? prefs.byokProvider.toUpperCase()
                      : null;
                  return customLabel ? `✓ ${customLabel}` : lang === 'ko' ? '+ 외부 AI' : '+ Connect AI';
                })()}
              </button>
            )}

            {/* Free / Pro Plan Pill */}
            {examSelected && !focusMode && (
              <button
                type="button"
                onClick={() => {
                  if(isToefl){navigateTo('plans');return;}
                  setAuthModalTab('plans');
                  setAuthModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white text-stone-700 hover:border-[#1B365D] hover:text-[#1B365D] px-2.5 py-1.5 text-[11px] font-bold"
                title={lang === 'ko' ? 'Free 및 Pro 요금제 비교' : 'Compare Free & Pro plans'}
              >
                <Crown className="h-3.5 w-3.5 text-stone-400"/>
                <span className="max-sm:sr-only">{lang==='ko'?'요금제':'Plans'}</span>
              </button>
            )}

            {examSelected && !focusMode && (
              <button
                type="button"
                onClick={() => {
                  setAuthModalTab('account');
                  setAuthModalOpen(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  cloudUser
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                    : 'border-stone-200 bg-white text-stone-700 hover:border-stone-300'
                }`}
                title={lang === 'ko' ? '계정 동기화 · 백업' : 'Account & Backup'}
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span className="max-sm:sr-only">{cloudUser ? cloudUser.email?.split('@')[0] : lang === 'ko' ? '로그인 / 계정' : 'Sign in / Account'}</span>
              </button>
            )}

            {/* Single Sleek Settings Popover (Theme · Language · Font Size · Reset) */}
            <button
              type="button"
              onClick={() => setPrefsOpen((v) => !v)}
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                prefsOpen
                  ? 'border-[#1B365D] bg-[#EFF4FA] text-[#1B365D]'
                  : 'border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:text-stone-900'
              }`}
              title={lang === 'ko' ? '화면 및 환경 설정' : 'Display & Preferences'}
              aria-label="Settings"
            >
              <Settings className="h-4 w-4" />
            </button>

            {prefsOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setPrefsOpen(false)}
                />
                <div className="absolute right-0 top-11 z-50 w-60 rounded-xl border border-stone-200 bg-white p-3.5 text-xs shadow-xl">
                  <div className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                    {lang === 'ko' ? '화면 · 환경 설정' : 'Preferences'}
                  </div>

                  {/* Theme */}
                  <div className="flex items-center justify-between py-1.5">
                    <span className="font-medium text-stone-700">
                      {lang === 'ko' ? '화면 테마' : 'Theme'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDarkMode((d) => !d)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 font-semibold text-stone-800 hover:bg-stone-100"
                    >
                      {darkMode ? (
                        <>
                          <Sun className="h-3.5 w-3.5 text-amber-500" />
                          {lang === 'ko' ? '라이트' : 'Light'}
                        </>
                      ) : (
                        <>
                          <Moon className="h-3.5 w-3.5 text-stone-600" />
                          {lang === 'ko' ? '다크' : 'Dark'}
                        </>
                      )}
                    </button>
                  </div>

                  {/* Language */}
                  <div className="flex items-center justify-between py-1.5">
                    <span className="font-medium text-stone-700">
                      {lang === 'ko' ? '언어' : 'Language'}
                    </span>
                    <div className="inline-flex rounded-lg border border-stone-200 bg-stone-50 p-0.5 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setLang('ko')}
                        className={`rounded-md px-2 py-0.5 ${
                          lang === 'ko' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                        }`}
                      >
                        한국어
                      </button>
                      <button
                        type="button"
                        onClick={() => setLang('en')}
                        className={`rounded-md px-2 py-0.5 ${
                          lang === 'en' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                        }`}
                      >
                        EN
                      </button>
                    </div>
                  </div>

                  {/* Font Scale */}
                  <div className="flex items-center justify-between py-1.5">
                    <span className="font-medium text-stone-700">
                      {lang === 'ko' ? '글자 크기' : 'Text Size'}
                    </span>
                    <div className="inline-flex items-center rounded-lg border border-stone-200 bg-stone-50 text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() =>
                          setFontScale((s) => Math.max(0.9, Number((s - 0.1).toFixed(1))))
                        }
                        className="px-2.5 py-1 text-stone-700 hover:text-stone-900"
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setFontScale((s) => Math.min(1.2, Number((s + 0.1).toFixed(1))))
                        }
                        className="border-l border-stone-200 px-2.5 py-1 text-stone-700 hover:text-stone-900"
                      >
                        A+
                      </button>
                    </div>
                  </div>

                  {/* Reset */}
                  <div className="mt-2 border-t border-stone-200 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPrefsOpen(false);
                        handleResetAllLocalData();
                      }}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-stone-200 px-2.5 py-1.5 font-semibold text-stone-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      {lang === 'ko' ? '학습 기록 초기화' : 'Reset Local Data'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Graceful Cold-Start / Free Server Waking Notice */}
      {serverWaking && !isToefl && (
        <div className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs text-amber-950">
          {lang === 'ko'
            ? '무료 AI 서버를 깨우는 중입니다 (최초 접속 시 약 20~40초 소요). 기다리는 동안 오프라인 문제 풀이·어휘 FSRS·규칙 코칭은 즉시 이용하실 수 있습니다.'
            : 'Waking free cloud AI server (~20–40s on cold start). Practice questions, FSRS vocab, and rule coaching work immediately.'}
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5 pb-20 md:pb-6">
        <Suspense
          fallback={
            <div className="rounded border border-stone-200 bg-white p-10 text-center text-xs text-stone-500">
              {lang === 'ko' ? '화면을 불러오는 중...' : 'Loading...'}
            </div>
          }
        >
          {!examSelected ? (
            <ExamOnboardingView
              lang={lang}
              initialExam={policy.exam}
              initialFocusSections={focusSections}
              onSelectExam={handleSelectExamOnLanding}
            />
          ) : runningDiagnostic ? (
            <DiagnosticView
              lang={lang}
              exam={policy.exam}
              focusSections={focusSections}
              selectedModel={selectedModel}
              playbackSpeed={policy.playbackSpeed}
              onCompleteDiagnostic={(recs) => appendAttempts(recs)}
              onSaveSpokenLog={handleSaveSpokenLog}
              onLockWeakSections={(secs) => {
                setFocusSections(secs);
                setRunningDiagnostic(false);
                setPracticeTargetSection(secs[0]);
                setActiveTab('practice');
              }}
              onCancel={() => {
                setRunningDiagnostic(false);
                setActiveTab('board');
              }}
            />
          ) : isToefl && !(activeTab==='prescription'&&useLegacyClinic) ? (
            <ToeflStudio onFit={(source,fit)=>setAttempts(prev=>prev.map(a=>a.id===source.id&&a.userAnswer===source.userAnswer&&a.toefl?
                {...a,toefl:{...a.toefl,fit}}:a))} tab={activeTab} navigationVersion={navigationVersion} lang={lang} attempts={attempts} templates={personalTemplates}
              initialSection={practiceTargetSection as Track|undefined} onTab={navigateTo}
              onRecord={appendAttempts} onTemplate={t=>setPersonalTemplates(prev=>[t,...prev.filter(existing=>existing.id!==t.id)])}
              onDeleteTemplate={handleDeleteTemplate} onFocus={setToeflFocus}
              onAccount={openAccount} isSignedIn={Boolean(cloudUser)}
              onTools={()=>{setAuthModalTab('ai_engine');setAuthModalOpen(true)}}
              onExamChange={()=>setExamSelected(false)} onLegacyClinic={()=>setUseLegacyClinic(true)}
              grammarMistakes={grammarMistakes.filter((m) => m.exam === 'toefl2026')}
              onLogGrammarMistake={handleLogGrammarMistake}/>
          ) : activeTab === 'board' ? (
            <section className="space-y-6">
              <ExamCriteriaGuide lang={lang} exam={policy.exam==='gre'?'gre':'ielts'} attempts={attempts}
                onPracticeSection={sec=>{setPracticeTargetSection(sec);setActiveTab('practice');}}/>
              <DashboardView
                lang={lang}
                exam={policy.exam}
                policy={policy}
                focusSections={focusSections}
                attempts={attempts}
                grammarMistakes={grammarMistakes.filter((m) => m.exam === policy.exam)}
                selectedModel={selectedModel}
                onUpdatePolicy={(patch) => setPolicy((prev) => ({ ...prev, ...patch }))}
                onUpdateFocusSections={setFocusSections}
                onStartDiagnostic={() => setRunningDiagnostic(true)}
                onStartMicroSprint={() => setSprintOpen(true)}
                onChangeExamScreen={() => setExamSelected(false)}
                onJumpPractice={(sec) => {
                  setPracticeTargetSection(sec);
                  setActiveTab('practice');
                }}
                onJumpMock={() => setActiveTab('mock')}
                onJumpPrescription={() => setActiveTab('prescription')}
              />
            </section>
          ) : activeTab === 'practice' ? (
            <ExamSectionPracticeView
              lang={lang}
              exam={policy.exam}
              initialSection={practiceTargetSection}
              focusSections={focusSections}
              focusMode={focusMode}
              onToggleFocusMode={() => setFocusMode((v) => !v)}
              onUpdateFocusSections={setFocusSections}
              attempts={attempts}
              policy={policy}
              gatewayConfig={gatewayConfig}
              selectedModel={selectedModel}
              localOnline={Boolean(localLlmStatus?.online)}
              accent={accent}
              onChangeAccent={setAccent}
              personalTemplates={personalTemplates.filter((t) => t.exam === policy.exam)}
              onSaveTemplate={handleSaveTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              onSaveSpokenLog={handleSaveSpokenLog}
              onAddWordToFsrs={handleAddWordToFsrs}
              onRecordAttempt={(rec) => appendAttempts([rec])}
              onResetTaskHistory={(taskId) =>
                setAttempts((prev) => prev.filter((a) => a.taskId !== taskId))
              }
              onAddTraces={(newT) => setTraces((prev) => [...newT, ...prev].slice(0, 50))}
              onReportFlag={(flag) => setFlags((prev) => [flag, ...prev])}
              onLogGrammarMistake={handleLogGrammarMistake}
            />
          ) : activeTab === 'mock' ? (
            <MockExamView
              lang={lang}
              exam={policy.exam}
              selectedModel={selectedModel}
              attempts={attempts}
              playbackSpeed={policy.playbackSpeed}
              onCompleteMock={(recs) => appendAttempts(recs)}
            />
          ) : (
            <WeaknessPrescriptionView
              lang={lang}
              exam={policy.exam}
              selectedModel={selectedModel}
              attempts={attempts}
              spokenLogs={spokenLogs.filter((s) => s.exam === policy.exam)}
              grammarMistakes={grammarMistakes.filter((m) => m.exam === policy.exam)}
              onResolveMistake={handleResolveGrammarMistake}
              memory={memory}
              playbackSpeed={policy.playbackSpeed}
              onUpdateMemory={setMemory}
              onPracticeSection={(sec) => {
                setPracticeTargetSection(sec);
                setActiveTab('practice');
              }}
            />
          )}
        </Suspense>
      </main>

      <footer className="mt-8 border-t border-stone-200 bg-white py-3.5 pb-20 md:pb-3.5">
        <div className="mx-auto max-w-7xl space-y-1 px-4 text-center text-[11px] text-stone-500">
          <div className="font-semibold text-stone-700">
            BandOn · TOEFL · IELTS · GRE
          </div>
          <div>{lang==='ko'?'BandOn 연습은 ETS 공식 점수가 아닙니다. AI에 답안을 보내기 전에 처리 방식을 안내합니다.':'BandOn practice is not an ETS score. AI processing is disclosed before sending your answer.'}</div>
        </div>
      </footer>

      {/* Mobile-First Bottom Navigation Bar (1-Thumb Study Navigation) */}
      {examSelected && !runningDiagnostic && !focusMode && (
        <nav style={{gridTemplateColumns:`repeat(${navItems.length},minmax(0,1fr))`}} className="fixed inset-x-0 bottom-0 z-40 grid border-t border-stone-300 bg-white/95 backdrop-blur md:hidden">
          {navItems.map(({ id, labelKo, labelEn, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => navigateTo(id)}
                className={`flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-bold ${
                  active ? 'text-[#1B365D]' : 'text-stone-500'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{lang === 'ko' ? labelKo.replace(' (10세트)', '') : labelEn.replace(' (10)', '')}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Account Auth / Cloud Sync / Local CLI & BYOK Modal */}
      <AccountAuthModal
        lang={lang}
        open={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        user={cloudUser}
        syncStatus={syncStatus}
        localLlmStatus={localLlmStatus}
        onSyncNow={() => void syncNowToCloud(cloudUser)}
        onWithdrawBenchmark={cloudUser ? async()=>{
          try{
            const ok=await withdrawToeflBenchmark(cloudUser.id);
            setSyncStatus(ok ? (lang==='ko'?'비교 통계 참여를 철회했습니다.':'Comparison contribution withdrawn.') : (lang==='ko'?'비교 통계 서비스를 사용할 수 없습니다.':'Benchmark service unavailable.'));
          }catch{setSyncStatus(lang==='ko'?'철회 요청을 처리하지 못했습니다.':'Withdrawal failed.')}
        }:undefined}
        onExportBackup={handleExportLocalBackup}
        onImportBackup={handleImportLocalBackup}
        onUserChanged={(u) => setCloudUser(u)}
        onAiPrefsChanged={() => setAiPrefsTick((t) => t + 1)}
      />

      {/* Bottom-Right Floating AI Tutor · Tech-Tree · Daily Routine · AS Widget (Auto-hidden during timed exams!) */}
      <FloatingTutorWidget
        lang={lang}
        exam={policy.exam}
        hidden={!examSelected || toeflFocus || focusMode || runningDiagnostic}
        attempts={attempts}
        grammarMistakes={grammarMistakes.filter((m) => m.exam === policy.exam)}
        memory={memory}
        onSelectNode={(node) => {
          if (node.section === 'grammar') {
            setUseLegacyClinic(true);
            setActiveTab('prescription');
            return;
          }
          setPracticeTargetSection(node.section);
          navigateTo('practice');
        }}
        onJumpTab={(t) => {
          if (t === 'prescription' && isToefl) setUseLegacyClinic(true);
          navigateTo(t);
        }}
        onReportFlag={(flag) => setFlags((prev) => [flag, ...prev])}
      />

      {/* Santa-Style 3-Minute IRT Adaptive Micro-Sprint Modal */}
      <MicroSprintModal
        lang={lang}
        exam={policy.exam}
        open={sprintOpen}
        attempts={attempts}
        onRecordAttempt={(rec) => appendAttempts([rec])}
        onClose={() => setSprintOpen(false)}
      />
    </div>
  );
}
