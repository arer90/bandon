import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Lightbulb, Loader2, Sparkles, Trash2, Volume2 } from 'lucide-react';
import type {
  ErrorFlagRecord,
  GatewayConfig,
  GatewayTraceEvent,
  Lang,
  PersonalizationPolicy,
  WritingRubricResult,
} from '../types/bandon';
import {
  runDeterministicWritingChecks,
  runManagedWritingCoach,
} from '../engines/agentsApi';
import { runLiveLocalWritingCoach } from '../engines/localLlm';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import { extractRecurringHabits } from '../engines/recurringHabitExtractor';
import { WritingDiffView } from './WritingDiffView';
import {
  classifyGrammarCategory,
  type GrammarMistakeEntry,
} from '../engines/grammarMistakeLog';
import {
  TEMPLATE_SLOTS,
  type PersonalTemplateItem,
  type TemplateSlotKind,
} from '../engines/personalCoachTools';
import {
  FAMILIAR_GRAMMAR_FRAMES,
  KEYWORD_DOMAINS,
  PART_STRATEGY_TIPS,
  PERSONAL_KEYWORD_CHIPS,
  POWER_WORD_PALETTES,
  type KeywordDomainId,
} from '../data/partTipsAndTemplates';
import { pick, speakEnglish } from '../i18n/translations';
import { RoleBadge } from './RoleBadge';
import { IeltsTask1ChartSvg } from './ExamVisuals';

interface WritingCoachViewProps {
  lang: Lang;
  policy: PersonalizationPolicy;
  gatewayConfig: GatewayConfig;
  selectedModel: 'qwen3:8b' | 'gpt-oss:20b';
  localOnline: boolean;
  personalTemplates: PersonalTemplateItem[];
  onSaveTemplate: (
    skill: 'writing' | 'speaking',
    slot: TemplateSlotKind,
    text: string
  ) => void;
  onDeleteTemplate: (id: string) => void;
  onAddTraces: (traces: GatewayTraceEvent[]) => void;
  onReportFlag: (flag: ErrorFlagRecord) => void;
  onLogGrammarMistake?: (entry: GrammarMistakeEntry) => void;
}

type WritingPromptMode = 'ielts_task1' | 'ielts_task2' | 'toefl_disc' | 'gre_issue';

