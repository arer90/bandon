/**
 * Cross-Skill Grammar & Expression Mistake Tracker
 * Automatically captures grammar/expression errors found by BandOn agents in:
 * - Writing essays (`WritingCoachView`)
 * - Speaking conversations (`SpeakingLabView`)
 * - Reading/Listening patterns (`ExamSectionPracticeView`)
 * and feeds them directly into the Prescription Clinic & Top-10 Grammar Drills.
 */
import type { ExamTrack } from '../types/bandon';
import type { GrammarCategoryId } from '../data/grammarBank';

export interface GrammarMistakeEntry {
  id: string;
  exam: ExamTrack;
  skill: 'writing' | 'speaking' | 'reading';
  category: GrammarCategoryId;
  original: string;
  corrected: string;
  reason: string;
  createdAt: string;
}

export interface HighScoringVocabRecommendation {
  word: string;
  ipa: string;
  bandBoostLabel: string;
  replacesBasic: string;
  meaningKo: string;
  meaningEn: string;
  collocations: string[];
  exampleSentence: string;
  frequencyTier: string;
}

export function classifyGrammarCategory(text: string): GrammarCategoryId {
  const lower = text.toLowerCase();
  if (/invert|inversion|not only|rarely|seldom|도치/i.test(lower)) return 'inversion';
  if (/although|despite|whereas|however|concession|contrast|접속사|양보|대조/i.test(lower)) return 'conjunction';
  if (/participle|having|ing\s|분사/i.test(lower)) return 'participle';
  if (/which|whose|where|relative|관계/i.test(lower)) return 'relative';
  if (/subjunctive|if\s+.*\bwere\b|would have|가정법/i.test(lower)) return 'subjunctive';
  if (/parallel|both\s+.*\band\b|not only.*but|병렬/i.test(lower)) return 'parallelism';
  if (/compar|than\b|more\s|less\s|비교/i.test(lower)) return 'comparison';
  if (/article|a\/an|the\s|관사/i.test(lower)) return 'articles';
  if (/tense|past|present perfect|had\s|시제/i.test(lower)) return 'tense';
  return 'agreement';
}

const BASIC_WORDS_TO_UPGRADE: { regex: RegExp; label: string }[] = [
  { regex: /\bvery important\b|\bimportant\b/i, label: 'important' },
  { regex: /\bvery good\b|\bgood\b/i, label: 'good' },
  { regex: /\bvery bad\b|\bbad\b/i, label: 'bad' },
  { regex: /\bbig\b|\bhuge\b/i, label: 'big' },
  { regex: /\bproblem\b|\bproblems\b/i, label: 'problem' },
  { regex: /\bhelp\b|\bhelps\b/i, label: 'help' },
  { regex: /\bmake\b|\bmakes\b/i, label: 'make' },
  { regex: /\bchange\b|\bchanges\b/i, label: 'change' },
  { regex: /\ba lot of\b|\bmany\b/i, label: 'a lot of / many' },
  { regex: /\bthing\b|\bthings\b/i, label: 'thing' },
  { regex: /\bget\b|\bgot\b/i, label: 'get' },
  { regex: /\buse\b|\bused\b/i, label: 'use' },
];

export function extractOverusedBasicWords(texts: string[]): string[] {
  const joined = texts.join(' ');
  const found: string[] = [];
  for (const item of BASIC_WORDS_TO_UPGRADE) {
    if (item.regex.test(joined)) found.push(item.label);
  }
  return found.slice(0, 6);
}
