import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, ExternalLink, Loader2, Play, Sparkles } from 'lucide-react';
import type { ExamTrack, Lang } from '../types/bandon';
import {
  isShortAnswerMatch,
  type AttemptRecord,
  type ExamQuestion,
} from '../data/examBank';
import {
  buildQuestionsForMockSet,
  getTenMockSetsForExam,
  type MockExamSetMeta,
} from '../data/mockSets';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import { inferErrorCause } from '../engines/personalCoachTools';
import { pick } from '../i18n/translations';
import { AudioPlayerBar } from './AudioPlayerBar';
import {
  GreQuantDiagramSvg,
  IeltsGreenRoofDiagramSvg,
  ToeflCampusMapSvg,
  ToeflDailyNoticeGraphic,
} from './ExamVisuals';

interface MockExamViewProps {
  lang: Lang;
  exam: ExamTrack;
  selectedModel?: 'qwen3:8b' | 'gpt-oss:20b';
  attempts: AttemptRecord[];
  playbackSpeed: number;
  onCompleteMock: (attempts: AttemptRecord[]) => void;
}

const OFFICIAL_PAST_LINKS: Record<
  ExamTrack,
  { name: string; url: string; descKo: string; descEn: string }[]
> = {
  ielts: [
    {
      name: 'IELTS Official Free Sample Questions',
      url: 'https://ielts.org/take-a-test/preparation-resources/sample-test-questions',
      descKo: '공식 IELTS 컴퓨터 시험 샘플 문항 (저작권 준수 외부 공식 링크)',
      descEn: 'Official IELTS computer-delivered sample questions',
    },
    {
      name: 'British Council IELTS Ready',
      url: 'https://takeielts.britishcouncil.org/take-ielts/prepare/free-ielts-english-practice-tests',
      descKo: '영국문화원 공식 무료 기출형 모의 테스트',
      descEn: 'Official British Council free practice tests',
    },
  ],
  toefl2026: [
    {
      name: 'ETS TOEFL iBT Official Practice (2026)',
      url: 'https://www.ets.org/toefl/test-takers/ibt/prepare.html',
      descKo: 'ETS 공식 TOEFL iBT 2026 개편 기출·연습 자료',
      descEn: 'Official ETS TOEFL iBT 2026 preparation resources',
    },
    {
      name: 'ETS TOEFL TestReady Portal',
      url: 'https://testready.ets.org/',
      descKo: 'ETS 공식 무료 데일리 연습 및 모의고사 포털',
      descEn: 'Official ETS TestReady daily practice portal',
    },
  ],
  gre: [
    {
      name: 'ETS POWERPREP Online (Official GRE)',
      url: 'https://www.ets.org/gre/test-takers/general-test/prepare/powerprep.html',
      descKo: 'ETS 공식 무료 단축형 GRE 실전 기출 모의고사 2세트',
      descEn: 'Official ETS free shortened GRE mock exams',
    },
  ],
};

