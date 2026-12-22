import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Filter,
  Loader2,
  Lock,
  RotateCcw,
  Sparkles,
  Unlock,
} from 'lucide-react';
import type {
  ErrorFlagRecord,
  ExamTrack,
  FSRSCard,
  GatewayConfig,
  GatewayTraceEvent,
  Lang,
  PersonalizationPolicy,
} from '../types/bandon';
import {
  EXAM_SECTIONS,
  getQuestionsForExam,
  getQuestionsForTask,
  getTasksForExam,
  isShortAnswerMatch,
  type AttemptRecord,
  type ExamQuestion,
  type ExamSection,
} from '../data/examBank';
import { checkOpenContentLicense } from '../engines/aiGateway';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import verifiedOpenBankRaw from '../data/verifiedOpenBank.json';
import {
  type PersonalTemplateItem,
  type TemplateSlotKind,
} from '../engines/personalCoachTools';
import { type VoiceAccent } from '../engines/naturalSpeech';
import { pick } from '../i18n/translations';
import { AudioPlayerBar } from './AudioPlayerBar';
import {
  GreQuantDiagramSvg,
  IeltsGreenRoofDiagramSvg,
  ToeflCampusMapSvg,
  ToeflDailyNoticeGraphic,
} from './ExamVisuals';
import { WritingCoachView } from './WritingCoachView';
import { SpeakingLabView } from './SpeakingLabView';
import { InteractivePassage } from './InteractivePassage';
import type { GrammarMistakeEntry } from '../engines/grammarMistakeLog';

interface ExamSectionPracticeViewProps {
  lang: Lang;
  exam: ExamTrack;
  initialSection?: ExamSection;
  focusSections: ExamSection[];
  focusMode?: boolean;
  onToggleFocusMode?: () => void;
  onUpdateFocusSections: (next: ExamSection[]) => void;
  attempts: AttemptRecord[];
  policy: PersonalizationPolicy;
  gatewayConfig: GatewayConfig;
  selectedModel: 'qwen3:8b' | 'gpt-oss:20b';
  localOnline: boolean;
  accent: VoiceAccent;
  onChangeAccent: (a: VoiceAccent) => void;
  personalTemplates: PersonalTemplateItem[];
  onSaveTemplate: (
    skill: 'writing' | 'speaking',
    slot: TemplateSlotKind,
    text: string
  ) => void;
  onDeleteTemplate: (id: string) => void;
  onSaveSpokenLog: (prompt: string, transcript: string) => void;
  onAddWordToFsrs?: (card: FSRSCard) => void;
  onRecordAttempt: (attempt: AttemptRecord) => void;
  onResetTaskHistory: (taskId: string) => void;
  onAddTraces: (traces: GatewayTraceEvent[]) => void;
  onReportFlag: (flag: ErrorFlagRecord) => void;
  onLogGrammarMistake?: (entry: GrammarMistakeEntry) => void;
}

const ALL_SECTION_TASK_ID = '__ALL_IN_SECTION__';
const VERIFIED_OPEN_BANK = verifiedOpenBankRaw as unknown as ExamQuestion[];

function getVerifiedOpenSourceTag(q: ExamQuestion): { label: string; license: string } {
  if (q.id.startsWith('open_gen_') && q.subType) {
    return { label: q.subType, license: 'Verified Open License' };
  }
  if (q.visualType === 'ielts_task1_chart') {
    const ok = checkOpenContentLicense('https://ourworldindata.org/energy', 'CC BY 4.0');
    return {
      label: ok.allowed ? 'Our World in Data · Open Energy Data' : 'BandOn Original',
      license: 'CC BY 4.0',
    };
  }
  if (q.audioScript) {
    const ok = checkOpenContentLicense('https://learningenglish.voanews.com', 'Public Domain');
    return {
      label: ok.allowed ? 'VOA Learning English Style · BandOn Open Script' : 'BandOn Original',
      license: 'Public Domain / CC0',
    };
  }
  if (q.section === 'quant') {
    return { label: 'BandOn Original Quant + SymPy Counterexample', license: 'CC0 Original' };
  }
  if (q.section === 'verbal') {
    const ok = checkOpenContentLicense('https://www.gutenberg.org', 'Public Domain');
    return {
      label: ok.allowed ? 'Project Gutenberg · PLOS ONE Style Original' : 'BandOn Original',
      license: 'Public Domain / CC BY 4.0',
    };
  }
  const ok = checkOpenContentLicense('https://earthobservatory.nasa.gov', 'Public Domain');
  return {
    label: ok.allowed ? 'NASA · PLOS ONE Academic Open Content' : 'BandOn Original',
    license: 'Public Domain / CC BY 4.0',
  };
}

