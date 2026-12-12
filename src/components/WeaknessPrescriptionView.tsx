import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Globe,
  Loader2,
  Mic,
  Plus,
  Shuffle,
  Sparkles,
  Target,
  Volume2,
} from 'lucide-react';
import type { ExamTrack, FSRSCard, HermesMemoryState, Lang } from '../types/bandon';
import {
  EXAM_SECTIONS,
  getQuestionsForExam,
  type AttemptRecord,
  type ExamSection,
} from '../data/examBank';
import type { GrammarCategoryId } from '../data/grammarBank';
import {
  evaluatePartRubrics,
  REMEDIATION_CLINIC_DRILLS,
} from '../data/rubricEvaluation';
import { PART_STRATEGY_TIPS } from '../data/partTipsAndTemplates';
import {
  RICH_FSRS_VOCAB_DECK,
  VOCAB_CATEGORIES,
  type RichFSRSCard,
  type VocabCategoryId,
} from '../data/vocabBank';
import { type FSRSRating, updateFSRSCard } from '../engines/hermesAgent';
import {
  extractPronunciationDrillsFromText,
  inferErrorCause,
  type SpokenAttemptLog,
} from '../engines/personalCoachTools';
import { pick, speakEnglish } from '../i18n/translations';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import {
  extractOverusedBasicWords,
  type GrammarMistakeEntry,
  type HighScoringVocabRecommendation,
} from '../engines/grammarMistakeLog';
import { GrammarDrillPanel } from './GrammarDrillPanel';
import { WritingDiffView } from './WritingDiffView';

interface WeaknessPrescriptionViewProps {
  lang: Lang;
  exam: ExamTrack;
  selectedModel?: 'qwen3:8b' | 'gpt-oss:20b';
  attempts: AttemptRecord[];
  spokenLogs: SpokenAttemptLog[];
  grammarMistakes?: GrammarMistakeEntry[];
  onResolveMistake?: (id: string) => void;
  memory: HermesMemoryState;
  playbackSpeed: number;
  onUpdateMemory: (next: HermesMemoryState) => void;
  onPracticeSection: (sec: ExamSection) => void;
}

/**
 * Weakness Remediation Clinic (100% SEPARATE from Section Practice questions!):
 * 1) Dedicated 20-second surgical Remediation Micro-Drills mapped to weak rubric criteria (ZERO overlap with Section Practice!)
 * 2) 4 Part-by-Part Self-Study Strategy Tips (RC · LC · WR · SP)
 * 3) Response-Driven Pronunciation & Word-Stress Coaching (from actual spoken words only)
 * 4) FSRS Spaced Vocabulary Review
 */
