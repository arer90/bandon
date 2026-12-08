import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Loader2,
  Lock,
  Mic,
  MicOff,
  Shuffle,
} from 'lucide-react';
import type { ExamTrack, Lang } from '../types/bandon';
import type { AttemptRecord, ExamSection } from '../data/examBank';
import {
  DIAGNOSTIC_FIVE_FORMS,
  getExamAdaptedSectionLabel,
  pickRandomDiagnosticForm,
  shuffleFoundationPool,
  type DiagnosticFormPool,
  type FoundationDiagnosticItem,
} from '../data/diagnosticPools';
import { startLiveEnglishStt, type LiveSttHandle } from '../engines/liveSpeechStt';
import { pick } from '../i18n/translations';
import { AudioPlayerBar } from './AudioPlayerBar';

interface DiagnosticViewProps {
  lang: Lang;
  exam: ExamTrack;
  focusSections: ExamSection[];
  selectedModel: 'qwen3:8b' | 'gpt-oss:20b';
  playbackSpeed: number;
  onCompleteDiagnostic: (attempts: AttemptRecord[]) => void;
  onSaveSpokenLog: (prompt: string, transcript: string) => void;
  onLockWeakSections: (sections: ExamSection[]) => void;
  onCancel: () => void;
}

type Stage1Slot = 'rc' | 'lc' | 'wr' | 'sp';

/**
 * arer90's Exact 2-Stage 15-Minute Diagnostic:
 * - 5 Distinct Randomized Hard Forms (Form A ~ Form E) — never the same fixed set!
 * - Stage 1 (12 min): 4 skills × 1 challenging 3-min session (RC 3m · LC 3m [100% MCQ] · WR 3m [blank editor] · SP 3m/45s [CBT center stage, blank response])
 * - Stage 2 (UNTIMED): Core Vocabulary · Grammar · Sentence Decoding — solve as many as you want with NO timer pressure, stop whenever ready!
 */