export const ExamSectionPracticeView: React.FC<ExamSectionPracticeViewProps> = ({
  lang,
  exam,
  initialSection,
  focusSections,
  focusMode = false,
  onToggleFocusMode,
  onUpdateFocusSections,
  attempts,
  policy,
  gatewayConfig,
  selectedModel,
  localOnline,
  accent,
  onChangeAccent,
  personalTemplates,
  onSaveTemplate,
  onDeleteTemplate,
  onSaveSpokenLog,
  onAddWordToFsrs,
  onRecordAttempt,
  onResetTaskHistory,
  onAddTraces,
  onReportFlag,
  onLogGrammarMistake,
}) => {
  const allSections = EXAM_SECTIONS[exam];
  const visibleSections = useMemo(() => {
    if (focusSections.length === 0) return allSections;
    const filtered = allSections.filter((s) => focusSections.includes(s.id));
    return filtered.length > 0 ? filtered : allSections;
  }, [allSections, focusSections]);

  const allExamTasks = getTasksForExam(exam);
  const allExamQuestions = getQuestionsForExam(exam);

  const [activeSection, setActiveSection] = useState<ExamSection>(
    initialSection && visibleSections.some((s) => s.id === initialSection)
      ? initialSection
      : visibleSections[0].id
  );

  const sectionTasks = allExamTasks.filter((t) => t.section === activeSection);
  const sectionQuestionItems = allExamQuestions.filter((q) => q.section === activeSection);

  const [activeTaskId, setActiveTaskId] = useState<string>(
    sectionTasks[0]?.id ?? ''
  );
  const [selectedSubType, setSelectedSubType] = useState<string>('ALL');
  const [missedOnly, setMissedOnly] = useState<boolean>(false);
  const [generatedItems, setGeneratedItems] = useState<ExamQuestion[]>([]);
  const [generatingOpenItem, setGeneratingOpenItem] = useState<boolean>(false);
  const [openGenNotice, setOpenGenNotice] = useState<string | null>(null);

  // Sync activeSection when exam or focusSections change
  useEffect(() => {
    const validSec = visibleSections.some((s) => s.id === activeSection)
      ? activeSection
      : visibleSections[0].id;
    setActiveSection(validSec);
    const firstTask = allExamTasks.find((t) => t.section === validSec);
    if (firstTask) setActiveTaskId(firstTask.id);
    setSelectedSubType('ALL');
    setMissedOnly(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exam, focusSections.join(',')]);

  useEffect(() => {
    const tasksInSec = allExamTasks.filter((t) => t.section === activeSection);
    if (
      activeTaskId !== ALL_SECTION_TASK_ID &&
      !tasksInSec.some((t) => t.id === activeTaskId)
    ) {
      setActiveTaskId(tasksInSec[0]?.id ?? '');
    }
    setSelectedSubType('ALL');
    setMissedOnly(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSection]);

  const isViewingAllInSection = activeTaskId === ALL_SECTION_TASK_ID;
  const activeTask = isViewingAllInSection
    ? undefined
    : sectionTasks.find((t) => t.id === activeTaskId) ?? sectionTasks[0];

  const isQuestionWorkspace =
    isViewingAllInSection || activeTask?.kind === 'questions';

  // Extract ALL distinct official sub-types across the entire section (or active task)
  const matchingGenerated = useMemo(
    () => generatedItems.filter((g) => g.exam === exam && g.section === activeSection),
    [generatedItems, exam, activeSection]
  );

  const baseQuestionsPool = useMemo(() => {
    const preVerified = VERIFIED_OPEN_BANK.filter(
      (v) => v.exam === exam && v.section === activeSection && (isViewingAllInSection || v.taskId === activeTask?.id)
    );
    const core = isViewingAllInSection
      ? sectionQuestionItems
      : activeTask
        ? getQuestionsForTask(activeTask.id)
        : [];
    return [...matchingGenerated, ...preVerified, ...core];
  }, [isViewingAllInSection, sectionQuestionItems, activeTask, matchingGenerated, exam, activeSection]);

  const handleGenerateOpenContentQuestion = async (
    mistakeTarget?: {
      targetPattern: string;
      missedTopic: string;
    },
    count: 1 | 3 = 1
  ) => {
    setGeneratingOpenItem(true);
    setOpenGenNotice(null);
    try {
      const r = await fetch('/api/v1/open-content/generate-item', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          exam,
          section: activeSection,
          model: selectedModel,
          lang,
          count,
          targetPattern: mistakeTarget?.targetPattern,
          missedTopic: mistakeTarget?.missedTopic,
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          ok: boolean;
          modelUsed: string;
          sourceAttribution: { sourceName: string; license: string };
          questionItem: ExamQuestion;
          questionItems?: ExamQuestion[];
        };
        const incoming =
          Array.isArray(j.questionItems) && j.questionItems.length > 0
            ? j.questionItems
            : j.questionItem
              ? [j.questionItem]
              : [];
        if (j.ok && incoming.length > 0) {
          const withTaskList: ExamQuestion[] = incoming.map((item) => ({
            ...item,
            taskId: activeTask?.id ?? `${exam}_${activeSection}`,
          }));
          setGeneratedItems((prev) => [...withTaskList, ...prev]);
          setSelectedSubType('ALL');
          setMissedOnly(false);
          setQIdx(0);
          resetQuestionState();
          setOpenGenNotice(
            mistakeTarget
              ? lang === 'ko'
                ? `방금 틀린 유형(${mistakeTarget.targetPattern}) 맞춤 AI 변형 문제가 출제되었습니다`
                : `Generated targeted variant for missed pattern (${mistakeTarget.targetPattern})`
              : lang === 'ko'
                ? `AI 새 문항 ${withTaskList.length}개가 추가되었습니다 (${activeSection.toUpperCase()})`
                : `Added ${withTaskList.length} fresh AI item(s) for ${activeSection.toUpperCase()}`
          );
        }
      }
    } catch {
      setOpenGenNotice(
        lang === 'ko'
          ? '서버 연결 대기 중입니다. 잠시 후 다시 시도해 주세요.'
          : 'Could not reach server right now. Try again shortly.'
      );
    } finally {
      setGeneratingOpenItem(false);
    }
  };

  const availableSubTypes = useMemo(() => {
    const map = new Map<string, { label: string; count: number }>();
    for (const q of baseQuestionsPool) {
      const key = q.subType || pick(lang, q.patternLabel);
      const prev = map.get(key) ?? { label: key, count: 0 };
      prev.count += 1;
      map.set(key, prev);
    }
    return Array.from(map.entries()).map(([id, info]) => ({ id, ...info }));
  }, [baseQuestionsPool, lang]);

  const missedItemIds = new Set(
    attempts
      .filter((a) => a.exam === exam && !a.correct)
      .map((a) => a.itemId)
  );

  const taskQuestions = useMemo(() => {
    let list = baseQuestionsPool;
    if (selectedSubType !== 'ALL') {
      list = list.filter(
        (q) => (q.subType || pick(lang, q.patternLabel)) === selectedSubType
      );
    }
    if (missedOnly) {
      list = list.filter((q) => missedItemIds.has(q.id));
    }
    return list;
  }, [baseQuestionsPool, selectedSubType, missedOnly, lang, attempts]);

  const [qIdx, setQIdx] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [mcqChoice, setMcqChoice] = useState('');
  const [shortInput, setShortInput] = useState('');
  const [arrangedTokens, setArrangedTokens] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [lastCorrect, setLastCorrect] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [marked, setMarked] = useState<Record<string, boolean>>({});

  const resetQuestionState = () => {
    setSeconds(0);
    setMcqChoice('');
    setShortInput('');
    setArrangedTokens([]);
    setSubmitted(false);
    setLastCorrect(false);
    setShowTranscript(false);
  };

  useEffect(() => {
    setQIdx(0);
    resetQuestionState();
  }, [activeTaskId, selectedSubType, missedOnly]);

  const currentQ = taskQuestions[qIdx % Math.max(1, taskQuestions.length)];

  useEffect(() => {
    if (submitted || !isQuestionWorkspace || !currentQ) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [submitted, isQuestionWorkspace, currentQ?.id]);

  const completedItemSet = new Set(
    attempts.filter((a) => a.exam === exam).map((a) => a.itemId)
  );
  const passedItemSet = new Set(
    attempts.filter((a) => a.exam === exam && a.correct).map((a) => a.itemId)
  );

  const getSectionProgress = (secId: ExamSection) => {
    const qs = allExamQuestions.filter((q) => q.section === secId);
    if (qs.length === 0) {
      const hasAny = attempts.some((a) => a.exam === exam && a.section === secId);
      return { done: hasAny ? 1 : 0, total: 1, pct: hasAny ? 100 : 0 };
    }
    const done = qs.filter((q) => completedItemSet.has(q.id)).length;
    return { done, total: qs.length, pct: Math.round((done / qs.length) * 100) };
  };

  const getTaskProgress = (taskId: string) => {
    const qs =
      taskId === ALL_SECTION_TASK_ID
        ? sectionQuestionItems
        : getQuestionsForTask(taskId);
    if (qs.length === 0) return { done: 0, total: 1, pct: 0 };
    const done = qs.filter((q) => completedItemSet.has(q.id)).length;
    return { done, total: qs.length, pct: Math.round((done / qs.length) * 100) };
  };

  const handleSubmit = () => {
    if (!currentQ) return;
    let userAnswer = '';
    let correct = false;

    if (currentQ.format === 'mcq') {
      userAnswer = mcqChoice;
      correct = mcqChoice === currentQ.correctAnswer;
    } else if (currentQ.format === 'short_answer') {
      userAnswer = shortInput.trim();
      correct = isShortAnswerMatch(shortInput, currentQ);
    } else {
      userAnswer = arrangedTokens.join(' ');
      correct = userAnswer === currentQ.correctAnswer;
    }

    setLastCorrect(correct);
    setSubmitted(true);

    onRecordAttempt({
      id: `prac_${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      source: 'practice',
      exam,
      section: currentQ.section,
      taskId: currentQ.taskId,
      itemId: currentQ.id,
      patternTag: currentQ.patternTag,
      patternLabel: currentQ.patternLabel,
      correct,
      elapsedSec: Math.max(1, seconds),
      paceLimitSec: currentQ.paceSec,
      userAnswer,
      correctAnswer: currentQ.correctAnswer,
    });
  };

  const handleRestartTask = () => {
    if (isViewingAllInSection) {
      sectionTasks.forEach((t) => onResetTaskHistory(t.id));
    } else if (activeTask) {
      onResetTaskHistory(activeTask.id);
    }
    setMissedOnly(false);
    setSelectedSubType('ALL');
    setQIdx(0);
    resetQuestionState();
  };

  const fmtClock = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="space-y-4">
      {/* Focus-Area Lock Banner if active */}
      {focusSections.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#1B365D]/30 bg-[#EFF4FA] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 font-semibold text-[#1B365D]">
            <Lock className="h-3.5 w-3.5" />
            {lang === 'ko'
              ? `집중 영역 잠금 활성: ${focusSections.map((s) => s.toUpperCase()).join(' · ')} 영역만 집중 학습 중`
              : `Focus Lock Active: Studying ${focusSections.map((s) => s.toUpperCase()).join(' · ')} only`}
          </div>
          <button
            type="button"
            onClick={() => onUpdateFocusSections([])}
            className="inline-flex items-center gap-1 rounded border border-[#1B365D]/30 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1B365D] hover:bg-stone-50"
          >
            <Unlock className="h-3 w-3" />
            {lang === 'ko' ? '전체 영역 잠금 해제' : 'Unlock All Skills'}
          </button>
        </div>
      )}

      {/* 1. Skill Progress Bar Selector (Respects Focus Lock) */}
      <div
        className={`grid gap-2.5 sm:grid-cols-2 ${
          visibleSections.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        }`}
      >
        {visibleSections.map((sec) => {
          const prog = getSectionProgress(sec.id);
          const active = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`rounded-md border p-3.5 text-left transition ${
                active
                  ? 'border-[#1B365D] bg-white ring-2 ring-[#1B365D]/20'
                  : 'border-stone-300 bg-white hover:border-stone-500'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-stone-900">
                  {pick(lang, sec.label)}
                </span>
                <span className="font-mono text-xs font-bold text-[#1B365D]">
                  {prog.pct}%
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full bg-[#1B365D] transition-all"
                  style={{ width: `${prog.pct}%` }}
                />
              </div>
              <div className="mt-1.5 text-[11px] text-stone-500">
                {prog.done} / {prog.total} {lang === 'ko' ? '완료' : 'completed'}
              </div>
            </button>
          );
        })}
      </div>

      {/* 2. Per-Section Task Picker + Full Sub-Type Matrix */}
      <div className="rounded-md border border-stone-300 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
            {exam.toUpperCase()} · {activeSection.toUpperCase()} —{' '}
            {lang === 'ko' ? '세부 유형 · Task 전체 선택' : 'Select Focus Task & Sub-Type'}
          </div>
          {isQuestionWorkspace && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setMissedOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold ${
                  missedOnly
                    ? 'border-rose-700 bg-rose-50 text-rose-900'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                <Filter className="h-3.5 w-3.5" />
                {lang === 'ko' ? '오답만 다시 풀기' : 'Retry Missed Only'}
              </button>
              <button
                type="button"
                onClick={handleRestartTask}
                className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:bg-stone-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === 'ko' ? '처음부터 재시작' : 'Restart Task'}
              </button>
            </div>
          )}
        </div>

        <div className="grid gap-2.5 md:grid-cols-4">
          {/* "All Sub-Types in This Section" Master Card for RC / LC / VR / QR */}
          {sectionQuestionItems.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setActiveTaskId(ALL_SECTION_TASK_ID);
                setSelectedSubType('ALL');
              }}
              className={`rounded border p-3 text-left transition ${
                isViewingAllInSection
                  ? 'border-[#1B365D] bg-[#EFF4FA]/70'
                  : 'border-stone-200 bg-[#FAF9F6] hover:border-stone-400'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <strong className="text-stone-900">
                  {lang === 'ko'
                    ? `${activeSection.toUpperCase()} 전 유형 통합 (${sectionQuestionItems.length + matchingGenerated.length}문항)`
                    : `All ${activeSection.toUpperCase()} Types (${sectionQuestionItems.length + matchingGenerated.length}Q)`}
                </strong>
                <span className="font-mono text-[11px] font-bold text-[#1B365D]">
                  {getTaskProgress(ALL_SECTION_TASK_ID).pct}%
                </span>
              </div>
              <p className="mt-1 text-[11px] text-stone-600">
                {lang === 'ko'
                  ? '해당 영역의 모든 세부 유형을 한눈에 골라 집중 풀이'
                  : 'Browse & filter every official sub-type in this skill'}
              </p>
              <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-stone-200">
                <div
                  className="h-full rounded-full bg-[#1B365D]"
                  style={{ width: `${getTaskProgress(ALL_SECTION_TASK_ID).pct}%` }}
                />
              </div>
            </button>
          )}

          {sectionTasks.map((task) => {
            const selected = task.id === activeTask?.id;
            const prog = getTaskProgress(task.id);
            const rawTitle = pick(lang, task.title);
            const displayTitle =
              task.kind === 'questions' && matchingGenerated.length > 0
                ? rawTitle
                    .replace(/\((\d+)문항\)/, (_m, n) => `(${Number(n) + matchingGenerated.length}문항)`)
                    .replace(/\((\d+)\s*Q\)/i, (_m, n) => `(${Number(n) + matchingGenerated.length}Q)`)
                : rawTitle;
            return (
              <button
                key={task.id}
                type="button"
                onClick={() => {
                  setActiveTaskId(task.id);
                  setSelectedSubType('ALL');
                }}
                className={`rounded border p-3 text-left transition ${
                  selected
                    ? 'border-[#1B365D] bg-[#EFF4FA]/70'
                    : 'border-stone-200 bg-[#FAF9F6] hover:border-stone-400'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <strong className="text-stone-900">{displayTitle}</strong>
                  {task.kind === 'questions' && (
                    <span className="font-mono text-[11px] font-bold text-[#1B365D]">
                      {prog.pct}%
                    </span>
                  )}
                </div>
                <p className="mt-1 text-[11px] text-stone-600">
                  {pick(lang, task.subtitle)}
                </p>
                {task.kind === 'questions' && (
                  <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-stone-200">
                    <div
                      className="h-full rounded-full bg-[#1B365D]"
                      style={{ width: `${prog.pct}%` }}
                    />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Fine-Grained Official Sub-Type Filter Pills + Live Copyright-Free Open-Content Generator */}
        {isQuestionWorkspace && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {availableSubTypes.length > 1 && (
                <>
                  <span className="mr-1 font-bold uppercase text-stone-500">
                    {lang === 'ko' ? '세부 출제 유형:' : 'Sub-Types:'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSubType('ALL')}
                    className={`rounded border px-2.5 py-1 font-semibold ${
                      selectedSubType === 'ALL'
                        ? 'border-[#1B365D] bg-[#1B365D] text-white'
                        : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {lang === 'ko'
                      ? `전체 (${baseQuestionsPool.length})`
                      : `All (${baseQuestionsPool.length})`}
                  </button>
                  {availableSubTypes.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setSelectedSubType(st.id)}
                      className={`rounded border px-2.5 py-1 font-semibold ${
                        selectedSubType === st.id
                          ? 'border-[#1B365D] bg-[#EFF4FA] text-[#1B365D]'
                          : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {st.label} ({st.count})
                    </button>
                  ))}
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {openGenNotice && (
                <span className="font-medium text-emerald-800">{openGenNotice}</span>
              )}
              <button
                type="button"
                disabled={generatingOpenItem}
                onClick={() => void handleGenerateOpenContentQuestion(undefined, 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 hover:border-[#1B365D] hover:text-[#1B365D] disabled:opacity-50"
              >
                {generatingOpenItem ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5 text-[#1B365D]" />
                )}
                {generatingOpenItem
                  ? lang === 'ko'
                    ? '생성 중...'
                    : 'Generating...'
                  : lang === 'ko'
                    ? 'AI 1문항 생성'
                    : 'AI +1 Item'}
              </button>
              <button
                type="button"
                disabled={generatingOpenItem}
                onClick={() => void handleGenerateOpenContentQuestion(undefined, 3)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-3 py-1.5 font-semibold text-white hover:bg-[#142947] disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {lang === 'ko' ? 'AI 3문항 세트' : 'AI 3-Item Set'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 3. Active Task Workspace */}
      {activeTask?.kind === 'writing_editor' ? (
        <WritingCoachView
          lang={lang}
          policy={{ ...policy, exam }}
          gatewayConfig={gatewayConfig}
          selectedModel={selectedModel}
          localOnline={localOnline}
          personalTemplates={personalTemplates}
          onSaveTemplate={onSaveTemplate}
          onDeleteTemplate={onDeleteTemplate}
          onAddTraces={onAddTraces}
          onReportFlag={onReportFlag}
          onLogGrammarMistake={onLogGrammarMistake}
        />
      ) : activeTask?.kind === 'speaking_studio' ? (
        <SpeakingLabView
          lang={lang}
          policy={{ ...policy, exam }}
          gatewayConfig={gatewayConfig}
          selectedModel={selectedModel}
          accent={accent}
          onChangeAccent={onChangeAccent}
          personalTemplates={personalTemplates}
          onSaveTemplate={onSaveTemplate}
          onDeleteTemplate={onDeleteTemplate}
          onSaveSpokenLog={onSaveSpokenLog}
          onAddTraces={onAddTraces}
          onLogGrammarMistake={onLogGrammarMistake}
        />
      ) : taskQuestions.length === 0 ? (
        <div className="rounded-md border border-stone-300 bg-white p-8 text-center text-xs text-stone-600">
          <p className="font-bold text-stone-900">
            {lang === 'ko'
              ? '선택한 조건에 해당하는 누적 오답이 없습니다.'
              : 'No missed items match this filter.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setMissedOnly(false);
              setSelectedSubType('ALL');
            }}
            className="mt-3 rounded bg-[#1B365D] px-4 py-1.5 font-semibold text-white"
          >
            {lang === 'ko' ? '전체 문항 보기' : 'Show All Questions'}
          </button>
        </div>
      ) : currentQ ? (
        <div className="overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
          {/* Official CBT Dark Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1B365D] px-5 py-2.5 text-white">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-bold">
                {isViewingAllInSection
                  ? `${exam.toUpperCase()} · ${activeSection.toUpperCase()} All Types`
                  : pick(lang, activeTask!.title)}
              </span>
              {currentQ.subType && (
                <span className="rounded bg-white/15 px-2 py-0.5 text-[11px]">
                  {currentQ.subType}
                </span>
              )}
              <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px]">
                Q{qIdx + 1} / {taskQuestions.length}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              {onToggleFocusMode && (
                <button
                  type="button"
                  onClick={onToggleFocusMode}
                  className={`rounded border px-2.5 py-1 text-[11px] font-semibold ${
                    focusMode
                      ? 'border-emerald-300 bg-emerald-400/20 text-emerald-100'
                      : 'border-white/25 text-white/90 hover:bg-white/10'
                  }`}
                >
                  {focusMode
                    ? lang === 'ko'
                      ? '집중 해제'
                      : 'Exit Focus'
                    : lang === 'ko'
                      ? '집중 모드'
                      : 'Focus'}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  setMarked((prev) => ({ ...prev, [currentQ.id]: !prev[currentQ.id] }))
                }
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold ${
                  marked[currentQ.id]
                    ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                    : 'border-white/25 text-white/90 hover:bg-white/10'
                }`}
              >
                <Bookmark className="h-3.5 w-3.5" />
                {lang === 'ko' ? '검토 표시' : 'Mark'}
              </button>
              <span
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono font-bold ${
                  seconds > currentQ.paceSec ? 'bg-rose-600 text-white' : 'bg-white/10 text-white'
                }`}
              >
                <Clock className="h-3.5 w-3.5" />
                {fmtClock(seconds)} / {currentQ.paceSec}s
              </span>
            </div>
          </div>

          {/* Official CBT Section Progress Strip */}
          <div className="h-1 w-full bg-stone-200">
            <div
              className="h-full bg-[#1B365D] transition-all duration-300"
              style={{ width: `${Math.round(((qIdx + 1) / Math.max(1, taskQuestions.length)) * 100)}%` }}
            />
          </div>

          <div className="grid divide-y divide-stone-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            {/* Left Pane */}
            <div className="space-y-4 bg-[#FAF9F6] p-6 lg:col-span-7">
              <div className="border-b border-stone-300 pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                    {currentQ.section.toUpperCase()} · {pick(lang, currentQ.patternLabel)}
                  </div>
                  {(() => {
                    const src = getVerifiedOpenSourceTag(currentQ);
                    return (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-700/30 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-900">
                        🟢 {src.label} · {src.license}
                      </span>
                    );
                  })()}
                </div>
                <h2 className="mt-1 font-serif text-lg font-bold text-stone-900">
                  {currentQ.title}
                </h2>
              </div>

              {currentQ.audioScript && (
                <div className="space-y-2">
                  <AudioPlayerBar
                    lang={lang}
                    text={currentQ.audioScript}
                    staticAudioUrl={currentQ.audioUrl}
                    accent={exam === 'ielts' ? 'uk_male' : 'us_male'}
                    speed={policy.playbackSpeed}
                    autoPlay={true}
                    label={lang === 'ko' ? '실제 시험 음원 (진입 즉시 자동 재생)' : 'Exam Audio (Auto-Playing)'}
                  />
                  {submitted && (
                    <button
                      type="button"
                      onClick={() => setShowTranscript((v) => !v)}
                      className="text-xs font-semibold text-[#1B365D] underline"
                    >
                      {showTranscript
                        ? lang === 'ko'
                          ? '스크립트 숨기기'
                          : 'Hide Script'
                        : lang === 'ko'
                          ? '음원 스크립트 확인 (복습용)'
                          : 'View Transcript (Review)'}
                    </button>
                  )}
                </div>
              )}

              {currentQ.visualType === 'toefl_daily_notice' ? (
                <ToeflDailyNoticeGraphic />
              ) : currentQ.visualType === 'gre_qc_graph' ? (
                <GreQuantDiagramSvg showProofOverlay={submitted} />
              ) : (
                <>
                  <InteractivePassage
                    lang={lang}
                    exam={exam}
                    passage={currentQ.passage}
                    evidenceSpan={currentQ.evidenceSpan}
                    showEvidenceHighlight={submitted}
                    playbackSpeed={policy.playbackSpeed}
                    onAddWordToFsrs={onAddWordToFsrs}
                  />
                  {currentQ.visualType === 'ielts_green_roof' && <IeltsGreenRoofDiagramSvg />}
                  {currentQ.visualType === 'toefl_campus_map' && <ToeflCampusMapSvg />}
                </>
              )}

              {submitted && currentQ.audioScript && showTranscript && (
                <div className="rounded border border-stone-300 bg-white p-3.5 exam-serif text-sm text-stone-800">
                  {currentQ.audioScript}
                </div>
              )}
            </div>

            {/* Right Pane (No Hints!) */}
            <div className="flex flex-col justify-between p-6 lg:col-span-5">
              <div>
                <p className="exam-serif text-[15px] font-bold leading-snug text-stone-900">
                  {currentQ.question}
                </p>

                {currentQ.format === 'mcq' && currentQ.choices && (
                  <div className="mt-4 space-y-2">
                    {currentQ.choices.map((c) => {
                      const chosen = mcqChoice === c.key;
                      let cls = 'border-stone-300 bg-white hover:border-stone-500';
                      if (submitted) {
                        if (c.key === currentQ.correctAnswer)
                          cls = 'border-emerald-700 bg-emerald-50';
                        else if (chosen) cls = 'border-rose-600 bg-rose-50';
                      } else if (chosen) {
                        cls = 'border-[#1B365D] bg-[#EFF4FA]';
                      }
                      return (
                        <button
                          key={c.key}
                          type="button"
                          disabled={submitted}
                          onClick={() => setMcqChoice(c.key)}
                          className={`flex w-full items-start gap-3 rounded border p-3 text-left text-sm ${cls}`}
                        >
                          <span
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                              chosen
                                ? 'border-[#1B365D] bg-[#1B365D] text-white'
                                : 'border-stone-400 text-stone-700'
                            }`}
                          >
                            {c.key.length <= 2 ? c.key : chosen ? '•' : ''}
                          </span>
                          <span className="text-[13.5px] text-stone-800">{c.text}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {currentQ.format === 'short_answer' && (
                  <input
                    type="text"
                    disabled={submitted}
                    value={shortInput}
                    onChange={(e) => setShortInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && !submitted && handleSubmit()}
                    placeholder={lang === 'ko' ? '정답을 입력하세요...' : 'Type your answer...'}
                    className="mt-4 w-full rounded border border-stone-400 bg-white px-3.5 py-2.5 font-mono text-sm"
                  />
                )}

                {currentQ.format === 'build_sentence' && currentQ.tokens && (
                  <div className="mt-4 space-y-3">
                    <div className="min-h-[56px] rounded border border-dashed border-stone-400 bg-[#FAF9F6] p-3">
                      <div className="flex flex-wrap gap-1.5">
                        {arrangedTokens.map((t, i) => (
                          <button
                            key={`${t}-${i}`}
                            type="button"
                            disabled={submitted}
                            onClick={() =>
                              setArrangedTokens((prev) => prev.filter((_, k) => k !== i))
                            }
                            className="rounded border border-[#1B365D] bg-[#EFF4FA] px-2.5 py-1 font-serif text-sm font-semibold text-[#1B365D]"
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {currentQ.tokens
                        .filter((t) => !arrangedTokens.includes(t))
                        .map((t) => (
                          <button
                            key={t}
                            type="button"
                            disabled={submitted}
                            onClick={() => setArrangedTokens((prev) => [...prev, t])}
                            className="rounded border border-stone-300 bg-white px-3 py-1.5 font-serif text-sm"
                          >
                            {t}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                <div className="mt-5 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={
                      submitted ||
                      (currentQ.format === 'mcq' && !mcqChoice) ||
                      (currentQ.format === 'short_answer' && !shortInput.trim()) ||
                      (currentQ.format === 'build_sentence' &&
                        arrangedTokens.length !== (currentQ.tokens?.length ?? 0))
                    }
                    onClick={handleSubmit}
                    className="rounded bg-[#1B365D] px-5 py-2 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    {lang === 'ko' ? '답안 제출' : 'Submit Answer'}
                  </button>

                  {submitted && !lastCorrect && (
                    <button
                      type="button"
                      disabled={generatingOpenItem}
                      onClick={() =>
                        void handleGenerateOpenContentQuestion({
                          targetPattern: pick(lang, currentQ.patternLabel),
                          missedTopic: currentQ.title,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded bg-[#6D28D9] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#5B21B6] disabled:opacity-50"
                    >
                      {generatingOpenItem ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {lang === 'ko'
                        ? '✨ 방금 틀린 유형 AI 변형 1문항 더 풀기'
                        : '✨ Practice 1 More AI Variant of Missed Type'}
                    </button>
                  )}

                  {submitted && taskQuestions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        setQIdx((qIdx + 1) % taskQuestions.length);
                        resetQuestionState();
                      }}
                      className="rounded border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800"
                    >
                      {lang === 'ko' ? '다음 문항 →' : 'Next Item →'}
                    </button>
                  )}
                </div>

                {submitted && (
                  <div className="mt-5 space-y-3 border-t border-stone-200 pt-4 text-xs">
                    <div
                      className={`flex items-center gap-2 rounded border px-3 py-2 font-bold ${
                        lastCorrect
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                          : 'border-rose-300 bg-rose-50 text-rose-950'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                      {lastCorrect
                        ? lang === 'ko'
                          ? '정답입니다.'
                          : 'Correct.'
                        : lang === 'ko'
                          ? `오답 (정답: ${currentQ.correctAnswer})`
                          : `Incorrect (Answer: ${currentQ.correctAnswer})`}
                    </div>
                    <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5 leading-relaxed text-stone-800">
                      <div className="font-bold text-stone-900">
                        {pick(lang, currentQ.ruleTitle)}
                      </div>
                      <p className="mt-1">{pick(lang, currentQ.ruleSummary)}</p>
                      <p className="mt-2 border-l-2 border-[#1B365D] pl-2.5 font-serif italic text-stone-700">
                        “{currentQ.evidenceSpan}”
                      </p>
                      <p className="mt-1 text-stone-600">{pick(lang, currentQ.explanation)}</p>
                    </div>
                    {currentQ.pronunciationTip && (
                      <div className="rounded border border-stone-300 bg-white p-3 text-stone-800">
                        <strong>{lang === 'ko' ? '청취·발음 포인트:' : 'Listening Point:'}</strong>{' '}
                        {pick(lang, currentQ.pronunciationTip)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Question Number Strip with Pass/Miss Status */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50 px-5 py-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {taskQuestions.map((sq, i) => {
                const isDone = completedItemSet.has(sq.id);
                const isPassed = passedItemSet.has(sq.id);
                return (
                  <button
                    key={sq.id}
                    type="button"
                    onClick={() => {
                      setQIdx(i);
                      resetQuestionState();
                    }}
                    className={`rounded border px-2.5 py-1 text-xs font-semibold ${
                      i === qIdx
                        ? 'border-[#1B365D] bg-[#1B365D] text-white'
                        : isPassed
                          ? 'border-emerald-400 bg-emerald-50 text-emerald-900'
                          : isDone
                            ? 'border-rose-400 bg-rose-50 text-rose-900'
                            : 'border-stone-300 bg-white text-stone-700'
                    }`}
                  >
                    Q{i + 1}
                  </button>
                );
              })}
            </div>
            <span className="font-mono text-[11px] text-stone-500">
              {lang === 'ko' ? '진행도:' : 'Progress:'}{' '}
              <strong>
                {getTaskProgress(activeTask?.id ?? ALL_SECTION_TASK_ID).pct}%
              </strong>
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
};
