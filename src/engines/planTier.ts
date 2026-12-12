/**
 * BandOn Free vs. Pro Subscription Tier & Daily Fair-Use Quota Engine
 * - Free: Full core study, 10 built-in mocks, 180-word adaptive FSRS, 10 AI generations/gradings per day.
 * - Pro: Unlimited AI All-Skills Mocks, Material-to-Exam Converter, Deep 120B AI, Whisper Acoustic STT, Cloud Sync.
 * - Includes an instant Demo Pro Trial toggle so reviewers and learners can experience both tiers cleanly.
 */
export type PlanTier = 'free' | 'pro';

const PLAN_STORAGE_KEY = 'bandon_plan_tier_v1';
const QUOTA_STORAGE_KEY = 'bandon_daily_ai_usage_v1';
export const FREE_DAILY_AI_LIMIT = 10;

interface DailyQuotaRecord {
  dateIso: string;
  used: number;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getSavedPlanTier(): PlanTier {
  try {
    const v = window.localStorage.getItem(PLAN_STORAGE_KEY);
    return v === 'pro' ? 'pro' : 'free';
  } catch {
    return 'free';
  }
}

export function savePlanTier(tier: PlanTier): void {
  try {
    window.localStorage.setItem(PLAN_STORAGE_KEY, tier);
  } catch {
    // ignore storage errors
  }
}

export function getDailyAiUsage(): DailyQuotaRecord {
  const today = todayIso();
  try {
    const raw = window.localStorage.getItem(QUOTA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyQuotaRecord;
      if (parsed.dateIso === today && typeof parsed.used === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return { dateIso: today, used: 0 };
}

export function incrementDailyAiUsage(): DailyQuotaRecord {
  const cur = getDailyAiUsage();
  const next: DailyQuotaRecord = { dateIso: cur.dateIso, used: cur.used + 1 };
  try {
    window.localStorage.setItem(QUOTA_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getRemainingFreeAiCalls(tier: PlanTier): number | 'unlimited' {
  if (tier === 'pro') return 'unlimited';
  const cur = getDailyAiUsage();
  return Math.max(0, FREE_DAILY_AI_LIMIT - cur.used);
}

export const PLAN_FEATURE_COMPARISON = [
  {
    featureKo: '3개 시험 통합 (TOEFL 2026 · IELTS · GRE)',
    featureEn: 'All 3 Exams (TOEFL 2026 · IELTS · GRE)',
    freeKo: '무제한',
    freeEn: 'Unlimited',
    proKo: '무제한',
    proEn: 'Unlimited',
  },
  {
    featureKo: '15분 진단 · 3분 IRT 스프린트 · 기본 모의 10세트',
    featureEn: 'Diagnostic · 3-Min IRT Sprint · 10 Built-in Mocks',
    freeKo: '포함',
    freeEn: 'Included',
    proKo: '포함',
    proEn: 'Included',
  },
  {
    featureKo: '개인 약점 기반 FSRS 단어장 (랜덤 · 오답 추출)',
    featureEn: 'Adaptive FSRS Vocab (Weakness & Random Shuffle)',
    freeKo: '포함',
    freeEn: 'Included',
    proKo: '포함 + 클라우드 동기화',
    proEn: 'Included + Cloud Sync',
  },
  {
    featureKo: 'AI 전 영역 모의 생성 · 내 자료 시험 변환 · AI 첨삭',
    featureEn: 'AI All-Skills Mock · Material Converter · AI Grading',
    freeKo: `일 ${FREE_DAILY_AI_LIMIT}회 무료`,
    freeEn: `${FREE_DAILY_AI_LIMIT} / day`,
    proKo: '무제한 + 심층 120B 우선',
    proEn: 'Unlimited + Deep 120B Priority',
  },
  {
    featureKo: 'Groq Whisper 실음향 Speaking 유창성 분석',
    featureEn: 'Whisper Acoustic Speaking Fluency Analysis',
    freeKo: '기본 제공 (일일 쿼터 공유)',
    freeEn: 'Shared daily quota',
    proKo: '무제한 정밀 분석',
    proEn: 'Unlimited Acoustic Analysis',
  },
  {
    featureKo: '외부 AI 연동 (ChatGPT · Claude · Gemini · DeepSeek · MCP)',
    featureEn: 'External AI (ChatGPT · Claude · Gemini · DeepSeek · MCP)',
    freeKo: 'MCP & 개인 키 연동 가능',
    freeEn: 'MCP & BYOK Supported',
    proKo: '전용 멀티기기 프로필 저장',
    proEn: 'Multi-Device Sync & Priority',
  },
] as const;
