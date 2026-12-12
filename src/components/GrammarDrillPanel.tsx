import React, { useMemo, useState } from 'react';
import { CheckCircle2, Loader2, Sparkles, XCircle } from 'lucide-react';
import type { Lang } from '../types/bandon';
import {
  TOP10_GRAMMAR_CATEGORIES,
  TOP10_GRAMMAR_QUESTIONS,
  type GrammarCategoryId,
  type GrammarQuestionItem,
} from '../data/grammarBank';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import { pick } from '../i18n/translations';

interface GrammarDrillPanelProps {
  lang: Lang;
  selectedModel: 'qwen3:8b' | 'gpt-oss:20b';
  recommendedCategory?: GrammarCategoryId | null;
  weaknessReason?: string | null;
}

export const GrammarDrillPanel: React.FC<GrammarDrillPanelProps> = ({
  lang,
  selectedModel,
  recommendedCategory = null,
  weaknessReason = null,
}) => {
  const [selectedCat, setSelectedCat] = useState<'ALL' | GrammarCategoryId>(
    recommendedCategory ?? 'ALL'
  );
  React.useEffect(() => {
    if (recommendedCategory) setSelectedCat(recommendedCategory);
  }, [recommendedCategory]);
  const [aiQuestions, setAiQuestions] = useState<GrammarQuestionItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [generating, setGenerating] = useState(false);
  const [genNotice, setGenNotice] = useState<string | null>(null);

  const activeCategoryMeta = TOP10_GRAMMAR_CATEGORIES.find((c) => c.id === selectedCat);

  const visibleQuestions = useMemo(() => {
    const all = [...aiQuestions, ...TOP10_GRAMMAR_QUESTIONS];
    return selectedCat === 'ALL' ? all : all.filter((q) => q.category === selectedCat);
  }, [aiQuestions, selectedCat]);

  const answeredCount = visibleQuestions.filter((q) => Boolean(answers[q.id])).length;
  const correctCount = visibleQuestions.filter(
    (q) => answers[q.id] && answers[q.id] === q.correctAnswer
  ).length;

  const handleGenerateGrammar = async () => {
    setGenerating(true);
    setGenNotice(null);
    const targetCat: GrammarCategoryId =
      selectedCat === 'ALL'
        ? TOP10_GRAMMAR_CATEGORIES[Math.floor(Math.random() * TOP10_GRAMMAR_CATEGORIES.length)].id
        : selectedCat;
    const meta = TOP10_GRAMMAR_CATEGORIES.find((c) => c.id === targetCat)!;

    try {
      const r = await fetch('/api/v1/open-content/generate-grammar', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          category: targetCat,
          categoryLabel: meta.label.en,
          model: selectedModel,
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          ok: boolean;
          modelUsed: string;
          questionItem?: GrammarQuestionItem;
        };
        if (j.ok && j.questionItem) {
          setAiQuestions((prev) => [j.questionItem!, ...prev]);
          setGenNotice(
            lang === 'ko'
              ? `✨ [${meta.label.ko}] AI 새 문법 문제 생성 완료 (${j.modelUsed})`
              : `✨ Generated new [${meta.label.en}] grammar item (${j.modelUsed})`
          );
          setGenerating(false);
          return;
        }
      }
    } catch {
      // handled below
    }
    setGenNotice(
      lang === 'ko'
        ? '잠시 연결이 지연되었습니다. 아래 기본 핵심 문법 20문항을 바로 풀어보세요.'
        : 'Server busy—practice the 20 built-in grammar questions below.'
    );
    setGenerating(false);
  };

  return (
    <section className="rounded-md border border-stone-300 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-3">
        <div>
          <h3 className="text-sm font-bold text-stone-900">
            {lang === 'ko'
              ? `핵심 문법 10종 맞춤 교정 (${visibleQuestions.length}문항 · 정답 ${correctCount}/${answeredCount})`
              : `Targeted Top-10 Grammar (${visibleQuestions.length}Q · ${correctCount}/${answeredCount})`}
          </h3>
          {recommendedCategory && weaknessReason && (
            <p className="mt-1 text-[11px] font-medium text-[#1B365D]">
              {lang === 'ko'
                ? `내 오답 기반 우선 추천: ${weaknessReason}`
                : `Prioritized from your misses: ${weaknessReason}`}
            </p>
          )}
          <p className="mt-0.5 text-xs text-stone-600">
            {lang === 'ko'
              ? 'TOEFL · IELTS · GRE Writing/Reading에서 가장 많이 감점되는 핵심 문법 10종을 집중 연습하고 AI로 새 문제를 무한 생성하세요.'
              : 'Drill the 10 highest-frequency TOEFL/IELTS/GRE grammar traps and generate fresh AI items on demand.'}
          </p>
        </div>

        <button
          type="button"
          disabled={generating}
          onClick={() => void handleGenerateGrammar()}
          className="inline-flex items-center gap-1.5 rounded bg-[#6D28D9] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#5B21B6] disabled:opacity-50"
        >
          {generating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          {generating
            ? lang === 'ko'
              ? 'AI 문법 문제 생성 중...'
              : 'Generating...'
            : lang === 'ko'
              ? '✨ AI 새 문법 문제 생성'
              : '✨ Generate AI Grammar Item'}
        </button>
      </div>

      {genNotice && (
        <div className="mb-3 rounded border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-950">
          {genNotice}
        </div>
      )}

      {/* 10 Grammar Category Pills */}
      <div className="mb-3 flex flex-wrap gap-1.5 text-[11px]">
        <button
          type="button"
          onClick={() => setSelectedCat('ALL')}
          className={`rounded border px-2.5 py-1 font-semibold ${
            selectedCat === 'ALL'
              ? 'border-[#1B365D] bg-[#1B365D] text-white'
              : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          {lang === 'ko' ? '전체 10종' : 'All 10 Rules'}
        </button>
        {TOP10_GRAMMAR_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setSelectedCat(cat.id)}
            className={`rounded border px-2.5 py-1 font-semibold ${
              selectedCat === cat.id
                ? 'border-[#1B365D] bg-[#EFF4FA] text-[#1B365D]'
                : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            {pick(lang, cat.label)}
          </button>
        ))}
      </div>

      {activeCategoryMeta && (
        <div className="mb-4 rounded border border-[#1B365D]/25 bg-[#EFF4FA] px-3.5 py-2.5 text-xs text-stone-800">
          <strong className="text-[#1B365D]">
            {lang === 'ko' ? '핵심 규칙 요약:' : 'Core Rule:'}
          </strong>{' '}
          {pick(lang, activeCategoryMeta.coreRule)}
        </div>
      )}

      {/* Grammar Question Cards */}
      <div className="grid gap-3 md:grid-cols-2">
        {visibleQuestions.map((q) => {
          const pickedKey = answers[q.id];
          const isRight = pickedKey === q.correctAnswer;
          const catMeta = TOP10_GRAMMAR_CATEGORIES.find((c) => c.id === q.category);
          return (
            <div
              key={q.id}
              className="flex flex-col justify-between rounded-md border border-stone-200 bg-[#FAF9F6] p-4 text-xs"
            >
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold text-[#1B365D]">
                    {catMeta ? pick(lang, catMeta.label) : q.category} · {q.examStyle}
                  </span>
                  {q.aiGenerated && (
                    <span className="rounded bg-purple-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-purple-900">
                      ✨ AI 생성
                    </span>
                  )}
                </div>
                <p className="rounded border border-stone-200 bg-white p-3 exam-serif text-[13.5px] leading-6 text-stone-900">
                  {q.sentence}
                </p>
                <div className="mt-2.5 space-y-1.5">
                  {q.choices.map((c) => {
                    const chosen = pickedKey === c.key;
                    const rightOpt = pickedKey && c.key === q.correctAnswer;
                    const wrongChosen = pickedKey && chosen && c.key !== q.correctAnswer;
                    return (
                      <button
                        key={c.key}
                        type="button"
                        disabled={Boolean(pickedKey)}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: c.key }))}
                        className={`flex w-full items-center gap-2 rounded border px-3 py-1.5 text-left transition ${
                          rightOpt
                            ? 'border-emerald-500 bg-emerald-50 font-semibold text-emerald-950'
                            : wrongChosen
                              ? 'border-rose-400 bg-rose-50 text-rose-950'
                              : 'border-stone-200 bg-white hover:border-[#1B365D]'
                        }`}
                      >
                        <span className="font-mono font-bold text-[#1B365D]">{c.key}.</span>
                        <span className="exam-serif">{c.text}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {pickedKey && (
                <div
                  className={`mt-3 rounded border p-2.5 text-[11px] leading-relaxed ${
                    isRight
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                      : 'border-rose-300 bg-rose-50 text-rose-950'
                  }`}
                >
                  <div className="mb-0.5 flex items-center gap-1 font-bold">
                    {isRight ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-rose-700" />
                    )}
                    {isRight
                      ? lang === 'ko'
                        ? '정답!'
                        : 'Correct!'
                      : lang === 'ko'
                        ? `오답 (정답: ${q.correctAnswer})`
                        : `Incorrect (Answer: ${q.correctAnswer})`}
                  </div>
                  {pick(lang, q.explanation)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
