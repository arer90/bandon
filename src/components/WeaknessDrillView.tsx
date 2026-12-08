import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  HelpCircle,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type {
  ErrorFlagRecord,
  FlueCheckpoint,
  GatewayConfig,
  GatewayTraceEvent,
  HermesMemoryState,
  Lang,
  PersonalizationPolicy,
} from '../types/bandon';
import {
  TOEFL_BUILD_SENTENCE_PUZZLES,
  VERIFIED_DRILL_ITEMS,
} from '../data/bandonData';
import {
  saveDurableCheckpoint,
  weaknessMasteryAgentTurn,
} from '../agents/flueHarness';
import { recordDrillOutcomeInHermes } from '../engines/hermesAgent';
import { speculativePrefetchDrill } from '../engines/accelerator';
import {
  playNaturalSpeech,
  stopNaturalSpeech,
  type VoiceAccent,
} from '../engines/naturalSpeech';
import { pick } from '../i18n/translations';
import { RoleBadge } from './RoleBadge';
import {
  GreQuantDiagramSvg,
  IeltsGreenRoofDiagramSvg,
  ToeflCampusMapSvg,
  ToeflDailyNoticeGraphic,
} from './ExamVisuals';

interface WeaknessDrillViewProps {
  lang: Lang;
  policy: PersonalizationPolicy;
  memory: HermesMemoryState;
  checkpoint: FlueCheckpoint;
  gatewayConfig: GatewayConfig;
  onUpdateCheckpoint: (cp: FlueCheckpoint) => void;
  onUpdateMemory: (next: HermesMemoryState) => void;
  onAddTraces: (traces: GatewayTraceEvent[]) => void;
  onReportFlag: (flag: ErrorFlagRecord) => void;
}

