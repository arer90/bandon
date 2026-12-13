import React, { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Lock,
  Pause,
  Play,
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
  const [spRemainSec, setSpRemainSec] = useState(45);
  const [spTimerActive, setSpTimerActive] = useState(false);
  const [collected, setCollected] = useState<AttemptRecord[]>([]);
  const [ungraded,setUngraded] = useState<Array<{slot:'wr'|'sp'; prompt:string; answer:string}>>([]);

  const startSpeakingTimer=()=>setSpTimerActive(true);

  const currentSlot = stage1Slots[slotIdx];
  const currentFoundation = foundationQueue[fndIdx];

  // Audio playback can start the practice clock; it cannot start a microphone.
  useEffect(() => {
    if (phase !== 'stage1' || currentSlot !== 'sp') return;
    const safety = window.setTimeout(startSpeakingTimer, 5500);
    return () => window.clearTimeout(safety);
  }, [phase,currentSlot,slotIdx]);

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
    setUngraded([]);
  };

  const fmt = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const pushStage1RecordAndAdvance = (rec?: AttemptRecord) => {
    if(rec)setCollected(prev=>[...prev,rec]);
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

  const handleSubmitStage1 = () => {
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

    if (currentSlot === 'wr' || currentSlot === 'sp') {
      const prompt = currentSlot === 'wr' ? formPool.wrPrompt.prompt : formPool.spPrompt.prompt;
      const answer = (currentSlot === 'wr' ? wrEssay : spResponse).trim();
      // AttemptRecord is an objective correct/incorrect record. Do not turn
      // a typed draft, transcript length, or missing audio into an exam score.
      setUngraded(prev=>[...prev,{slot:currentSlot,prompt,answer}]);
      if(currentSlot==='sp'&&answer.length>=8)onSaveSpokenLog(prompt,answer);
      pushStage1RecordAndAdvance();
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
            {collected.length===0
              ? (lang==='ko'?'연습 완료 · 집계할 객관식 응답 없음':'Practice complete · no keyed answers scored')
              : lang==='ko'?`연습 결과 · 객관식 ${passCount} / ${collected.length} 정답`
                : `Practice complete · ${passCount} / ${collected.length} keyed answers correct`}
          </h2>
          <p className="mt-1 text-xs text-stone-600">
            {lang === 'ko'
              ? '정답이 있는 문항만 집계됩니다. 쓰기·말하기는 원답을 보여주되 공식 점수나 합격·불합격을 표시하지 않습니다.'
              : 'Only keyed items enter scored history. Writing and speaking have no official score or pass/fail result in this practice.'}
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
                {rec.correct ? (lang==='ko'?'정답':'CORRECT') : (lang==='ko'?'오답':'INCORRECT')}
              </span>
            </div>
          ))}
        </div>

        {ungraded.length>0&&<div className="mt-4 space-y-2">
          {ungraded.map(({slot,prompt,answer})=><section key={slot} className="rounded border border-stone-200 bg-[#FAF9F6] p-4 text-sm">
            <h3 className="font-semibold">{slot==='wr'?'Writing':'Speaking'} · {lang==='ko'?'점수 미산정':'No score assigned'}</h3>
            <p className="mt-1 text-stone-700">{prompt}</p>
            <p className="mt-2 whitespace-pre-wrap">{answer||(lang==='ko'?'답안이 입력되지 않았습니다.':'No answer was entered.')}</p>
            {slot==='sp'&&<p className="mt-1 text-xs text-stone-600">{lang==='ko'?'입력한 전사만 표시합니다. 발음·억양·유창성은 평가하지 않았습니다.':'This is the entered transcript, not feedback on pronunciation, intonation, or fluency.'}</p>}
          </section>)}
        </div>}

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
                  ? `오답 영역(${weakSections.map((s) => s.toUpperCase()).join('·')}) 다시 연습`
                  : 'Practice missed areas'}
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
              STAGE 1 ({stage1Slots.length*3}m Practice) · Form {formPool.formId} / {DIAGNOSTIC_FIVE_FORMS.length}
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
                  label={lang === 'ko' ? '연습 음원 (자동 재생)' : 'Practice Audio (Auto-Playing)'}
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
                {formPool.wrPrompt.title} · {lang==='ko'?'연습 답안 · 자동 채점 없음':'Practice draft · no automatic score'}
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
            aria-label={lang==='ko'?'쓰기 연습 답안':'Writing practice response'}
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
              onClick={() => void handleSubmitStage1()}
              className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {slotIdx + 1 < stage1Slots.length
                ? (lang==='ko'?'쓰기 답안 제출 → 다음 영역':'Submit writing → next section')
                : (lang==='ko'?'쓰기 답안 제출 → 2단계':'Submit writing → stage 2')}
            </button>
          </div>
        </div>
      )}

      {/* SP Hard Session — Large Centered CBT Exam Screen + BLANK Response! */}
      {currentSlot === 'sp' && (
        <div className="mx-auto max-w-3xl space-y-5 p-8 text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-stone-500">
            {formPool.spPrompt.title} · {lang==='ko'?'말하기 연습 (공식 채점 없음)':'Speaking practice (not officially scored)'}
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
                onEnded={startSpeakingTimer}
                onAutoplayBlocked={startSpeakingTimer}
                label={lang === 'ko' ? '면접관 질문 (종료 시 타이머 시작)' : 'Examiner prompt (starts the timer only)'}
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
                onClick={() => setSpTimerActive(v=>!v)}
                disabled={spRemainSec<=0}
                className="inline-flex items-center gap-1.5 rounded bg-rose-700 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
              >
                {spTimerActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {spTimerActive?(lang==='ko'?'연습 타이머 일시정지':'Pause practice timer'):
                  (lang==='ko'?'연습 타이머 시작':'Start practice timer')}
              </button>
            </div>
          </div>

          <div className="rounded border border-stone-300 bg-white p-4 text-left">
            <label htmlFor="diag-speaking-transcript" className="mb-1 block text-[11px] font-bold text-[#1B365D]">
              {lang==='ko'?'말한 문장 직접 입력 또는 붙여넣기 (선택)':'Type or paste what you actually said (optional)'}
            </label>
            <textarea id="diag-speaking-transcript" rows={3} value={spResponse} maxLength={2000} spellCheck={false}
              aria-describedby="diag-speaking-privacy" onChange={e=>setSpResponse(e.target.value)}
              placeholder={lang==='ko'?'실수를 고치지 말고 실제로 말한 내용을 적으세요…':'Keep any mistakes; enter what you actually spoke…'}
              className="w-full rounded border border-stone-200 bg-white p-2.5 exam-serif text-sm leading-relaxed text-stone-900 focus:border-[#1B365D] focus:outline-none"
            />
            <p id="diag-speaking-privacy" className="mt-1 text-xs text-stone-600">{lang==='ko'
              ?'이 단계에서는 타이머만 동작합니다. 마이크를 켜거나 전사를 외부로 보내지 않으며 말하기 점수를 표시하지 않습니다.'
              :'This step only uses a timer. It does not activate the mic or send your transcript to an AI service and does not assign a speaking score.'}</p>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleSubmitStage1()}
              className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-6 py-2.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {lang==='ko'?'1단계 완료 → 2단계 기초(어휘·문법·해독) 시작':'Finish stage 1 → start untimed foundation'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
