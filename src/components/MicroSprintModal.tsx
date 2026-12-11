import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Sparkles, X, XCircle, Zap } from 'lucide-react';
import type { ExamTrack, Lang } from '../types/bandon';
import { getQuestionsForExam, type AttemptRecord, type ExamQuestion } from '../data/examBank';
import verifiedOpenBankRaw from '../data/verifiedOpenBank.json';
import { estimateIrtAbility, selectAdaptiveSprintQuestions } from '../engines/irtAdaptive';
import { pick } from '../i18n/translations';

interface MicroSprintModalProps {
  lang: Lang;
  exam: ExamTrack;
  open: boolean;
  attempts: AttemptRecord[];
  onRecordAttempt: (rec: AttemptRecord) => void;
  onClose: () => void;
}

const VERIFIED_OPEN_ITEMS = verifiedOpenBankRaw as unknown as ExamQuestion[];

export const MicroSprintModal: React.FC<MicroSprintModalProps> = ({
  lang,
  exam,
  open,
  attempts,
  onRecordAttempt,
  onClose,
}) => {
  const beforeEstimate = useMemo(() => estimateIrtAbility(attempts, exam), [attempts, exam]);
  const [sprintItems, setSprintItems] = useState<ExamQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [selectedKey, setSelectedKey] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [itemSec, setItemSec] = useState(0);
  const [sessionRecords, setSessionRecords] = useState<AttemptRecord[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    if (!open) return;
    const combinedPool = [...VERIFIED_OPEN_ITEMS, ...getQuestionsForExam(exam)];
    const chosen = selectAdaptiveSprintQuestions(combinedPool, attempts, exam, 5);
    setSprintItems(chosen);
    setIdx(0);
    setSelectedKey('');
    setSubmitted(false);
    setItemSec(0);
    setSessionRecords([]);
    setFinished(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, exam]);

  useEffect(() => {
    if (!open || finished || submitted) return;
    const t = window.setInterval(() => setItemSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [open, finished, submitted]);

  if (!open) return null;

  const currentQ = sprintItems[idx];
  const afterEstimate = estimateIrtAbility([...sessionRecords, ...attempts], exam);
  const thetaDelta = Number((afterEstimate.theta - beforeEstimate.theta).toFixed(2));
  const correctInSprint = sessionRecords.filter((r) => r.correct).length;

  const handleSubmit = () => {
    if (!currentQ || !selectedKey || submitted) return;
    const isCorrect = selectedKey === currentQ.correctAnswer;
    const rec: AttemptRecord = {
      id: `sprint_${Date.now()}_${idx}`,
      timestamp: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      source: 'practice',
      exam,
      section: currentQ.section,
      taskId: currentQ.taskId,
      itemId: currentQ.id,
      patternTag: currentQ.patternTag,
      patternLabel: currentQ.patternLabel,
      correct: isCorrect,
      elapsedSec: Math.max(1, itemSec),
      paceLimitSec: currentQ.paceSec,
      userAnswer: selectedKey,
      correctAnswer: currentQ.correctAnswer,
    };
    setSubmitted(true);
    setSessionRecords((prev) => [rec, ...prev]);
    onRecordAttempt(rec);
  };

  const handleNext = () => {
    if (idx + 1 >= sprintItems.length) {
      setFinished(true);
      return;
    }
    setIdx((i) => i + 1);
    setSelectedKey('');
    setSubmitted(false);
    setItemSec(0);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-5">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg border border-stone-300 bg-white shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between bg-[#1B365D] px-5 py-3 text-white">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Zap className="h-4 w-4 text-amber-300" />
            <span>
              {lang === 'ko'
                ? '3분 IRT 집중 스프린트 (취약점 맞춤 5문항)'
                : '3-Min IRT Adaptive Micro-Sprint (5 Items)'}
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            {!finished && currentQ && (
              <span className="inline-flex items-center gap-1 rounded bg-white/15 px-2 py-0.5 font-mono">
                <Clock className="h-3 w-3" />
                {itemSec}s / {currentQ.paceSec}s
              </span>
            )}
            <button type="button" onClick={onClose} className="rounded p-1 hover:bg-white/15">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full bg-stone-200">
          <div
            className="h-full bg-emerald-600 transition-all duration-300"
            style={{
              width: `${finished ? 100 : Math.round(((idx + (submitted ? 1 : 0)) / Math.max(1, sprintItems.length)) * 100)}%`,
            }}
          />
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {finished ? (
            <div className="space-y-4 py-4 text-center">
              <Sparkles className="mx-auto h-8 w-8 text-[#6D28D9]" />
              <h3 className="font-serif text-xl font-bold text-stone-900">
                {lang === 'ko'
                  ? `3분 집중 스프린트 완료! (${correctInSprint} / ${sprintItems.length} 정답)`
                  : `Micro-Sprint Complete! (${correctInSprint} / ${sprintItems.length} Correct)`}
              </h3>
              <div className="mx-auto grid max-w-md gap-3 sm:grid-cols-2">
                <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="text-[11px] font-bold text-stone-500">
                    {lang === 'ko' ? 'IRT 추정 실력 변화' : 'IRT Ability Estimate'}
                  </div>
                  <div className="mt-1 font-serif text-lg font-bold text-[#1B365D]">
                    {afterEstimate.primaryScoreLabel}
                  </div>
                  {afterEstimate.secondaryScoreLabel && (
                    <div className="font-mono text-[11px] text-stone-500">
                      {afterEstimate.secondaryScoreLabel}
                    </div>
                  )}
                </div>
                <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="text-[11px] font-bold text-stone-500">
                    {lang === 'ko' ? '능력치(θ) 변동' : 'Theta (θ) Shift'}
                  </div>
                  <div
                    className={`mt-1 font-mono text-lg font-bold ${
                      thetaDelta >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {thetaDelta >= 0 ? `+${thetaDelta}` : thetaDelta} (θ={afterEstimate.theta})
                  </div>
                  <div className="text-[11px] text-stone-500">
                    {lang === 'ko'
                      ? `추정 신뢰도 ${afterEstimate.confidencePct}%`
                      : `Confidence ${afterEstimate.confidencePct}%`}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded bg-[#1B365D] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#142947]"
              >
                {lang === 'ko' ? '개인 보드에서 갱신된 점수 확인' : 'Return to Personal Board'}
              </button>
            </div>
          ) : currentQ ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-bold text-[#1B365D]">
                  Q{idx + 1} / {sprintItems.length} · {currentQ.section.toUpperCase()} · {pick(lang, currentQ.patternLabel)}
                </span>
                <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                  🟢 IRT Fisher Info Pick
                </span>
              </div>

              <div className="rounded border border-stone-200 bg-[#FAF9F6] p-4 exam-serif text-[14px] leading-6 text-stone-800">
                <div className="mb-1.5 font-sans text-xs font-bold text-stone-900">{currentQ.title}</div>
                {(() => {
                  if (!submitted || !currentQ.evidenceSpan) return currentQ.passage;
                  const needle = currentQ.evidenceSpan.trim();
                  const pos = currentQ.passage.toLowerCase().indexOf(needle.toLowerCase());
                  if (pos < 0 || needle.length < 6) return currentQ.passage;
                  return (
                    <>
                      {currentQ.passage.slice(0, pos)}
                      <mark className="rounded bg-amber-200 px-1 font-semibold text-stone-950">
                        {currentQ.passage.slice(pos, pos + needle.length)}
                      </mark>
                      {currentQ.passage.slice(pos + needle.length)}
                    </>
                  );
                })()}
              </div>

              <div className="exam-serif text-[14px] font-bold text-stone-900">{currentQ.question}</div>

              <div className="space-y-2">
                {(currentQ.choices ?? []).map((c) => {
                  const chosen = selectedKey === c.key;
                  const isRight = submitted && c.key === currentQ.correctAnswer;
                  const isWrongChosen = submitted && chosen && c.key !== currentQ.correctAnswer;
                  return (
                    <button
                      key={c.key}
                      type="button"
                      disabled={submitted}
                      onClick={() => setSelectedKey(c.key)}
                      className={`flex w-full items-start gap-2.5 rounded border px-3.5 py-2.5 text-left transition ${
                        isRight
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                          : isWrongChosen
                            ? 'border-rose-400 bg-rose-50 text-rose-950'
                            : chosen
                              ? 'border-[#1B365D] bg-[#EFF4FA] text-stone-950'
                              : 'border-stone-200 bg-white hover:border-stone-400'
                      }`}
                    >
                      <span className="mt-0.5 font-mono font-bold text-[#1B365D]">{c.key}.</span>
                      <span className="exam-serif text-[13.5px] leading-snug">{c.text}</span>
                    </button>
                  );
                })}
              </div>

              {submitted && (
                <div
                  className={`rounded border p-3.5 ${
                    selectedKey === currentQ.correctAnswer
                      ? 'border-emerald-300 bg-emerald-50/70 text-emerald-950'
                      : 'border-rose-300 bg-rose-50/70 text-rose-950'
                  }`}
                >
                  <div className="mb-1 flex items-center gap-1.5 font-bold">
                    {selectedKey === currentQ.correctAnswer ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                    ) : (
                      <XCircle className="h-4 w-4 text-rose-700" />
                    )}
                    {selectedKey === currentQ.correctAnswer
                      ? lang === 'ko'
                        ? '정답입니다!'
                        : 'Correct!'
                      : lang === 'ko'
                        ? `오답 — 정답은 ${currentQ.correctAnswer}번입니다.`
                        : `Incorrect — Answer is ${currentQ.correctAnswer}.`}
                  </div>
                  <p className="leading-relaxed text-stone-800">{pick(lang, currentQ.explanation)}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="py-10 text-center text-stone-500">
              {lang === 'ko' ? '출제할 객관식 문항이 없습니다.' : 'No MCQ items available.'}
            </div>
          )}
        </div>

        {/* Footer CTA */}
        {!finished && currentQ && (
          <div className="flex justify-end border-t border-stone-200 bg-stone-50 px-5 py-3">
            {!submitted ? (
              <button
                type="button"
                disabled={!selectedKey}
                onClick={handleSubmit}
                className="rounded bg-[#1B365D] px-5 py-2 text-xs font-bold text-white hover:bg-[#142947] disabled:opacity-40"
              >
                {lang === 'ko' ? '정답 확인' : 'Check Answer'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1.5 rounded bg-emerald-700 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                {idx + 1 >= sprintItems.length
                  ? lang === 'ko'
                    ? '스프린트 결과 보기'
                    : 'View Sprint Result'
                  : lang === 'ko'
                    ? '다음 문항'
                    : 'Next Question'}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
