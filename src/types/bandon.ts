export type Lang = 'ko' | 'en';
export type ExamTrack = 'toefl2026' | 'ielts' | 'gre';
export type RoadmapId = '5d' | '7d' | '2w' | '1m' | '3m';
export type AutonomyMode = 'autopilot' | 'copilot' | 'manual';
export type FeedbackDepth = 'top2' | 'full';
export type SpeakingTiming = 'instant' | 'summary';
export type TimerMode = 'strict' | 'relaxed';

export interface BilingualText {
  ko: string;
  en: string;
}

export interface SkillSplit {
  reading: number;
  listening: number;
  writing: number;
  speaking: number;
  quant: number;
}

export interface PersonalizationPolicy {
  exam: ExamTrack;
  roadmap: RoadmapId;
  targetScore: string;
  currentScore: string;
  weaknessRatio: number; // 50..90 (weakness % vs mastery/review %)
  buildupRatio: number; // 10..70 (core buildup % vs timed practice %)
  skillSplit: SkillSplit;
  masteryStreakTarget: 2 | 3 | 5;
  timerMode: TimerMode;
  autoHintAfterMisses: 2 | 4 | 0; // 0 = off
  feedbackDepth: FeedbackDepth;
  wordUpgradeEnabled: boolean;
  speakingTiming: SpeakingTiming;
  playbackSpeed: number; // 0.85..1.2
  autonomyMode: AutonomyMode;
}

// --- Jev (System One Model) Types ---
export type JevPrimitive = 'choice' | 'score' | 'noul' | 'semantic_find' | 'json_content';

export interface JevRequest {
  primitive: JevPrimitive;
  task: string;
  state: Record<string, unknown>;
  question: string;
  options?: string[];
  rubric?: string[];
}

export interface JevResponse {
  id: string;
  model: 'jev-system-one-v1';
  endpoint: '/v1/systemone';
  primitive: JevPrimitive;
  task: string;
  /** For `noul`, TypeSafe Jev returns ONLY `noul` (0..1 probability, NO `confidence` field). */
  noul?: number;
  decision: string | boolean | number;
  /** Present on `choice`, `score`, `semantic_find`, and `json_content` (undefined on `noul`). */
  confidence?: number;
  probabilities: Record<string, number>;
  matches?: { id: string; type: string; title: string; snippet: string; score: number }[];
  jsonContent?: Record<string, unknown>;
  latencyMs: number;
  rationale: BilingualText;
}

// --- AI Gateway Types ---
export interface GatewayConfig {
  piiMaskingEnabled: boolean;
  promptInjectionShield: boolean;
  zeroDataRetention: boolean;
  licenseWhitelistStrict: boolean;
  simulatePrimaryFailover: boolean;
  dailyTokenBudget: number;
  tokensUsedToday: number;
}

export type GatewayRoute =
  | 'jev_system_one'
  | 'agents_api_system_two'
  | 'hermes_memory_tool'
  | 'offline_fsrs_fallback';

export type GatewayVerdict = 'allowed' | 'masked_and_allowed' | 'blocked_injection' | 'blocked_license' | 'failover_fallback';

export interface GatewayTraceEvent {
  id: string;
  timestamp: string;
  endpoint: string;
  route: GatewayRoute;
  verdict: GatewayVerdict;
  latencyMs: number;
  tokensUsed: number;
  piiRedactedCount: number;
  zdrEnforced: boolean;
  summary: BilingualText;
  jevCheck?: {
    primitive: JevPrimitive;
    decision: string | boolean | number;
    noul?: number;
    confidence?: number;
  };
}

// --- Hermes Agent Persistent Memory & Skills ---
export interface WeaknessNode {
  id: string;
  exam: ExamTrack;
  skill: keyof SkillSplit;
  label: BilingualText;
  errorRate: number; // 0..100
  avgLatencySec: number;
  streak: number;
  mastered: boolean;
  topCause: string;
}

export interface HermesSkill {
  id: string;
  name: BilingualText;
  triggerPattern: BilingualText;
  distilledRule: BilingualText;
  uses: number;
  autoLearned: boolean;
  createdAt: string;
}