export const WeaknessDrillView: React.FC<WeaknessDrillViewProps> = ({
  lang,
  policy,
  memory,
  checkpoint,
  gatewayConfig,
  onUpdateCheckpoint,
  onUpdateMemory,
  onAddTraces,
}) => {
  // 4 main CBT items + 5th item: TOEFL 2026 Build a Sentence interactive tile puzzle
  const totalQuestions = VERIFIED_DRILL_ITEMS.length + 1;
  const activeIdx = checkpoint.activeDrillIndex % totalQuestions;
  const isBuildSentence = activeIdx === VERIFIED_DRILL_ITEMS.length;
  const item = !isBuildSentence ? VERIFIED_DRILL_ITEMS[activeIdx] : null;

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [markedIds, setMarkedIds] = useState<Record<string, boolean>>({});
  const [seconds, setSeconds] = useState(0);

  // Build a Sentence puzzle state
  const puzzle = TOEFL_BUILD_SENTENCE_PUZZLES[0];
  const [arrangedTokens, setArrangedTokens] = useState<string[]>([]);
  const [puzzleResult, setPuzzleResult] = useState<'correct' | 'wrong' | null>(null);

  useEffect(() => {
    if (submitted || puzzleResult === 'correct') return;
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(timer);
  }, [submitted, puzzleResult, activeIdx]);

  useEffect(() => {
    const nextDrill = VERIFIED_DRILL_ITEMS[(activeIdx + 1) % VERIFIED_DRILL_ITEMS.length];
    const accent: VoiceAccent = nextDrill.exam === 'ielts' ? 'uk_female' : 'us_male';
    speculativePrefetchDrill(nextDrill, accent);
    return () => stopNaturalSpeech();
  }, [activeIdx]);

  const goToQuestion = (idx: number) => {
    stopNaturalSpeech();
    setSelectedKey(null);
    setSubmitted(false);
    setShowHint(false);
    setShowTranscript(false);
    setSeconds(0);
    setArrangedTokens([]);
    setPuzzleResult(null);
    onUpdateCheckpoint(saveDurableCheckpoint({ ...checkpoint, activeDrillIndex: idx }));
  };

  const handleSubmit = () => {
    if (!item || !selectedKey) return;
    const turn = weaknessMasteryAgentTurn({
      checkpoint,
      itemId: item.id,
      skill: item.skill,
      selectedKey,
      correctKey: item.correctKey,
      elapsedSec: seconds,
      autoHintAfterMisses: policy.autoHintAfterMisses,
      gatewayConfig,
    });
    onAddTraces([turn.trace]);
    onUpdateCheckpoint(turn.nextCheckpoint);
    setSubmitted(true);
    if (turn.shouldShowAutoHint) setShowHint(true);

    const cause = String(turn.jevResponse?.decision ?? 'Trap');
    const hermesRes = recordDrillOutcomeInHermes(
      memory,
      item.weaknessId,
      turn.isCorrect,
      seconds,
      cause,
      policy.masteryStreakTarget
    );
    onUpdateMemory(hermesRes.memory);
  };

  const handleCheckPuzzle = () => {
    const exact =
      arrangedTokens.length === puzzle.expected.length &&
      arrangedTokens.every((t, i) => t === puzzle.expected[i]);
    setPuzzleResult(exact ? 'correct' : 'wrong');
  };

  const formatClock = (s: number) => {
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  const currentId = isBuildSentence ? puzzle.id : item!.id;
  const isMarked = Boolean(markedIds[currentId]);
  const paceTarget = item?.exam === 'toefl2026' && item.skill === 'reading' ? 36 : 90;
  const isCorrect = Boolean(item && submitted && selectedKey === item.correctKey);

  const examHeaderTitle = isBuildSentence
    ? 'TOEFL iBT (2026) · Writing · Build a Sentence'
    : item!.exam === 'ielts'
      ? 'IELTS Academic · Reading · Section 1'
      : item!.exam === 'gre'
        ? 'GRE General Test · Quantitative Reasoning'
        : item!.skill === 'listening'
          ? 'TOEFL iBT (2026) · Listening · Campus Conversation'
          : 'TOEFL iBT (2026) · Reading · Read in Daily Life';

  return (
    <div className="overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
      {/* Official CBT Dark Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1B365D] px-5 py-2.5 text-white">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold tracking-wide">{examHeaderTitle}</span>
          <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px]">
            Question {activeIdx + 1} of {totalQuestions}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() =>
              setMarkedIds((prev) => ({ ...prev, [currentId]: !prev[currentId] }))
            }
            className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[11px] font-semibold transition ${
              isMarked
                ? 'border-amber-300 bg-amber-400/20 text-amber-200'
                : 'border-white/25 text-white/90 hover:bg-white/10'
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            {lang === 'ko' ? '검토 표시' : 'Mark for Review'}
          </button>

          <div
            className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono text-xs font-bold ${
              seconds > paceTarget ? 'bg-rose-600 text-white' : 'bg-white/10 text-white'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            {formatClock(seconds)}
            <span className="text-[10px] font-normal text-white/75">
              / {paceTarget}s
            </span>
          </div>
        </div>
      </div>

      {/* Main Split-Screen CBT Body */}
      {isBuildSentence ? (
        /* Q5: Official TOEFL 2026 Build a Sentence (Deterministic 0ms Grader) */
        <div className="p-6">
          <div className="mb-4 flex items-center justify-between border-b border-stone-200 pb-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                Directions · Drag or click the word blocks in order to form a grammatical sentence.
              </p>
              <h2 className="mt-1 font-serif text-lg font-bold text-stone-900">
                Complete the response to the professor’s question on urban climate policy.
              </h2>
            </div>
            <RoleBadge role="verified" lang={lang} />
          </div>

          {/* Target Answer Slot */}
          <div className="mb-5 min-h-[76px] rounded border-2 border-dashed border-stone-300 bg-[#FAF9F6] p-4">
            {arrangedTokens.length === 0 ? (
              <p className="text-xs text-stone-400">
                {lang === 'ko'
                  ? '아래 단어 블록을 순서대로 클릭해 문장을 완성하세요.'
                  : 'Click the phrase blocks below in order to build the sentence.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {arrangedTokens.map((tok, i) => (
                  <button
                    key={`${tok}-${i}`}
                    type="button"
                    onClick={() => {
                      setArrangedTokens((prev) => prev.filter((_, idx) => idx !== i));
                      setPuzzleResult(null);
                    }}
                    className="rounded border border-[#1B365D] bg-[#EFF4FA] px-3 py-1.5 font-serif text-sm font-semibold text-[#1B365D]"
                  >
                    {tok}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Available Phrase Bank */}
          <div className="mb-5 flex flex-wrap gap-2">
            {puzzle.tokens
              .filter((t) => !arrangedTokens.includes(t))
              .map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => {
                    setArrangedTokens((prev) => [...prev, tok]);
                    setPuzzleResult(null);
                  }}
                  className="rounded border border-stone-300 bg-white px-3.5 py-2 font-serif text-sm text-stone-900 shadow-sm hover:border-stone-500"
                >
                  {tok}
                </button>
              ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={arrangedTokens.length !== puzzle.tokens.length}
              onClick={handleCheckPuzzle}
              className="rounded bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-40"
            >
              {lang === 'ko' ? '정답 확인' : 'Check Answer'}
            </button>
            <button
              type="button"
              onClick={() => {
                setArrangedTokens([]);
                setPuzzleResult(null);
              }}
              className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {lang === 'ko' ? '초기화' : 'Clear'}
            </button>
          </div>

          {puzzleResult && (
            <div
              className={`mt-4 rounded border p-3.5 text-sm ${
                puzzleResult === 'correct'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                  : 'border-rose-300 bg-rose-50 text-rose-950'
              }`}
            >
              {puzzleResult === 'correct' ? (
                <span>
                  <strong>{lang === 'ko' ? '정답입니다.' : 'Correct.'}</strong>{' '}
                  <span className="font-serif italic">
                    “{puzzle.expected.join(' ')}”
                  </span>
                </span>
              ) : (
                <span>
                  <strong>{lang === 'ko' ? '어순을 다시 확인하세요.' : 'Check the clause order.'}</strong>{' '}
                  {lang === 'ko' ? '정답:' : 'Expected:'}{' '}
                  <span className="font-serif italic">“{puzzle.expected.join(' ')}”</span>
                </span>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Split-Screen CBT Layout for Reading, Listening, and GRE Quant */
        <div className="grid divide-y divide-stone-200 lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          {/* LEFT PANE: Official Exam Passage / Diagram / Notice / Audio */}
          <div className="bg-[#FAF9F6] p-6 lg:col-span-7">
            {item!.id === 'drill_ielts_tfng_01' && (
              <article className="space-y-4">
                <div className="border-b border-stone-300 pb-2">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                    Reading Passage 1
                  </div>
                  <h2 className="mt-1 font-serif text-xl font-bold text-stone-900">
                    Urban Heat Mitigation and Vegetated Roof Systems
                  </h2>
                </div>
                <div className="exam-serif space-y-3.5 text-[15px] leading-7 text-stone-800">
                  <p>
                    <strong className="mr-1.5 font-sans text-xs text-stone-500">[A]</strong>
                    Municipal climate studies show that vegetated roofs can lower rooftop
                    surface temperatures by up to 15°C during peak summer afternoons. By
                    combining shaded foliage with moisture retention in lightweight mineral
                    substrates, cities reduce the urban heat-island effect across dense
                    commercial districts.
                  </p>
                  <p>
                    <strong className="mr-1.5 font-sans text-xs text-stone-500">[B]</strong>
                    While building owners often hesitate due to structural reinforcement
                    expenses, longitudinal measurements indicate that green roofs extend
                    membrane lifespans by shielding waterproofing layers from ultraviolet
                    degradation and extreme thermal cycling.
                  </p>
                </div>
                <IeltsGreenRoofDiagramSvg />
              </article>
            )}

            {item!.id === 'drill_toefl_daily_01' && (
              <div className="space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                  Read the campus notice below (Target pace: 36 seconds)
                </div>
                <ToeflDailyNoticeGraphic />
              </div>
            )}

            {item!.id === 'drill_gre_qc_01' && (
              <div className="space-y-4">
                <div className="border-b border-stone-300 pb-2">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                    Quantitative Comparison
                  </div>
                  <p className="mt-1 text-xs text-stone-600">
                    Compare Quantity A and Quantity B, using additional information centered
                    above the two quantities if such information is given.
                  </p>
                </div>
                <GreQuantDiagramSvg showProofOverlay={submitted} />
              </div>
            )}

            {item!.id === 'drill_toefl_listen_01' && (
              <div className="space-y-4">
                <div className="border-b border-stone-300 pb-2">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
                    Listening · Campus Conversation
                  </div>
                  <h2 className="mt-1 font-serif text-lg font-bold text-stone-900">
                    Atmospheric Optics Briefing — Schedule Update
                  </h2>
                </div>

                {/* Official-style CBT Audio Player Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-stone-300 bg-white p-3.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void playNaturalSpeech({
                          text: item!.passage,
                          accent: 'us_male',
                          speed: policy.playbackSpeed,
                          preferKokoro: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142947]"
                    >
                      <Volume2 className="h-4 w-4" />
                      {lang === 'ko'
                        ? `음원 재생 (${policy.playbackSpeed.toFixed(2)}x)`
                        : `Play Audio (${policy.playbackSpeed.toFixed(2)}x)`}
                    </button>
                    <button
                      type="button"
                      onClick={stopNaturalSpeech}
                      className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-2 text-xs font-semibold text-stone-700"
                    >
                      <Square className="h-3.5 w-3.5" />
                      {lang === 'ko' ? '정지' : 'Stop'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="text-xs font-semibold text-[#1B365D] underline"
                  >
                    {showTranscript
                      ? lang === 'ko'
                        ? '스크립트 숨기기'
                        : 'Hide Transcript'
                      : lang === 'ko'
                        ? '스크립트 보기 (복습용)'
                        : 'Show Transcript (Review)'}
                  </button>
                </div>

                <ToeflCampusMapSvg />

                {(showTranscript || submitted) && (
                  <div className="rounded border border-stone-300 bg-white p-4 exam-serif text-sm leading-relaxed text-stone-800">
                    <div className="mb-1 font-sans text-[11px] font-bold uppercase text-stone-500">
                      Audio Transcript
                    </div>
                    {item!.passage.replace(/^\[[^\]]*\]\s*/, '')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PANE: Official CBT Question & Answer Sheet */}
          <div className="flex flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="mb-3 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Question {activeIdx + 1}
                </span>
                <RoleBadge
                  role="verified"
                  lang={lang}
                  customLabel={item!.licenseMeta.license}
                />
              </div>

              <p className="exam-serif text-[15px] font-bold leading-snug text-stone-900">
                {item!.question}
              </p>

              {/* Radio Options */}
              <div className="mt-4 space-y-2">
                {item!.choices.map((c) => {
                  const chosen = selectedKey === c.key;
                  let style = 'border-stone-300 bg-white hover:border-stone-500';
                  if (submitted) {
                    if (c.key === item!.correctKey) {
                      style = 'border-emerald-700 bg-emerald-50';
                    } else if (chosen) {
                      style = 'border-rose-600 bg-rose-50';
                    }
                  } else if (chosen) {
                    style = 'border-[#1B365D] bg-[#EFF4FA]';
                  }

                  return (
                    <button
                      key={c.key}
                      type="button"
                      disabled={submitted}
                      onClick={() => setSelectedKey(c.key)}
                      className={`flex w-full items-start gap-3 rounded border p-3 text-left text-sm transition ${style}`}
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
                      <span className="text-[13.5px] leading-snug text-stone-800">
                        {c.text}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Action Buttons */}
              <div className="mt-5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={!selectedKey || submitted}
                  onClick={handleSubmit}
                  className="rounded bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-40"
                >
                  {lang === 'ko' ? '답안 제출' : 'Submit Answer'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  {lang === 'ko' ? '풀이 힌트' : 'Hint'}
                </button>
              </div>

              {showHint && (
                <div className="mt-3 rounded border border-stone-300 bg-stone-50 p-3 text-xs leading-relaxed text-stone-700">
                  {pick(lang, item!.hint30Sec).replace(/^💡\s*/, '')}
                </div>
              )}

              {/* Post-Submission Answer Key & Explanation */}
              {submitted && (
                <div className="mt-5 space-y-3 border-t border-stone-200 pt-4 text-xs">
                  <div
                    className={`flex items-center gap-2 rounded border px-3 py-2.5 font-bold ${
                      isCorrect
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                        : 'border-rose-300 bg-rose-50 text-rose-950'
                    }`}
                  >
                    <Check className="h-4 w-4" />
                    {isCorrect
                      ? lang === 'ko'
                        ? '정답입니다.'
                        : 'Correct.'
                      : lang === 'ko'
                        ? `오답입니다. 정답은 ${item!.correctKey}입니다.`
                        : `Incorrect. Correct answer: ${item!.correctKey}`}
                  </div>

                  <div className="space-y-1.5 rounded border border-stone-200 bg-[#FAF9F6] p-3.5 leading-relaxed text-stone-800">
                    <div className="font-bold text-stone-900">
                      {lang === 'ko' ? '정답 근거 및 해설' : 'Evidence & Explanation'}
                    </div>
                    <p className="border-l-2 border-[#1B365D] pl-2.5 font-serif text-[12.5px] italic text-stone-700">
                      “{item!.evidenceSpan}”
                    </p>
                    <p className="pt-1">{pick(lang, item!.explanation)}</p>
                  </div>

                  {item!.sympyProof && (
                    <div className="rounded border border-stone-300 bg-white p-3">
                      <div className="mb-1.5 font-bold text-stone-900">
                        {lang === 'ko' ? '수학적 반례 대조표' : 'Counterexample Table'}
                      </div>
                      <table className="w-full border-collapse text-[11px]">
                        <thead>
                          <tr className="border-b border-stone-200 text-left text-stone-500">
                            <th className="py-1">Value</th>
                            <th className="py-1">Qty A</th>
                            <th className="py-1">Qty B</th>
                            <th className="py-1">Result</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100 font-mono">
                          {item!.sympyProof.testCases.map((tc) => (
                            <tr key={tc.input}>
                              <td className="py-1 font-bold">{tc.input}</td>
                              <td className="py-1">{tc.qtyA}</td>
                              <td className="py-1">{tc.qtyB}</td>
                              <td className="py-1 font-semibold text-[#1B365D]">{tc.relation}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Official CBT Bottom Question Navigator Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-300 bg-stone-100 px-5 py-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            'Q1 · IELTS Reading',
            'Q2 · TOEFL Daily Life',
            'Q3 · GRE Quant',
            'Q4 · TOEFL Listening',
            'Q5 · Build a Sentence',
          ].map((label, i) => {
            const active = i === activeIdx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => goToQuestion(i)}
                className={`rounded border px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-[#1B365D] bg-[#1B365D] text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goToQuestion((activeIdx - 1 + totalQuestions) % totalQuestions)}
            className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            {lang === 'ko' ? '이전' : 'Back'}
          </button>
          <button
            type="button"
            onClick={() => goToQuestion((activeIdx + 1) % totalQuestions)}
            className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#142947]"
          >
            {lang === 'ko' ? '다음 문항' : 'Next'}
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
