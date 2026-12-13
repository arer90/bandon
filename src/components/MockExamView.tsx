import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Flag,
  Highlighter,
  Layers,
  ListChecks,
  Loader2,
  Play,
  Sparkles,
} from 'lucide-react';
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
    { meta: MockExamSetMeta; questions: ExamQuestion[]; modelUsed: string; blindSolveVerified?: boolean }[]
  >([]);
  const [generatingMock, setGeneratingMock] = useState(false);
  const [mockGenError, setMockGenError] = useState<string | null>(null);
  const [showSourceDrawer, setShowSourceDrawer] = useState(false);
  const [sourceTitle, setSourceTitle] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [convertingSource, setConvertingSource] = useState(false);
  const [selectedSet, setSelectedSet] = useState<MockExamSetMeta>(tenSets[0]);
  const [mockItems, setMockItems] = useState<ExamQuestion[]>(() =>
    buildQuestionsForMockSet(exam, 1)
  );
  const [phase, setPhase] = useState<'lobby' | 'running' | 'report'>('lobby');
  const [idx, setIdx] = useState(0);
  const [remainSec, setRemainSec] = useState(15 * 60);
  const [itemSec, setItemSec] = useState(0);
  const [answers, setAnswers] = useState<Record<string, { val: string; sec: number }>>({});
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({});
  const [hideTimer, setHideTimer] = useState(false);
  const [showReviewDrawer, setShowReviewDrawer] = useState(false);
  const [highlightsByItem, setHighlightsByItem] = useState<Record<string, string[]>>({});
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

  const isOpenItem = (q: ExamQuestion) =>
    q.correctAnswer === 'WRITING_COMPLETED' || q.correctAnswer === 'SPEAKING_COMPLETED' ||
    q.section === 'awa' || q.section === 'speaking' || (q.section === 'writing' && q.format !== 'build_sentence');
  const isOpenRecord = (r: AttemptRecord) => Boolean(mockItems.find(q=>q.id===r.itemId&&isOpenItem(q)));
  const evaluateMockResponse = (q: ExamQuestion, rawVal: string): boolean => {
    const trimmed = rawVal.trim();
    if (isOpenItem(q)) return false;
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
    onCompleteMock(records.filter(r=>!isOpenRecord(r)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, remainSec]);

  const startMockSet = (
    setMeta: MockExamSetMeta,
    customQuestions?: ExamQuestion[],
    customDurationMin?: number
  ) => {
    const seq = customQuestions ?? buildQuestionsForMockSet(exam, setMeta.setNumber);
    setSelectedSet(setMeta);
    setMockItems(seq);
    setIdx(0);
    setAnswers({});
    setFlaggedIds({});
    setHideTimer(false);
    setShowReviewDrawer(false);
    setHighlightsByItem({});
    setRemainSec((customDurationMin ?? Math.max(4, seq.length * 2)) * 60);
    setItemSec(0);
    setPhase('running');
  };

  const startFullLengthCbt = () => {
    // Combine curated sets 1–3 (deduplicated) + timed Writing & Speaking / AWA tasks for an authentic extended CBT simulation
    const seen = new Set<string>();
    const combined: ExamQuestion[] = [];
    for (const setNum of [1, 2, 3]) {
      for (const q of buildQuestionsForMockSet(exam, setNum)) {
        if (!seen.has(q.id)) {
          seen.add(q.id);
          combined.push(q);
        }
      }
    }
    if (exam === 'gre') {
      combined.push({
        id: `full_gre_awa_${Date.now()}`,
        taskId: 'full_cbt_gre',
        exam,
        section: 'awa',
        format: 'short_answer',
        paceSec: 600,
        patternTag: 'gre_full_cbt_awa',
        patternLabel: { ko: '체험 CBT · AWA Issue 에세이', en: 'Short Preview CBT · AWA Issue' },
        subType: 'Official-Style Full CBT · AWA',
        title: 'GRE Issue Task · Public Research Allocation',
        passage:
          'Issue Statement: "Governments should allocate public research funding primarily to projects with demonstrable short-term economic benefits rather than open-ended basic science."\n\nWrite a structured essay stating your position, supporting it with specific reasons, and addressing a strong counterargument.',
        question: 'Compose your timed GRE AWA essay below (strict CBT mode).',
        correctAnswer: 'WRITING_COMPLETED',
        evidenceSpan: 'Evaluated on thesis depth, counterargument, and completion.',
        ruleTitle: { ko: 'GRE AWA 논증 구조', en: 'GRE AWA Structure' },
        ruleSummary: { ko: '입장·근거·반론 검토 구조로 작성하세요.', en: 'State position, reasons, and counterargument.' },
        explanation: { ko: '풀렝스 AWA 응답이 기록되었습니다.', en: 'Full-length AWA response recorded.' },
      });
    } else {
      combined.push(
        {
          id: `full_${exam}_wr_${Date.now()}`,
          taskId: `full_cbt_${exam}`,
          exam,
          section: 'writing',
          format: 'short_answer',
          paceSec: 420,
          patternTag: `${exam}_full_cbt_wr`,
          patternLabel: { ko: '체험 CBT · Writing', en: 'Short Preview CBT · Writing' },
          subType: 'Official-Style Full CBT · WR',
          title: 'Academic Discussion · AI Tutors vs. Seminar Office Hours',
          passage:
            'Your professor asks: "Universities increasingly deploy 24/7 AI writing tutors alongside traditional professor office hours. Should universities expand funding for AI tutors or prioritize hiring more human seminar instructors?"\n\nWrite a well-structured response (100–180 words) with clear stance, concrete example, and concession.',
          question: 'Compose your timed Writing response below (strict CBT mode).',
          correctAnswer: 'WRITING_COMPLETED',
          evidenceSpan: 'Evaluated on thesis clarity, example specificity, and completion.',
          ruleTitle: { ko: '실전 Writing 구성', en: 'Timed Writing Structure' },
          ruleSummary: { ko: '입장·구체적 사례·반론 수용 순으로 작성하세요.', en: 'State position, example, and concession.' },
          explanation: { ko: '풀렝스 Writing 응답이 기록되었습니다.', en: 'Full-length Writing response recorded.' },
        },
        {
          id: `full_${exam}_sp_${Date.now()}`,
          taskId: `full_cbt_${exam}`,
          exam,
          section: 'speaking',
          format: 'short_answer',
          paceSec: 120,
          patternTag: `${exam}_full_cbt_sp`,
          patternLabel: { ko: '체험 CBT · Speaking', en: 'Short Preview CBT · Speaking' },
          subType: 'Official-Style Full CBT · SP',
          title: 'Virtual Interview · Hybrid Work & Urban Transit',
          audioScript:
            'Examiner: Now that hybrid work is widespread, do you think cities should invest more in neighborhood off-peak buses or continue expanding peak-hour commuter rail? Explain your view with one specific reason.',
          passage:
            '[Examiner Voice Playing] Listen to the question above and enter your spoken response script (recommended 35–80 words, clear stance + 1 concrete reason).',
          question: 'Enter your timed Speaking response below (strict CBT mode).',
          correctAnswer: 'SPEAKING_COMPLETED',
          evidenceSpan: 'Evaluated on clear stance and coherent reasoning.',
          ruleTitle: { ko: '실전 Speaking 구성', en: 'Timed Speaking Structure' },
          ruleSummary: { ko: '결론 1문장 → 이유 1개 → 예시 순으로 작성하세요.', en: 'Lead with stance, reason, and example.' },
          explanation: { ko: '풀렝스 Speaking 응답이 기록되었습니다.', en: 'Full-length Speaking response recorded.' },
        }
      );
    }

    const fullMeta: MockExamSetMeta = {
      id: `full_cbt_${exam}_${Date.now()}`,
      exam,
      setNumber: 99,
      title: {
        ko: `${exam.toUpperCase()} 실전 체험 CBT (${combined.length}문항 · 전 영역)`,
        en: `${exam.toUpperCase()} Short Preview CBT (${combined.length}Q · All Skills)`,
      },
      theme: {
        ko: '마크·검토 화면·형광펜·타이머 숨기기 지원 · 00:00 자동 제출',
        en: 'Flag · Review Screen · Highlighter · Hide Timer · Auto-Submit at 00:00',
      },
      difficulty: 'Hard',
      durationMinutes: 30,
      officialBreakdown: tenSets[0].officialBreakdown,
    };
    startMockSet(fullMeta, combined, 30);
  };

  const handleConvertSourceToMock = async () => {
    if (sourceText.trim().length < 80) {
      setMockGenError(
        lang === 'ko'
          ? '변환할 영문 기사·논문 초록·학습 자료를 최소 80자 이상 붙여넣어 주세요.'
          : 'Paste at least 80 characters of English material.'
      );
      return;
    }
    setConvertingSource(true);
    setMockGenError(null);
    try {
      const r = await fetch('/api/v1/open-content/from-source', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          exam,
          sourceTitle: sourceTitle.trim() || 'My Study Material',
          sourceText: sourceText.trim(),
          model: selectedModel,
          lang,
        }),
      });
      const j = (await r.json()) as {
        ok: boolean;
        error?: string;
        setId?: string;
        setTitle?: string;
        modelUsed?: string;
        blindSolveVerified?: boolean;
        questions?: ExamQuestion[];
      };
      if (r.ok && j.ok && Array.isArray(j.questions) && j.questions.length > 0) {
        const meta: MockExamSetMeta = {
          id: j.setId || `src_mock_${Date.now()}`,
          exam,
          setNumber: 20 + aiMockSets.length + 1,
          title: {
            ko: `내 자료 시험 · ${j.setTitle}`,
            en: `My Material · ${j.setTitle}`,
          },
          theme: {
            ko: `${j.blindSolveVerified ? '✓ AI 교차검증 통과 · ' : ''}붙여넣은 자료 기반 전 영역 CBT`,
            en: `${j.blindSolveVerified ? '✓ Blind-Solve Verified · ' : ''}Generated from your material`,
          },
          difficulty: 'Standard',
          durationMinutes: Math.max(8, j.questions.length * 3),
          officialBreakdown: tenSets[0].officialBreakdown,
        };
        setAiMockSets((prev) => [
          {
            meta,
            questions: j.questions!,
            modelUsed: j.modelUsed || 'source-ai',
            blindSolveVerified: j.blindSolveVerified,
          },
          ...prev,
        ]);
        setShowSourceDrawer(false);
        startMockSet(meta, j.questions, Math.max(8, j.questions.length * 3));
        return;
      }
      setMockGenError(j.error || (lang === 'ko' ? '자료 변환에 실패했습니다.' : 'Conversion failed.'));
    } catch {
      setMockGenError(lang === 'ko' ? '네트워크 오류가 발생했습니다.' : 'Network error.');
    } finally {
      setConvertingSource(false);
    }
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
          blindSolveVerified?: boolean;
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
              ko: `${j.blindSolveVerified ? '✓ AI 교차검증 통과 · ' : ''}전 영역 무힌트 엄격 시험 모드`,
              en: `${j.blindSolveVerified ? '✓ Blind-Solve Verified · ' : ''}Strict All-Skills Exam Mode`,
            },
            difficulty: 'Standard',
            durationMinutes: Math.max(8, j.questions.length * 3),
            officialBreakdown: tenSets[0].officialBreakdown,
          };
          setAiMockSets((prev) => [
            { meta, questions: j.questions, modelUsed: j.modelUsed, blindSolveVerified: j.blindSolveVerified },
            ...prev,
          ]);
          startMockSet(meta, j.questions, Math.max(8, j.questions.length * 3));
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
      onCompleteMock(records.filter(r=>!isOpenRecord(r)));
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
                {exam.toUpperCase()} · Short CBT Practice (Original Items)
              </div>
              <h2 className="mt-1 font-serif text-2xl font-bold text-stone-900">
                {lang === 'ko'
                  ? `${exam.toUpperCase()} 유형 체험 모의`
                  : `${exam.toUpperCase()} Short Practice Mocks`}
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                {lang === 'ko'
                  ? '같은 소규모 문항은행을 다른 순서로 풀어 보는 체험입니다. 정규 길이 시험이나 서로 다른 모의 세트가 아니에요.'
                  : 'These short previews share an item bank in different orders. They are not independent full-length forms.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startFullLengthCbt}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142947]"
              >
                <Layers className="h-3.5 w-3.5" />
                {lang === 'ko' ? '실전 체험 CBT (30분)' : 'Short Preview CBT (30m)'}
              </button>
              <button
                type="button"
                disabled={generatingMock}
                onClick={() => void handleGenerateAiMockSet()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#1B365D] bg-[#EFF4FA] px-3.5 py-2 text-xs font-semibold text-[#1B365D] hover:bg-[#e1ecf8] disabled:opacity-50"
              >
                {generatingMock ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {generatingMock
                  ? lang === 'ko'
                    ? 'AI 전 영역 생성 중...'
                    : 'Generating All-Skills...'
                  : exam === 'gre'
                    ? lang === 'ko'
                      ? 'AI 전 영역 모의 (VR·QR·AWA)'
                      : 'AI All-Skills (VR·QR·AWA)'
                    : lang === 'ko'
                      ? 'AI 전 영역 모의 (RC·LC·WR·SP)'
                      : 'AI All-Skills (RC·LC·WR·SP)'}
              </button>
              <button
                type="button"
                onClick={() => setShowSourceDrawer((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition ${
                  showSourceDrawer
                    ? 'border-[#1B365D] bg-stone-900 text-white'
                    : 'border-stone-300 bg-white text-stone-800 hover:border-[#1B365D]'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                {lang === 'ko' ? '내 자료로 시험 만들기' : 'My Material → Exam'}
              </button>
            </div>
          </div>

          {showSourceDrawer && (
            <div className="mt-4 space-y-3 rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-stone-900">
                    {lang === 'ko'
                      ? '내 영어 자료 → 전 영역 실전 모의고사 즉시 변환'
                      : 'Convert Your English Article / Paper / Notes Into an All-Skills Exam'}
                  </strong>
                  <p className="mt-0.5 text-[11px] text-stone-600">
                    {lang === 'ko'
                      ? '관심 있는 영문 기사·전공 논문 초록·강의 노트를 붙여넣으면 RC·LC(음성 강의)·WR·SP(면접관 음성) 실전 시험 세트로 즉시 변환하고 AI 교차검증까지 마칩니다.'
                      : 'Paste any English article, paper abstract, or lecture note to generate a blind-solve verified RC·LC·WR·SP exam set with live Neural audio.'}
                  </p>
                </div>
              </div>
              <input
                type="text"
                value={sourceTitle}
                onChange={(e) => setSourceTitle(e.target.value)}
                placeholder={lang === 'ko' ? '자료 제목 (예: Climate Policy Paper Abstract)' : 'Material title (optional)'}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#1B365D] focus:outline-none"
              />
              <textarea
                rows={4}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder={
                  lang === 'ko'
                    ? '여기에 영문 지문, 논문 초록, 뉴스 기사 본문 등을 붙여넣으세요 (최소 80자 이상)...'
                    : 'Paste English text, abstract, or notes here (min 80 chars)...'
                }
                className="w-full rounded-lg border border-stone-300 bg-white p-3 text-xs leading-relaxed focus:border-[#1B365D] focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-stone-500">
                  {sourceText.trim().length} / 4000 chars
                </span>
                <button
                  type="button"
                  disabled={convertingSource || sourceText.trim().length < 80}
                  onClick={() => void handleConvertSourceToMock()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-40"
                >
                  {convertingSource ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {convertingSource
                    ? lang === 'ko'
                      ? '전 영역 시험 변환 · 교차검증 중...'
                      : 'Converting & Verifying...'
                    : lang === 'ko'
                      ? '전 영역 모의고사로 즉시 변환'
                      : 'Convert & Start CBT Mock'}
                </button>
              </div>
            </div>
          )}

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
    const autoScored=reportRecords.filter(r=>!isOpenRecord(r));
    const score = autoScored.filter((r) => r.correct).length;
    const pct = autoScored.length?Math.round((score / autoScored.length) * 100):null;
    return (
      <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
              BandOn Practice · Keyed Results
            </div>
            <h2 className="mt-1 font-serif text-2xl font-bold text-stone-900">
              {pick(lang, selectedSet.title)} — {score} / {autoScored.length} {pct!==null?`(${pct}%)`:''}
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
            const open=isOpenRecord(r);
            const cause = open?null:inferErrorCause(r, lang);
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
                    {!open&&<>{lang === 'ko' ? '정답:' : 'Key:'} <code>{r.correctAnswer}</code> ·{' '}
                    <span className="font-semibold text-[#1B365D]">{cause?.tag}</span></>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-stone-500">
                    {r.elapsedSec}s / {r.paceLimitSec}s
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-bold ${
                      open?'bg-stone-100 text-stone-700':r.correct
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {open?(lang==='ko'?'서술·말하기 미채점':'OPEN RESPONSE · NOT GRADED'):r.correct ? '+ CORRECT' : '− MISSED'}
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
  const currentHighlights = highlightsByItem[current.id] ?? [];

  const handleHighlightSelection = () => {
    const sel = window.getSelection()?.toString().trim() ?? '';
    if (sel.length < 3 || sel.length > 140) return;
    setHighlightsByItem((prev) => {
      const existing = prev[current.id] ?? [];
      if (existing.includes(sel)) return prev;
      return { ...prev, [current.id]: [...existing.slice(-7), sel] };
    });
    window.getSelection()?.removeAllRanges();
  };

  const renderHighlightedPassage = (raw: string) => {
    if (currentHighlights.length === 0) return raw;
    const escaped = currentHighlights
      .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('|');
    const regex = new RegExp(`(${escaped})`, 'gi');
    const parts = raw.split(regex);
    return parts.map((part, i) =>
      currentHighlights.some((h) => h.toLowerCase() === part.toLowerCase()) ? (
        <mark key={i} className="rounded bg-amber-200/80 px-0.5 text-stone-900">
          {part}
        </mark>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1B365D] px-5 py-2.5 text-xs text-white">
        <span className="font-semibold">
          {pick(lang, selectedSet.title)} · Q{idx + 1} / {mockItems.length} ({current.section.toUpperCase()})
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              setFlaggedIds((prev) => ({ ...prev, [current.id]: !prev[current.id] }))
            }
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition ${
              flaggedIds[current.id]
                ? 'bg-amber-400 text-stone-950'
                : 'border border-white/25 text-white hover:bg-white/10'
            }`}
            title={lang === 'ko' ? '나중에 다시 볼 문항 마크' : 'Flag item for review'}
          >
            <Flag className="h-3 w-3" />
            {flaggedIds[current.id]
              ? lang === 'ko'
                ? '마크됨'
                : 'Flagged'
              : lang === 'ko'
                ? '마크'
                : 'Flag'}
          </button>
          <button
            type="button"
            onClick={() => setShowReviewDrawer((v) => !v)}
            className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-semibold transition ${
              showReviewDrawer
                ? 'bg-white text-[#1B365D]'
                : 'border border-white/25 text-white hover:bg-white/10'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            {lang === 'ko' ? '문항 검토' : 'Review'}
          </button>
          <button
            type="button"
            onClick={() => setHideTimer((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded bg-white/15 px-2.5 py-1 font-mono font-semibold hover:bg-white/20"
            title={lang === 'ko' ? '타이머 숨기기/보이기 (시간은 계속 진행)' : 'Hide/Show Timer (keeps running)'}
          >
            <Clock className="h-3.5 w-3.5" />
            {hideTimer ? '--:--' : fmt(remainSec)}
            {hideTimer ? <Eye className="h-3 w-3 opacity-80" /> : <EyeOff className="h-3 w-3 opacity-70" />}
          </button>
          <button
            type="button"
            onClick={() => setPhase('lobby')}
            className="rounded border border-white/25 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/10"
          >
            {lang === 'ko' ? '나가기' : 'Exit'}
          </button>
        </div>
      </div>

      {/* Official ETS/IELTS CBT Review Screen Drawer */}
      {showReviewDrawer && (
        <div className="border-b border-stone-200 bg-stone-50 px-5 py-3.5 text-xs">
          <div className="mb-2 flex items-center justify-between">
            <strong className="text-stone-900">
              {lang === 'ko'
                ? '문항 검토 화면 (클릭하여 즉시 이동)'
                : 'CBT Review Screen (Click any item to jump)'}
            </strong>
            <span className="font-mono text-[11px] text-stone-500">
              {Object.values(answers).filter((a) => a.val.trim().length > 0).length} / {mockItems.length}{' '}
              {lang === 'ko' ? '응답 완료' : 'answered'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
            {mockItems.map((q, qIndex) => {
              const answered = Boolean(answers[q.id]?.val?.trim());
              const flagged = Boolean(flaggedIds[q.id]);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    saveAnswerAndMove(qIndex);
                    setShowReviewDrawer(false);
                  }}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-left font-mono text-[11px] transition ${
                    qIndex === idx
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : answered
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                        : 'border-stone-300 bg-white text-stone-700 hover:border-stone-500'
                  }`}
                >
                  <span>
                    Q{qIndex + 1} {q.section.slice(0, 2).toUpperCase()}
                  </span>
                  <span>{flagged ? '⚑' : answered ? '✓' : '·'}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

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

          {/* Authentic CBT Passage Highlighter Toolbar (NO definitions/hints!) */}
          <div className="flex items-center justify-between text-[11px] text-stone-500">
            <span>
              {lang === 'ko'
                ? '지문 드래그 후 형광펜 표시 가능 (사전·힌트 없음)'
                : 'Drag text to highlight (Strict CBT: no dictionary)'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleHighlightSelection}
                className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2 py-0.5 font-semibold text-stone-700 hover:border-amber-400 hover:bg-amber-50"
              >
                <Highlighter className="h-3 w-3 text-amber-600" />
                {lang === 'ko' ? '형광펜' : 'Highlight'}
              </button>
              {currentHighlights.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setHighlightsByItem((prev) => ({ ...prev, [current.id]: [] }))
                  }
                  className="text-stone-400 hover:text-stone-700"
                >
                  {lang === 'ko' ? '지우기' : 'Clear'}
                </button>
              )}
            </div>
          </div>

          {current.visualType === 'toefl_daily_notice' ? (
            <ToeflDailyNoticeGraphic />
          ) : current.visualType === 'gre_qc_graph' ? (
            <GreQuantDiagramSvg showProofOverlay={false} />
          ) : (
            <>
              <div className="whitespace-pre-line exam-serif text-[15px] leading-7 text-stone-800">
                {renderHighlightedPassage(current.passage)}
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