export interface PersonalTemplate {
  id: string;
  exam: ExamTrack;
  taskLabel: BilingualText;
  skeleton: string;
  slots: { key: string; userPhrase: string; aiNaturalized: string }[];
  memorizedRisk: number; // 0..1 from Jev Noul
}

export interface PersonalExample {
  id: string;
  domain: BilingualText;
  coreStory: string;
  pivots: {
    topic: BilingualText;
    sentence: string;
  }[];
}

export interface FSRSCard {
  id: string;
  word: string;
  ipa: string;
  polarity?: '+' | '-' | '0';
  meaning: BilingualText;
  synonyms: string[];
  examTags: ExamTrack[];
  stabilityDays: number;
  difficulty: number; // 1..10
  reps: number;
  nextReviewLabel: BilingualText;
  source: string;
  lastReviewedDate?: string;
}

export interface HermesToolPermission {
  id: string;
  name: string;
  layer: 'personalization' | 'verified' | 'ai';
  description: BilingualText;
  enabled: boolean;
}

export interface HermesMemoryState {
  learnerName: string;
  learnerGoal: BilingualText;
  weaknesses: WeaknessNode[];
  distilledSkills: HermesSkill[];
  templates: PersonalTemplate[];
  examples: PersonalExample[];
  fsrsDeck: FSRSCard[];
  blankSlateTools: HermesToolPermission[];
  channels: {
    web: boolean;
    telegramReminder: boolean;
    slackDigest: boolean;
  };
  crossExamTransferred: boolean;
  pendingAiSuggestion: {
    id: string;
    message: BilingualText;
    proposedChange: Partial<PersonalizationPolicy>;
    /** Noul probability (0..1) — NOT a separate confidence field per Jev API schema */
    jevNoulProb: number;
    status: 'pending' | 'approved' | 'dismissed';
  };
}

// --- Flue Harness Durable Execution ---
export interface FlueCheckpoint {
  sessionId: string;
  agentName: string;
  step: number;
  activeDrillIndex: number;
  consecutiveStreak: number;
  consecutiveMisses: number;
  elapsedSec: number;
  completedItemIds: string[];
  lastSavedAt: string;
  durableAdapter: 'LocalStorage + SQLite/Postgres Adapter';
}

// --- Verified Open-Content Drill Item ---
export interface OpenLicenseMeta {
  sourceName: string;
  license: 'Original (BandOn)' | 'Public Domain' | 'CC0' | 'CC BY 4.0' | 'CC BY-SA 4.0 (Word List Only)';
  url: string;
  blindSolveVerified: boolean;
}

export interface DrillItem {
  id: string;
  exam: ExamTrack;
  skill: 'reading' | 'listening' | 'quant';
  weaknessId: string;
  typeTag: BilingualText;
  title: BilingualText;
  passage: string;
  question: string;
  choices: { key: string; text: string }[];
  correctKey: string;
  evidenceSpan: string;
  hint30Sec: BilingualText;
  explanation: BilingualText;
  licenseMeta: OpenLicenseMeta;
  sympyProof?: {
    expression: string;
    testCases: { input: string; qtyA: string; qtyB: string; relation: string }[];
    verdict: BilingualText;
  };
}

// --- Writing Evaluation ---
export interface WritingDeterministicCheck {
  wordCount: number;
  minWords: number;
  paragraphCount: number;
  hasCounterargument: boolean;
  hasPersonalExample: boolean;
  passesFormat: boolean;
}

export interface WritingRubricResult {
  deterministic: WritingDeterministicCheck;
  jevBandScore: number;
  jevMemorizedRisk: number;
  jevOverEditRisk: number;
  rubricBreakdown: {
    criterion: BilingualText;
    band: string;
    note: BilingualText;
  }[];
  topFixes: {
    original: string;
    upgraded: string;
    reason: BilingualText;
  }[];
  wordUpgrades: { from: string; to: string; note: BilingualText }[];
  fallbackUsed: boolean;
}

export interface ErrorFlagRecord {
  id: string;
  timestamp: string;
  category: 'grading_error' | 'too_advanced' | 'ambiguous_item' | 'math_error';
  itemRef: string;
  note: string;
}