export const WritingCoachView: React.FC<WritingCoachViewProps> = ({
  lang,
  policy,
  gatewayConfig,
  selectedModel,
  localOnline,
  personalTemplates,
  onSaveTemplate,
  onDeleteTemplate,
  onAddTraces,
  onLogGrammarMistake,
}) => {
  const initialModeForExam = (ex: PersonalizationPolicy['exam']): WritingPromptMode =>
    ex === 'toefl2026' ? 'toefl_disc' : ex === 'gre' ? 'gre_issue' : 'ielts_task1';

  const [promptMode, setPromptMode] = useState<WritingPromptMode>(() =>
    initialModeForExam(policy.exam)
  );
  // 100% BLANK empty editor on start (never pre-filled with a sample essay!)
  const [essay, setEssay] = useState<string>('');
  const [result, setResult] = useState<WritingRubricResult | null>(null);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
  const [running, setRunning] = useState<boolean>(false);
  const [liveStage, setLiveStage] = useState<0 | 1 | 2 | 3>(0);
  const [runInfo, setRunInfo] = useState<string | null>(null);

  React.useEffect(() => {
    if (!running) {
      setLiveStage(0);
      return;
    }
    setLiveStage(1);
    const t1 = window.setTimeout(() => setLiveStage(2), 320);
    const t2 = window.setTimeout(() => setLiveStage(3), 900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [running]);
  const [revisionCount, setRevisionCount] = useState<number>(0);

  // Per-fix slot picker & saved confirmation state
  const [slotByFix, setSlotByFix] = useState<Record<number, TemplateSlotKind>>({});
  const [savedFixIdx, setSavedFixIdx] = useState<number | null>(null);

  // arer90's Personal Keyword + Familiar Grammar + AI Co-Created Template Wizard
  const [kwDomain, setKwDomain] = useState<'ALL' | KeywordDomainId>('env_urban');
  const [selectedKwIds, setSelectedKwIds] = useState<string[]>(['kw_data', 'kw_cost']);
  const [customKeyword, setCustomKeyword] = useState<string>('');
  const [selectedGrammarId, setSelectedGrammarId] = useState<string>(FAMILIAR_GRAMMAR_FRAMES[3].id);
  const [selectedTipId, setSelectedTipId] = useState<string>('tip_wr_1');
  const [buildingTemplate, setBuildingTemplate] = useState<boolean>(false);
  const [generatingPrompt, setGeneratingPrompt] = useState<boolean>(false);
  const [customAiPrompt, setCustomAiPrompt] = useState<{
    title: string;
    prompt: string;
    targetWords: number;
    tipKo: string;
    tipEn: string;
    modelUsed: string;
  } | null>(null);
  const templateSectionRef = React.useRef<HTMLElement | null>(null);
  const [aiTemplatePreview, setAiTemplatePreview] = useState<{
    sentence: string;
    tip: string;
    slot: TemplateSlotKind;
    modelUsed: string;
  } | null>(null);

  const wrTips = useMemo(() => PART_STRATEGY_TIPS.filter((t) => t.part === 'wr'), []);
  const writingTemplates = useMemo(
    () => personalTemplates.filter((t) => t.skill === 'writing'),
    [personalTemplates]
  );

  // Auto-detect recurring keywords & grammar structures from the learner's own drafts & saved templates
  const recurringHabits = useMemo(
    () => extractRecurringHabits([essay, ...writingTemplates.map((t) => t.text)]),
    [essay, writingTemplates]
  );

  const handleGenerateNewWritingPrompt = async () => {
    setGeneratingPrompt(true);
    try {
      const r = await fetch('/api/v1/open-content/generate-prompt', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({ exam: policy.exam, skill: 'writing', model: selectedModel, lang }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          ok: boolean;
          modelUsed: string;
          item?: { title: string; prompt: string; targetWords: number; tipKo: string; tipEn: string };
        };
        if (j.ok && j.item) {
          setCustomAiPrompt({ ...j.item, modelUsed: j.modelUsed });
          setResult(null);
        }
      }
    } catch {
      // keep current prompt
    } finally {
      setGeneratingPrompt(false);
    }
  };

  React.useEffect(() => {
    const targetMode = initialModeForExam(policy.exam);
    setPromptMode(targetMode);
    setEssay('');
    setResult(null);
    setBlockedMsg(null);
    setRunInfo(null);
  }, [policy.exam]);

  const availableModes: [WritingPromptMode, string][] =
    policy.exam === 'ielts'
      ? [
          ['ielts_task1', 'IELTS Task 1 (Chart)'],
          ['ielts_task2', 'IELTS Task 2 (Essay)'],
        ]
      : policy.exam === 'toefl2026'
        ? [['toefl_disc', 'TOEFL 2026 Academic Discussion']]
        : [['gre_issue', 'GRE Analytical Writing (Issue)']];

  const switchPrompt = (mode: WritingPromptMode) => {
    setPromptMode(mode);
    setEssay('');
    setResult(null);
    setBlockedMsg(null);
    setRunInfo(null);
  };

  const examForCheck =
    promptMode === 'toefl_disc'
      ? 'toefl2026'
      : promptMode === 'gre_issue'
        ? 'gre'
        : 'ielts';
  const liveChecks = runDeterministicWritingChecks(essay, examForCheck);
  const minWords =
    promptMode === 'ielts_task1'
      ? 150
      : promptMode === 'ielts_task2'
        ? 250
        : promptMode === 'toefl_disc'
          ? 120
          : 300;

  const handleEvaluate = async () => {
    setBlockedMsg(null);
    setRunInfo(null);
    setRunning(true);

    try {
      const liveRes = await runLiveLocalWritingCoach({
        essay,
        model: selectedModel,
        policy: { ...policy, exam: examForCheck },
        gatewayConfig,
        lang,
      });
      if (liveRes.trace) onAddTraces([liveRes.trace]);
      if (liveRes.blockedReason) {
        setResult(null);
        setBlockedMsg(pick(lang, liveRes.blockedReason));
        return;
      }
      if (liveRes.ok && liveRes.liveLocal && liveRes.data) {
        setResult(liveRes.data);
        setRevisionCount((c) => c + 1);
        if (onLogGrammarMistake && Array.isArray(liveRes.data.topFixes)) {
          liveRes.data.topFixes.slice(0, 2).forEach((fix, idx) => {
            const reasonTxt = pick(lang, fix.reason);
            onLogGrammarMistake({
              id: `wr_err_${Date.now()}_${idx}`,
              exam: policy.exam,
              skill: 'writing',
              category: classifyGrammarCategory(`${reasonTxt} ${fix.original} ${fix.upgraded}`),
              original: fix.original,
              corrected: fix.upgraded,
              reason: reasonTxt,
              createdAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
            });
          });
        }
        setRunInfo(
          lang === 'ko'
            ? `AI 정밀 첨삭 완료 · 문법 실수 노트에 자동 저장됨 (${liveRes.trace?.latencyMs ?? 0}ms)`
            : `AI grading done · mistakes auto-logged (${liveRes.trace?.latencyMs ?? 0}ms)`
        );
        return;
      }

      const fallbackRes = runManagedWritingCoach({
        essay,
        policy: { ...policy, exam: examForCheck },
        gatewayConfig,
      });
      onAddTraces(fallbackRes.traces);
      if (!fallbackRes.ok || !fallbackRes.data) {
        setResult(null);
        setBlockedMsg(
          fallbackRes.blockedReason ? pick(lang, fallbackRes.blockedReason) : 'Blocked'
        );
        return;
      }
      setResult(fallbackRes.data);
      setRevisionCount((c) => c + 1);
      if (onLogGrammarMistake && Array.isArray(fallbackRes.data.topFixes)) {
        fallbackRes.data.topFixes.slice(0, 2).forEach((fix, idx) => {
          const reasonTxt = pick(lang, fix.reason);
          onLogGrammarMistake({
            id: `wr_err_${Date.now()}_${idx}`,
            exam: policy.exam,
            skill: 'writing',
            category: classifyGrammarCategory(`${reasonTxt} ${fix.original} ${fix.upgraded}`),
            original: fix.original,
            corrected: fix.upgraded,
            reason: reasonTxt,
            createdAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
          });
        });
      }
      setRunInfo(
        lang === 'ko'
          ? '로컬 프리뷰 모드'
          : 'Offline preview mode'
      );
    } finally {
      setRunning(false);
    }
  };

  const handleSaveFixToTemplate = (idx: number, upgradedSentence: string) => {
    const slot = slotByFix[idx] ?? (idx === 0 ? 'counter' : 'example');
    onSaveTemplate('writing', slot, upgradedSentence);
    setSavedFixIdx(idx);
    window.setTimeout(() => setSavedFixIdx(null), 1600);
  };

  const handleGeneratePersonalTemplate = async () => {
    setBuildingTemplate(true);
    const chosenKws = PERSONAL_KEYWORD_CHIPS.filter((k) => selectedKwIds.includes(k.id)).map(
      (k) => k.englishSeed
    );
    if (customKeyword.trim()) chosenKws.push(customKeyword.trim());
    const grammar =
      FAMILIAR_GRAMMAR_FRAMES.find((g) => g.id === selectedGrammarId) ??
      FAMILIAR_GRAMMAR_FRAMES[0];
    const tip = wrTips.find((t) => t.id === selectedTipId);

    try {
      const res = await fetch('/api/v1/local-llm/build-template', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          exam: policy.exam,
          skill: 'writing',
          keywords: chosenKws.join(', '),
          grammarPattern: grammar.pattern,
          tipTitle: tip ? pick(lang, tip.title) : '',
          model: selectedModel,
          lang,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          templateSentence?: string;
          usageTip?: string;
          modelUsed?: string;
        };
        if (json.templateSentence) {
          setAiTemplatePreview({
            sentence: json.templateSentence,
            tip: json.usageTip ?? '',
            slot: grammar.slot,
            modelUsed: json.modelUsed ?? selectedModel,
          });
          return;
        }
      }
    } catch {
      // fallback below
    } finally {
      setBuildingTemplate(false);
    }

    const fallbackSentence = grammar.pattern.replace(
      /\[your keyword\]/g,
      chosenKws[0] || 'empirical data'
    );
    setAiTemplatePreview({
      sentence: fallbackSentence,
      tip:
        lang === 'ko'
          ? '선택한 키워드와 익숙한 문법으로 만든 나만의 템플릿입니다. [슬롯에 저장] 후 반복 연습하세요.'
          : 'Personalized frame combining your chosen keywords and familiar grammar.',
      slot: grammar.slot,
      modelUsed: 'rule-fallback',
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Quick Bar: AI New Writing Prompt + Recurring Keyword/Grammar Template Jump */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-300 bg-white px-4 py-2.5 text-xs shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={generatingPrompt}
            onClick={() => void handleGenerateNewWritingPrompt()}
            className="inline-flex items-center gap-1.5 rounded bg-[#6D28D9] px-3 py-1.5 font-bold text-white hover:bg-[#5B21B6] disabled:opacity-50"
          >
            {generatingPrompt ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {generatingPrompt
              ? lang === 'ko'
                ? 'AI 새 주제 생성 중...'
                : 'Generating Prompt...'
              : lang === 'ko'
                ? '✨ AI 새 Writing 문제 생성'
                : '✨ Generate AI Writing Prompt'}
          </button>
          <button
            type="button"
            onClick={() => templateSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
            className="inline-flex items-center gap-1.5 rounded border border-[#1B365D]/35 bg-[#EFF4FA] px-3 py-1.5 font-bold text-[#1B365D] hover:bg-[#dfe9f7]"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            {lang === 'ko'
              ? `내 반복 키워드·문법 템플릿 (${writingTemplates.length}개 저장됨)`
              : `Recurring Keyword/Grammar Templates (${writingTemplates.length})`}
          </button>
        </div>

        {recurringHabits.topKeywords.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 text-[11px] text-stone-600">
            <span className="font-bold text-stone-800">
              {lang === 'ko' ? '내 자주 쓰는 어휘:' : 'Your recurring words:'}
            </span>
            {recurringHabits.topKeywords.slice(0, 4).map((k) => (
              <button
                key={k.word}
                type="button"
                onClick={() => {
                  setCustomKeyword(k.word);
                  templateSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="rounded border border-purple-200 bg-purple-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-purple-900 hover:bg-purple-100"
              >
                {k.word} ({k.count})
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 1. Official CBT Split-Screen Writing Exam Frame (Starts 100% BLANK!) */}
      <div className="overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1B365D] px-5 py-2.5 text-white">
          <div className="flex flex-wrap items-center gap-2">
            {availableModes.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => switchPrompt(id)}
                className={`rounded px-2.5 py-1 text-xs font-semibold transition ${
                  promptMode === id
                    ? 'bg-white text-[#1B365D]'
                    : 'text-white/80 hover:bg-white/10'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 font-mono text-xs">
            <span>
              Words: <strong>{liveChecks.wordCount}</strong> / {minWords}
            </span>
            <span className="rounded bg-white/15 px-2 py-0.5 text-[11px]">
              Draft #{revisionCount + 1} · {selectedModel} ({localOnline ? 'Local ON' : 'Preview'})
            </span>
          </div>
        </div>

        <div className="grid divide-y divide-stone-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* Left Pane: Official Exam Prompt & Visual Figure */}
          <div className="space-y-4 bg-[#FAF9F6] p-6 lg:col-span-6">
            {customAiPrompt ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-300 pb-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-[#6D28D9]">
                    ✨ AI GENERATED PROMPT · {policy.exam.toUpperCase()} ({customAiPrompt.modelUsed})
                  </div>
                  <button
                    type="button"
                    onClick={() => setCustomAiPrompt(null)}
                    className="text-[11px] font-semibold text-stone-500 underline hover:text-stone-900"
                  >
                    {lang === 'ko' ? '기본 문제로 돌아가기' : 'Back to Default Prompt'}
                  </button>
                </div>
                <h3 className="font-serif text-base font-bold text-stone-900">
                  {customAiPrompt.title}
                </h3>
                <p className="exam-serif text-[14.5px] leading-relaxed text-stone-900">
                  {customAiPrompt.prompt}
                </p>
                <div className="rounded border border-purple-200 bg-purple-50/70 px-3 py-2 text-xs text-stone-800">
                  <strong>{lang === 'ko' ? '공략 팁:' : 'Tip:'}</strong>{' '}
                  {lang === 'ko' ? customAiPrompt.tipKo : customAiPrompt.tipEn} (Target:{' '}
                  {customAiPrompt.targetWords}+ words)
                </div>
              </div>
            ) : promptMode === 'ielts_task1' && (
              <>
                <div className="border-b border-stone-300 pb-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                    IELTS Academic Writing · Task 1 (20 Minutes)
                  </div>
                  <p className="mt-1.5 exam-serif text-[14.5px] leading-relaxed text-stone-900">
                    The chart below shows municipal renewable electricity capacity (MW)
                    and grid carbon intensity (g/kWh) from 2015 to 2025. Summarise the
                    information by selecting and reporting the main features, and make
                    comparisons where relevant.
                  </p>
                  <p className="mt-1.5 text-xs font-semibold text-stone-600">
                    Write at least 150 words.
                  </p>
                </div>
                <IeltsTask1ChartSvg />
              </>
            )}

            {promptMode === 'ielts_task2' && (
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                  IELTS Academic Writing · Task 2 (40 Minutes)
                </div>
                <div className="rounded border border-stone-300 bg-white p-5 exam-serif text-[15px] leading-7 text-stone-900">
                  Some people argue that municipal governments should prioritize public
                  funding for renewable energy grids rather than expanding urban highways.
                  To what extent do you agree or disagree?
                  <p className="mt-3 font-sans text-xs text-stone-600">
                    Give reasons for your answer and include any relevant examples from your
                    own knowledge or experience. Write at least 250 words.
                  </p>
                </div>
              </div>
            )}

            {promptMode === 'toefl_disc' && (
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                  TOEFL iBT (2026) · Writing for an Academic Discussion (10 Minutes)
                </div>
                <div className="rounded border border-stone-300 bg-white p-4 exam-serif text-sm leading-relaxed text-stone-800">
                  <div className="mb-1 font-sans text-xs font-bold text-[#1B365D]">
                    Professor Reyes
                  </div>
                  Universities are increasingly offering recorded asynchronous lectures
                  alongside live seminars. Do you think hybrid formats improve graduate-level
                  learning, or do they weaken classroom engagement?
                </div>
                <div className="rounded border border-stone-200 bg-white p-3.5 text-xs leading-relaxed text-stone-700">
                  <strong className="text-stone-900">Maya:</strong> Recorded lectures allow
                  students to pause and verify dense quantitative derivations at their own
                  pace, which makes seminar discussions far more productive.
                </div>
              </div>
            )}

            {promptMode === 'gre_issue' && (
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                  GRE General Test · Analyze an Issue (30 Minutes)
                </div>
                <div className="rounded border border-stone-300 bg-white p-5 exam-serif text-[15px] leading-7 text-stone-900">
                  “Universities should require every student to take a variety of courses
                  outside the student’s field of study.”
                  <p className="mt-3 font-sans text-xs text-stone-600">
                    Write a response in which you discuss the extent to which you agree or
                    disagree with the claim. Consider the strongest counterarguments.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-3 gap-2 rounded border border-stone-200 bg-white p-3 text-xs">
              <div>
                <span className="block text-[10px] uppercase text-stone-500">
                  {lang === 'ko' ? '단어 수' : 'Word Count'}
                </span>
                <strong
                  className={
                    liveChecks.wordCount >= minWords ? 'text-emerald-800' : 'text-stone-900'
                  }
                >
                  {liveChecks.wordCount} / {minWords}
                </strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-stone-500">
                  {lang === 'ko' ? '문단 구성' : 'Paragraphs'}
                </span>
                <strong className="text-stone-900">{liveChecks.paragraphCount}</strong>
              </div>
              <div>
                <span className="block text-[10px] uppercase text-stone-500">
                  {lang === 'ko' ? '양보·반론 표현' : 'Concession'}
                </span>
                <strong
                  className={
                    liveChecks.hasCounterargument ? 'text-emerald-800' : 'text-amber-800'
                  }
                >
                  {liveChecks.hasCounterargument
                    ? lang === 'ko'
                      ? '포함됨'
                      : 'Present'
                    : lang === 'ko'
                      ? '미포함'
                      : 'Missing'}
                </strong>
              </div>
            </div>
          </div>

          {/* Right Pane: Clean 100% BLANK CBT Essay Editor */}
          <div className="flex flex-col p-6 lg:col-span-6">
            <div className="mb-2 flex items-center justify-between text-xs text-stone-500">
              <span className="font-semibold text-stone-700">
                {lang === 'ko' ? '답안 작성란 (빈 에디터 · 직접 작성)' : 'Your Response (Blank Exam Editor)'}
              </span>
              <span>
                {policy.feedbackDepth === 'top2'
                  ? lang === 'ko'
                    ? '핵심 2건 교정'
                    : 'Top-2 Fixes'
                  : lang === 'ko'
                    ? '전체 교정'
                    : 'Full Review'}
              </span>
            </div>

            <textarea
              rows={14}
              value={essay}
              onChange={(e) => setEssay(e.target.value)}
              placeholder={
                lang === 'ko'
                  ? '실제 시험과 동일하게 빈 답안에서 직접 작성하세요. 막히면 아래 [실전 비법 + 내 키워드·문법 템플릿 빌더]에서 나만의 뼈대 문장을 만들어 삽입할 수 있습니다.'
                  : 'Write your essay directly from scratch. Need structure? Use the Strategy Tips & Personal Keyword Template Builder below.'
              }
              className="flex-1 resize-y rounded border border-stone-300 bg-white p-4 exam-serif text-[15px] leading-7 text-stone-900 focus:border-[#1B365D] focus:outline-none"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setEssay('')}
                className="text-xs font-medium text-stone-500 hover:text-stone-800"
              >
                {lang === 'ko' ? '지우기' : 'Clear'}
              </button>
              <button
                type="button"
                disabled={running || essay.trim().length < 20}
                onClick={() => void handleEvaluate()}
                className="inline-flex items-center gap-2 rounded bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-40"
              >
                {running && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {running
                  ? lang === 'ko'
                    ? `${selectedModel} 채점 중...`
                    : `Evaluating (${selectedModel})...`
                  : lang === 'ko'
                    ? `루브릭 첨삭 받기 (${selectedModel})`
                    : `Get Rubric Review (${selectedModel})`}
              </button>
            </div>

            {running && (
              <div className="mt-3 rounded border border-purple-200 bg-purple-50/70 p-3 text-[11px] text-stone-800">
                <div className="mb-1.5 font-bold text-[#6D28D9]">
                  {lang === 'ko'
                    ? 'BandOn AI 채점 파이프라인 진행 중'
                    : 'BandOn AI Grading Pipeline Running'}
                </div>
                <div className="grid gap-1 sm:grid-cols-3">
                  {(
                    [
                      [1, lang === 'ko' ? '① 개인정보 마스킹 · 보안 검사' : '1. DLP Masking & Guard'],
                      [2, lang === 'ko' ? '② 공식 4대 루브릭 분석' : '2. Official 4-Rubric Scoring'],
                      [3, lang === 'ko' ? '③ +0.5 밴드 문장·어휘 업그레이드' : '3. +0.5 Band Upgrade'],
                    ] as const
                  ).map(([stepNum, label]) => (
                    <div
                      key={stepNum}
                      className={`rounded border px-2 py-1 font-semibold transition ${
                        liveStage >= stepNum
                          ? 'border-purple-300 bg-white text-[#6D28D9]'
                          : 'border-stone-200 bg-stone-50 text-stone-400'
                      }`}
                    >
                      {label}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {blockedMsg && (
              <div className="mt-3 rounded border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-900">
                {blockedMsg}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Rubric Feedback Sheet */}
      {result && (
        <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="font-serif text-lg font-bold text-stone-900">
                {lang === 'ko' ? '루브릭 평가 및 표현 개선 제안' : 'Rubric Assessment & Revision Notes'}
              </h3>
              <RoleBadge role="ai" lang={lang} />
            </div>
            <div className="flex items-center gap-3 text-xs">
              {runInfo && <span className="text-stone-500">{runInfo}</span>}
              <span className="rounded bg-[#1B365D] px-2.5 py-1 font-mono font-bold text-white">
                Est. Band {result.jevBandScore.toFixed(1)}
              </span>
            </div>
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {result.rubricBreakdown.map((r, i) => (
              <div
                key={i}
                className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs"
              >
                <div className="flex items-center justify-between border-b border-stone-200 pb-1.5">
                  <span className="font-bold text-stone-900">{pick(lang, r.criterion)}</span>
                  <span className="font-mono font-bold text-[#1B365D]">{r.band}</span>
                </div>
                <p className="mt-2 leading-relaxed text-stone-700">{pick(lang, r.note)}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            {result.topFixes.map((fix, idx) => {
              const chosenSlot = slotByFix[idx] ?? (idx === 0 ? 'counter' : 'example');
              return (
                <div
                  key={idx}
                  className="rounded border border-stone-200 bg-white p-4 text-sm"
                >
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    {lang === 'ko' ? '인라인 문장 교정 (빨강 삭제 → 초록 업그레이드)' : 'Inline Sentence Diff (Removed -> Upgraded)'}
                  </div>
                  <WritingDiffView original={fix.original} upgraded={fix.upgraded} />
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="flex-1 text-xs text-stone-600">{pick(lang, fix.reason)}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select
                        value={chosenSlot}
                        onChange={(e) =>
                          setSlotByFix((prev) => ({
                            ...prev,
                            [idx]: e.target.value as TemplateSlotKind,
                          }))
                        }
                        className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px]"
                      >
                        {TEMPLATE_SLOTS.map((s) => (
                          <option key={s.id} value={s.id}>
                            {lang === 'ko' ? s.labelKo : s.labelEn}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSaveFixToTemplate(idx, fix.upgraded)}
                        className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#142947]"
                      >
                        <BookmarkPlus className="h-3.5 w-3.5" />
                        {savedFixIdx === idx
                          ? lang === 'ko'
                            ? '저장됨!'
                            : 'Saved!'
                          : lang === 'ko'
                            ? '내 템플릿 저장'
                            : 'Save Slot'}
                      </button>
                      <button
                        type="button"
                        onClick={() => speakEnglish(fix.upgraded, policy.playbackSpeed)}
                        className="rounded border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                        title="Listen"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. arer90's Core Differentiator: Writing 비법 4선 + 내 키워드·문법 기반 AI 개인 템플릿 공동 제작 */}
      <section
        ref={templateSectionRef}
        className="rounded-md border border-stone-300 bg-white p-5 shadow-sm"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
              <Lightbulb className="h-3.5 w-3.5" />
              {lang === 'ko'
                ? 'Writing 독학 실전 비법 4선 + AI 맞춤 개인 템플릿 공동 제작'
                : '4 Writing Strategy Tips + AI Personal Keyword Template Co-Creator'}
            </div>
            <p className="mt-0.5 text-xs text-stone-600">
              {lang === 'ko'
                ? '사전에 준비된 핵심 비법과 내가 익숙한 키워드·문법을 고르면 AI가 나만의 템플릿 문장을 함께 만들어 아래 슬롯에 축적해 줍니다.'
                : 'Pick a proven tip, your favorite keywords, and familiar grammar—AI co-creates a reusable personal template for you.'}
            </p>
          </div>
          <RoleBadge role="ai" lang={lang} />
        </div>

        {/* 4 Pre-Built Writing Strategy Tips */}
        <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-4">
          {wrTips.map((tip) => {
            const active = selectedTipId === tip.id;
            return (
              <button
                key={tip.id}
                type="button"
                onClick={() => setSelectedTipId(tip.id)}
                className={`rounded border p-3 text-left text-xs transition ${
                  active
                    ? 'border-[#6D28D9] bg-purple-50/60 ring-1 ring-[#6D28D9]/30'
                    : 'border-stone-200 bg-[#FAF9F6] hover:border-stone-400'
                }`}
              >
                <div className="font-mono text-[10px] font-bold text-[#6D28D9]">{tip.badge}</div>
                <div className="mt-1 font-bold text-stone-900">{pick(lang, tip.title)}</div>
                <div className="mt-1 rounded bg-white px-2 py-1 font-mono text-[10px] text-stone-700">
                  {tip.formula}
                </div>
                <p className="mt-1.5 leading-snug text-stone-600">{pick(lang, tip.summary)}</p>
              </button>
            );
          })}
        </div>

        {/* Interactive 6-Domain Keyword+Collocation Pack + 12 Grammar Frames + 20 Power Words → AI Co-Creator */}
        <div className="mt-4 space-y-4 rounded border border-purple-200 bg-purple-50/30 p-4 text-xs">
          {/* 1. 6 Topic Domain Tabs + 18 Rich Keyword & Collocation Cards */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-stone-900">
                1. {lang === 'ko'
                  ? `주제별 핵심 키워드 · 필수 연어(Collocation) 선택 (${PERSONAL_KEYWORD_CHIPS.length}종)`
                  : `Select Topic Keywords & Collocations (${PERSONAL_KEYWORD_CHIPS.length} packs)`}
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setKwDomain('ALL')}
                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                    kwDomain === 'ALL'
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : 'border-stone-300 bg-white text-stone-700'
                  }`}
                >
                  {lang === 'ko' ? '전체 18종' : 'All 18'}
                </button>
                {KEYWORD_DOMAINS.map((dom) => (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => setKwDomain(dom.id)}
                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                      kwDomain === dom.id
                        ? 'border-[#1B365D] bg-[#1B365D] text-white'
                        : 'border-stone-300 bg-white text-stone-700'
                    }`}
                  >
                    {lang === 'ko' ? dom.labelKo : dom.labelEn}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {PERSONAL_KEYWORD_CHIPS.filter(
                (kw) => kwDomain === 'ALL' || kw.domain === kwDomain
              ).map((kw) => {
                const chosen = selectedKwIds.includes(kw.id);
                return (
                  <button
                    key={kw.id}
                    type="button"
                    onClick={() =>
                      setSelectedKwIds((prev) =>
                        prev.includes(kw.id) ? prev.filter((x) => x !== kw.id) : [...prev, kw.id]
                      )
                    }
                    className={`rounded border p-2.5 text-left transition ${
                      chosen
                        ? 'border-[#1B365D] bg-[#EFF4FA] ring-1 ring-[#1B365D]'
                        : 'border-stone-300 bg-white hover:border-stone-500'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <strong className="text-stone-900">
                        {lang === 'ko' ? kw.labelKo : kw.labelEn}
                      </strong>
                      {chosen && (
                        <span className="rounded bg-[#1B365D] px-1.5 py-0.5 text-[9px] font-bold text-white">
                          선택
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {kw.collocations.map((col) => (
                        <span
                          key={col}
                          className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-700"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={customKeyword}
              onChange={(e) => setCustomKeyword(e.target.value)}
              placeholder={
                lang === 'ko'
                  ? '직접 추가할 나만의 전공·경험 영어 키워드 (예: clinical trials, semiconductor yield, urban transit)...'
                  : 'Add custom English keywords/collocations from your own background...'
              }
              className="w-full rounded border border-stone-300 bg-white px-3 py-2"
            />
          </div>

          {/* 2. High-Scoring Academic Power Word Palette (20 words — Click to add to keyword or essay!) */}
          <div className="space-y-2 border-t border-purple-200/70 pt-3">
            <div className="font-bold text-stone-900">
              2. {lang === 'ko'
                ? '고득점 학술 어휘 · 전환 표현 팔레트 (클릭 시 키워드 추가 / 우측 +버튼으로 에디터 바로 삽입)'
                : 'Academic Power-Word & Transition Palette (Click to Add)'}
            </div>
            <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-4">
              {POWER_WORD_PALETTES.map((grp) => (
                <div key={grp.id} className="rounded border border-stone-200 bg-white p-2.5">
                  <div className="mb-1.5 font-bold text-[#1B365D]">
                    {lang === 'ko' ? grp.titleKo : grp.titleEn}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {grp.words.map((w) => (
                      <button
                        key={w.word}
                        type="button"
                        onClick={() =>
                          setCustomKeyword((prev) =>
                            prev.trim() ? `${prev.trim()}, ${w.word}` : w.word
                          )
                        }
                        title={`${w.word} (${w.glossKo})`}
                        className="rounded border border-stone-200 bg-[#FAF9F6] px-2 py-0.5 text-[11px] hover:border-[#6D28D9] hover:bg-purple-50"
                      >
                        <strong className="font-serif text-stone-900">{w.word}</strong>{' '}
                        <span className="text-[10px] text-stone-500">{w.glossKo}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 3. 12 Familiar Grammar Frames + Generate Button */}
          <div className="grid gap-3 border-t border-purple-200/70 pt-3 lg:grid-cols-12">
            <div className="space-y-1.5 lg:col-span-8">
              <div className="font-bold text-stone-900">
                3. {lang === 'ko'
                  ? `익숙한 문법·논증 뼈대 선택 (${FAMILIAR_GRAMMAR_FRAMES.length}종 · 도입/반론/근거/결론)`
                  : `Select Grammar & Discourse Frame (${FAMILIAR_GRAMMAR_FRAMES.length} patterns)`}
              </div>
              <select
                value={selectedGrammarId}
                onChange={(e) => setSelectedGrammarId(e.target.value)}
                className="w-full rounded border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-900"
              >
                {FAMILIAR_GRAMMAR_FRAMES.map((g) => (
                  <option key={g.id} value={g.id}>
                    {lang === 'ko' ? g.labelKo : g.labelEn}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end lg:col-span-4">
              <button
                type="button"
                disabled={buildingTemplate}
                onClick={() => void handleGeneratePersonalTemplate()}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#6D28D9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-50"
              >
                {buildingTemplate ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {buildingTemplate
                  ? `${selectedModel} 템플릿 조합 중...`
                  : lang === 'ko'
                    ? `AI와 함께 나만의 템플릿 생성 (${selectedModel})`
                    : `Co-Create Template (${selectedModel})`}
              </button>
            </div>
          </div>

          {aiTemplatePreview && (
            <div className="mt-3 rounded border border-purple-300 bg-white p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#6D28D9]">
                  {lang === 'ko'
                    ? `AI 맞춤 생성 템플릿 (${aiTemplatePreview.modelUsed})`
                    : `AI Co-Created Frame (${aiTemplatePreview.modelUsed})`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onSaveTemplate('writing', aiTemplatePreview.slot, aiTemplatePreview.sentence);
                    }}
                    className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2.5 py-1 text-[11px] font-semibold text-white"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" />
                    {lang === 'ko' ? '내 템플릿 슬롯에 저장' : 'Save to My Slots'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEssay((prev) =>
                        prev.trim()
                          ? `${prev.trim()}\n\n${aiTemplatePreview.sentence}`
                          : aiTemplatePreview.sentence
                      )
                    }
                    className="rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800"
                  >
                    {lang === 'ko' ? '+ 답안에 바로 넣기' : '+ Insert Now'}
                  </button>
                </div>
              </div>
              <p className="mt-2 exam-serif text-sm font-medium text-stone-900">
                “{aiTemplatePreview.sentence}”
              </p>
              {aiTemplatePreview.tip && (
                <p className="mt-1 text-[11px] text-stone-600">{aiTemplatePreview.tip}</p>
              )}
            </div>
          )}
        </div>

        {/* 4. Accumulated Personal Writing Template Slots */}
        <div className="mt-5 border-t border-stone-200 pt-4">
          <div className="mb-2.5 text-xs font-bold text-stone-900">
            {lang === 'ko'
              ? `내 누적 Writing 개인 템플릿 (${writingTemplates.length}개 저장됨)`
              : `My Saved Writing Template Slots (${writingTemplates.length})`}
          </div>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            {TEMPLATE_SLOTS.map((slot) => {
              const items = writingTemplates.filter((t) => t.slot === slot.id);
              return (
                <div
                  key={slot.id}
                  className="rounded border border-stone-200 bg-[#FAF9F6] p-3 text-xs"
                >
                  <div className="mb-2 flex items-center justify-between border-b border-stone-200 pb-1.5">
                    <strong className="text-[#1B365D]">
                      {lang === 'ko' ? slot.labelKo : slot.labelEn}
                    </strong>
                    <span className="font-mono text-[10px] text-stone-500">{items.length}</span>
                  </div>
                  {items.length === 0 ? (
                    <p className="py-3 text-[11px] text-stone-400">
                      {lang === 'ko'
                        ? '위 AI 생성기나 첨삭 결과에서 [저장]을 눌러 쌓아보세요.'
                        : 'Save co-created or upgraded frames here.'}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {items.map((it) => (
                        <div key={it.id} className="rounded border border-stone-200 bg-white p-2">
                          <p className="exam-serif text-[12px] leading-snug text-stone-800">
                            {it.text}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() =>
                                setEssay((prev) =>
                                  prev.trim() ? `${prev.trim()}\n\n${it.text}` : it.text
                                )
                              }
                              className="text-[11px] font-semibold text-[#1B365D] hover:underline"
                            >
                              {lang === 'ko' ? '+ 에디터에 삽입' : '+ Insert'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteTemplate(it.id)}
                              className="text-stone-400 hover:text-rose-700"
                              title="Delete"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};