export const WeaknessPrescriptionView: React.FC<WeaknessPrescriptionViewProps> = ({
  lang,
  exam,
  selectedModel = 'qwen3:8b',
  attempts,
  spokenLogs,
  grammarMistakes = [],
  onResolveMistake,
  memory,
  playbackSpeed,
  onUpdateMemory,
  onPracticeSection,
}) => {
  const sections = EXAM_SECTIONS[exam];
  const [activeLabTab, setActiveLabTab] = useState<'all' | 'grammar' | 'clinic' | 'vocab'>('clinic');
  const [focusedGrammarCat, setFocusedGrammarCat] = useState<GrammarCategoryId | null>(null);
  const [focusedGrammarReason, setFocusedGrammarReason] = useState<string | null>(null);
  const [aiVocabLoading, setAiVocabLoading] = useState(false);
  const [aiVocabRecs, setAiVocabRecs] = useState<HighScoringVocabRecommendation[]>([]);
  const [aiVocabModelNote, setAiVocabModelNote] = useState<string | null>(null);
  const [skillFilter, setSkillFilter] = useState<'ALL' | ExamSection>('ALL');
  const [clinicAnswers, setClinicAnswers] = useState<Record<string, string>>({});
  const [tipPart, setTipPart] = useState<'rc' | 'lc' | 'wr' | 'sp'>('rc');
  const [customPronunciationInput, setCustomPronunciationInput] = useState('');
  const [vocabCat, setVocabCat] = useState<'ALL' | VocabCategoryId>('ALL');
  const [vocabQueueMode, setVocabQueueMode] = useState<'weak_first' | 'random' | 'unknown_only'>('weak_first');
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => Math.floor(Math.random() * 10000));
  const [vocabSearch, setVocabSearch] = useState('');
  const [showAllExamVocab, setShowAllExamVocab] = useState(false);
  const [reviewedWordIds, setReviewedWordIds] = useState<string[]>([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [revealed, setRevealed] = useState(false);

  // Silent Agent Tool (Open Wiktionary CC-BY-SA Dictionary + Jev semantic_find) inside Vocab FSRS
  const [dictLoading, setDictLoading] = useState(false);
  const [dictResult, setDictResult] = useState<{
    word: string;
    phonetic?: string;
    definition: string;
    example?: string;
    source: string;
    liveExternalApi: boolean;
    added?: boolean;
  } | null>(null);

  const handleOpenDictLookup = async () => {
    const q = vocabSearch.trim();
    if (!q) return;
    setDictLoading(true);
    try {
      const r = await fetch(`/api/v1/tools/web-search?q=${encodeURIComponent(q)}`);
      if (r.ok) {
        const j = (await r.json()) as {
          query: string;
          source: string;
          liveExternalApi: boolean;
          definition: string;
          phonetic?: string;
          example?: string;
        };
        setDictResult({
          word: j.query.split(/\s+/)[0] || q,
          phonetic: j.phonetic,
          definition: j.definition,
          example: j.example,
          source: j.source,
          liveExternalApi: j.liveExternalApi,
        });
        return;
      }
    } catch {
      // fallback below
    } finally {
      setDictLoading(false);
    }
    setDictResult({
      word: q.split(/\s+/)[0] || q,
      definition:
        lang === 'ko'
          ? '오프라인 모드입니다. 내장 180개 오픈 학술 어휘에서 바로 학습할 수 있습니다.'
          : 'Offline mode. Browse the built-in 180 open academic words below.',
      source: 'BandOn Open Academic Lexicon (NGSL/NAWL)',
      liveExternalApi: false,
    });
  };

  const handleAddOpenWordToFsrs = () => {
    if (!dictResult) return;
    const cleanWord = dictResult.word.trim();
    if (!cleanWord) return;
    const exists = memory.fsrsDeck.some(
      (c) => c.word.toLowerCase() === cleanWord.toLowerCase()
    );
    if (!exists) {
      const newCard: FSRSCard = {
        id: `open_dict_${Date.now()}`,
        word: cleanWord,
        ipa: dictResult.phonetic || `/${cleanWord.toLowerCase()}/`,
        meaning: {
          ko: dictResult.definition,
          en: dictResult.definition,
        },
        synonyms: ['open-dictionary'],
        polarity: '0',
        examTags: [exam],
        stabilityDays: 1.5,
        difficulty: 5.0,
        reps: 0,
        nextReviewLabel: { ko: '1일 후 복습', en: 'Review in 1d' },
        source: dictResult.liveExternalApi ? 'Wiktionary (CC-BY-SA)' : 'NGSL/NAWL Open Lexicon',
      };
      onUpdateMemory({
        ...memory,
        fsrsDeck: [newCard, ...memory.fsrsDeck],
      });
      setCardIdx(0);
      setRevealed(true);
    }
    setDictResult((prev) => (prev ? { ...prev, added: true } : null));
  };

  // Personal Weakness Profile strictly computed from YOUR actual attempts (misses + overtime + weak rubric criteria!)
  const examAttempts = useMemo(
    () => attempts.filter((a) => a.exam === exam),
    [attempts, exam]
  );

  const personalTopWeaknesses = useMemo(() => {
    const map = new Map<
      string,
      {
        patternTag: string;
        label: { ko: string; en: string };
        section: ExamSection;
        misses: number;
        overtime: number;
        latestCause: string;
        weight: number;
      }
    >();
    for (const a of examAttempts) {
      const isOvertime = a.elapsedSec > a.paceLimitSec;
      if (a.correct && !isOvertime) continue;
      const cur = map.get(a.patternTag) ?? {
        patternTag: a.patternTag,
        label: a.patternLabel,
        section: a.section,
        misses: 0,
        overtime: 0,
        latestCause: inferErrorCause(a, lang).tag,
        weight: 0,
      };
      if (!a.correct) cur.misses += 1;
      if (isOvertime) cur.overtime += 1;
      cur.weight = cur.misses * 3 + cur.overtime;
      map.set(a.patternTag, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3);
  }, [examAttempts, lang]);

  // Map user's top actual missed pattern -> targeted Top-10 Grammar Category automatically
  const recommendedGrammarInfo = useMemo<{
    category: GrammarCategoryId | null;
    reason: string | null;
  }>(() => {
    const top = personalTopWeaknesses[0];
    if (!top) return { category: null, reason: null };
    const tag = `${top.patternTag} ${top.label.en}`.toLowerCase();
    if (/contrast|concession|although|despite|rebuttal|tfng/i.test(tag)) {
      return {
        category: 'conjunction',
        reason: `${pick(lang, top.label)} (오답 ${top.misses}회) → 양보·대조 접속사 집중 교정`,
      };
    }
    if (/inference|caus|logic|argument|hedge/i.test(tag)) {
      return {
        category: 'inversion',
        reason: `${pick(lang, top.label)} (오답 ${top.misses}회) → 부정어 도치·논리 강조 집중 교정`,
      };
    }
    if (/writing|awa|essay|sentence|build/i.test(tag) || top.section === 'writing' || top.section === 'awa') {
      return {
        category: 'participle',
        reason: `${pick(lang, top.label)} (오답 ${top.misses}회) → 분사구문·고득점 문장 구조 교정`,
      };
    }
    if (/listening|signpost|detail|speaker/i.test(tag) || top.section === 'listening') {
      return {
        category: 'relative',
        reason: `${pick(lang, top.label)} (오답 ${top.misses}회) → 관계사·수식어구 청해 구조 교정`,
      };
    }
    return {
      category: 'agreement',
      reason: `${pick(lang, top.label)} (오답 ${top.misses}회) → 장문 주어-동사 수일치 교정`,
    };
  }, [personalTopWeaknesses, lang]);

  // Extract challenging academic words directly from the passages of questions YOU missed!
  const missedPassageVocabChips = useMemo(() => {
    const missedIds = new Set(examAttempts.filter((a) => !a.correct).map((a) => a.itemId));
    if (missedIds.size === 0) return [];
    const examQuestions = getQuestionsForExam(exam);
    const existingWords = new Set(memory.fsrsDeck.map((c) => c.word.toLowerCase()));
    const stop = new Set([
      'according', 'following', 'statement', 'question', 'paragraph', 'information', 'different',
      'important', 'something', 'because', 'between', 'through', 'however', 'without', 'another',
      'although', 'including', 'possible', 'particular', 'researchers', 'scientists', 'students',
    ]);
    const freq = new Map<string, number>();
    for (const q of examQuestions) {
      if (!missedIds.has(q.id)) continue;
      const tokens = `${q.passage} ${q.audioScript ?? ''}`.match(/\b[A-Za-z]{8,16}\b/g) ?? [];
      for (const raw of tokens) {
        const w = raw.toLowerCase();
        if (stop.has(w)) continue;
        freq.set(w, (freq.get(w) ?? 0) + 1);
      }
    }
    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([word]) => ({ word, inDeck: existingWords.has(word) }));
  }, [examAttempts, exam, memory.fsrsDeck]);

  // Pull current rubric evaluation scores to prioritize which Clinic Drills show at the top
  const rubricByPart = useMemo(() => evaluatePartRubrics(exam, attempts), [exam, attempts]);
  const weakDrillWeight = useMemo(() => {
    const weights = new Map<string, number>();
    Object.values(rubricByPart).forEach((criteria) => {
      criteria.forEach((c) => {
        if (c.status === 'weak') weights.set(c.remediationDrillId, (weights.get(c.remediationDrillId) ?? 0) + 10);
        else if (c.status === 'developing') weights.set(c.remediationDrillId, (weights.get(c.remediationDrillId) ?? 0) + 5);
      });
    });
    // Also boost clinic drills matching sections where user actually missed items!
    const sectionMisses = new Map<ExamSection, number>();
    examAttempts.forEach((a) => {
      if (!a.correct) sectionMisses.set(a.section, (sectionMisses.get(a.section) ?? 0) + 1);
    });
    REMEDIATION_CLINIC_DRILLS.forEach((d) => {
      const m = sectionMisses.get(d.section) ?? 0;
      if (m > 0) weights.set(d.id, (weights.get(d.id) ?? 0) + m * 3);
    });
    return weights;
  }, [rubricByPart, examAttempts]);

  const weakDrillIds = useMemo(() => new Set(weakDrillWeight.keys()), [weakDrillWeight]);

  // 100% SEPARATE Remediation Micro-Drills sorted strictly by YOUR personal error weight
  const clinicDrills = useMemo(() => {
    const forExam = REMEDIATION_CLINIC_DRILLS.filter((d) => d.examTracks.includes(exam));
    const filtered =
      skillFilter === 'ALL' ? forExam : forExam.filter((d) => d.section === skillFilter);
    return [...filtered].sort(
      (a, b) => (weakDrillWeight.get(b.id) ?? 0) - (weakDrillWeight.get(a.id) ?? 0)
    );
  }, [exam, skillFilter, weakDrillWeight]);

  const filteredTips = useMemo(
    () => PART_STRATEGY_TIPS.filter((t) => t.part === tipPart),
    [tipPart]
  );

  // Dynamic pronunciation drills built strictly from actual Speaking responses (or user-requested text)
  const activeSpokenText =
    customPronunciationInput.trim().length > 0
      ? customPronunciationInput
      : spokenLogs.map((s) => s.transcript).join(' ');

  const dynamicPronunciationDrills = useMemo(
    () => (activeSpokenText ? extractPronunciationDrillsFromText(activeSpokenText, 6) : []),
    [activeSpokenText]
  );

  const richLookup = useMemo(() => {
    const m = new Map<string, RichFSRSCard>();
    RICH_FSRS_VOCAB_DECK.forEach((c) => m.set(c.id, c));
    return m;
  }, []);

  const isUserUnknownOrWeakCard = (c: FSRSCard) =>
    c.id.startsWith('open_dict_') ||
    c.id.startsWith('passage_word_') ||
    c.id.startsWith('missed_word_') ||
    c.stabilityDays <= 2.2 ||
    c.difficulty >= 5.5;

  const examDeck = useMemo(() => {
    const byExam = showAllExamVocab
      ? memory.fsrsDeck
      : memory.fsrsDeck.filter((c) => c.examTags.includes(exam));
    const base = byExam.length ? byExam : memory.fsrsDeck;
    const byCat =
      vocabCat === 'ALL'
        ? base
        : base.filter((c) => richLookup.get(c.id)?.category === vocabCat);
    const q = vocabSearch.trim().toLowerCase();
    const filtered = !q
      ? byCat.length
        ? byCat
        : base
      : byCat.filter(
          (c) =>
            c.word.toLowerCase().includes(q) ||
            c.meaning.ko.toLowerCase().includes(q) ||
            c.meaning.en.toLowerCase().includes(q)
        );
    const pool = filtered.length ? [...filtered] : [...base];

    if (vocabQueueMode === 'unknown_only') {
      const onlyWeak = pool.filter(isUserUnknownOrWeakCard);
      return onlyWeak.length ? onlyWeak : pool;
    }

    if (vocabQueueMode === 'random') {
      // Deterministic Fisher-Yates seeded by shuffleSeed so user gets a genuinely fresh randomized deck on click!
      let s = shuffleSeed + 17;
      for (let i = pool.length - 1; i > 0; i -= 1) {
        s = (s * 1664525 + 1013904223) % 4294967296;
        const j = s % (i + 1);
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      return pool;
    }

    // Default: Personalized Weak & Unknown First (user-saved words -> Again/Hard lowest stability -> unreviewed randomized!)
    return pool.sort((a, b) => {
      const aCustom = a.id.startsWith('open_dict_') || a.id.startsWith('passage_word_') || a.id.startsWith('missed_word_') ? 1 : 0;
      const bCustom = b.id.startsWith('open_dict_') || b.id.startsWith('passage_word_') || b.id.startsWith('missed_word_') ? 1 : 0;
      if (aCustom !== bCustom) return bCustom - aCustom;
      const aScore = a.difficulty * 2 - a.stabilityDays;
      const bScore = b.difficulty * 2 - b.stabilityDays;
      if (Math.abs(aScore - bScore) > 0.25) return bScore - aScore;
      // Tie-break with shuffleSeed so unreviewed words rotate dynamically instead of staying static!
      const ah = (a.word.charCodeAt(0) * 31 + a.word.length * 17 + shuffleSeed) % 997;
      const bh = (b.word.charCodeAt(0) * 31 + b.word.length * 17 + shuffleSeed) % 997;
      return ah - bh;
    });
  }, [memory.fsrsDeck, exam, vocabCat, vocabSearch, showAllExamVocab, richLookup, vocabQueueMode, shuffleSeed]);

  const handleFetchHighScoringVocab = async () => {
    setAiVocabLoading(true);
    try {
      const weakTopics = personalTopWeaknesses.map((w) => w.label.en);
      const basicWordsUsed = extractOverusedBasicWords([
        ...spokenLogs.map((s) => s.transcript),
        ...grammarMistakes.map((m) => m.original),
      ]);
      const r = await fetch('/api/v1/open-content/recommend-vocab', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          exam,
          weakTopics,
          basicWordsUsed,
          model: selectedModel,
          lang,
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          ok: boolean;
          modelUsed: string;
          items: HighScoringVocabRecommendation[];
        };
        if (j.ok && Array.isArray(j.items)) {
          setAiVocabRecs(j.items);
          setAiVocabModelNote(j.modelUsed);
        }
      }
    } catch {
      // keep existing state
    } finally {
      setAiVocabLoading(false);
    }
  };

  const handleAddRecommendedVocabToFsrs = (rec: HighScoringVocabRecommendation) => {
    const clean = rec.word.trim();
    if (!clean) return;
    if (memory.fsrsDeck.some((c) => c.word.toLowerCase() === clean.toLowerCase())) return;
    const newCard: FSRSCard = {
      id: `open_dict_ai_${Date.now()}_${clean}`,
      word: clean,
      ipa: rec.ipa || `/${clean.toLowerCase()}/`,
      meaning: {
        ko: `${rec.meaningKo} (${rec.replacesBasic} → 고득점 대체)`,
        en: `${rec.meaningEn} (upgrades "${rec.replacesBasic}")`,
      },
      synonyms: rec.collocations.length ? rec.collocations : [rec.bandBoostLabel],
      polarity: '0',
      examTags: [exam],
      stabilityDays: 1.2,
      difficulty: 5.8,
      reps: 0,
      nextReviewLabel: { ko: '1일 후 복습', en: 'Review in 1d' },
      source: `BandOn AI · ${rec.bandBoostLabel}`,
    };
    onUpdateMemory({
      ...memory,
      fsrsDeck: [newCard, ...memory.fsrsDeck],
    });
    setVocabQueueMode('weak_first');
    setCardIdx(0);
    setRevealed(true);
  };

  const handleAddAllRecommendedVocab = () => {
    const existing = new Set(memory.fsrsDeck.map((c) => c.word.toLowerCase()));
    const fresh: FSRSCard[] = aiVocabRecs
      .filter((r) => !existing.has(r.word.toLowerCase()))
      .map((rec, i) => ({
        id: `open_dict_ai_${Date.now()}_${i}_${rec.word}`,
        word: rec.word.trim(),
        ipa: rec.ipa || `/${rec.word.toLowerCase()}/`,
        meaning: {
          ko: `${rec.meaningKo} (${rec.replacesBasic} → 고득점 대체)`,
          en: `${rec.meaningEn} (upgrades "${rec.replacesBasic}")`,
        },
        synonyms: rec.collocations.length ? rec.collocations : [rec.bandBoostLabel],
        polarity: '0',
        examTags: [exam],
        stabilityDays: 1.2,
        difficulty: 5.8,
        reps: 0,
        nextReviewLabel: { ko: '1일 후 복습', en: 'Review in 1d' },
        source: `BandOn AI · ${rec.bandBoostLabel}`,
      }));
    if (fresh.length === 0) return;
    onUpdateMemory({
      ...memory,
      fsrsDeck: [...fresh, ...memory.fsrsDeck],
    });
    setVocabQueueMode('weak_first');
    setCardIdx(0);
    setRevealed(true);
  };

  const handleAddMissedWordToFsrs = (word: string) => {
    const clean = word.trim();
    if (!clean) return;
    if (memory.fsrsDeck.some((c) => c.word.toLowerCase() === clean.toLowerCase())) return;
    const newCard: FSRSCard = {
      id: `missed_word_${Date.now()}_${clean}`,
      word: clean,
      ipa: `/${clean.toLowerCase()}/`,
      meaning: {
        ko: `내 오답 지문에서 자동 추출된 핵심 어휘 — 위 오픈사전 조회로 정확한 뜻 확인`,
        en: `Extracted from your missed exam passage — click Open Dict to view full definition`,
      },
      synonyms: ['from-missed-passage'],
      polarity: '0',
      examTags: [exam],
      stabilityDays: 1.0,
      difficulty: 6.5,
      reps: 0,
      nextReviewLabel: { ko: '즉시 복습 필요', en: 'Review immediately' },
      source: 'Missed Passage Auto-Extract',
    };
    onUpdateMemory({
      ...memory,
      fsrsDeck: [newCard, ...memory.fsrsDeck],
    });
    setVocabQueueMode('weak_first');
    setCardIdx(0);
    setRevealed(true);
    setVocabSearch(clean);
  };

  const activeCard = examDeck[cardIdx % Math.max(1, examDeck.length)];
  const activeRich = richLookup.get(activeCard.id);

  const handleRate = (rating: FSRSRating) => {
    const updated = memory.fsrsDeck.map((c) =>
      c.id === activeCard.id ? updateFSRSCard(c, rating) : c
    );
    onUpdateMemory({ ...memory, fsrsDeck: updated });
    setReviewedWordIds((prev) => (prev.includes(activeCard.id) ? prev : [...prev, activeCard.id]));
    setRevealed(false);
    setCardIdx((i) => i + 1);
  };

  return (
    <div className="space-y-5">
      {/* 0. TRUE PERSONALIZED WEAKNESS DIAGNOSIS SUMMARY (Driven Strictly by YOUR Attempts!) */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-[#1B365D]">
              <Target className="h-3.5 w-3.5" />
              {lang === 'ko' ? '내 오답 기반 개인화 약점 처방' : 'Personalized Weakness Prescription'}
            </div>
            <h2 className="mt-1 font-serif text-lg font-bold text-stone-900">
              {personalTopWeaknesses.length > 0
                ? lang === 'ko'
                  ? `최근 오답·시간초과에서 감지된 내 핵심 약점 ${personalTopWeaknesses.length}가지`
                  : `Top ${personalTopWeaknesses.length} Weaknesses Detected From Your Attempts`
                : lang === 'ko'
                  ? '실전 1문항만 풀면 내 약점에 맞춰 처방·문법·단어장이 자동 재정렬됩니다'
                  : 'Complete even 1 item to personalize prescriptions, grammar & vocabulary'}
            </h2>
          </div>
          {personalTopWeaknesses.length > 0 && (
            <button
              type="button"
              onClick={() => onPracticeSection(personalTopWeaknesses[0].section)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#142947]"
            >
              {lang === 'ko'
                ? `1순위 약점(${personalTopWeaknesses[0].section.toUpperCase()}) 바로 집중 풀기`
                : `Practice #1 Weak Skill (${personalTopWeaknesses[0].section.toUpperCase()})`}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {personalTopWeaknesses.length > 0 ? (
          <div className="mt-3.5 grid gap-2.5 md:grid-cols-3 text-xs">
            {personalTopWeaknesses.map((w, idx) => (
              <div
                key={w.patternTag}
                className="flex flex-col justify-between rounded-lg border border-rose-200/80 bg-rose-50/30 p-3.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-900">
                      #{idx + 1} · {w.section.toUpperCase()}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-rose-700">
                      {lang === 'ko'
                        ? `오답 ${w.misses} · 초과 ${w.overtime}`
                        : `${w.misses} miss · ${w.overtime} slow`}
                    </span>
                  </div>
                  <div className="mt-1.5 font-semibold text-stone-900">{pick(lang, w.label)}</div>
                  <div className="mt-0.5 text-[11px] text-stone-600">
                    {lang === 'ko' ? '진단 원인:' : 'Root cause:'} {w.latestCause}
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-2 pt-2 border-t border-rose-200/50">
                  <button
                    type="button"
                    onClick={() => {
                      setSkillFilter(w.section);
                      setActiveLabTab('clinic');
                    }}
                    className="text-[11px] font-semibold text-[#1B365D] hover:underline"
                  >
                    {lang === 'ko' ? '20초 클리닉 교정 →' : '20s Clinic →'}
                  </button>
                  <span className="text-stone-300">·</span>
                  <button
                    type="button"
                    onClick={() => onPracticeSection(w.section)}
                    className="text-[11px] font-semibold text-stone-700 hover:underline"
                  >
                    {lang === 'ko' ? '실전 변형 →' : 'Drill →'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-stone-600">
            {lang === 'ko'
              ? '아직 누적 풀이 기록이 없어 기본 추천 순서로 표시 중입니다. 아래 20초 약점 교정·핵심 문법·어휘 랜덤/약점 단어장을 바로 시작하거나 실전 학습에서 1문항을 풀어보세요.'
              : 'No attempts logged yet—showing curated order. Start a drill below or answer 1 practice item to activate personalized ordering.'}
          </p>
        )}
      </section>

      {/* 0.5 AUTO-COLLECTED WRITING & SPEAKING GRAMMAR MISTAKE NOTEBOOK */}
      {grammarMistakes.length > 0 && (
        <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-widest text-[#1B365D]">
                {lang === 'ko'
                  ? `Writing · Speaking 자동 수집 문법·표현 실수 노트 (${grammarMistakes.length}건)`
                  : `Auto-Collected Writing & Speaking Mistake Notebook (${grammarMistakes.length})`}
              </div>
              <p className="mt-0.5 text-xs text-stone-600">
                {lang === 'ko'
                  ? 'Writing 에세이와 Speaking 대화 중 에이전트가 찾아낸 문법·표현 실수가 자동으로 모여 바로 교정 문제로 이어집니다.'
                  : 'Grammar and expression errors detected in your Writing & Speaking sessions are collected here for targeted drills.'}
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            {grammarMistakes.slice(0, 4).map((m) => (
              <div
                key={m.id}
                className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-[#1B365D] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                      {m.skill.toUpperCase()}
                    </span>
                    <span className="rounded bg-stone-200 px-2 py-0.5 font-mono text-[10px] font-semibold text-stone-700">
                      {m.category}
                    </span>
                    <span className="text-[11px] text-stone-500">{m.createdAt}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setFocusedGrammarCat(m.category);
                        setFocusedGrammarReason(
                          lang === 'ko'
                            ? `${m.skill.toUpperCase()} 실수 기반 교정: ${m.reason.slice(0, 50)}`
                            : `From your ${m.skill.toUpperCase()} mistake: ${m.reason.slice(0, 50)}`
                        );
                        setActiveLabTab('grammar');
                      }}
                      className="rounded-md bg-[#1B365D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#142947]"
                    >
                      {lang === 'ko' ? '이 문법 바로 교정 →' : 'Drill This Rule →'}
                    </button>
                    {onResolveMistake && (
                      <button
                        type="button"
                        onClick={() => onResolveMistake(m.id)}
                        className="rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-600 hover:text-stone-900"
                      >
                        {lang === 'ko' ? '완료' : 'Done'}
                      </button>
                    )}
                  </div>
                </div>
                <div className="rounded border border-stone-200 bg-white p-2.5">
                  <WritingDiffView original={m.original} upgraded={m.corrected} />
                </div>
                <p className="text-[11px] text-stone-600">{m.reason}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Clean Minimalist Luxury Sub-Nav (1 Focused Lab at a Time) */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-stone-200 bg-white p-1.5 text-xs shadow-sm">
        {(
          [
            ['clinic', lang === 'ko' ? '20초 맞춤 약점 클리닉' : 'Personalized 20s Clinic'],
            ['grammar', lang === 'ko' ? '핵심 문법 10종' : 'Top-10 Grammar'],
            ['vocab', lang === 'ko' ? '내 약점 · 랜덤 어휘 FSRS' : 'Adaptive & Random Vocab'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveLabTab(id)}
            className={`rounded-lg px-4 py-2 font-semibold transition ${
              activeLabTab === id
                ? 'bg-[#1B365D] text-white shadow-sm'
                : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 0. TOP-10 EXAM GRAMMAR PRACTICE LAB + AI GRAMMAR GENERATOR */}
      {(activeLabTab === 'all' || activeLabTab === 'grammar') && (
        <GrammarDrillPanel
          lang={lang}
          selectedModel={selectedModel}
          recommendedCategory={focusedGrammarCat ?? recommendedGrammarInfo.category}
          weaknessReason={focusedGrammarReason ?? recommendedGrammarInfo.reason}
        />
      )}

      {/* 1. DEDICATED REMEDIATION CLINIC MICRO-DRILLS (100% DIFFERENT FROM SECTION PRACTICE!) */}
      {(activeLabTab === 'all' || activeLabTab === 'clinic') && (
      <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3 border-b border-stone-200 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
              {exam.toUpperCase()} · Remediation Micro-Drill Clinic (Separate From Section Practice)
            </div>
            <h2 className="mt-1 font-serif text-xl font-bold text-stone-900">
              {lang === 'ko'
                ? '취약 평가항목 전용 20초 교정 클리닉 (실전학습과 100% 별개 문항)'
                : 'Targeted 20-Second Remediation Clinic (Distinct From Section Practice)'}
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              {lang === 'ko'
                ? '실전학습의 장문·강의 문제와 겹치지 않는 전용 단문 클리닉 문항으로, 대시보드 평가 항목 중 약한 습관(함정 선지·양보 누락·번복 메모·경계값)만 빠르게 교정합니다.'
                : 'Completely separate from Section Practice items—short surgical drills designed strictly to cure weak rubric criteria.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setSkillFilter('ALL')}
              className={`rounded border px-2.5 py-1 font-semibold ${
                skillFilter === 'ALL'
                  ? 'border-[#1B365D] bg-[#1B365D] text-white'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {lang === 'ko' ? '전 영역' : 'All'}
            </button>
            {sections.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSkillFilter(s.id)}
                className={`rounded border px-2.5 py-1 font-semibold ${
                  skillFilter === s.id
                    ? 'border-[#1B365D] bg-[#1B365D] text-white'
                    : 'border-stone-300 bg-white text-stone-700'
                }`}
              >
                {s.shortCode}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          {clinicDrills.map((drill) => {
            const chosen = clinicAnswers[drill.id];
            const answered = Boolean(chosen);
            const isCorrect = chosen === drill.correctAnswer;
            const isPriorityWeak = weakDrillIds.has(drill.id);

            return (
              <div
                key={drill.id}
                className={`flex flex-col justify-between rounded-md border p-4 text-xs ${
                  isPriorityWeak
                    ? 'border-rose-300 bg-rose-50/20'
                    : 'border-stone-200 bg-[#FAF9F6]'
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[#1B365D] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-white">
                        {drill.section}
                      </span>
                      <strong className="text-stone-900">
                        {pick(lang, drill.criterionName)}
                      </strong>
                    </div>
                    {isPriorityWeak && (
                      <span className="rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-900">
                        {lang === 'ko' ? '우선 처방 대상' : 'Priority Weak'}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-[11px] text-stone-600">
                    {lang === 'ko' ? drill.targetWeaknessKo : drill.targetWeaknessEn}
                  </p>

                  <div className="mt-3 rounded border border-stone-200 bg-white p-3 exam-serif text-[13.5px] leading-relaxed text-stone-800">
                    {drill.microPassage}
                  </div>

                  <p className="mt-2.5 font-bold text-stone-900">{drill.question}</p>

                  <div className="mt-2 space-y-1.5">
                    {drill.choices.map((c) => {
                      let cls = 'border-stone-300 bg-white hover:border-stone-500';
                      if (answered) {
                        if (c.key === drill.correctAnswer) cls = 'border-emerald-600 bg-emerald-50';
                        else if (chosen === c.key) cls = 'border-rose-600 bg-rose-50';
                      }
                      return (
                        <button
                          key={c.key}
                          type="button"
                          onClick={() =>
                            setClinicAnswers((prev) => ({ ...prev, [drill.id]: c.key }))
                          }
                          className={`flex w-full items-start gap-2 rounded border p-2.5 text-left transition ${cls}`}
                        >
                          <span className="font-mono font-bold text-[#1B365D]">{c.key}</span>
                          <span className="text-stone-800">{c.text}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {answered && (
                  <div className="mt-3 space-y-1.5 rounded border border-stone-200 bg-white p-3">
                    <div
                      className={`flex items-center gap-1.5 font-bold ${
                        isCorrect ? 'text-emerald-800' : 'text-rose-800'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {isCorrect
                        ? lang === 'ko'
                          ? '교정 성공!'
                          : 'Corrected!'
                        : lang === 'ko'
                          ? `정답은 ${drill.correctAnswer}번입니다.`
                          : `Key is ${drill.correctAnswer}.`}
                    </div>
                    <p className="leading-relaxed text-stone-700">{pick(lang, drill.fixRule)}</p>
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        onClick={() => onPracticeSection(drill.section)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B365D] hover:underline"
                      >
                        {lang === 'ko'
                          ? `별도 ${drill.section.toUpperCase()} 실전 문제로 검증 →`
                          : `Verify in ${drill.section.toUpperCase()} Practice →`}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* 2. Self-Study Core Strategy Tips (4 per Part: RC · LC · WR · SP) */}
      {(activeLabTab === 'all' || activeLabTab === 'vocab') && (
      <>
      <section className="rounded-md border border-stone-300 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-stone-500">
              Self-Study Playbook · 4 Core Solving Skills per Part
            </div>
            <h2 className="mt-1 font-serif text-xl font-bold text-stone-900">
              {lang === 'ko'
                ? '독학생을 위한 파트별 핵심 풀이 비법 (학원 스킬 4선)'
                : 'Part-by-Part Solving Tips for Self-Studiers'}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                ['rc', 'RC 비법'],
                ['lc', 'LC 비법'],
                ['wr', 'WR 비법'],
                ['sp', 'SP 비법'],
              ] as const
            ).map(([p, label]) => (
              <button
                key={p}
                type="button"
                onClick={() => setTipPart(p)}
                className={`rounded border px-3 py-1 font-semibold ${
                  tipPart === p
                    ? 'border-[#1B365D] bg-[#1B365D] text-white'
                    : 'border-stone-300 bg-white text-stone-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {filteredTips.map((tip) => (
            <div key={tip.id} className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs">
              <div className="font-mono text-[10px] font-bold text-[#1B365D]">{tip.badge}</div>
              <div className="mt-1 font-bold text-stone-900">{pick(lang, tip.title)}</div>
              <div className="mt-1.5 rounded bg-white px-2 py-1 font-mono text-[10px] text-stone-700">
                {tip.formula}
              </div>
              <p className="mt-1.5 leading-relaxed text-stone-600">{pick(lang, tip.summary)}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Response-Driven Pronunciation & Word-Stress Lab + FSRS Core Vocab */}
      <div className="grid gap-5 lg:grid-cols-12">
        <section className="rounded-md border border-stone-300 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="mb-3 border-b border-stone-200 pb-2.5">
            <h3 className="text-sm font-bold text-stone-900">
              {lang === 'ko'
                ? '내 Speaking 응답 기반 맞춤 발음 · 강세 처방'
                : 'Response-Driven Pronunciation & Stress Coaching'}
            </h3>
            <p className="mt-0.5 text-xs text-stone-600">
              {lang === 'ko'
                ? '실제로 Speaking에서 말한 음성 인식 답변(또는 아래 직접 입력 문장)에서만 강세·명료도 카드를 생성합니다.'
                : 'Generated strictly from YOUR actual spoken responses (or custom sentence below).'}
            </p>
          </div>

          <div className="mb-3 flex gap-2 text-xs">
            <input
              type="text"
              value={customPronunciationInput}
              onChange={(e) => setCustomPronunciationInput(e.target.value)}
              placeholder={
                lang === 'ko'
                  ? '필요할 때 발음·강세를 점검할 영어 문장 입력 (선택)...'
                  : 'Optional: enter any English sentence to check word stress...'
              }
              className="flex-1 rounded border border-stone-300 bg-white px-3 py-1.5 font-serif"
            />
          </div>

          {dynamicPronunciationDrills.length === 0 ? (
            <div className="rounded border border-dashed border-stone-300 bg-[#FAF9F6] p-6 text-center text-xs text-stone-600">
              <Mic className="mx-auto mb-2 h-5 w-5 text-stone-400" />
              <p className="font-semibold text-stone-800">
                {lang === 'ko'
                  ? '아직 Speaking 발화 기록이 없습니다.'
                  : 'No Speaking responses recorded yet.'}
              </p>
              <p className="mt-1">
                {lang === 'ko'
                  ? 'Speaking 연습에서 말하면 자동 인식된 단어의 강세·발음 교정 카드가 여기에 생성됩니다.'
                  : 'Speak in Speaking Practice to auto-generate word-stress cards from your own words.'}
              </p>
              {exam !== 'gre' && (
                <button
                  type="button"
                  onClick={() => onPracticeSection('speaking')}
                  className="mt-3 rounded bg-[#1B365D] px-4 py-1.5 font-semibold text-white"
                >
                  {lang === 'ko' ? 'Speaking 실전 연습으로 이동' : 'Go to Speaking Practice'}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {dynamicPronunciationDrills.map((d) => (
                <div
                  key={d.word}
                  className="rounded border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono text-sm font-bold text-[#1B365D]">
                        {d.stressPattern}
                      </span>{' '}
                      <span className="font-mono text-[11px] text-stone-500">{d.ipa}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => speakEnglish(d.word, playbackSpeed)}
                      className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-800 hover:bg-stone-100"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      {lang === 'ko' ? '발음 듣기' : 'Listen'}
                    </button>
                  </div>
                  <p className="mt-1 leading-relaxed text-stone-700">
                    {lang === 'ko' ? d.tipKo : d.tipEn}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-md border border-stone-300 bg-white p-5 shadow-sm lg:col-span-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-stone-900">
                <BookOpen className="h-4 w-4 text-[#1B365D]" />
                {lang === 'ko'
                  ? `오픈 라이선스 핵심 학술 어휘 FSRS (${examDeck.length}단어 · 전체 ${memory.fsrsDeck.length}단어)`
                  : `Open-License Academic Vocab FSRS (${examDeck.length} / ${memory.fsrsDeck.length})`}
              </h3>
              <div className="mt-0.5 text-[10px] font-semibold text-emerald-700">
                🟢 {lang === 'ko'
                  ? '저작권 자유 오픈 어휘 (NGSL · NAWL · Wiktionary CC-BY-SA 실시간 연동)'
                  : 'Copyright-Free Open Lexicon (NGSL · NAWL · Live Wiktionary CC-BY-SA)'}
              </div>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px] text-stone-500">
              <span>
                {lang === 'ko' ? `복습 ${reviewedWordIds.length}개` : `Done ${reviewedWordIds.length}`}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowAllExamVocab((v) => !v);
                  setCardIdx(0);
                }}
                className="rounded border border-stone-300 bg-[#FAF9F6] px-2 py-0.5 text-[10px] font-semibold text-stone-700 hover:border-[#1B365D]"
              >
                {showAllExamVocab
                  ? lang === 'ko'
                    ? `${exam.toUpperCase()} 전용만`
                    : `${exam.toUpperCase()} Only`
                  : lang === 'ko'
                    ? '전 시험 180단어 보기'
                    : 'All 180 Words'}
              </button>
            </div>
          </div>

          {/* Real-Time AI High-Scoring (C1/C2) Exam Vocabulary Recommender Agent */}
          <div className="mb-3.5 rounded-xl border border-[#1B365D]/20 bg-[#EFF4FA]/50 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold text-stone-900">
                  {lang === 'ko'
                    ? 'AI 고득점(C1/C2) 빈출 어휘 실시간 추천 에이전트'
                    : 'Live AI High-Scoring (C1/C2) Exam Vocab Agent'}
                </div>
                <p className="mt-0.5 text-[11px] text-stone-600">
                  {lang === 'ko'
                    ? '내 약점 주제와 Writing·Speaking에서 자주 쓴 평이한 표현을 분석해 채점 가산점을 주는 고득점 어휘 5개를 실시간 추천합니다.'
                    : 'Analyzes your weak topics & basic words to recommend 5 Band 8.0+ / TOEFL 5.5+ / GRE 160+ upgrades.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {aiVocabRecs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleAddAllRecommendedVocab}
                    className="rounded-lg border border-[#1B365D]/30 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#1B365D] hover:bg-[#EFF4FA]"
                  >
                    {lang === 'ko' ? '5개 모두 FSRS 추가' : 'Add All 5 to FSRS'}
                  </button>
                )}
                <button
                  type="button"
                  disabled={aiVocabLoading}
                  onClick={() => void handleFetchHighScoringVocab()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1B365D] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#142947] disabled:opacity-50"
                >
                  {aiVocabLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  {aiVocabLoading
                    ? lang === 'ko'
                      ? '고득점 어휘 분석 중...'
                      : 'Recommending...'
                    : lang === 'ko'
                      ? '고득점 어휘 5개 실시간 추천'
                      : 'Recommend 5 High-Score Words'}
                </button>
              </div>
            </div>

            {aiVocabRecs.length > 0 && (
              <div className="mt-3 space-y-2">
                {aiVocabModelNote && (
                  <div className="font-mono text-[10px] text-stone-500">
                    Engine: {aiVocabModelNote}
                  </div>
                )}
                <div className="grid gap-2 sm:grid-cols-2">
                  {aiVocabRecs.map((rec) => {
                    const alreadyIn = memory.fsrsDeck.some(
                      (c) => c.word.toLowerCase() === rec.word.toLowerCase()
                    );
                    return (
                      <div
                        key={rec.word}
                        className="flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-3"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <span className="font-serif text-base font-bold text-stone-900">
                                {rec.word}
                              </span>{' '}
                              <span className="font-mono text-[10px] text-stone-500">{rec.ipa}</span>
                            </div>
                            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                              {rec.bandBoostLabel}
                            </span>
                          </div>
                          <div className="mt-1 text-[11px] text-stone-500">
                            {lang === 'ko' ? '대체 대상:' : 'Upgrades:'}{' '}
                            <span className="line-through">{rec.replacesBasic}</span> →{' '}
                            <strong className="text-[#1B365D]">{rec.word}</strong>
                          </div>
                          <div className="mt-1 font-semibold text-stone-800">
                            {lang === 'ko' ? rec.meaningKo : rec.meaningEn}
                          </div>
                          {rec.collocations.length > 0 && (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {rec.collocations.map((col) => (
                                <span
                                  key={col}
                                  className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-stone-700"
                                >
                                  {col}
                                </span>
                              ))}
                            </div>
                          )}
                          {rec.exampleSentence && (
                            <p className="mt-1.5 italic text-[11px] text-stone-600">
                              “{rec.exampleSentence}”
                            </p>
                          )}
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-stone-100 pt-2">
                          <button
                            type="button"
                            onClick={() => speakEnglish(rec.word, playbackSpeed)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600 hover:text-[#1B365D]"
                          >
                            <Volume2 className="h-3 w-3" />
                            {lang === 'ko' ? '발음' : 'Listen'}
                          </button>
                          <button
                            type="button"
                            disabled={alreadyIn}
                            onClick={() => handleAddRecommendedVocabToFsrs(rec)}
                            className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#142947] disabled:bg-emerald-700"
                          >
                            <Plus className="h-3 w-3" />
                            {alreadyIn
                              ? lang === 'ko'
                                ? '단어장에 있음'
                                : 'In FSRS'
                              : lang === 'ko'
                                ? 'FSRS 추가'
                                : 'Add FSRS'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Personalized Vocab Queue Mode: Weak/Unknown First · Random Shuffle · Unknown Only */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['weak_first', lang === 'ko' ? '내 약점·모르는 단어 우선' : 'Weak & Unknown First'],
                  ['random', lang === 'ko' ? '랜덤 셔플 출제' : 'Random Shuffle'],
                  ['unknown_only', lang === 'ko' ? '틀린·저장 단어만' : 'Missed & Saved Only'],
                ] as const
              ).map(([modeId, modeLabel]) => (
                <button
                  key={modeId}
                  type="button"
                  onClick={() => {
                    setVocabQueueMode(modeId);
                    if (modeId === 'random') setShuffleSeed((s) => s + Math.floor(Math.random() * 97) + 1);
                    setCardIdx(0);
                    setRevealed(false);
                  }}
                  className={`rounded-md px-2.5 py-1 font-semibold transition ${
                    vocabQueueMode === modeId
                      ? 'bg-[#1B365D] text-white'
                      : 'bg-white text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {modeLabel}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                setVocabQueueMode('random');
                setShuffleSeed((s) => s + Math.floor(Math.random() * 997) + 7);
                setCardIdx(0);
                setRevealed(false);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1 font-semibold text-stone-700 hover:border-[#1B365D] hover:text-[#1B365D]"
            >
              <Shuffle className="h-3 w-3" />
              {lang === 'ko' ? '새로 섞기' : 'Reshuffle'}
            </button>
          </div>

          {/* Auto-Extracted Unknown Words From YOUR Missed Passages */}
          {missedPassageVocabChips.length > 0 && (
            <div className="mb-3 rounded-lg border border-amber-200/80 bg-amber-50/50 p-3 text-[11px]">
              <div className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-950">
                <Sparkles className="h-3.5 w-3.5 text-amber-700" />
                {lang === 'ko'
                  ? '내가 방금 틀린 지문에서 자동 추출된 고급 어휘 (클릭 시 내 약점 단어장에 추가)'
                  : 'High-Value Words Auto-Extracted From Your Missed Passages'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {missedPassageVocabChips.map((chip) => (
                  <button
                    key={chip.word}
                    type="button"
                    disabled={chip.inDeck}
                    onClick={() => handleAddMissedWordToFsrs(chip.word)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-serif font-semibold transition ${
                      chip.inDeck
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-amber-300 bg-white text-stone-900 hover:border-[#1B365D]'
                    }`}
                  >
                    {chip.inDeck ? '✓' : '+'} {chip.word}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Search Bar across all 180 Open Words + Live Wiktionary CC-BY-SA Lookup */}
          <div className="mb-2.5 flex gap-2">
            <input
              type="text"
              value={vocabSearch}
              onChange={(e) => {
                setVocabSearch(e.target.value);
                setCardIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleOpenDictLookup();
              }}
              placeholder={
                lang === 'ko'
                  ? '단어 검색 또는 새 영단어 오픈사전 조회 (예: ephemeral, mitigate)...'
                  : 'Search 180 open words or look up any English word...'
              }
              className="flex-1 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs focus:border-[#1B365D] focus:outline-none"
            />
            <button
              type="button"
              disabled={dictLoading || !vocabSearch.trim()}
              onClick={() => void handleOpenDictLookup()}
              className="inline-flex items-center gap-1 rounded border border-emerald-700/40 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-40"
            >
              {dictLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Globe className="h-3.5 w-3.5" />
              )}
              {lang === 'ko' ? '오픈사전 조회' : 'Open Dict'}
            </button>
          </div>

          {dictResult && (
            <div className="mb-3 rounded border border-emerald-300 bg-emerald-50/70 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-serif text-sm font-bold text-stone-900">
                    {dictResult.word}
                  </span>{' '}
                  {dictResult.phonetic && (
                    <span className="font-mono text-[11px] text-stone-600">
                      {dictResult.phonetic}
                    </span>
                  )}
                  <span className="ml-2 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                    {dictResult.liveExternalApi ? '🟢 Wiktionary CC-BY-SA' : '🟢 Open Lexicon'}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={dictResult.added}
                  onClick={handleAddOpenWordToFsrs}
                  className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#142947] disabled:bg-emerald-700"
                >
                  <Plus className="h-3 w-3" />
                  {dictResult.added
                    ? lang === 'ko'
                      ? 'FSRS 단어장에 추가됨'
                      : 'Added to FSRS'
                    : lang === 'ko'
                      ? '내 FSRS 단어장에 추가'
                      : 'Add to My FSRS'}
                </button>
              </div>
              <p className="mt-1.5 leading-relaxed text-stone-800">{dictResult.definition}</p>
              {dictResult.example && (
                <p className="mt-1 italic text-stone-600">“{dictResult.example}”</p>
              )}
            </div>
          )}

          {/* 6 Category Filter Pills */}
          <div className="mb-3 flex flex-wrap gap-1 text-[11px]">
            <button
              type="button"
              onClick={() => {
                setVocabCat('ALL');
                setCardIdx(0);
                setRevealed(false);
              }}
              className={`rounded border px-2 py-0.5 font-semibold ${
                vocabCat === 'ALL'
                  ? 'border-[#1B365D] bg-[#1B365D] text-white'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {lang === 'ko' ? '전체' : 'All'}
            </button>
            {VOCAB_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setVocabCat(cat.id);
                  setCardIdx(0);
                  setRevealed(false);
                }}
                className={`rounded border px-2 py-0.5 font-semibold ${
                  vocabCat === cat.id
                    ? 'border-[#1B365D] bg-[#1B365D] text-white'
                    : 'border-stone-300 bg-white text-stone-700'
                }`}
              >
                {pick(lang, cat.label)}
              </button>
            ))}
          </div>

          <div className="rounded border border-stone-200 bg-[#FAF9F6] p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-serif text-2xl font-bold text-stone-900">
                    {activeCard.word}
                  </span>
                  <span className="rounded bg-stone-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-stone-700">
                    {activeCard.polarity === '+'
                      ? '긍정 (+)'
                      : activeCard.polarity === '-'
                        ? '부정 (-)'
                        : '중립'}
                  </span>
                  <span className="rounded-full bg-[#EFF4FA] px-2 py-0.5 text-[10px] font-semibold text-[#1B365D]">
                    {activeCard.id.startsWith('open_dict_') ||
                    activeCard.id.startsWith('passage_word_') ||
                    activeCard.id.startsWith('missed_word_')
                      ? lang === 'ko'
                        ? '내 저장·오답 추출 단어'
                        : 'Saved / Missed Word'
                      : activeCard.stabilityDays <= 2.2
                        ? lang === 'ko'
                          ? '복습 우선 (어려움)'
                          : 'Priority Review'
                        : vocabQueueMode === 'random'
                          ? lang === 'ko'
                            ? '랜덤 출제'
                            : 'Randomized'
                          : lang === 'ko'
                            ? '미학습 기출 어휘'
                            : 'New Exam Vocab'}
                  </span>
                </div>
                <div className="font-mono text-xs text-stone-500">{activeCard.ipa}</div>
              </div>
              <button
                type="button"
                onClick={() => speakEnglish(activeCard.word, playbackSpeed)}
                className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {lang === 'ko' ? '발음' : 'Audio'}
              </button>
            </div>

            {revealed ? (
              <div className="mt-3 space-y-2.5 border-t border-stone-200 pt-3 text-xs">
                <p className="text-sm font-bold text-stone-900">
                  {pick(lang, activeCard.meaning)}
                </p>
                <p className="text-stone-600">
                  <strong>{lang === 'ko' ? '동의어:' : 'Synonyms:'}</strong>{' '}
                  {activeCard.synonyms.join(' · ')}
                </p>
                {activeRich && (
                  <>
                    <div className="flex flex-wrap gap-1">
                      <span className="font-bold text-stone-700">
                        {lang === 'ko' ? '필수 연어:' : 'Collocations:'}
                      </span>
                      {activeRich.collocations.map((col) => (
                        <span
                          key={col}
                          className="rounded border border-stone-200 bg-white px-2 py-0.5 font-mono text-[11px] text-[#1B365D]"
                        >
                          {col}
                        </span>
                      ))}
                    </div>
                    <p className="rounded border-l-2 border-[#1B365D] bg-white px-3 py-2 exam-serif italic text-stone-800">
                      “{activeRich.exampleSentence}”
                    </p>
                  </>
                )}
                <div className="grid grid-cols-4 gap-2 pt-1">
                  {(
                    [
                      ['again', lang === 'ko' ? '다시' : 'Again'],
                      ['hard', lang === 'ko' ? '어려움' : 'Hard'],
                      ['good', lang === 'ko' ? '보통' : 'Good'],
                      ['easy', lang === 'ko' ? '쉬움' : 'Easy'],
                    ] as [FSRSRating, string][]
                  ).map(([r, label]) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleRate(r)}
                      className="rounded border border-stone-300 bg-white py-1.5 font-semibold text-stone-800 hover:border-[#1B365D]"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setRevealed(true)}
                className="mt-3 w-full rounded border border-stone-300 bg-white py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
              >
                {lang === 'ko'
                  ? '뜻 · 동의어 · 필수 연어 · 학술 예문 확인하기'
                  : 'Reveal Meaning, Collocations & Example'}
              </button>
            )}
          </div>

          {/* Direct Word Index Strip (Browse All Words in Selected Category!) */}
          <div className="mt-3">
            <div className="mb-1.5 text-[11px] font-bold text-stone-500">
              {lang === 'ko'
                ? '단어 목록 바로 선택 (클릭해 바로 학습):'
                : 'Quick Word Index:'}
            </div>
            <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded border border-stone-200 bg-white p-2 text-[11px]">
              {examDeck.map((c, idx) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCardIdx(idx);
                    setRevealed(true);
                  }}
                  className={`rounded border px-2 py-0.5 font-serif font-semibold ${
                    c.id === activeCard.id
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : 'border-stone-200 bg-[#FAF9F6] text-stone-800 hover:border-[#1B365D]'
                  }`}
                >
                  {c.word}
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
      </>
      )}
    </div>
  );
};