export const MockExamView: React.FC<MockExamViewProps> = ({
  lang,
  exam,
  selectedModel = 'qwen3:8b',
  attempts,
  playbackSpeed,
  onCompleteMock,
}) => {
  const tenSets = getTenMockSetsForExam(exam);
  const [aiMockSets, setAiMockSets] = useState<
    { meta: MockExamSetMeta; questions: ExamQuestion[]; modelUsed: string }[]
  >([]);
  const [generatingMock, setGeneratingMock] = useState(false);
  const [mockGenError, setMockGenError] = useState<string | null>(null);
  const [selectedSet, setSelectedSet] = useState<MockExamSetMeta>(tenSets[0]);
  const [mockItems, setMockItems] = useState<ExamQuestion[]>(() =>
    buildQuestionsForMockSet(exam, 1)
  );
  const [phase, setPhase] = useState<'lobby' | 'running' | 'report'>('lobby');
  const [idx, setIdx] = useState(0);
  const [remainSec, setRemainSec] = useState(15 * 60);
  const [itemSec, setItemSec] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { val: string; sec: number }>>({});
  const [reportRecords, setReportRecords] = useState<AttemptRecord[]>([]);

  useEffect(() => {
    const sets = getTenMockSetsForExam(exam);
    setSelectedSet(sets[0]);
    setMockItems(buildQuestionsForMockSet(exam, 1));
    setPhase('lobby');
    setIdx(0);
    setAnswers({});
    setReportRecords([]);
  }, [exam]);

  useEffect(() => {
    if (phase !== 'running') return;
    const t = window.setInterval(() => {
      setRemainSec((s) => Math.max(0, s - 1));
      setItemSec((s) => s + 1);
    }, 1000);
    return () => {
      window.clearInterval(t);
    };
  }, [phase, idx]);

  const evaluateMockResponse = (q: ExamQuestion, rawVal: string): boolean => {
    const trimmed = rawVal.trim();
    if (q.correctAnswer === 'WRITING_COMPLETED' || q.section === 'writing' || q.section === 'awa') {
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      return words >= 40;
    }
    if (q.correctAnswer === 'SPEAKING_COMPLETED' || q.section === 'speaking') {
      const words = trimmed ? trimmed.split(/\s+/).length : 0;
      return words >= 20;
    }
    if (q.format === 'short_answer') return isShortAnswerMatch(trimmed, q);
    return trimmed.toLowerCase() === q.correctAnswer.trim().toLowerCase();
  };

  // Auto-submit mock exam strictly when official countdown hits 00:00 (real exam behavior!)
  useEffect(() => {
    if (phase !== 'running' || remainSec > 0) return;
    const records: AttemptRecord[] = mockItems.map((q) => {
      const a = answers[q.id] ?? { val: '', sec: 0 };
      const correct = evaluateMockResponse(q, a.val);
      return {
        id: `mock_${Date.now()}_${q.id}`,
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        source: 'mock',
        exam,
        section: q.section,
        taskId: selectedSet.id,
        itemId: q.id,
        patternTag: q.patternTag,
        patternLabel: q.patternLabel,
        correct,
        elapsedSec: Math.max(1, a.sec),
        paceLimitSec: q.paceSec,
        userAnswer: a.val || '(blank)',
        correctAnswer: q.correctAnswer,
      };
    });
    setReportRecords(records);
    setPhase('report');
    onCompleteMock(records);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, remainSec]);

  const startMockSet = (setMeta: MockExamSetMeta, customQuestions?: ExamQuestion[]) => {
    const seq = customQuestions ?? buildQuestionsForMockSet(exam, setMeta.setNumber);
    setSelectedSet(setMeta);
    setMockItems(seq);
    setIdx(0);
    setAnswers({});
    setRemainSec(Math.max(4, seq.length * 2) * 60);
    setItemSec(0);
    setPhase('running');
  };

  const handleGenerateAiMockSet = async () => {
    setGeneratingMock(true);
    setMockGenError(null);
    try {
      const r = await fetch('/api/v1/open-content/generate-mock-set', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({ exam, model: selectedModel, lang }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          ok: boolean;
          setId: string;
          setTitle: string;
          modelUsed: string;
          questions: ExamQuestion[];
        };
        if (j.ok && Array.isArray(j.questions) && j.questions.length > 0) {
          const nextNum = aiMockSets.length + 1;
          const meta: MockExamSetMeta = {
            id: j.setId,
            exam,
            setNumber: 10 + nextNum,
            title: {
              ko: `AI 기출형 세트 #${nextNum} · ${j.setTitle}`,
              en: `AI Exam-Style Set #${nextNum} · ${j.setTitle}`,
            },
            theme: {
              ko: `실시간 AI 생성 (${j.modelUsed}) · 무힌트 엄격 시험 모드`,
              en: `Live AI Generated (${j.modelUsed}) · Strict Exam Mode`,
            },
            difficulty: 'Standard',
            durationMinutes: Math.max(4, j.questions.length * 2),
            officialBreakdown: tenSets[0].officialBreakdown,
          };
          setAiMockSets((prev) => [{ meta, questions: j.questions, modelUsed: j.modelUsed }, ...prev]);
          startMockSet(meta, j.questions);
          setGeneratingMock(false);
          return;
        }
      }
      setMockGenError(
        lang === 'ko'
          ? 'AI 모의고사 생성이 잠시 지연되었습니다. 아래 기본 10세트를 바로 응시하거나 다시 시도해 주세요.'
          : 'AI mock generation delayed. Start any of the 10 sets below or retry.'
      );
    } catch {
      setMockGenError(
        lang === 'ko'
          ? '네트워크 연결을 확인 후 다시 시도해 주세요.'
          : 'Network error. Please retry.'
      );
    } finally {
      setGeneratingMock(false);
    }
  };

  const getSetStats = (setId: string) => {
    const matched = attempts.filter((a) => a.exam === exam && a.taskId === setId);
    if (matched.length === 0) return null;
    const correct = matched.filter((a) => a.correct).length;
    return {
      total: matched.length,
      correct,
      pct: Math.round((correct / matched.length) * 100),
    };
  };

  const current = mockItems[idx];

  const saveAnswerAndMove = (nextIndex: number | 'finish') => {
    if (!current) return;
    const updated = {
      ...answers,
      [current.id]: {
        val: answers[current.id]?.val ?? '',
        sec: (answers[current.id]?.sec ?? 0) + Math.max(1, itemSec),
      },
    };
    setAnswers(updated);
    setItemSec(0);

    if (nextIndex === 'finish') {
      const records: AttemptRecord[] = mockItems.map((q) => {
        const entry = updated[q.id] ?? { val: '', sec: 1 };
        const correct = evaluateMockResponse(q, entry.val);
        return {
          id: `mock_${Date.now()}_${selectedSet.setNumber}_${q.id}`,
          timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
          source: 'mock',
          exam,
          section: q.section,
          taskId: selectedSet.id,
          itemId: q.id,
          patternTag: q.patternTag,
          patternLabel: q.patternLabel,
          correct,
          elapsedSec: entry.sec,
          paceLimitSec: q.paceSec,
          userAnswer: entry.val || '(blank)',
          correctAnswer: q.correctAnswer,
        };
      });
      setReportRecords(records);
      setPhase('report');
      onCompleteMock(records);
    } else {
      setIdx(nextIndex);
    }
  };

  const fmt = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  if (phase === 'lobby') {
    return (
      <div className="space-y-5">
        <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                {exam.toUpperCase()} · 10 Full Timed CBT Mock Sets (Copyright-Safe Original)
              </div>
              <h2 className="mt-1 font-serif text-2xl font-bold text-stone-900">
                {lang === 'ko'
                  ? `${exam.toUpperCase()} 실전 모의고사 10세트`
                  : `${exam.toUpperCase()} 10 Timed Mock Exam Sets`}
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                {lang === 'ko'
                  ? '전 영역 통합 문항을 10개 세트로 구성했습니다. 풀이 중 힌트·정답이 숨겨지며, LC 음원은 진입 즉시 자동 재생됩니다.'
                  : '10 complete multi-section CBT simulations. Strict exam mode with zero hints and instant neural LC audio.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="text-xs font-mono text-stone-500">
                {pick(lang, tenSets[0].officialBreakdown)}
              </div>
              <button
                type="button"
                disabled={generatingMock}
                onClick={() => void handleGenerateAiMockSet()}
                className="inline-flex items-center gap-1.5 rounded bg-[#6D28D9] px-4 py-2 text-xs font-bold text-white hover:bg-[#5B21B6] disabled:opacity-50"
              >
                {generatingMock ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {generatingMock
                  ? lang === 'ko'
                    ? 'AI 전 영역 모의고사 생성 중...'
                    : 'Generating All-Skills Mock...'
                  : exam === 'gre'
                    ? lang === 'ko'
                      ? 'AI 전 영역 모의 생성 (VR·QR·AWA)'
                      : 'Generate All-Skills Mock (VR·QR·AWA)'
                    : lang === 'ko'
                      ? 'AI 전 영역 모의 생성 (RC·LC·WR·SP)'
                      : 'Generate All-Skills Mock (RC·LC·WR·SP)'}
              </button>
            </div>
          </div>

          {mockGenError && (
            <div className="mt-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
              {mockGenError}
            </div>
          )}

          {aiMockSets.length > 0 && (
            <div className="mt-4 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6D28D9]">
                {lang === 'ko'
                  ? '✨ 방금 생성된 AI 기출형 모의고사 세트 (무힌트 · 타이머 자동제출)'
                  : '✨ Newly Generated AI Mock Sets (Strict Timed CBT)'}
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {aiMockSets.map((entry) => (
                  <div
                    key={entry.meta.id}
                    className="flex flex-col justify-between rounded-md border border-purple-300 bg-purple-50/50 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-bold">
                        <span className="font-mono text-[#6D28D9]">AI MOCK</span>
                        <span className="rounded bg-white px-1.5 py-0.5 font-mono text-stone-600">
                          {entry.questions.length}Q · {entry.modelUsed}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-serif text-sm font-bold text-stone-900">
                        {pick(lang, entry.meta.title)}
                      </h3>
                      <p className="mt-1 text-[11px] text-stone-600">{pick(lang, entry.meta.theme)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startMockSet(entry.meta, entry.questions)}
                      className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#6D28D9] py-2 text-xs font-bold text-white hover:bg-[#5B21B6]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {lang === 'ko' ? '실전 모드로 다시 응시' : 'Retake Strict Timed Mock'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 10 Mock Exam Set Cards */}
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {tenSets.map((setMeta) => {
              const stats = getSetStats(setMeta.id);
              const qCount = buildQuestionsForMockSet(exam, setMeta.setNumber).length;
              return (
                <div
                  key={setMeta.id}
                  className="flex flex-col justify-between rounded-md border border-stone-300 bg-[#FAF9F6] p-4 transition hover:border-[#1B365D]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[11px] font-bold text-[#1B365D]">
                        MOCK #{String(setMeta.setNumber).padStart(2, '0')}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                          setMeta.difficulty === 'Hard'
                            ? 'bg-rose-100 text-rose-900'
                            : setMeta.difficulty === 'Sprint'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-stone-200 text-stone-700'
                        }`}
                      >
                        {setMeta.difficulty}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-xs font-bold leading-snug text-stone-900">
                      {pick(lang, setMeta.title)}
                    </h3>
                    <p className="mt-1 text-[11px] text-stone-600">
                      {pick(lang, setMeta.theme)} · {qCount}Q
                    </p>
                  </div>

                  <div className="mt-3 border-t border-stone-200 pt-2.5">
                    {stats && (
                      <div className="mb-2 flex items-center gap-1 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {lang === 'ko'
                          ? `최근 ${stats.pct}% (${stats.correct}/${stats.total})`
                          : `Last: ${stats.pct}% (${stats.correct}/${stats.total})`}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => startMockSet(setMeta)}
                      className="inline-flex w-full items-center justify-center gap-1.5 rounded bg-[#1B365D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142947]"
                    >
                      <Play className="h-3.5 w-3.5" />
                      {stats
                        ? lang === 'ko'
                          ? '다시 응시'
                          : 'Retake Set'
                        : lang === 'ko'
                          ? '모의고사 시작'
                          : 'Start Set'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Official Past-Exam External Links (Copyright-Safe Compliance) */}
        <section className="rounded-md border border-stone-300 bg-white p-5 shadow-sm">
          <h3 className="text-sm font-bold text-stone-900">
            {lang === 'ko'
              ? '공식 기출 · 시험기관 공식 모의고사 바로가기 (저작권 준수 외부 링크)'
              : 'Official Past Papers & Test-Maker Mock Portals (External Links)'}
          </h3>
          <p className="mt-1 text-xs text-stone-600">
            {lang === 'ko'
              ? 'ETS·IELTS 등 공식 기출 원문은 저작권 보호 대상이므로 무단 복제하지 않고 공식 연습 링크로 직접 연결합니다.'
              : 'Copyrighted ETS/IELTS official past papers are linked directly to official test-maker portals.'}
          </p>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {OFFICIAL_PAST_LINKS[exam].map((lk) => (
              <a
                key={lk.url}
                href={lk.url}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-between rounded border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs hover:border-[#1B365D]"
              >
                <div>
                  <div className="font-bold text-stone-900">{lk.name}</div>
                  <div className="mt-0.5 text-stone-600">
                    {lang === 'ko' ? lk.descKo : lk.descEn}
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 shrink-0 text-stone-500" />
              </a>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (phase === 'report') {
    const score = reportRecords.filter((r) => r.correct).length;
    const pct = Math.round((score / Math.max(1, reportRecords.length)) * 100);
    return (
      <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
              Official-Style Score &amp; Root-Cause Report
            </div>
            <h2 className="mt-1 font-serif text-2xl font-bold text-stone-900">
              {pick(lang, selectedSet.title)} — {score} / {reportRecords.length} ({pct}%)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPhase('lobby')}
            className="rounded bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white"
          >
            {lang === 'ko' ? '10개 세트 목록으로' : 'Back to 10 Mock Sets'}
          </button>
        </div>

        <div className="mt-4 space-y-2.5">
          {reportRecords.map((r, i) => {
            const cause = inferErrorCause(r, lang);
            return (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded border border-stone-200 bg-[#FAF9F6] px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-stone-500">
                    Q{i + 1} [{r.section.toUpperCase()}]
                  </span>{' '}
                  <strong className="text-stone-900">{pick(lang, r.patternLabel)}</strong>
                  <div className="mt-0.5 text-stone-600">
                    {lang === 'ko' ? '내 답:' : 'Yours:'} <code>{r.userAnswer}</code> ·{' '}
                    {lang === 'ko' ? '정답:' : 'Key:'} <code>{r.correctAnswer}</code> ·{' '}
                    <span className="font-semibold text-[#1B365D]">{cause.tag}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-stone-500">
                    {r.elapsedSec}s / {r.paceLimitSec}s
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-bold ${
                      r.correct
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {r.correct ? 'CORRECT' : 'MISSED'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  if (!current) return null;
  const currentVal = answers[current.id]?.val ?? '';

  return (
    <div className="overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1B365D] px-5 py-2.5 text-xs text-white">
        <span className="font-bold">
          {pick(lang, selectedSet.title)} · Q{idx + 1} / {mockItems.length} ({current.section.toUpperCase()})
        </span>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded bg-white/15 px-2.5 py-1 font-mono font-bold">
            <Clock className="h-3.5 w-3.5" />
            {fmt(remainSec)}
          </span>
          <button
            type="button"
            onClick={() => setPhase('lobby')}
            className="rounded border border-white/25 px-2.5 py-1 text-[11px] font-semibold"
          >
            {lang === 'ko' ? '목록' : 'Exit'}
          </button>
        </div>
      </div>

      <div className="grid divide-y divide-stone-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        <div className="space-y-4 bg-[#FAF9F6] p-6 lg:col-span-7">
          {current.audioScript && (
            <AudioPlayerBar
              lang={lang}
              text={current.audioScript}
              staticAudioUrl={current.audioUrl}
              accent={exam === 'ielts' ? 'uk_male' : 'us_male'}
              speed={playbackSpeed}
              autoPlay={true}
              label={lang === 'ko' ? '모의고사 음원 (진입 즉시 자동 재생)' : 'Mock Audio (Auto-Playing)'}
            />
          )}

          {current.visualType === 'toefl_daily_notice' ? (
            <ToeflDailyNoticeGraphic />
          ) : current.visualType === 'gre_qc_graph' ? (
            <GreQuantDiagramSvg showProofOverlay={false} />
          ) : (
            <>
              <div className="whitespace-pre-line exam-serif text-[15px] leading-7 text-stone-800">
                {current.passage}
              </div>
              {current.visualType === 'ielts_green_roof' && <IeltsGreenRoofDiagramSvg />}
              {current.visualType === 'toefl_campus_map' && <ToeflCampusMapSvg />}
            </>
          )}
        </div>

        <div className="flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <p className="exam-serif text-[15px] font-bold text-stone-900">
              {current.question}
            </p>
            {current.format === 'mcq' && current.choices && (
              <div className="mt-4 space-y-2">
                {current.choices.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({
                        ...prev,
                        [current.id]: { val: c.key, sec: prev[current.id]?.sec ?? 0 },
                      }))
                    }
                    className={`flex w-full items-start gap-3 rounded border p-3 text-left text-sm ${
                      currentVal === c.key
                        ? 'border-[#1B365D] bg-[#EFF4FA]'
                        : 'border-stone-300 bg-white'
                    }`}
                  >
                    <span className="font-mono text-xs font-bold">{c.key}</span>
                    <span>{c.text}</span>
                  </button>
                ))}
              </div>
            )}

            {(current.format === 'short_answer' || current.format === 'build_sentence') && (
              <div className="mt-4">
                {current.format === 'build_sentence' && current.tokens && (
                  <div className="mb-2 flex flex-wrap gap-1.5 text-xs">
                    {current.tokens.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [current.id]: {
                              val: `${prev[current.id]?.val ? `${prev[current.id].val} ` : ''}${t}`,
                              sec: prev[current.id]?.sec ?? 0,
                            },
                          }))
                        }
                        className="rounded border border-stone-300 bg-white px-2.5 py-1 font-serif"
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
                {(current.section === 'writing' ||
                  current.section === 'speaking' ||
                  current.section === 'awa' ||
                  current.correctAnswer === 'WRITING_COMPLETED' ||
                  current.correctAnswer === 'SPEAKING_COMPLETED') ? (
                  <div className="space-y-2">
                    <textarea
                      rows={9}
                      value={currentVal}
                      onChange={(e) =>
                        setAnswers((prev) => ({
                          ...prev,
                          [current.id]: { val: e.target.value, sec: prev[current.id]?.sec ?? 0 },
                        }))
                      }
                      placeholder={
                        current.section === 'speaking'
                          ? lang === 'ko'
                            ? '면접관 질문에 대한 영어 답변 스크립트를 작성하세요 (최소 20단어 이상 권장)...'
                            : 'Type your spoken response outline in English (20+ words)...'
                          : lang === 'ko'
                            ? '실전 에세이 답안을 영어로 작성하세요 (무힌트 엄격 시험 모드 · 최소 40단어 이상 권장)...'
                            : 'Compose your timed essay in English (strict exam mode · 40+ words)...'
                      }
                      className="w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-stone-900 focus:border-[#1B365D] focus:outline-none"
                    />
                    <div className="flex items-center justify-between text-[11px] text-stone-500">
                      <span>
                        {lang === 'ko' ? '실전 엄격 모드 (힌트·사전 비활성)' : 'Strict Exam Mode (No hints)'}
                      </span>
                      <span className="font-mono font-semibold text-stone-700">
                        {currentVal.trim() ? currentVal.trim().split(/\s+/).length : 0}{' '}
                        {lang === 'ko' ? '단어' : 'words'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={currentVal}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [current.id]: { val: e.target.value, sec: prev[current.id]?.sec ?? 0 },
                      }))
                    }
                    placeholder={lang === 'ko' ? '답안을 입력하세요...' : 'Type your answer...'}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
                  />
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex justify-between border-t border-stone-200 pt-4">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => saveAnswerAndMove(idx - 1)}
              className="rounded border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 disabled:opacity-40"
            >
              {lang === 'ko' ? '이전' : 'Previous'}
            </button>
            <button
              type="button"
              onClick={() =>
                saveAnswerAndMove(idx + 1 >= mockItems.length ? 'finish' : idx + 1)
              }
              className="rounded bg-[#1B365D] px-5 py-2 text-xs font-semibold text-white"
            >
              {idx + 1 >= mockItems.length
                ? lang === 'ko'
                  ? '모의고사 제출 및 채점'
                  : 'Finish & Score Mock'
                : lang === 'ko'
                  ? '다음 문항 →'
                  : 'Next →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
