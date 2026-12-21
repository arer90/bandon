import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Loader2,
  Lock,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  TrendingUp,
  Zap,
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
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import { useInitialData } from '../engines/flueSdk';
import { buildScoreTrajectory, estimateIrtAbility } from '../engines/irtAdaptive';
import { pick } from '../i18n/translations';
import type { GrammarMistakeEntry } from '../engines/grammarMistakeLog';
import { RoleBadge } from './RoleBadge';
import { SkillTechTree } from './SkillTechTree';

interface StudyCalendarItem {
  day: number;
  dateIso: string;
  title: string;
  skill: string;
  durationMin: number;
  focusRule: string;
}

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
  grammarMistakes?: GrammarMistakeEntry[];
  selectedModel: 'qwen3:8b' | 'gpt-oss:20b';
  onUpdatePolicy: (patch: Partial<PersonalizationPolicy>) => void;
  onUpdateFocusSections: (next: ExamSection[]) => void;
  onStartDiagnostic: () => void;
  onStartMicroSprint?: () => void;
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
  grammarMistakes = [],
  selectedModel,
  onUpdatePolicy,
  onUpdateFocusSections,
  onStartDiagnostic,
  onStartMicroSprint,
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
  const [coachSessionId, setCoachSessionId] = useState<string | null>(null);
  const [coachSessionToken, setCoachSessionToken] = useState<string | null>(null);
  const [coachRequest, setCoachRequest] = useState('');
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachReply, setCoachReply] = useState<string | null>(null);
  const [showPlannerPanel, setShowPlannerPanel] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    label: string;
    prevRatio: number;
    prevFocus: ExamSection[];
  } | null>(null);

  const roadmapDays =
    policy.roadmap === '5d'
      ? 5
      : policy.roadmap === '7d'
        ? 7
        : policy.roadmap === '2w'
          ? 7
          : 5;

  const fallbackCalendar = useMemo<StudyCalendarItem[]>(
    () => [
      {
        day: 1,
        dateIso: new Date().toISOString().slice(0, 10),
        title: `[${exam.toUpperCase()}] 취약 영역 20초 교정 클리닉 + 오픈 어휘 15개`,
        skill: sections[0].id,
        durationMin: 45,
        focusRule: '오답 패턴 교정 + FSRS 복습',
      },
      {
        day: 2,
        dateIso: new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
        title: `[${exam.toUpperCase()}] 실전 지문(CC BY/PD) + 개인 템플릿 작성`,
        skill: sections[Math.min(2, sections.length - 1)].id,
        durationMin: 50,
        focusRule: '빈 에디터 1세션 + 핵심 근거 대조',
      },
      {
        day: 3,
        dateIso: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
        title: `[${exam.toUpperCase()}] 모의고사 1세트 (타임드 검증)`,
        skill: 'mock',
        durationMin: 60,
        focusRule: '공식 4대 평가 항목표 자동 갱신',
      },
    ],
    [exam, sections]
  );

  const weakestSectionForCal = useMemo(() => {
    const counts = new Map<ExamSection, number>();
    attempts
      .filter((a) => a.exam === exam && !a.correct)
      .forEach((a) => counts.set(a.section, (counts.get(a.section) ?? 0) + 1));
    let top: ExamSection = sections[0].id;
    let best = -1;
    sections.forEach((s) => {
      const c = counts.get(s.id) ?? 0;
      if (c > best) {
        best = c;
        top = s.id;
      }
    });
    return top;
  }, [attempts, exam, sections]);

  // Flue `useInitialData` silently hydrates the student's D-Day calendar from Agent API
  const { data: calendarEvents } = useInitialData<StudyCalendarItem[]>(
    async () => {
      const r = await fetch(
        `/api/v1/tools/calendar?exam=${exam}&days=${roadmapDays}&weak=${weakestSectionForCal}`
      );
      if (!r.ok) throw new Error('offline');
      const j = (await r.json()) as { events: StudyCalendarItem[] };
      return j.events;
    },
    fallbackCalendar,
    [exam, roadmapDays, weakestSectionForCal]
  );

  // Silent Agent API session/steer integration for natural 1:1 student study requests
  const handleSendCoachRequest = async () => {
    const text = coachRequest.trim();
    if (!text) return;
    setCoachBusy(true);
    setCoachReply(null);

    // Apply immediate student intent to focus sections when explicitly requested
    const lower = text.toLowerCase();
    const matchedSecs: ExamSection[] = [];
    if (/(reading|독해|rc)/i.test(lower) && sections.some((s) => s.id === 'reading'))
      matchedSecs.push('reading');
    if (/(listening|청해|리스닝|lc)/i.test(lower) && sections.some((s) => s.id === 'listening'))
      matchedSecs.push('listening');
    if (/(writing|라이팅|작문|에세이|wr)/i.test(lower) && sections.some((s) => s.id === 'writing'))
      matchedSecs.push('writing');
    if (/(speaking|스피킹|말하기|sp)/i.test(lower) && sections.some((s) => s.id === 'speaking'))
      matchedSecs.push('speaking');
    if (/(verbal|버벌|vr)/i.test(lower) && sections.some((s) => s.id === 'verbal'))
      matchedSecs.push('verbal');
    if (/(quant|수리|수학|qr)/i.test(lower) && sections.some((s) => s.id === 'quant'))
      matchedSecs.push('quant');
    if (/(awa|이슈|에세이)/i.test(lower) && sections.some((s) => s.id === 'awa'))
      matchedSecs.push('awa');

    if (matchedSecs.length > 0 && policy.autonomyMode !== 'manual') {
      setUndoSnapshot({
        label:
          lang === 'ko'
            ? `집중 영역 변경 (${matchedSecs.map((s) => s.toUpperCase()).join(', ')})`
            : `Focus updated (${matchedSecs.map((s) => s.toUpperCase()).join(', ')})`,
        prevRatio: policy.weaknessRatio,
        prevFocus: [...focusSections],
      });
      onUpdateFocusSections(matchedSecs);
    }

    try {
      let sid = coachSessionId;
      let tok = coachSessionToken;
      if (!sid || !tok) {
        const cr = await fetch('/api/v1/sessions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ agentId: 'agent_study_planner', exam, daysUntilExam: roadmapDays }),
        });
        if (cr.ok) {
          const cj = (await cr.json()) as { ownerToken?: string; session?: { id: string } };
          sid = cj.session?.id ?? null;
          tok = cj.ownerToken ?? null;
          setCoachSessionId(sid);
          setCoachSessionToken(tok);
        }
      }
      if (sid && tok) {
        const authHeaders = {
          'Content-Type': 'application/json',
          'X-BandOn-Session-Token': tok,
          ...getBandOnAiRequestHeaders(),
        };
        await fetch(`/api/v1/sessions/${sid}/steer`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ directive: text }),
        });
        const tr = await fetch(`/api/v1/sessions/${sid}/turns`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({
            message: text,
            model: selectedModel,
            learnerContext: {
              lang,
              grammarMistakes: grammarMistakes
                .slice(0, 3)
                .map((g) => `${g.original} -> ${g.corrected}`),
              attemptCount: attempts.filter((a) => a.exam === exam).length,
            },
          }),
        });
        if (tr.ok) {
          const tj = (await tr.json()) as { output?: { reply?: string }; reply?: string };
          const serverReply = tj.output?.reply ?? tj.reply;
          if (serverReply) {
            setCoachReply(serverReply);
            setCoachRequest('');
            setCoachBusy(false);
            return;
          }
        }
      }
    } catch {
      // graceful fallback below
    }

    setCoachReply(
      matchedSecs.length > 0
        ? lang === 'ko'
          ? `요청을 반영해 오늘 집중 영역을 [${matchedSecs.map((s) => s.toUpperCase()).join(', ')}]으로 조정했습니다.`
          : `Adjusted today's focus to [${matchedSecs.map((s) => s.toUpperCase()).join(', ')}].`
        : lang === 'ko'
          ? `요청("${text}")을 오늘 학습 방향에 반영했습니다. 아래 캘린더와 실전 학습에서 바로 진행해 보세요.`
          : `Applied your study request ("${text}") to today's coaching plan.`
    );
    setCoachRequest('');
    setCoachBusy(false);
  };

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
        headers: getBandOnAiRequestHeaders(),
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

  const aiFriendlyName =
    selectedModel === 'gpt-oss:20b'
      ? lang === 'ko'
        ? '심층 AI'
        : 'Deep AI'
      : lang === 'ko'
        ? '빠른 AI'
        : 'Fast AI';

  return (
    <div className="space-y-6">
      {/* 1. Unified Executive Hero Card (One Next Step + Live IRT Estimate + KPI Strip + Focus Lock) */}
      {(() => {
        const weakest = [...domainMatrix].sort(
          (a, b) => b.misses * 3 + b.slow - (a.misses * 3 + a.slow)
        )[0];
        const weakestName = pick(lang, weakest.label);
        const mode = policy.autonomyMode;
        const nextRatio = Math.min(90, policy.weaknessRatio + 10);
        const irtEst = estimateIrtAbility(attempts, exam);
        const trajectory = buildScoreTrajectory(attempts, exam);
        const irtDisplay = irtEst.secondaryScoreLabel
          ? `${irtEst.primaryScoreLabel} · ${irtEst.secondaryScoreLabel}`
          : irtEst.primaryScoreLabel;

        return (
          <section className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
            {/* Top Executive Row */}
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="font-semibold uppercase tracking-widest text-stone-500">
                    {EXAM_META[exam].name}
                  </span>
                  <span className="text-stone-300">·</span>
                  <span className="rounded-full bg-[#EFF4FA] px-2.5 py-0.5 font-mono font-semibold text-[#1B365D]">
                    IRT {irtDisplay}
                  </span>
                  <button
                    type="button"
                    onClick={onChangeExamScreen}
                    className="text-stone-500 underline-offset-2 hover:text-[#1B365D] hover:underline"
                  >
                    {lang === 'ko' ? '시험 변경' : 'Switch Exam'}
                  </button>
                </div>

                <h1 className="font-serif text-2xl font-bold tracking-tight text-stone-900">
                  {totalCount === 0
                    ? lang === 'ko'
                      ? '오늘의 첫 진단으로 나만의 취약 영역을 찾아보세요.'
                      : 'Map your weakest criteria with a quick diagnostic.'
                    : lang === 'ko'
                      ? `오늘의 1순위: ${weakestName} 집중 보완`
                      : `Today’s Priority: Focus on ${weakestName}`}
                </h1>

                <p className="text-xs text-stone-600">
                  {totalCount === 0
                    ? pick(lang, EXAM_META[exam].formatSummary)
                    : lang === 'ko'
                      ? `최근 오답 ${weakest.misses}회 · 시간초과 ${weakest.slow}회가 감지되었습니다. ${weakest.shortCode} 영역부터 교정하면 가장 빠르게 점수가 오릅니다.`
                      : `${weakest.misses} misses and ${weakest.slow} overtime logged in ${weakestName}. Fixing ${weakest.shortCode} gives the fastest score lift.`}
                </p>

                {trajectory.length >= 2 && (
                  <div className="flex items-center gap-2 pt-1 text-[11px] text-stone-500">
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{lang === 'ko' ? '최근 정확도 추이' : 'Accuracy trend'}</span>
                    <svg width="88" height="20" viewBox="0 0 88 20" className="overflow-visible">
                      <polyline
                        fill="none"
                        stroke="#1B365D"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={trajectory
                          .map((pt, i) => {
                            const x = Math.round((i / Math.max(1, trajectory.length - 1)) * 82) + 3;
                            const y = Math.round(17 - (pt.accuracyPct / 100) * 14);
                            return `${x},${y}`;
                          })
                          .join(' ')}
                      />
                    </svg>
                    <span className="font-mono font-semibold text-[#1B365D]">
                      {trajectory[0].accuracyPct}% → {trajectory[trajectory.length - 1].accuracyPct}%
                    </span>
                  </div>
                )}
              </div>

              {/* Clean 2-Button Action Pair */}
              <div className="flex flex-wrap items-center gap-2.5">
                {onStartMicroSprint && (
                  <button
                    type="button"
                    onClick={onStartMicroSprint}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 px-4 py-2.5 text-xs font-semibold text-stone-800 transition hover:border-[#1B365D] hover:bg-white hover:text-[#1B365D]"
                  >
                    <Zap className="h-3.5 w-3.5 text-[#1B365D]" />
                    {lang === 'ko' ? '3분 IRT 스프린트' : '3-Min IRT Sprint'}
                  </button>
                )}
                {totalCount === 0 ? (
                  <button
                    type="button"
                    onClick={onStartDiagnostic}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#142947]"
                  >
                    <Play className="h-3.5 w-3.5" />
                    {lang === 'ko' ? '15분 실력 진단 시작' : 'Start 15-Min Diagnostic'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onJumpPractice(weakest.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#142947]"
                  >
                    {lang === 'ko' ? `${weakest.shortCode} 집중 학습 시작` : `Practice ${weakest.shortCode}`}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Subtle Co-Pilot Pending Proposal (only shown when actionable & not dismissed) */}
            {!bannerDismissed && mode === 'copilot' && !copilotAccepted && totalCount > 0 && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1B365D]/15 bg-[#EFF4FA]/70 px-4 py-2.5 text-xs">
                <span className="text-stone-800">
                  <strong className="text-[#1B365D]">BandOn</strong>{' '}
                  {lang === 'ko'
                    ? `제안: ${weakestName} 취약 비중을 ${policy.weaknessRatio}% → ${nextRatio}%로 높일까요?`
                    : `Proposal: Raise ${weakestName} focus weight from ${policy.weaknessRatio}% to ${nextRatio}%?`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setUndoSnapshot({
                        label: `${policy.weaknessRatio}% → ${nextRatio}%`,
                        prevRatio: policy.weaknessRatio,
                        prevFocus: [...focusSections],
                      });
                      onUpdatePolicy({ weaknessRatio: nextRatio });
                      setCopilotAccepted(true);
                    }}
                    className="rounded-md bg-[#1B365D] px-3 py-1 font-semibold text-white hover:bg-[#142947]"
                  >
                    {lang === 'ko' ? '적용' : 'Apply'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBannerDismissed(true)}
                    className="text-stone-400 hover:text-stone-700"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}

            {undoSnapshot && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3.5 py-2 text-xs text-stone-700">
                <span>
                  {lang === 'ko'
                    ? `방금 변경됨: ${undoSnapshot.label}`
                    : `Updated: ${undoSnapshot.label}`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onUpdatePolicy({ weaknessRatio: undoSnapshot.prevRatio });
                    onUpdateFocusSections(undoSnapshot.prevFocus);
                    setCopilotAccepted(false);
                    setUndoSnapshot(null);
                  }}
                  className="inline-flex items-center gap-1 font-semibold text-[#1B365D] hover:underline"
                >
                  <RotateCcw className="h-3 w-3" />
                  {lang === 'ko' ? '되돌리기' : 'Undo'}
                </button>
              </div>
            )}

            {/* Hairline 4-KPI Architectural Strip */}
            <div className="mt-6 grid grid-cols-2 divide-stone-200 border-y border-stone-200/80 py-3.5 sm:grid-cols-4 sm:divide-x text-xs">
              <div className="px-3 first:pl-0">
                <div className="text-[11px] text-stone-500">{lang === 'ko' ? '누적 풀이' : 'Attempts'}</div>
                <div className="mt-0.5 font-mono text-xl font-semibold text-stone-900">{totalCount}</div>
              </div>
              <div className="px-3">
                <div className="text-[11px] text-stone-500">{lang === 'ko' ? '정답률' : 'Accuracy'}</div>
                <div className="mt-0.5 font-mono text-xl font-semibold text-stone-900">
                  {accuracyPct !== null ? `${accuracyPct}%` : '—'}
                </div>
              </div>
              <div className="px-3">
                <div className="text-[11px] text-stone-500">{lang === 'ko' ? '오답' : 'Misses'}</div>
                <div className="mt-0.5 font-mono text-xl font-semibold text-rose-700">{missCount}</div>
              </div>
              <div className="px-3">
                <div className="text-[11px] text-stone-500">{lang === 'ko' ? '시간 초과' : 'Overtime'}</div>
                <div className="mt-0.5 font-mono text-xl font-semibold text-amber-700">{overtimeCount}</div>
              </div>
            </div>

            {/* Compact Focus-Area Lock & Quick Links */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                  <Lock className="h-3 w-3" />
                  {lang === 'ko' ? '집중 영역:' : 'Focus:'}
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateFocusSections([])}
                  className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                    focusSections.length === 0
                      ? 'bg-[#1B365D] text-white'
                      : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {lang === 'ko' ? '전체' : 'All'}
                </button>
                {sections.map((sec) => {
                  const locked = focusSections.includes(sec.id);
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => toggleFocusLock(sec.id)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        locked
                          ? 'bg-[#EFF4FA] text-[#1B365D] ring-1 ring-[#1B365D]/40'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {locked && <Check className="h-3 w-3" />}
                      {sec.shortCode}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={onStartDiagnostic}
                  className="text-stone-600 hover:text-[#1B365D]"
                >
                  {lang === 'ko' ? '15분 진단' : 'Diagnostic'}
                </button>
                <span className="text-stone-300">·</span>
                <button
                  type="button"
                  onClick={onJumpMock}
                  className="text-[#1B365D] hover:underline"
                >
                  {lang === 'ko' ? '전 영역 모의고사 →' : 'Mock Exams →'}
                </button>
                <span className="text-stone-300">·</span>
                <button
                  type="button"
                  onClick={onJumpPrescription}
                  className="text-stone-600 hover:text-[#1B365D]"
                >
                  {lang === 'ko' ? '약점 처방 →' : 'Clinic →'}
                </button>
              </div>
            </div>
          </section>
        );
      })()}

      {/* 1.5 COMPUTER-STYLE PASS / DELAY SKILL TECH-TREE */}
      <SkillTechTree
        lang={lang}
        exam={exam}
        attempts={attempts}
        grammarMistakes={grammarMistakes}
        onSelectNode={(node) => {
          if (node.section === 'grammar') {
            onJumpPrescription();
            return;
          }
          onJumpPractice(node.section);
        }}
      />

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
                  ? `${aiFriendlyName}...`
                  : lang === 'ko'
                    ? `AI 분석 (${aiFriendlyName})`
                    : `Analyze (${aiFriendlyName})`}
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
                    ? `상단 [AI 분석 (${aiFriendlyName})] 버튼으로 원인과 우선 학습 순서를 확인하세요.`
                    : `Click [Analyze (${aiFriendlyName})] above.`}
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Progressive Disclosure: D-Day Calendar (.ics Export) + 1:1 Study Direction Request */}
      <section className="rounded-md border border-stone-300 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowPlannerPanel((v) => !v)}
            className="flex items-center gap-2 text-xs font-bold text-stone-900"
          >
            <Calendar className="h-4 w-4 text-[#1B365D]" />
            <span>
              {lang === 'ko'
                ? `D-${roadmapDays} 맞춤 학습 일정 & 1:1 방향 즉시 조정`
                : `D-${roadmapDays} Study Schedule & 1:1 Direction Adjust`}
            </span>
            {showPlannerPanel ? (
              <ChevronUp className="h-4 w-4 text-stone-500" />
            ) : (
              <ChevronDown className="h-4 w-4 text-stone-500" />
            )}
          </button>
          <a
            href={`/api/v1/tools/calendar.ics?exam=${exam}&days=${roadmapDays}&weak=${weakestSectionForCal}`}
            download={`bandon-${exam}-plan.ics`}
            className="inline-flex items-center gap-1 rounded border border-[#1B365D]/30 bg-[#EFF4FA] px-2.5 py-1 text-[11px] font-semibold text-[#1B365D] hover:bg-[#dfe9f7]"
          >
            <Download className="h-3.5 w-3.5" />
            {lang === 'ko' ? '캘린더(.ics) 저장' : 'Export .ics'}
          </a>
        </div>

        {showPlannerPanel && (
          <div className="mt-4 grid gap-4 border-t border-stone-200 pt-4 lg:grid-cols-12">
            <div className="space-y-2 text-xs lg:col-span-7">
              <div className="mb-1 flex items-center gap-2">
                <strong className="text-stone-800">
                  {lang === 'ko' ? `D-${roadmapDays} 자동 배정 일정` : `D-${roadmapDays} Auto Schedule`}
                </strong>
                <RoleBadge role="personalization" lang={lang} />
              </div>
              {calendarEvents.slice(0, 4).map((ev) => (
                <div
                  key={ev.day}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-stone-200 bg-[#FAF9F6] px-3 py-2"
                >
                  <div>
                    <span className="mr-2 rounded bg-[#1B365D] px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      Day {ev.day}
                    </span>
                    <strong className="text-stone-900">{ev.title}</strong>
                    <div className="mt-0.5 text-[11px] text-stone-600">{ev.focusRule}</div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-stone-500">
                    {ev.dateIso} · {ev.durationMin}m
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5 lg:col-span-5">
              <div className="mb-2 flex items-center gap-2">
                <h3 className="text-xs font-bold text-stone-900">
                  {lang === 'ko' ? '1:1 학습 방향 즉시 조정' : '1:1 Study Direction Adjust'}
                </h3>
                <RoleBadge role="ai" lang={lang} />
              </div>
              <p className="mb-2.5 text-xs leading-relaxed text-stone-600">
                {lang === 'ko'
                  ? '오늘 컨디션이나 남은 시간에 맞춰 원하는 방향을 적으면 BandOn 에이전트가 집중 영역과 코칭 계획을 즉시 반영합니다.'
                  : 'Tell BandOn your time limit or target skill today to steer your study focus immediately.'}
              </p>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={coachRequest}
                  onChange={(e) => setCoachRequest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleSendCoachRequest();
                  }}
                  placeholder={
                    lang === 'ko'
                      ? '예: 오늘 30분뿐이니 Writing 반론만 집중해줘'
                      : 'e.g., Focus only on Reading & Writing for 30 mins today'
                  }
                  className="flex-1 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs focus:border-[#1B365D] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={coachBusy || !coachRequest.trim()}
                  onClick={() => void handleSendCoachRequest()}
                  className="inline-flex items-center gap-1 rounded bg-[#6D28D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-40"
                >
                  {coachBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                  {lang === 'ko' ? '반영' : 'Apply'}
                </button>
              </div>
              {coachReply && (
                <div className="mt-3 rounded border border-purple-200 bg-purple-50/70 p-3 text-xs leading-relaxed text-stone-800">
                  {coachReply}
                </div>
              )}
            </div>
          </div>
        )}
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
          <div className="mt-4 space-y-4 border-t border-stone-200 pt-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-stone-700">
                {lang === 'ko' ? 'AI 학습 제어 방식' : 'AI Control Mode'}
              </span>
              <div className="inline-flex flex-wrap gap-1.5">
                {(
                  [
                    ['autopilot', '자동 맞춤', 'Auto-Adapt'],
                    ['copilot', '제안 후 승인', 'Co-Pilot'],
                    ['manual', '직접 고정', 'Manual'],
                  ] as const
                ).map(([id, koLabel, enLabel]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onUpdatePolicy({ autonomyMode: id });
                      setBannerDismissed(false);
                      setCopilotAccepted(false);
                    }}
                    className={`rounded-lg border px-3 py-1 font-semibold transition ${
                      policy.autonomyMode === id
                        ? 'border-[#1B365D] bg-[#1B365D] text-white'
                        : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {lang === 'ko' ? koLabel : enLabel}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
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
                  className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1.5 font-semibold text-stone-800 hover:border-stone-300"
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
          </div>
        )}
      </section>
    </div>
  );
};