export const DiagnosticView: React.FC<DiagnosticViewProps> = ({
  lang,
  exam,
  focusSections,
  selectedModel,
  playbackSpeed,
  onCompleteDiagnostic,
  onSaveSpokenLog,
  onLockWeakSections,
  onCancel,
}) => {
  const [formPool, setFormPool] = useState<DiagnosticFormPool>(() => pickRandomDiagnosticForm());
  const [foundationQueue, setFoundationQueue] = useState<FoundationDiagnosticItem[]>(() =>
    shuffleFoundationPool()
  );

  // Build Stage 1 slots respecting focusSections lock (or all 4 by default)
  const stage1Slots: Stage1Slot[] = (() => {
    const all: Stage1Slot[] = exam === 'gre' ? ['rc', 'lc', 'wr'] : ['rc', 'lc', 'wr', 'sp'];
    if (focusSections.length === 0) return all;
    const mapped = all.filter((slot) => {
      if (slot === 'rc') return focusSections.includes('reading') || focusSections.includes('verbal');
      if (slot === 'lc') return focusSections.includes('listening') || focusSections.includes('quant');
      if (slot === 'wr') return focusSections.includes('writing') || focusSections.includes('awa');
      return focusSections.includes('speaking');
    });
    return mapped.length > 0 ? mapped : all;
  })();

  const [phase, setPhase] = useState<'stage1' | 'stage2' | 'finished'>('stage1');
  const [slotIdx, setSlotIdx] = useState(0);
  const [fndIdx, setFndIdx] = useState(0);

  // Stage 1: 3 minutes (180s) per hard session; Speaking has 45s countdown inside its 3m slot
  const [sectionRemainSec, setSectionRemainSec] = useState(180);
  const [itemElapsedSec, setItemElapsedSec] = useState(0);

  // Clean BLANK inputs (NEVER pre-filled with sample answers!)
  const [mcqChoice, setMcqChoice] = useState('');
  const [wrEssay, setWrEssay] = useState('');
  const [spResponse, setSpResponse] = useState('');
  const [spInterim, setSpInterim] = useState('');
  const [spRemainSec, setSpRemainSec] = useState(45);
  const [spTimerActive, setSpTimerActive] = useState(false);
  const sttRef = useRef<LiveSttHandle | null>(null);

  const stopDiagStt = () => {
    if (sttRef.current) {
      sttRef.current.stop();
      sttRef.current = null;
    }
  };

  const startDiagSpeakingAuto = () => {
    setSpTimerActive(true);
    stopDiagStt();
    sttRef.current = startLiveEnglishStt({
      locale: exam === 'ielts' ? 'en-GB' : 'en-US',
      onUpdate: (finalTxt, interim) => {
        setSpResponse(finalTxt);
        setSpInterim(interim);
      },
    });
  };

  useEffect(() => () => stopDiagStt(), []);

  const [gradingAi, setGradingAi] = useState(false);
  const [collected, setCollected] = useState<AttemptRecord[]>([]);

  const currentSlot = stage1Slots[slotIdx];
  const currentFoundation = foundationQueue[fndIdx];

  // Auto-start Speaking timer + live voice STT cleanly when entering the Speaking step
  useEffect(() => {
    if (phase !== 'stage1' || currentSlot !== 'sp') {
      stopDiagStt();
      return;
    }
    const safety = window.setTimeout(() => {
      if (!spTimerActive) startDiagSpeakingAuto();
    }, 5500);
    return () => window.clearTimeout(safety);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, currentSlot]);

  // Stage 1 countdown (Stage 2 has ZERO timer!)
  useEffect(() => {
    if (phase !== 'stage1') return;
    const t = window.setInterval(() => {
      setSectionRemainSec((s) => Math.max(0, s - 1));
      setItemElapsedSec((s) => s + 1);
      if (currentSlot === 'sp' && spTimerActive) {
        setSpRemainSec((s) => Math.max(0, s - 1));
      }
    }, 1000);
    return () => window.clearInterval(t);
  }, [phase, slotIdx, currentSlot, spTimerActive]);

  const handleRerollRandomForm = () => {
    const next = pickRandomDiagnosticForm(formPool.formId);
    setFormPool(next);
    setFoundationQueue(shuffleFoundationPool());
    setPhase('stage1');
    setSlotIdx(0);
    setFndIdx(0);
    setSectionRemainSec(180);
    setItemElapsedSec(0);
    setMcqChoice('');
    setWrEssay('');
    setSpResponse('');
    setSpRemainSec(45);
    setSpTimerActive(false);
    setCollected([]);
  };

  const fmt = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const pushStage1RecordAndAdvance = (rec: AttemptRecord) => {
    const nextCollected = [...collected, rec];
    setCollected(nextCollected);
    setMcqChoice('');
    setWrEssay('');
    setSpResponse('');
    setItemElapsedSec(0);
    setSectionRemainSec(180);
    setSpRemainSec(45);
    setSpTimerActive(false);

    if (slotIdx + 1 < stage1Slots.length) {
      setSlotIdx(slotIdx + 1);
    } else {
      // Transition cleanly into Stage 2 (Untimed Foundation: Vocab · Grammar · Decoding)
      setPhase('stage2');
    }
  };

  const handleSubmitStage1 = async () => {
    if (currentSlot === 'rc') {
      const q = formPool.rcHard;
      const correct = mcqChoice === q.correctAnswer;
      pushStage1RecordAndAdvance({
        id: `diag_${Date.now()}_rc`,
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        source: 'diagnostic',
        exam,
        section: exam === 'gre' ? 'verbal' : 'reading',
        itemId: q.id,
        patternTag: q.patternTag,
        patternLabel: q.patternLabel,
        correct,
        elapsedSec: Math.max(1, itemElapsedSec),
        paceLimitSec: 180,
        userAnswer: mcqChoice || '(미응답)',
        correctAnswer: q.correctAnswer,
      });
      return;
    }

    if (currentSlot === 'lc') {
      const q = formPool.lcHard;
      const correct = mcqChoice === q.correctAnswer;
      pushStage1RecordAndAdvance({
        id: `diag_${Date.now()}_lc`,
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        source: 'diagnostic',
        exam,
        section: exam === 'gre' ? 'quant' : 'listening',
        itemId: q.id,
        patternTag: q.patternTag,
        patternLabel: q.patternLabel,
        correct,
        elapsedSec: Math.max(1, itemElapsedSec),
        paceLimitSec: 180,
        userAnswer: mcqChoice || '(미응답)',
        correctAnswer: q.correctAnswer,
      });
      return;
    }

    if (currentSlot === 'wr') {
      setGradingAi(true);
      const trimmed = wrEssay.trim();
      const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
      const hasCounter = /\b(however|although|admittedly|nevertheless|while|yet)\b/i.test(trimmed);
      let band = wordCount < 15 ? 4.0 : hasCounter && wordCount >= 40 ? 6.5 : 5.5;

      if (wordCount >= 15) {
        try {
          const res = await fetch('/api/v1/local-llm/writing-coach', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              essay: trimmed,
              model: selectedModel,
              policy: { exam, feedbackDepth: 'top2', wordUpgradeEnabled: true },
              lang,
            }),
          });
          if (res.ok) {
            const j = (await res.json()) as { parsed?: { estimatedBand?: number } };
            if (typeof j.parsed?.estimatedBand === 'number') band = j.parsed.estimatedBand;
          }
        } catch {
          // fallback deterministic band
        }
      }
      setGradingAi(false);

      pushStage1RecordAndAdvance({
        id: `diag_${Date.now()}_wr`,
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        source: 'diagnostic',
        exam,
        section: exam === 'gre' ? 'awa' : 'writing',
        itemId: formPool.wrPrompt.id,
        patternTag: `${exam}_writing_counterarg`,
        patternLabel: {
          ko: `${exam.toUpperCase()} WR 하드 (3분 · Form ${formPool.formId})`,
          en: `${exam.toUpperCase()} Hard WR (3m · Form ${formPool.formId})`,
        },
        correct: band >= 6.5 && hasCounter,
        elapsedSec: Math.max(1, itemElapsedSec),
        paceLimitSec: 180,
        userAnswer: wordCount === 0 ? '(미작성)' : `${wordCount} words · Est. Band ${band.toFixed(1)}`,
        correctAnswer: hasCounter ? 'Counterargument + 40+ words' : 'Needs concession/counterargument',
      });
      return;
    }

    if (currentSlot === 'sp') {
      stopDiagStt();
      setSpTimerActive(false);
      setGradingAi(true);
      const trimmed = `${spResponse} ${spInterim}`.trim();
      setSpInterim('');
      if (trimmed.length >= 8) {
        onSaveSpokenLog(formPool.spPrompt.prompt, trimmed);
      }
      const wordCount = trimmed ? trimmed.split(/\s+/).length : 0;
      let band = wordCount < 10 ? 4.5 : wordCount >= 30 ? 6.5 : 5.5;

      if (wordCount >= 10) {
        try {
          const res = await fetch('/api/v1/local-llm/speaking-coach', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              exam,
              prompt: formPool.spPrompt.prompt,
              transcript: trimmed,
              model: selectedModel,
              lang,
            }),
          });
          if (res.ok) {
            const j = (await res.json()) as { feedback?: { estimatedBand?: number } };
            if (typeof j.feedback?.estimatedBand === 'number') band = j.feedback.estimatedBand;
          }
        } catch {
          // fallback
        }
      }
      setGradingAi(false);

      pushStage1RecordAndAdvance({
        id: `diag_${Date.now()}_sp`,
        timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        source: 'diagnostic',
        exam,
        section: 'speaking',
        itemId: formPool.spPrompt.id,
        patternTag: `${exam}_speaking_fluency`,
        patternLabel: {
          ko: `${exam.toUpperCase()} SP 하드 (45초 · Form ${formPool.formId})`,
          en: `${exam.toUpperCase()} Hard SP (45s · Form ${formPool.formId})`,
        },
        correct: band >= 6.5,
        elapsedSec: Math.max(1, itemElapsedSec),
        paceLimitSec: 45,
        userAnswer: wordCount === 0 ? '(미응답)' : `${wordCount} words · Est. Band ${band.toFixed(1)}`,
        correctAnswer: 'Band 6.5+ fluency & concrete example',
      });
    }
  };

  const handleSubmitFoundationItem = () => {
    if (!currentFoundation) return;
    const correct = mcqChoice === currentFoundation.correctAnswer;
    const nextRec: AttemptRecord = {
      id: `diag_fnd_${Date.now()}_${fndIdx}`,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      source: 'diagnostic',
      exam,
      section: exam === 'gre' ? 'verbal' : 'reading',
      itemId: currentFoundation.id,
      patternTag: currentFoundation.patternTag,
      patternLabel: currentFoundation.patternLabel,
      correct,
      elapsedSec: 1,
      paceLimitSec: 999, // Untimed!
      userAnswer: mcqChoice || '(미응답)',
      correctAnswer: currentFoundation.correctAnswer,
    };
    const nextList = [...collected, nextRec];
    setCollected(nextList);
    setMcqChoice('');

    if (fndIdx + 1 >= foundationQueue.length) {
      setPhase('finished');
      onCompleteDiagnostic(nextList);
    } else {
      setFndIdx(fndIdx + 1);
    }
  };

  const handleFinishAnytime = () => {
    setPhase('finished');
    onCompleteDiagnostic(collected);
  };

  // ===================== FINISHED SUMMARY =====================
  if (phase === 'finished') {
    const passCount = collected.filter((c) => c.correct).length;
    const weakSections = Array.from(
      new Set(collected.filter((c) => !c.correct).map((c) => c.section))
    );
    return (
      <div className="mx-auto max-w-3xl rounded-md border border-stone-300 bg-white p-6 shadow-sm">
        <div className="border-b border-stone-200 pb-4">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
            {exam.toUpperCase()} · Diagnostic Complete (Random Pool Form {formPool.formId} / 5)
          </div>
          <h2 className="mt-1 font-serif text-2xl font-bold text-stone-900">
            {lang === 'ko'
              ? `진단 완료 — ${passCount} / ${collected.length} 통과`
              : `Diagnostic Complete — ${passCount} / ${collected.length} Passed`}
          </h2>
          <p className="mt-1 text-xs text-stone-600">
            {lang === 'ko'
              ? '1단계(12분 영역별 하드 세션)와 2단계(무제한 기초 어휘·문법·해독) 결과가 개인 보드 매트릭스에 자동 저장되었습니다.'
              : 'Both Stage 1 (12m Hard Sessions) and Stage 2 (Untimed Foundation) results are logged on your Personal Board.'}
          </p>
        </div>

        <div className="mt-4 space-y-2">
          {collected.map((rec, i) => (
            <div
              key={rec.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded border border-stone-200 bg-[#FAF9F6] px-4 py-2.5 text-xs"
            >
              <div>
                <span className="font-mono font-bold text-stone-500">
                  #{i + 1} [{rec.section.toUpperCase()}]
                </span>{' '}
                <strong className="text-stone-900">{pick(lang, rec.patternLabel)}</strong>
                <div className="mt-0.5 text-stone-600">
                  {lang === 'ko' ? '내 답:' : 'Yours:'} <code>{rec.userAnswer}</code> ·{' '}
                  {lang === 'ko' ? '기준:' : 'Key:'} <code>{rec.correctAnswer}</code>
                </div>
              </div>
              <span
                className={`rounded px-2 py-0.5 font-bold ${
                  rec.correct
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-rose-100 text-rose-900'
                }`}
              >
                {rec.correct ? 'PASS' : 'WEAK'}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleRerollRandomForm}
            className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Shuffle className="h-3.5 w-3.5" />
            {lang === 'ko' ? '다른 랜덤 세트로 다시 진단' : 'Try Another Random Form'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {weakSections.length > 0 && (
              <button
                type="button"
                onClick={() => onLockWeakSections(weakSections)}
                className="inline-flex items-center gap-1.5 rounded border border-[#1B365D] bg-[#EFF4FA] px-4 py-2.5 text-xs font-semibold text-[#1B365D]"
              >
                <Lock className="h-3.5 w-3.5" />
                {lang === 'ko'
                  ? `취약 영역(${weakSections.map((s) => s.toUpperCase()).join('·')})만 집중 잠금`
                  : `Lock Weak Skills`}
              </button>
            )}
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white"
            >
              <Check className="h-4 w-4" />
              {lang === 'ko' ? '개인 보드에서 분석 확인' : 'Open Personal Board'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===================== STAGE 2: UNTIMED FOUNDATION (VOCAB · GRAMMAR · DECODING) =====================
  if (phase === 'stage2' && currentFoundation) {
    return (
      <div className="mx-auto max-w-4xl overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1B365D] px-5 py-3 text-xs text-white">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-bold text-emerald-200">
              STAGE 2 · 시간 제한 없음 (Untimed)
            </span>
            <span className="font-bold">
              {lang === 'ko'
                ? '기초 어휘 · 문법 · 문장해독 (할 수 있을 만큼 자유롭게 풀기)'
                : 'Core Vocab · Grammar · Sentence Decoding (Untimed)'}
            </span>
            <span className="rounded bg-white/15 px-2 py-0.5 font-mono">
              {fndIdx + 1} / {foundationQueue.length}
            </span>
          </div>

          <button
            type="button"
            onClick={handleFinishAnytime}
            className="rounded bg-white px-3 py-1.5 text-xs font-bold text-[#1B365D] hover:bg-stone-100"
          >
            {lang === 'ko' ? '여기까지 풀고 진단 완료하기' : 'Finish & View Report'}
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex items-center justify-between border-b border-stone-200 pb-3">
            <span className="rounded bg-[#EFF4FA] px-2.5 py-1 text-xs font-bold text-[#1B365D]">
              {pick(lang, currentFoundation.categoryLabel)}
            </span>
            <span className="text-xs text-stone-500">
              {lang === 'ko'
                ? '시간 제한이 없습니다 · 원할 때 우측 상단 [진단 완료하기]를 누르세요.'
                : 'No time limit — solve as many as you like and finish anytime.'}
            </span>
          </div>

          <div className="rounded-md border border-stone-300 bg-[#FAF9F6] p-5 exam-serif text-base leading-relaxed text-stone-900">
            “{currentFoundation.stem}”
          </div>

          <p className="text-sm font-bold text-stone-900">{currentFoundation.question}</p>

          <div className="space-y-2">
            {currentFoundation.choices.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setMcqChoice(c.key)}
                className={`flex w-full items-start gap-3 rounded border p-3.5 text-left text-sm transition ${
                  mcqChoice === c.key
                    ? 'border-[#1B365D] bg-[#EFF4FA]'
                    : 'border-stone-300 bg-white hover:border-stone-500'
                }`}
              >
                <span className="font-mono text-xs font-bold text-[#1B365D]">{c.key}</span>
                <span className="text-stone-800">{c.text}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-4">
            <button
              type="button"
              onClick={handleFinishAnytime}
              className="rounded border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
            >
              {lang === 'ko' ? '충분히 풀었어요 → 결과 보기' : 'Stop Here & View Report'}
            </button>
            <button
              type="button"
              disabled={!mcqChoice}
              onClick={handleSubmitFoundationItem}
              className="rounded bg-[#1B365D] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
            >
              {fndIdx + 1 >= foundationQueue.length
                ? lang === 'ko'
                  ? '마지막 제출 및 결과 보기'
                  : 'Submit & Finish'
                : lang === 'ko'
                  ? '다음 기초 문항 →'
                  : 'Next Untimed Item →'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===================== STAGE 1: 12-MIN HARD 4-SKILL SESSIONS (3m × 4) =====================
  const stage1ProgressPct = Math.round(((slotIdx + 0.5) / stage1Slots.length) * 100);

  return (
    <div className="overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
      {/* Stage 1 Header with 5-Form Random Indicator & Re-Roll Button */}
      <div className="bg-[#1B365D] px-5 py-2.5 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded bg-white/15 px-2 py-0.5 font-mono font-bold">
              STAGE 1 (12m Hard) · Form {formPool.formId} / {DIAGNOSTIC_FIVE_FORMS.length}
            </span>
            <span className="font-bold">
              {lang === 'ko' ? formPool.themeKo : formPool.themeEn}
            </span>
            <span className="rounded bg-white/10 px-2 py-0.5 font-mono">
              {getExamAdaptedSectionLabel(
                exam,
                currentSlot === 'rc'
                  ? 'reading'
                  : currentSlot === 'lc'
                    ? 'listening'
                    : currentSlot === 'wr'
                      ? 'writing'
                      : 'speaking'
              )}{' '}
              ({slotIdx + 1}/{stage1Slots.length})
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded px-2.5 py-1 font-mono font-bold ${
                sectionRemainSec <= 30 ? 'bg-rose-600 text-white' : 'bg-white/15 text-white'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {fmt(sectionRemainSec)} / 03:00
            </span>
            <button
              type="button"
              onClick={handleRerollRandomForm}
              className="inline-flex items-center gap-1 rounded border border-white/30 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/10"
              title="Switch to another random diagnostic form"
            >
              <Shuffle className="h-3 w-3" />
              {lang === 'ko' ? '다른 랜덤 세트' : 'New Random Form'}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="rounded border border-white/25 px-2.5 py-1 text-[11px] font-semibold"
            >
              {lang === 'ko' ? '나가기' : 'Exit'}
            </button>
          </div>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all"
            style={{ width: `${stage1ProgressPct}%` }}
          />
        </div>
      </div>

      {/* RC or LC Hard Session (Authentic MCQ — ZERO word-typing in LC!) */}
      {(currentSlot === 'rc' || currentSlot === 'lc') && (() => {
        const q = currentSlot === 'rc' ? formPool.rcHard : formPool.lcHard;
        return (
          <div className="grid divide-y divide-stone-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
            <div className="space-y-4 bg-[#FAF9F6] p-6 lg:col-span-7">
              <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                {q.title} · 3-Minute Hard Session
              </div>
              {q.audioScript && (
                <AudioPlayerBar
                  lang={lang}
                  text={q.audioScript}
                  staticAudioUrl={q.audioUrl}
                  accent={formPool.formId === 'B' || formPool.formId === 'D' ? 'uk_male' : 'us_male'}
                  speed={playbackSpeed}
                  autoPlay={true}
                  label={lang === 'ko' ? '실제 시험 음원 (진입 즉시 자동 재생)' : 'Lecture Audio (Auto-Playing)'}
                />
              )}
              <div className="whitespace-pre-line exam-serif text-[15px] leading-7 text-stone-800">
                {q.passage}
              </div>
            </div>

            <div className="flex flex-col justify-between p-6 lg:col-span-5">
              <div>
                <p className="exam-serif text-[15px] font-bold text-stone-900">{q.question}</p>
                <div className="mt-4 space-y-2">
                  {q.choices.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setMcqChoice(c.key)}
                      className={`flex w-full items-start gap-3 rounded border p-3 text-left text-sm ${
                        mcqChoice === c.key
                          ? 'border-[#1B365D] bg-[#EFF4FA]'
                          : 'border-stone-300 bg-white hover:border-stone-500'
                      }`}
                    >
                      <span className="font-mono text-xs font-bold text-[#1B365D]">{c.key}</span>
                      <span>{c.text}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex justify-end border-t border-stone-200 pt-4">
                <button
                  type="button"
                  disabled={!mcqChoice}
                  onClick={() => void handleSubmitStage1()}
                  className="rounded bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
                >
                  {lang === 'ko' ? '다음 하드 영역 →' : 'Next Hard Section →'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* WR Hard Session (100% BLANK Empty Editor!) */}
      {currentSlot === 'wr' && (
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                {formPool.wrPrompt.title} · Evaluated by {selectedModel}
              </div>
              <p className="mt-1.5 exam-serif text-base font-bold text-stone-900">
                “{formPool.wrPrompt.prompt}”
              </p>
            </div>
            <span className="font-mono text-xs text-stone-600">
              Words: <strong>{wrEssay.trim() ? wrEssay.trim().split(/\s+/).length : 0}</strong> /{' '}
              {formPool.wrPrompt.minWords}+
            </span>
          </div>

          <textarea
            rows={7}
            value={wrEssay}
            onChange={(e) => setWrEssay(e.target.value)}
            placeholder={
              lang === 'ko'
                ? '여기에 직접 영문 답안을 작성하세요 (미리 채워진 모범 답안 없음 · 3분 집중 작성)...'
                : 'Type your English response directly here (blank exam editor)...'
            }
            className="w-full rounded border border-stone-300 bg-white p-4 exam-serif text-[15px] leading-7 text-stone-900 focus:border-[#1B365D] focus:outline-none"
          />

          <div className="flex justify-end">
            <button
              type="button"
              disabled={gradingAi}
              onClick={() => void handleSubmitStage1()}
              className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {gradingAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {gradingAi
                ? lang === 'ko'
                  ? `${selectedModel} 채점 중...`
                  : 'Scoring...'
                : slotIdx + 1 < stage1Slots.length
                  ? lang === 'ko'
                    ? 'Writing 제출 → Speaking 진단'
                    : 'Submit Writing → Speaking'
                  : lang === 'ko'
                    ? 'Writing 제출 → 2단계 기초 진단(무제한)'
                    : 'Submit Writing → Stage 2 Untimed'}
            </button>
          </div>
        </div>
      )}

      {/* SP Hard Session — Large Centered CBT Exam Screen + BLANK Response! */}
      {currentSlot === 'sp' && (
        <div className="mx-auto max-w-3xl space-y-5 p-8 text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
            {formPool.spPrompt.title} · Official CBT Speaking Screen
          </div>

          {/* Big Centered CBT Speaking Prompt Card */}
          <div className="rounded-lg border-2 border-[#1B365D]/30 bg-[#FAF9F6] p-7 shadow-inner">
            <p className="exam-serif text-xl font-bold leading-relaxed text-stone-900">
              “{formPool.spPrompt.prompt}”
            </p>
            <div className="mx-auto mt-5 max-w-md">
              <AudioPlayerBar
                lang={lang}
                text={formPool.spPrompt.prompt}
                staticAudioUrl={formPool.spPrompt.audioUrl}
                accent="us_female"
                speed={playbackSpeed}
                autoPlay={true}
                onEnded={startDiagSpeakingAuto}
                onAutoplayBlocked={startDiagSpeakingAuto}
                label={lang === 'ko' ? '면접관 질문 (종료 시 자동 타이머·음성인식)' : 'Examiner Prompt (Auto-Starts Timer & STT)'}
              />
            </div>

            {/* Big Centered Countdown Digital Clock (Auto-Started!) */}
            <div className="mt-6 flex flex-col items-center justify-center gap-2">
              <div
                className={`rounded-lg border-2 px-8 py-3 font-mono text-4xl font-bold tracking-wider ${
                  spRemainSec <= 10
                    ? 'border-rose-500 bg-rose-50 text-rose-700'
                    : 'border-[#1B365D] bg-white text-[#1B365D]'
                }`}
              >
                {fmt(spRemainSec)}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (spTimerActive) {
                    stopDiagStt();
                    setSpTimerActive(false);
                  } else {
                    startDiagSpeakingAuto();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded bg-rose-700 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
              >
                {spTimerActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                {spTimerActive
                  ? lang === 'ko'
                    ? '● 음성 실시간 인식 중 (클릭 시 일시정지)'
                    : '● Listening Live (Pause)'
                  : lang === 'ko'
                    ? '45초 타이머 + 음성 인식 시작'
                    : 'Start 45s Timer & Live STT'}
              </button>
            </div>
          </div>

          <div className="rounded border border-stone-300 bg-white p-4 text-left">
            <div className="mb-1 text-[11px] font-bold text-[#1B365D]">
              {lang === 'ko'
                ? '실시간 음성 인식 결과 (말하면 바로 자동 입력 · 필요 시 수정 가능)'
                : 'Live Speech-to-Text Capture (Speak Directly)'}
            </div>
            <textarea
              rows={3}
              value={`${spResponse}${spInterim ? ` ${spInterim}` : ''}`}
              onChange={(e) => {
                setSpResponse(e.target.value);
                setSpInterim('');
              }}
              placeholder={
                lang === 'ko'
                  ? '질문이 끝나면 타이머와 마이크가 자동으로 켜집니다. 영어로 바로 말하세요...'
                  : 'Timer & mic start automatically after prompt — just speak in English...'
              }
              className="w-full rounded border border-stone-200 bg-white p-2.5 exam-serif text-sm leading-relaxed text-stone-900 focus:border-[#1B365D] focus:outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={gradingAi}
              onClick={() => void handleSubmitStage1()}
              className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {gradingAi && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {gradingAi
                ? lang === 'ko'
                  ? `${selectedModel} 채점 중...`
                  : 'Scoring...'
                : lang === 'ko'
                  ? '1단계 완료 → 2단계 기초(어휘·문법·해독 무제한) 시작'
                  : 'Finish Stage 1 → Start Stage 2 (Untimed Foundation)'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
