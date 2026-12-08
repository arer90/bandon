import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import type {
  ExamTrack,
  Lang,
  PersonalizationPolicy,
} from '../types/bandon';
import { EXAM_META } from '../data/bandonData';
import {
  EXAM_SECTIONS,
  type AttemptRecord,
  type ExamSection,
} from '../data/examBank';
import { evaluatePartRubrics } from '../data/rubricEvaluation';
import { pick } from '../i18n/translations';
import { RoleBadge } from './RoleBadge';

interface AiWeaknessDiagnosis {
  summary: string;
  topWeakPatterns: { pattern: string; rootCause: string; actionRule: string }[];
  nextStudyOrder: string;
}

interface DashboardViewProps {
  lang: Lang;
  exam: ExamTrack;
  policy: PersonalizationPolicy;
  focusSections: ExamSection[];
  attempts: AttemptRecord[];
  selectedModel: 'qwen3:8b' | 'gpt-oss:20b';
  onUpdatePolicy: (patch: Partial<PersonalizationPolicy>) => void;
  onUpdateFocusSections: (next: ExamSection[]) => void;
  onStartDiagnostic: () => void;
  onChangeExamScreen: () => void;
  onJumpPractice: (section?: ExamSection) => void;
  onJumpMock: () => void;
  onJumpPrescription: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  lang,
  exam,
  policy,
  focusSections,
  attempts,
  selectedModel,
  onUpdatePolicy,
  onUpdateFocusSections,
  onStartDiagnostic,
  onChangeExamScreen,
  onJumpPractice,
  onJumpMock,
  onJumpPrescription,
}) => {
  const sections = EXAM_SECTIONS[exam];
  const rubricByPart = useMemo(() => evaluatePartRubrics(exam, attempts), [exam, attempts]);

  const [selectedDomain, setSelectedDomain] = useState<ExamSection>(sections[0].id);
  const [showSettings, setShowSettings] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [copilotAccepted, setCopilotAccepted] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiDiagnosis, setAiDiagnosis] = useState<AiWeaknessDiagnosis | null>(null);
  const [aiModelNote, setAiModelNote] = useState<string | null>(null);

  React.useEffect(() => {
    setSelectedDomain(sections[0].id);
    setAiDiagnosis(null);
  }, [exam]);

  const examAttempts = attempts.filter((a) => a.exam === exam);
  const totalCount = examAttempts.length;
  const correctCount = examAttempts.filter((a) => a.correct).length;
  const missCount = totalCount - correctCount;
  const overtimeCount = examAttempts.filter((a) => a.elapsedSec > a.paceLimitSec).length;
  const accuracyPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : null;

  // Build All-Skills Visual Domain Matrix (RC / LC / WR / SP or VR / QR / WR)
  const domainMatrix = useMemo(() => {
    return sections.map((sec) => {
      const criteria = rubricByPart[sec.id] ?? [];
      const scored = criteria.filter((c) => c.scorePct !== null);
      const avgRubricPct =
        scored.length > 0
          ? Math.round(scored.reduce((acc, c) => acc + (c.scorePct ?? 0), 0) / scored.length)
          : null;
      const secAttempts = examAttempts.filter((a) => a.section === sec.id);
      const secMisses = secAttempts.filter((a) => !a.correct).length;
      const secSlow = secAttempts.filter((a) => a.elapsedSec > a.paceLimitSec).length;
      return {
        ...sec,
        total: secAttempts.length,
        misses: secMisses,
        slow: secSlow,
        acc: avgRubricPct,
        criteria,
      };
    });
  }, [sections, examAttempts, rubricByPart]);

  const activeDomainStats =
    domainMatrix.find((d) => d.id === selectedDomain) ?? domainMatrix[0];

  const toggleFocusLock = (secId: ExamSection) => {
    if (focusSections.includes(secId)) {
      onUpdateFocusSections(focusSections.filter((s) => s !== secId));
    } else {
      const next = [...focusSections, secId];
      onUpdateFocusSections(next.length === sections.length ? [] : next);
    }
  };

  const runAiWeaknessDiagnosis = async () => {
    setAnalyzing(true);
    setAiModelNote(null);

    const payloadAttempts =
      examAttempts.length > 0
        ? examAttempts.map((a) => ({
            section: a.section,
            patternTag: a.patternTag,
            correct: a.correct,
            elapsedSec: a.elapsedSec,
            paceLimitSec: a.paceLimitSec,
          }))
        : [
            {
              section: sections[0].id,
              patternTag: `${exam}_baseline_untested`,
              correct: false,
              elapsedSec: 0,
              paceLimitSec: 60,
            },
          ];

    try {
      const res = await fetch('/api/v1/local-llm/weakness-analysis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam,
          model: selectedModel,
          attempts: payloadAttempts,
          lang,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          ok: boolean;
          modelUsed: string;
          latencyMs: number;
          diagnosis?: AiWeaknessDiagnosis;
        };
        if (json.ok && json.diagnosis) {
          setAiDiagnosis(json.diagnosis);
          setAiModelNote(
            lang === 'ko'
              ? `로컬 ${json.modelUsed} 누적 데이터 심층 분석 완료 (${json.latencyMs}ms)`
              : `Analyzed locally via ${json.modelUsed} (${json.latencyMs}ms)`
          );
          return;
        }
      }
    } catch {
      // fallback below
    } finally {
      setAnalyzing(false);
    }

    const weakestDomain = [...domainMatrix].sort((a, b) => b.misses - a.misses)[0];
    setAiDiagnosis({
      summary:
        totalCount > 0
          ? lang === 'ko'
            ? `누적 ${totalCount}문항 분석 결과, ${pick(lang, weakestDomain.label)} 영역에서 오답 ${weakestDomain.misses}회·시간초과 ${weakestDomain.slow}회가 가장 많이 발생했습니다.`
            : `Across ${totalCount} attempts, ${pick(lang, weakestDomain.label)} shows the highest error density (${weakestDomain.misses} misses, ${weakestDomain.slow} overtime).`
          : lang === 'ko'
            ? '아직 누적된 풀이 기록이 없습니다. 먼저 15분 실력 진단을 치르면 영역별 세부 유형의 취약 원인을 정밀 분석해 드립니다.'
            : 'No logged history yet. Complete the 15-minute diagnostic first to populate your weakness profile.',
      topWeakPatterns: activeDomainStats.criteria
        .filter((c) => c.status === 'weak' || c.status === 'developing')
        .slice(0, 2)
        .map((c) => ({
          pattern: pick(lang, c.name),
          rootCause: pick(lang, c.description),
          actionRule:
            lang === 'ko'
              ? '취약점 처방 탭의 전용 20초 교정 클리닉으로 즉시 보완'
              : 'Fix with the targeted 20s clinic drill in Prescriptions',
        })),
      nextStudyOrder:
        lang === 'ko'
          ? `1) ${activeDomainStats.shortCode} 취약 세부 유형 집중 잠금 → 2) 취약점 처방 규칙 확인 → 3) 모의고사 10세트 검증`
          : `1) Lock ${activeDomainStats.shortCode} focus area → 2) Review rule in Prescriptions → 3) Verify in Mock Sets`,
    });
    setAiModelNote(
      lang === 'ko'
        ? '규칙 기반 즉시 요약 (로컬 AI 실행 시 심층 진단 자동 전환)'
        : 'Rule-based summary'
    );
  };

  return (
    <div className="space-y-5">
      {/* 0. arer90 + matthew_sl: 🔵 내 설정(파랑) vs 🟣 AI 추천(보라) — 3가지 제어 모드 + "From BandOn" 데일리 브리핑 배너 */}
      {(() => {
        const weakest = [...domainMatrix].sort(
          (a, b) => b.misses * 3 + b.slow - (a.misses * 3 + a.slow)
        )[0];
        const weakestName = pick(lang, weakest.label);
        const mode = policy.autonomyMode;
        return (
          <section className="space-y-3">
            {!bannerDismissed && (
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-5 py-3.5 text-xs shadow-sm ${
                  mode === 'manual'
                    ? 'border-[#1B365D]/35 bg-[#EFF4FA]'
                    : 'border-purple-300 bg-purple-50/70'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold text-white ${
                        mode === 'manual' ? 'bg-[#1B365D]' : 'bg-[#6D28D9]'
                      }`}
                    >
                      {mode === 'manual' ? '🔵 USER LOCKED' : '🟣 From BandOn'}
                    </span>
                    <strong className="text-stone-900">
                      {mode === 'autopilot'
                        ? lang === 'ko'
                          ? `From BandOn: 최근 결과를 기반으로 오늘은 ${weakestName} 비중을 10% 늘렸어요 (현재 취약 비중 ${policy.weaknessRatio}%).`
                          : `From BandOn: Based on recent results, today's ${weakestName} weight was increased by 10% (${policy.weaknessRatio}%).`
                        : mode === 'copilot'
                          ? copilotAccepted
                            ? lang === 'ko'
                              ? `From BandOn: 수락 완료! 오늘 ${weakestName} 비중을 ${policy.weaknessRatio}%로 적용했습니다.`
                              : `From BandOn: Applied ${policy.weaknessRatio}% focus to ${weakestName}.`
                            : lang === 'ko'
                              ? `From BandOn 제안: 어제 기록을 보니 내일은 ${weakestName} 비중을 10% 늘릴까요?`
                              : `From BandOn Proposal: Increase ${weakestName} weight by 10% for your next session?`
                          : lang === 'ko'
                            ? `직접 설정 모드: AI는 피드백만 제공하고, 취약 비중(${policy.weaknessRatio}%)과 학습 일정은 내가 직접 고정합니다.`
                            : `Manual Mode: AI provides feedback only; your ratio (${policy.weaknessRatio}%) stays locked by you.`}
                    </strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {mode === 'copilot' && !copilotAccepted && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdatePolicy({
                          weaknessRatio: Math.min(90, policy.weaknessRatio + 10),
                        });
                        setCopilotAccepted(true);
                      }}
                      className="rounded bg-[#6D28D9] px-3 py-1.5 font-semibold text-white hover:bg-[#5B21B6]"
                    >
                      {lang === 'ko' ? '1클릭 수락 (+10%)' : 'Accept (+10%)'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowSettings(true)}
                    className="rounded border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800 hover:bg-stone-50"
                  >
                    {lang === 'ko' ? '직접 비중 조정' : 'Adjust Manually'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBannerDismissed(true)}
                    className="text-stone-500 hover:text-stone-800"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {/* 3-Mode Selector Strip: Auto / Co-Pilot / Manual */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-stone-300 bg-white px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-stone-700">
                  {lang === 'ko' ? '🔵 내 설정 vs 🟣 AI 제어 방식:' : 'Control Mode:'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['autopilot', '🟣 자동 맞춤 모드', 'Auto-Adapt'],
                    ['copilot', '🟣 제안 후 승인 모드', 'Co-Pilot'],
                    ['manual', '🔵 직접 설정 모드', 'Manual Lock'],
                  ] as const
                ).map(([id, koLabel, enLabel]) => {
                  const active = policy.autonomyMode === id;
                  const activeClass =
                    id === 'manual'
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : 'border-[#6D28D9] bg-[#6D28D9] text-white';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onUpdatePolicy({ autonomyMode: id });
                        setBannerDismissed(false);
                        setCopilotAccepted(false);
                      }}
                      className={`rounded border px-3 py-1 font-semibold transition ${
                        active
                          ? activeClass
                          : 'border-stone-300 bg-[#FAF9F6] text-stone-700 hover:border-stone-500'
                      }`}
                    >
                      {lang === 'ko' ? koLabel : enLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </section>
        );
      })()}

      {/* 1. Personal Board Header + Pass/Checkout + 15-Min Diagnostic + Focus Lock */}
      <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold uppercase tracking-widest text-stone-500">
                {EXAM_META[exam].name}
              </span>
              <span className="rounded border border-amber-400/70 bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-900">
                {lang === 'ko' ? 'BandOn Demo · 공개 체험판' : 'BandOn Demo · Pilot Preview'}
              </span>
              <button
                type="button"
                onClick={onChangeExamScreen}
                className="text-[#1B365D] underline"
              >
                {lang === 'ko' ? '시험 변경' : 'Change Exam'}
              </button>
            </div>
            <h1 className="mt-1.5 font-serif text-2xl font-bold text-stone-900">
              {lang === 'ko' ? '내 학습 개인 보드' : 'Personal Study Board'}
            </h1>
            <p className="mt-1 text-xs text-stone-600">
              {pick(lang, EXAM_META[exam].formatSummary)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onStartDiagnostic}
              className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#142947]"
            >
              <Play className="h-3.5 w-3.5" />
              {lang === 'ko' ? '15분 실력 진단 시작' : 'Start 15-Min Diagnostic'}
            </button>
          </div>
        </div>

        {/* Summary KPIs */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
          <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5">
            <span className="text-stone-500">{lang === 'ko' ? '누적 풀이 문항' : 'Logged Attempts'}</span>
            <div className="mt-1 font-mono text-xl font-bold text-stone-900">{totalCount}</div>
          </div>
          <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5">
            <span className="text-stone-500">{lang === 'ko' ? '누적 정답률' : 'Accuracy'}</span>
            <div className="mt-1 font-mono text-xl font-bold text-stone-900">
              {accuracyPct !== null ? `${accuracyPct}%` : '—'}
            </div>
          </div>
          <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5">
            <span className="text-stone-500">{lang === 'ko' ? '누적 오답' : 'Total Misses'}</span>
            <div className="mt-1 font-mono text-xl font-bold text-rose-700">{missCount}</div>
          </div>
          <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5">
            <span className="text-stone-500">{lang === 'ko' ? '시간 초과 문항' : 'Overtime Items'}</span>
            <div className="mt-1 font-mono text-xl font-bold text-amber-700">{overtimeCount}</div>
          </div>
        </div>

        {/* Focus-Area Lock Controls (Lock Study Strictly to Chosen Skills!) */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-bold text-stone-600">
              <Lock className="h-3.5 w-3.5 text-[#1B365D]" />
              {lang === 'ko' ? '집중 학습 영역 잠금:' : 'Focus Lock:'}
            </span>
            <button
              type="button"
              onClick={() => onUpdateFocusSections([])}
              className={`rounded border px-2.5 py-1 font-semibold ${
                focusSections.length === 0
                  ? 'border-[#1B365D] bg-[#1B365D] text-white'
                  : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
              }`}
            >
              {lang === 'ko' ? '전체 영역' : 'All Skills'}
            </button>
            {sections.map((sec) => {
              const locked = focusSections.includes(sec.id);
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => toggleFocusLock(sec.id)}
                  className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-semibold ${
                    locked
                      ? 'border-[#1B365D] bg-[#EFF4FA] text-[#1B365D]'
                      : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  {locked && <Check className="h-3 w-3" />}
                  {sec.shortCode}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onJumpMock}
              className="rounded border border-[#1B365D] bg-[#EFF4FA] px-3 py-1 font-semibold text-[#1B365D]"
            >
              {lang === 'ko' ? '모의고사 10세트 →' : '10 Mock Sets →'}
            </button>
            <button
              type="button"
              onClick={onJumpPrescription}
              className="rounded border border-stone-300 bg-stone-50 px-3 py-1 font-semibold text-stone-800"
            >
              {lang === 'ko' ? '취약점 처방 →' : 'Prescriptions →'}
            </button>
          </div>
        </div>
      </section>

      {/* 2. OFFICIAL PART-BY-PART RUBRIC EVALUATION MATRIX (Not a raw miss dump!) */}
      <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-serif text-lg font-bold text-stone-900">
                {lang === 'ko'
                  ? `${exam.toUpperCase()} 파트별 공식 평가 항목표 (최근 실력 기준 자동 갱신)`
                  : `${exam.toUpperCase()} Part-by-Part Rubric Evaluation Matrix`}
              </h2>
              <RoleBadge role="verified" lang={lang} />
            </div>
            <p className="mt-0.5 text-xs text-stone-600">
              {lang === 'ko'
                ? '단순 오답 나열이 아니라, 각 파트의 4대 공식 평가 항목(논지·세부·어휘·페이스 등)을 최근 풀이 기준으로 실시간 채점·평가합니다.'
                : 'Evaluates your current standing across 4 official rubric criteria per part (weighted to recent performance rather than endless error logs).'}
            </p>
          </div>
        </div>

        {/* Clickable Part Selector Cards */}
        <div
          className={`grid gap-3 sm:grid-cols-2 ${
            domainMatrix.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          }`}
        >
          {domainMatrix.map((d) => {
            const isSelected = d.id === activeDomainStats.id;
            const barColor =
              d.acc === null
                ? 'bg-stone-300'
                : d.acc >= 80
                  ? 'bg-emerald-600'
                  : d.acc >= 55
                    ? 'bg-amber-500'
                    : 'bg-rose-600';
            const weakCriteriaCount = d.criteria.filter((c) => c.status === 'weak').length;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setSelectedDomain(d.id)}
                className={`rounded-md border p-4 text-left transition ${
                  isSelected
                    ? 'border-[#1B365D] bg-[#EFF4FA]/60 ring-2 ring-[#1B365D]/20'
                    : 'border-stone-200 bg-[#FAF9F6] hover:border-stone-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900">{pick(lang, d.label)}</span>
                  <span className="font-mono text-sm font-bold text-[#1B365D]">
                    {d.acc !== null ? `${d.acc}점` : lang === 'ko' ? '미평가' : 'N/A'}
                  </span>
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${d.acc ?? 6}%` }}
                  />
                </div>

                <div className="mt-2.5 flex items-center justify-between text-[11px] text-stone-600">
                  <span>{lang === 'ko' ? '평가 항목 4개' : '4 Rubric Criteria'}</span>
                  <span className={weakCriteriaCount > 0 ? 'font-bold text-rose-700' : 'text-stone-500'}>
                    {weakCriteriaCount > 0
                      ? lang === 'ko'
                        ? `보완 필요 ${weakCriteriaCount}개`
                        : `${weakCriteriaCount} Weak`
                      : d.acc !== null
                        ? lang === 'ko'
                          ? '안정권'
                          : 'On Track'
                        : lang === 'ko'
                          ? '진단 대기'
                          : 'Pending'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Part's 4 Official Evaluation Criteria + Live AI Synthesis */}
        <div className="mt-5 grid gap-5 border-t border-stone-200 pt-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-stone-900">
                {pick(lang, activeDomainStats.label)} —{' '}
                {lang === 'ko' ? '공식 4대 평가 항목별 진단 점수' : '4 Official Evaluation Criteria'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onJumpPrescription}
                  className="rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                >
                  {lang === 'ko' ? '취약점 클리닉 교정 →' : 'Remediation Clinic →'}
                </button>
                <button
                  type="button"
                  onClick={() => onJumpPractice(activeDomainStats.id)}
                  className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142947]"
                >
                  {lang === 'ko' ? `${activeDomainStats.shortCode} 실전 풀기` : `Practice ${activeDomainStats.shortCode}`}
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {activeDomainStats.criteria.map((c) => {
                const badgeCls =
                  c.status === 'strong'
                    ? 'bg-emerald-100 text-emerald-900'
                    : c.status === 'developing'
                      ? 'bg-amber-100 text-amber-900'
                      : c.status === 'weak'
                        ? 'bg-rose-100 text-rose-900'
                        : 'bg-stone-200 text-stone-700';
                const statusLabel =
                  c.status === 'strong'
                    ? lang === 'ko'
                      ? '안정'
                      : 'Strong'
                    : c.status === 'developing'
                      ? lang === 'ko'
                        ? '보통'
                        : 'Developing'
                      : c.status === 'weak'
                        ? lang === 'ko'
                          ? '집중 보완'
                          : 'Needs Focus'
                        : lang === 'ko'
                          ? '미평가'
                          : 'Untested';
                const barCls =
                  c.status === 'strong'
                    ? 'bg-emerald-600'
                    : c.status === 'developing'
                      ? 'bg-amber-500'
                      : c.status === 'weak'
                        ? 'bg-rose-600'
                        : 'bg-stone-300';

                return (
                  <div
                    key={c.id}
                    className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <strong className="text-stone-900">{pick(lang, c.name)}</strong>
                      <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold ${badgeCls}`}>
                        {statusLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-stone-600">{pick(lang, c.description)}</p>

                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200">
                        <div
                          className={`h-full rounded-full transition-all ${barCls}`}
                          style={{ width: `${c.scorePct ?? 5}%` }}
                        />
                      </div>
                      <span className="w-10 text-right font-mono font-bold text-stone-800">
                        {c.scorePct !== null ? `${c.scorePct}%` : '—'}
                      </span>
                    </div>

                    <div className="mt-2 flex items-center justify-between text-[10px] text-stone-500">
                      <span>
                        {c.evaluatedCount > 0
                          ? lang === 'ko'
                            ? `최근 ${c.evaluatedCount}회 평가 반영`
                            : `Based on last ${c.evaluatedCount} attempt(s)`
                          : lang === 'ko'
                            ? '진단 또는 실전 풀이 시 자동 채점'
                            : 'Scores automatically after practice'}
                      </span>
                      {c.status === 'weak' && (
                        <button
                          type="button"
                          onClick={onJumpPrescription}
                          className="font-semibold text-[#1B365D] hover:underline"
                        >
                          {lang === 'ko' ? '클리닉 처방 →' : 'Fix Now →'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Live Local AI Weakness Pattern Diagnosis */}
          <div className="rounded-md border border-stone-200 bg-[#FAF9F6] p-4 lg:col-span-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-stone-900">
                  {lang === 'ko' ? 'AI 누적 취약 패턴 진단' : 'AI Weakness Diagnosis'}
                </h3>
                <RoleBadge role="ai" lang={lang} />
              </div>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => void runAiWeaknessDiagnosis()}
                className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-50"
              >
                {analyzing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {analyzing
                  ? `${selectedModel}...`
                  : lang === 'ko'
                    ? `AI 분석 (${selectedModel})`
                    : `Analyze (${selectedModel})`}
              </button>
            </div>

            {aiDiagnosis ? (
              <div className="space-y-3 text-xs">
                {aiModelNote && (
                  <div className="text-[11px] font-semibold text-stone-500">{aiModelNote}</div>
                )}
                <p className="rounded border border-stone-200 bg-white p-3 leading-relaxed text-stone-800">
                  {aiDiagnosis.summary}
                </p>
                {aiDiagnosis.topWeakPatterns.map((wp, i) => (
                  <div key={i} className="rounded border border-stone-200 bg-white p-3">
                    <div className="font-bold text-stone-900">{wp.pattern}</div>
                    <div className="mt-1 text-stone-600">
                      <strong>{lang === 'ko' ? '원인:' : 'Cause:'}</strong> {wp.rootCause}
                    </div>
                    <div className="mt-0.5 text-[#1B365D]">
                      <strong>{lang === 'ko' ? '처방:' : 'Action:'}</strong> {wp.actionRule}
                    </div>
                  </div>
                ))}
                <div className="rounded border border-stone-200 bg-white p-3 text-stone-800">
                  <strong>{lang === 'ko' ? '권장 순서:' : 'Next Step:'}</strong>{' '}
                  {aiDiagnosis.nextStudyOrder}
                </div>
              </div>
            ) : (
              <div className="rounded border border-dashed border-stone-300 bg-white p-5 text-center text-xs text-stone-600">
                <p className="font-semibold text-stone-800">
                  {lang === 'ko'
                    ? '누적된 오답·시간초과 패턴을 로컬 AI가 교차 진단합니다.'
                    : 'Run local AI analysis on your accumulated domain weaknesses.'}
                </p>
                <p className="mt-1">
                  {lang === 'ko'
                    ? `상단 [AI 분석 (${selectedModel})] 버튼으로 원인과 우선 학습 순서를 확인하세요.`
                    : `Click [Analyze (${selectedModel})] above.`}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Collapsible Study Rules Settings */}
      <section className="rounded-md border border-stone-300 bg-white p-4 shadow-sm">
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-semibold text-stone-800"
        >
          <span>
            {lang === 'ko'
              ? '학습 세부 설정 (취약 비중 · 첨삭 깊이 · 음원 배속)'
              : 'Study Settings (Weakness Ratio · Review Depth · Audio Speed)'}
          </span>
          {showSettings ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showSettings && (
          <div className="mt-4 grid gap-4 border-t border-stone-200 pt-4 text-xs md:grid-cols-3">
            <div>
              <div className="mb-1 flex justify-between font-semibold">
                <span>{lang === 'ko' ? '취약 유형 출제 비중' : 'Weakness Ratio'}</span>
                <span className="font-mono">{policy.weaknessRatio}%</span>
              </div>
              <input
                type="range"
                min={50}
                max={90}
                step={5}
                value={policy.weaknessRatio}
                onChange={(e) => onUpdatePolicy({ weaknessRatio: Number(e.target.value) })}
                className="w-full accent-[#1B365D]"
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between font-semibold">
                <span>{lang === 'ko' ? '음원 배속' : 'Audio Speed'}</span>
                <span className="font-mono">{policy.playbackSpeed.toFixed(2)}x</span>
              </div>
              <input
                type="range"
                min={0.85}
                max={1.2}
                step={0.05}
                value={policy.playbackSpeed}
                onChange={(e) => onUpdatePolicy({ playbackSpeed: Number(e.target.value) })}
                className="w-full accent-[#1B365D]"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdatePolicy({
                    feedbackDepth: policy.feedbackDepth === 'top2' ? 'full' : 'top2',
                  })
                }
                className="rounded border border-stone-300 bg-stone-50 px-3 py-1.5 font-semibold text-stone-800"
              >
                {policy.feedbackDepth === 'top2'
                  ? lang === 'ko'
                    ? 'Writing 첨삭: 핵심 2건'
                    : 'Writing: Top-2'
                  : lang === 'ko'
                    ? 'Writing 첨삭: 전체'
                    : 'Writing: Full'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
