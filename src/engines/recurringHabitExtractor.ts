/**
 * Recurring Keyword & Grammar Habit Extractor
 * Analyzes the learner's own Writing/Speaking history & saved templates
 * to surface their most comfortable recurring keywords and grammar structures
 * so BandOn can build personalized, non-memorized templates automatically.
 */

const STOP_WORDS = new Set([
  'the', 'and', 'that', 'this', 'with', 'from', 'have', 'been', 'were', 'they',
  'their', 'there', 'which', 'would', 'could', 'should', 'about', 'because',
  'people', 'think', 'really', 'very', 'more', 'most', 'some', 'many', 'much',
  'also', 'into', 'than', 'then', 'when', 'what', 'where', 'while', 'your',
  'only', 'just', 'like', 'make', 'made', 'good', 'well', 'will', 'does',
]);

export interface RecurringHabitSummary {
  topKeywords: { word: string; count: number }[];
  detectedGrammarFrames: { id: string; labelKo: string; labelEn: string; pattern: string; count: number }[];
  sampleCount: number;
}

const GRAMMAR_DETECTORS: {
  id: string;
  labelKo: string;
  labelEn: string;
  pattern: string;
  regex: RegExp;
}[] = [
  {
    id: 'hab_although',
    labelKo: '양보절 (Although / While)',
    labelEn: 'Concession (Although / While)',
    pattern: 'Although [opposing concern] remains valid, [your keyword] ultimately delivers stronger results.',
    regex: /\b(although|though|even though|while|admittedly)\b/gi,
  },
  {
    id: 'hab_by_ing',
    labelKo: '수단 분사구문 (By + -ing)',
    labelEn: 'Means Clause (By + -ing)',
    pattern: 'By prioritizing [your keyword], policymakers can significantly mitigate long-term risks.',
    regex: /\bby\s+[a-z]+ing\b/gi,
  },
  {
    id: 'hab_however',
    labelKo: '대조 전환 (However / Nevertheless)',
    labelEn: 'Contrast Pivot (However / Nevertheless)',
    pattern: 'On the surface, [claim] seems plausible; however, [your keyword] proves far more decisive.',
    regex: /\b(however|nevertheless|nonetheless|conversely)\b/gi,
  },
  {
    id: 'hab_not_only',
    labelKo: '병렬·강조 (Not only ... but also)',
    labelEn: 'Correlative (Not only ... but also)',
    pattern: 'Not only does [your keyword] improve efficiency, but it also strengthens equity.',
    regex: /\bnot\s+only\b/gi,
  },
  {
    id: 'hab_because',
    labelKo: '인과 근거 (Because / Since / Given that)',
    labelEn: 'Causal Framing (Because / Given that)',
    pattern: 'Given that [your keyword] directly shapes outcomes, targeted investment is essential.',
    regex: /\b(because|since|given that|therefore|consequently)\b/gi,
  },
];

export function extractRecurringHabits(texts: string[]): RecurringHabitSummary {
  const validTexts = texts.map((t) => t.trim()).filter((t) => t.length >= 12);
  const wordFreq = new Map<string, number>();

  for (const txt of validTexts) {
    const words = txt.toLowerCase().match(/\b[a-z]{5,18}\b/g) ?? [];
    for (const w of words) {
      if (STOP_WORDS.has(w)) continue;
      wordFreq.set(w, (wordFreq.get(w) ?? 0) + 1);
    }
  }

  const topKeywords = Array.from(wordFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  const joined = validTexts.join('\n');
  const detectedGrammarFrames = GRAMMAR_DETECTORS.map((d) => ({
    id: d.id,
    labelKo: d.labelKo,
    labelEn: d.labelEn,
    pattern: d.pattern,
    count: (joined.match(d.regex) ?? []).length,
  }))
    .filter((d) => d.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);

  return {
    topKeywords,
    detectedGrammarFrames,
    sampleCount: validTexts.length,
  };
}
