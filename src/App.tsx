import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Cpu,
  FileText,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Sun,
} from 'lucide-react';
import type {
  ErrorFlagRecord,
  ExamTrack,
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
const AgentSystemLabView = lazy(() =>
  import('./components/AgentSystemLabView').then((m) => ({
    default: m.AgentSystemLabView,
  }))
);

type TabId = 'board' | 'practice' | 'mock' | 'prescription' | 'agent_lab';

const ATTEMPTS_KEY = 'bandon_attempts_v3';
const EXAM_CHOSEN_KEY = 'bandon_exam_chosen_v3';
const THEME_KEY = 'bandon_theme_v3';
const FOCUS_KEY = 'bandon_focus_sections_v3';
const TEMPLATES_KEY = 'bandon_personal_templates_v3';
const SPOKEN_KEY = 'bandon_spoken_logs_v3';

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

  // Flue React SDK `useModel` hook (Strictly Top 2 Apache-2.0 Local Models: qwen3:8b & gpt-oss:20b)
  const { selectedModel, setSelectedModel, status: localLlmStatus } = useModel('qwen3:8b');
  const [accent, setAccent] = useState<VoiceAccent>('uk_female');

  const [policy, setPolicy] = useState<PersonalizationPolicy>(DEFAULT_POLICY);
  const [memory, setMemory] = useState<HermesMemoryState>(INITIAL_HERMES_MEMORY);
  const [gatewayConfig] = useState<GatewayConfig>(DEFAULT_GATEWAY_CONFIG);
  const [, setTraces] = useState<GatewayTraceEvent[]>([]);
  const [, setFlags] = useState<ErrorFlagRecord[]>([]);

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
    setAttempts((prev) => [...newRecords, ...prev]);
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
    setFocusSections(chosenFocus);
    setExamSelected(true);
    try {
      window.localStorage.setItem(EXAM_CHOSEN_KEY, 'true');
    } catch {
      // ignore
    }
    setActiveTab('board');
    setRunningDiagnostic(startDiag);
  };

  const handleResetAllLocalData = () => {
    const msg =
      lang === 'ko'
        ? '이 브라우저에 저장된 모든 BandOn 학습 기록·템플릿·시험 선택을 초기화하고 첫 화면으로 돌아갈까요?'
        : 'Clear all local BandOn study history, templates, and exam selection in this browser?';
    if (!window.confirm(msg)) return;
    try {
      [ATTEMPTS_KEY, EXAM_CHOSEN_KEY, FOCUS_KEY, TEMPLATES_KEY, SPOKEN_KEY].forEach((k) =>
        window.localStorage.removeItem(k)
      );
    } catch {
      // ignore
    }
    setAttempts([]);
    setFocusSections([]);
    setPersonalTemplates([]);
    setSpokenLogs([]);
    setPolicy(DEFAULT_POLICY);
    setMemory(INITIAL_HERMES_MEMORY);
    setRunningDiagnostic(false);
    setActiveTab('board');
    setExamSelected(false);
  };

  const navItems: {
    id: TabId;
    labelKo: string;
    labelEn: string;
    Icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'board', labelKo: '개인 보드', labelEn: 'Personal Board', Icon: LayoutDashboard },
    { id: 'practice', labelKo: '실전 학습', labelEn: 'Section Practice', Icon: FileText },
    { id: 'mock', labelKo: '모의고사 (10세트)', labelEn: 'Mock Exams (10)', Icon: ClipboardCheck },
    { id: 'prescription', labelKo: '취약점 처방', labelEn: 'Prescriptions', Icon: BookOpen },
    { id: 'agent_lab', labelKo: '에이전트 콘솔', labelEn: 'Agent Console', Icon: Cpu },
  ];

  return (
    <div className="min-h-screen bg-[#F7F6F2] text-stone-900 transition-colors">
      {/* Clean Top Header */}
      <header className="sticky top-0 z-30 border-b border-stone-300 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => {
                setRunningDiagnostic(false);
                setExamSelected(false);
              }}
              className="flex items-center gap-2"
              title={lang === 'ko' ? '시험 선택 첫 화면으로 이동' : 'Back to Exam Selection Home'}
            >
              <div className="flex h-7 w-7 items-center justify-center rounded bg-[#1B365D] font-serif text-sm font-bold text-white">
                B
              </div>
              <span className="font-serif text-base font-bold tracking-tight text-stone-900">
                BandOn Demo
              </span>
              <span className="rounded border border-amber-400/70 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-900">
                PREVIEW
              </span>
            </button>

            {examSelected && !runningDiagnostic && (
              <nav className="flex items-center gap-1">
                {navItems.map(({ id, labelKo, labelEn, Icon }) => {
                  const active = activeTab === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveTab(id)}
                      className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition ${
                        active
                          ? 'bg-[#1B365D] text-white'
                          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {lang === 'ko' ? labelKo : labelEn}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>

          {/* Right Controls: Exam Badge, Top-2 Local Models, True Light/Dark Toggle, Lang, Font */}
          <div className="flex flex-wrap items-center gap-2">
            {examSelected && (
              <select
                value={policy.exam}
                onChange={(e) => {
                  setPolicy((prev) => ({ ...prev, exam: e.target.value as ExamTrack }));
                  setFocusSections([]);
                  setRunningDiagnostic(false);
                }}
                className="rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-bold text-stone-900"
              >
                <option value="ielts">IELTS</option>
                <option value="toefl2026">TOEFL 2026</option>
                <option value="gre">GRE</option>
              </select>
            )}

            {/* Strictly Top-2 Local Models ONLY */}
            <div className="inline-flex items-center rounded border border-stone-300 bg-stone-50 p-0.5 text-[11px]">
              <span
                className={`mx-1.5 h-2 w-2 rounded-full ${
                  localLlmStatus?.online ? 'bg-emerald-600' : 'bg-stone-400'
                }`}
                title={localLlmStatus?.online ? 'Ollama Online' : 'Ollama Offline'}
              />
              <button
                type="button"
                onClick={() => setSelectedModel('qwen3:8b')}
                className={`rounded px-2 py-0.5 font-mono font-semibold ${
                  selectedModel === 'qwen3:8b'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-500'
                }`}
              >
                qwen3:8b
              </button>
              <button
                type="button"
                onClick={() => setSelectedModel('gpt-oss:20b')}
                className={`rounded px-2 py-0.5 font-mono font-semibold ${
                  selectedModel === 'gpt-oss:20b'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-500'
                }`}
              >
                gpt-oss:20b
              </button>
            </div>

            {/* Reset Local Browser Storage (Useful on shared PCs or restarting demo) */}
            <button
              type="button"
              onClick={handleResetAllLocalData}
              className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:border-rose-400 hover:text-rose-800"
              title={lang === 'ko' ? '로컬 기록 전체 초기화 및 첫 화면으로' : 'Reset all local browser data'}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {lang === 'ko' ? '초기화' : 'Reset'}
            </button>

            {/* True High-Contrast Light / Dark Mode Switch */}
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-100"
              title="Toggle Light / Dark Mode"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  {lang === 'ko' ? '밝음' : 'Light'}
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-stone-700" />
                  {lang === 'ko' ? '어둠' : 'Dark'}
                </>
              )}
            </button>

            <div className="inline-flex rounded border border-stone-300 bg-stone-50 p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setLang('ko')}
                className={`rounded px-2 py-0.5 ${
                  lang === 'ko' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
              >
                KO
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded px-2 py-0.5 ${
                  lang === 'en' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
              >
                EN
              </button>
            </div>

            <div className="inline-flex items-center rounded border border-stone-300 bg-white text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.max(0.9, Number((s - 0.1).toFixed(1))))}
                className="px-2 py-1 text-stone-700"
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontScale((s) => Math.min(1.2, Number((s + 0.1).toFixed(1))))}
                className="border-l border-stone-200 px-2 py-1 text-stone-700"
              >
                A+
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-5">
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
          ) : activeTab === 'board' ? (
            <DashboardView
              lang={lang}
              exam={policy.exam}
              policy={policy}
              focusSections={focusSections}
              attempts={attempts}
              selectedModel={selectedModel}
              onUpdatePolicy={(patch) => setPolicy((prev) => ({ ...prev, ...patch }))}
              onUpdateFocusSections={setFocusSections}
              onStartDiagnostic={() => setRunningDiagnostic(true)}
              onChangeExamScreen={() => setExamSelected(false)}
              onJumpPractice={(sec) => {
                setPracticeTargetSection(sec);
                setActiveTab('practice');
              }}
              onJumpMock={() => setActiveTab('mock')}
              onJumpPrescription={() => setActiveTab('prescription')}
            />
          ) : activeTab === 'practice' ? (
            <ExamSectionPracticeView
              lang={lang}
              exam={policy.exam}
              initialSection={practiceTargetSection}
              focusSections={focusSections}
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
              onRecordAttempt={(rec) => appendAttempts([rec])}
              onResetTaskHistory={(taskId) =>
                setAttempts((prev) => prev.filter((a) => a.taskId !== taskId))
              }
              onAddTraces={(newT) => setTraces((prev) => [...newT, ...prev].slice(0, 50))}
              onReportFlag={(flag) => setFlags((prev) => [flag, ...prev])}
            />
          ) : activeTab === 'mock' ? (
            <MockExamView
              lang={lang}
              exam={policy.exam}
              attempts={attempts}
              playbackSpeed={policy.playbackSpeed}
              onCompleteMock={(recs) => appendAttempts(recs)}
            />
          ) : activeTab === 'prescription' ? (
            <WeaknessPrescriptionView
              lang={lang}
              exam={policy.exam}
              attempts={attempts}
              spokenLogs={spokenLogs.filter((s) => s.exam === policy.exam)}
              memory={memory}
              playbackSpeed={policy.playbackSpeed}
              onUpdateMemory={setMemory}
              onPracticeSection={(sec) => {
                setPracticeTargetSection(sec);
                setActiveTab('practice');
              }}
            />
          ) : (
            <AgentSystemLabView
              lang={lang}
              exam={policy.exam}
              selectedModel={selectedModel}
              localOnline={Boolean(localLlmStatus?.online)}
            />
          )}
        </Suspense>
      </main>

      <footer className="mt-8 border-t border-stone-200 bg-white py-3.5">
        <div className="mx-auto max-w-7xl space-y-1 px-4 text-center text-[11px] text-stone-500">
          <div className="font-semibold text-stone-700">
            {lang === 'ko'
              ? 'BandOn Demo · 공개 파일럿 배포 버전 (결제·수강권 미포함 체험 빌드)'
              : 'BandOn Demo · Public Pilot Release Preview'}
          </div>
          <div>{pick(lang, UI_COPY.disclaimer)}</div>
        </div>
      </footer>
    </div>
  );
}
