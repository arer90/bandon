import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Plus, Sparkles, Volume2 } from 'lucide-react';
import type {
  GatewayConfig,
  GatewayTraceEvent,
  HermesMemoryState,
  Lang,
  PersonalizationPolicy,
} from '../types/bandon';
import { TOP_10_GRAMMAR_LAB } from '../data/bandonData';
import { runProtectedJevCall } from '../engines/aiGateway';
import { runManagedSentenceUpgrade } from '../engines/agentsApi';
import { type FSRSRating, updateFSRSCard } from '../engines/hermesAgent';
import { pick, speakEnglish } from '../i18n/translations';
import { RoleCard } from './RoleBadge';

interface BuildupLabViewProps {
  lang: Lang;
  policy: PersonalizationPolicy;
  memory: HermesMemoryState;
  gatewayConfig: GatewayConfig;
  onUpdateMemory: (next: HermesMemoryState) => void;
  onAddTraces: (traces: GatewayTraceEvent[]) => void;
}

export const BuildupLabView: React.FC<BuildupLabViewProps> = ({
  lang,
  policy,
  memory,
  gatewayConfig,
  onUpdateMemory,
  onAddTraces,
}) => {
  // Vocab FSRS state
  const [cardIdx, setCardIdx] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  // Sentence upgrade state
  const [sentenceInput, setSentenceInput] = useState(
    'Governments invest in solar energy, and it mitigates carbon emissions.'
  );
  const [upgradeResult, setUpgradeResult] = useState<{
    upgraded: string;
    grammarPoint: { ko: string; en: string };
    pronunciationTip: { ko: string; en: string };
  } | null>(null);
  const [upgradeError, setUpgradeError] = useState<string | null>(null);
  const [savedToSlotNotice, setSavedToSlotNotice] = useState(false);

  // Template memorized-script check state
  const [templateDraft, setTemplateDraft] = useState(
    'Admittedly, upfront solar grid costs strain budgets; however, campus sensor pilots cut waste by 18%.'
  );
  const [templateCheckMsg, setTemplateCheckMsg] = useState<string | null>(null);

  // Personal Example Builder state
  const [newDomain, setNewDomain] = useState('');
  const [newStory, setNewStory] = useState('');

  const activeCard = memory.fsrsDeck[cardIdx % memory.fsrsDeck.length];

  const handleRateCard = (rating: FSRSRating) => {
    const updatedDeck = memory.fsrsDeck.map((c, idx) =>
      idx === cardIdx % memory.fsrsDeck.length ? updateFSRSCard(c, rating) : c
    );
    onUpdateMemory({ ...memory, fsrsDeck: updatedDeck });
    setShowAnswer(false);
    setCardIdx((prev) => (prev + 1) % memory.fsrsDeck.length);
  };

  const handleSentenceUpgrade = () => {
    setUpgradeError(null);
    setSavedToSlotNotice(false);
    const res = runManagedSentenceUpgrade({
      sentence: sentenceInput,
      targetVocab: activeCard.word,
      gatewayConfig,
    });
    onAddTraces(res.traces);
    if (!res.ok || !res.data) {
      setUpgradeError(res.blockedReason ? pick(lang, res.blockedReason) : 'Blocked');
      return;
    }
    setUpgradeResult(res.data);
  };

  const handleSaveUpgradedToTemplate = () => {
    if (!upgradeResult) return;
    const updatedTemplates = memory.templates.map((tpl, i) =>
      i === 0
        ? {
            ...tpl,
            slots: [
              ...tpl.slots,
              {
                key: `UPGRADED_SLOT_${tpl.slots.length + 1}`,
                userPhrase: sentenceInput,
                aiNaturalized: upgradeResult.upgraded,
              },
            ],
          }
        : tpl
    );
    onUpdateMemory({ ...memory, templates: updatedTemplates });
    setSavedToSlotNotice(true);
  };

  const handleCheckMemorizedTemplate = () => {
    const res = runProtectedJevCall(
      {
        primitive: 'noul',
        task: 'memorized_template_guard',
        state: { draft: templateDraft },
        question: 'Is this template slot at risk of IELTS/GRE memorized-script penalty?',
      },
      gatewayConfig
    );
    onAddTraces([res.trace]);
    if (!res.ok || !res.data) {
      setTemplateCheckMsg(res.blockedReason ? pick(lang, res.blockedReason) : 'Blocked');
      return;
    }
    setTemplateCheckMsg(
      `${pick(lang, res.data.rationale)} (${res.data.latencyMs}ms)`
    );
  };

  const handleAddExample = () => {
    if (!newDomain.trim() || !newStory.trim()) return;
    const nextEx = {
      id: `ex_${Date.now()}`,
      domain: { ko: newDomain.trim(), en: newDomain.trim() },
      coreStory: newStory.trim(),
      pivots: [
        {
          topic: { ko: '정책/사회 전환', en: 'Policy / Society Pivot' },
          sentence: `Drawing on ${newDomain.trim()}, targeted public incentives yield measurable long-term benefits.`,
        },
        {
          topic: { ko: '기술/교육 전환', en: 'Tech / Education Pivot' },
          sentence: `Applied projects such as ${newDomain.trim()} bridge abstract theory and real-world accountability.`,
        },
      ],
    };
    onUpdateMemory({ ...memory, examples: [nextEx, ...memory.examples] });
    setNewDomain('');
    setNewStory('');
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Module ② & ③: FSRS Core Vocab + Pronunciation / Stress Lab */}
        <RoleCard
          role="personalization"
          lang={lang}
          title={
            lang === 'ko'
              ? '② 필수 어휘 FSRS 덱 · ③ 발음·강세 명료도 Lab'
              : '② FSRS Core Vocab & ③ Pronunciation / Stress Lab'
          }
          headerRight={
            <span className="rounded-full bg-verified-100 px-2.5 py-0.5 text-[11px] font-bold text-verified-900">
              🟢 {activeCard.source}
            </span>
          }
        >
          <div className="rounded-xl border border-pers-200 bg-pers-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-2xl font-extrabold text-slate-900">
                    {activeCard.word}
                  </span>
                  <span className="font-mono text-sm text-pers-700">
                    {activeCard.ipa}
                  </span>
                  {activeCard.polarity && (
                    <span className="rounded bg-slate-200 px-1.5 py-0.5 text-xs font-bold text-slate-800">
                      GRE Polarity: {activeCard.polarity}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600">
                  {pick(lang, activeCard.nextReviewLabel)} · Stability:{' '}
                  <strong>{activeCard.stabilityDays}d</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakEnglish(activeCard.word, policy.playbackSpeed)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-pers-600 px-3 py-2 text-xs font-bold text-white hover:bg-pers-700"
              >
                <Volume2 className="h-4 w-4" />
                {lang === 'ko'
                  ? `발음 듣기 (${policy.playbackSpeed.toFixed(2)}x)`
                  : `Listen (${policy.playbackSpeed.toFixed(2)}x)`}
              </button>
            </div>

            {showAnswer ? (
              <div className="mt-4 space-y-2 border-t border-pers-200 pt-3 text-sm">
                <p className="font-semibold text-slate-900">
                  {pick(lang, activeCard.meaning)}
                </p>
                <p className="text-xs text-slate-600">
                  <strong>{lang === 'ko' ? '동의어 뭉치:' : 'Synonym Cluster:'}</strong>{' '}
                  {activeCard.synonyms.join(' · ')}
                </p>
                <div className="rounded-lg bg-ai-50 p-2.5 text-xs text-ai-900">
                  <strong>🟣 {lang === 'ko' ? '명료도 팁 (Intelligibility):' : 'Intelligibility Tip:'}</strong>{' '}
                  {lang === 'ko'
                    ? '원어민 억양 흉내 대신 첫 강세 음절 길이를 확보하고 r/l · f/p · t 파열음 명료도에 집중하세요.'
                    : 'Focus on clear primary syllable stress and intelligible consonant contrast (r/l, f/p, medial /t/) rather than native mimicry.'}
                </div>
                <div className="grid grid-cols-4 gap-2 pt-2">
                  {(
                    [
                      ['again', lang === 'ko' ? '다시' : 'Again', 'bg-rose-600'],
                      ['hard', lang === 'ko' ? '어려움' : 'Hard', 'bg-amber-600'],
                      ['good', lang === 'ko' ? '적당함' : 'Good', 'bg-pers-600'],
                      ['easy', lang === 'ko' ? '쉬움' : 'Easy', 'bg-verified-600'],
                    ] as [FSRSRating, string, string][]
                  ).map(([r, label, cls]) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleRateCard(r)}
                      className={`rounded-lg py-2 text-xs font-bold text-white hover:opacity-90 ${cls}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAnswer(true)}
                className="mt-4 w-full rounded-lg border border-pers-300 bg-white py-2 text-xs font-bold text-pers-800 hover:bg-pers-50"
              >
                {lang === 'ko'
                  ? '뜻 · 동의어 · 발음 팁 확인 (인출 연습)'
                  : 'Reveal Meaning, Synonyms & Stress (Retrieval Practice)'}
              </button>
            )}
          </div>
        </RoleCard>

        {/* Module ⑤: Sentence Building & Target Band Upgrading */}
        <RoleCard
          role="ai"
          lang={lang}
          title={
            lang === 'ko'
              ? '⑤ 문장 만들기 & +0.5~1.0 밴드 업그레이드'
              : '⑤ Sentence Building & Band Upgrading (+0.5 / +1.0)'
          }
          headerRight={
            <span className="text-xs font-semibold text-pers-700">
              🔵 Target Vocab: <code>{activeCard.word}</code>
            </span>
          }
        >
          <div className="space-y-3">
            <textarea
              rows={2}
              value={sentenceInput}
              onChange={(e) => setSentenceInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-3 text-sm focus:border-ai-500 focus:outline-none focus:ring-2 focus:ring-ai-500/20"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSentenceUpgrade}
                className="inline-flex items-center gap-1.5 rounded-lg bg-ai-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-ai-700"
              >
                <Sparkles className="h-4 w-4" />
                {lang === 'ko'
                  ? '🟣 Agents API로 Band 7.0 업그레이드'
                  : '🟣 Upgrade to Band 7.0 via Agents API'}
              </button>
            </div>
            {upgradeError && (
              <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-semibold text-rose-800">
                {upgradeError}
              </div>
            )}
            {upgradeResult && (
              <div className="space-y-2 rounded-xl border border-ai-200 bg-ai-50/70 p-3.5 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold text-slate-900">
                    “{upgradeResult.upgraded}”
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      speakEnglish(upgradeResult.upgraded, policy.playbackSpeed)
                    }
                    className="rounded-md bg-white p-1.5 text-ai-700 shadow-sm hover:bg-ai-100"
                    title="TTS"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                </div>
                <p className="text-xs text-slate-700">
                  <strong>📘 {lang === 'ko' ? '문법 포인트:' : 'Grammar:'}</strong>{' '}
                  {pick(lang, upgradeResult.grammarPoint)}
                </p>
                <p className="text-xs text-slate-700">
                  <strong>🎙️ {lang === 'ko' ? '발음·강세:' : 'Prosody:'}</strong>{' '}
                  {pick(lang, upgradeResult.pronunciationTip)}
                </p>
                <button
                  type="button"
                  onClick={handleSaveUpgradedToTemplate}
                  className="inline-flex items-center gap-1 rounded-lg bg-pers-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-pers-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {savedToSlotNotice
                    ? lang === 'ko'
                      ? '✅ 🔵 내 Writing 템플릿 슬롯에 저장됨'
                      : '✅ Saved to 🔵 Writing Template Slot'
                    : lang === 'ko'
                      ? '🔵 내 Writing 템플릿 슬롯에 저장'
                      : '🔵 Save to My Writing Template Slot'}
                </button>
              </div>
            )}
          </div>
        </RoleCard>
      </div>

      {/* Module ① Personalized Modular Templates + Jev Memorized Risk Guard */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RoleCard
          role="personalization"
          lang={lang}
          title={
            lang === 'ko'
              ? '① 개인화 모듈형 템플릿 (암기 감점 방지 Jev 검사)'
              : '① Personalized Modular Templates (Jev Anti-Memorization Guard)'
          }
        >
          <div className="space-y-3">
            {memory.templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div className="font-bold text-pers-900">
                  {pick(lang, tpl.taskLabel)}
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-700">
                  {tpl.skeleton}
                </p>
                <div className="mt-2 space-y-1">
                  {tpl.slots.slice(-2).map((s) => (
                    <div key={s.key} className="rounded bg-white p-2">
                      <span className="font-bold text-pers-700">[{s.key}]</span>{' '}
                      <span className="text-slate-800">{s.aiNaturalized}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div className="rounded-lg border border-verified-200 bg-verified-50/50 p-3">
              <label className="mb-1 block text-xs font-bold text-verified-900">
                {lang === 'ko'
                  ? '🟢 Jev Noul 암기 템플릿 감점 위험 즉시 점검'
                  : '🟢 Jev Noul Memorized-Script Penalty Check'}
              </label>
              <input
                type="text"
                value={templateDraft}
                onChange={(e) => setTemplateDraft(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCheckMemorizedTemplate}
                  className="rounded-md bg-verified-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-verified-700"
                >
                  {lang === 'ko' ? 'Jev Noul 검사 실행' : 'Run Jev Noul Check'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setTemplateDraft(
                      "In today's modern society, every coin has two sides since the dawn of time."
                    )
                  }
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                >
                  {lang === 'ko' ? '상투적 암기 문장 넣어보기' : 'Load Cliché Sample'}
                </button>
              </div>
              {templateCheckMsg && (
                <p className="mt-2 text-xs font-semibold text-slate-800">
                  {templateCheckMsg}
                </p>
              )}
            </div>
          </div>
        </RoleCard>

        {/* Module ④ Personal Example Bank & Module ⑥ Top-10 Grammar */}
        <div className="space-y-6">
          <RoleCard
            role="user"
            lang={lang}
            title={
              lang === 'ko'
                ? '④ 내 경험 기반 만능 예시 뱅크 (주제 전환)'
                : '④ Personal Example Bank Builder (Topic Pivoting)'
            }
          >
            <div className="mb-3 grid gap-2 sm:grid-cols-3">
              <input
                type="text"
                placeholder={lang === 'ko' ? '분야 (예: 병원 인턴)' : 'Domain (e.g., Bio Lab)'}
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                placeholder={
                  lang === 'ko'
                    ? '한 줄 경험 (영문/한글)'
                    : 'One-line concrete experience'
                }
                value={newStory}
                onChange={(e) => setNewStory(e.target.value)}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs sm:col-span-2"
              />
            </div>
            <button
              type="button"
              onClick={handleAddExample}
              className="mb-3 inline-flex items-center gap-1 rounded-lg bg-user-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-user-600"
            >
              <Plus className="h-3.5 w-3.5" />
              {lang === 'ko'
                ? 'Hermes 예시 뱅크에 추가 + 주제 전환 생성'
                : 'Add to Hermes Bank + Generate Pivots'}
            </button>

            <div className="space-y-2.5">
              {memory.examples.slice(0, 2).map((ex) => (
                <div
                  key={ex.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div className="font-bold text-slate-900">
                    {pick(lang, ex.domain)}
                  </div>
                  <p className="mt-1 text-slate-700">{ex.coreStory}</p>
                  <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {ex.pivots.map((pv, i) => (
                      <div
                        key={i}
                        className="rounded bg-ai-50 px-2 py-1.5 text-[11px] text-ai-900"
                      >
                        <strong>🟣 {pick(lang, pv.topic)}:</strong> {pv.sentence}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </RoleCard>

          <RoleCard
            role="verified"
            lang={lang}
            title={
              lang === 'ko'
                ? '⑥ 시험 빈출 핵심 문법 10종 마이크로 랩'
                : '⑥ Exam-Focused Top-10 Grammar Micro-Lab'
            }
          >
            <div className="space-y-2.5">
              {TOP_10_GRAMMAR_LAB.map((g) => (
                <div
                  key={g.id}
                  className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                >
                  <div className="flex items-center gap-1.5 font-bold text-slate-900">
                    <BookOpen className="h-3.5 w-3.5 text-verified-600" />
                    {pick(lang, g.name)}
                  </div>
                  <p className="mt-1 text-rose-700 line-through">{g.buggy}</p>
                  <p className="font-semibold text-verified-800">{g.fixed}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600">
                    {pick(lang, g.tip)}
                  </p>
                </div>
              ))}
            </div>
          </RoleCard>
        </div>
      </div>
    </div>
  );
};
