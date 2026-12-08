import type { BilingualText, Lang } from '../types/bandon';

export function pick(lang: Lang, text: BilingualText): string {
  return lang === 'ko' ? text.ko : text.en;
}

export function speakEnglish(text: string, rate = 1.0): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'en-US';
    utter.rate = Math.min(1.3, Math.max(0.75, rate));
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech synthesis errors
  }
}

export const UI_COPY = {
  tagline: {
    ko: 'TOEFL · IELTS · GRE 1:1 시험 대비 워크스페이스',
    en: 'TOEFL · IELTS · GRE Focused Exam Workspace',
  },
  tabs: {
    dashboard: { ko: '오늘의 학습', en: 'Study Plan' },
    drill: { ko: '실전 문제 풀이', en: 'Practice Test' },
    writing: { ko: 'Writing 첨삭', en: 'Writing' },
    speaking: { ko: 'Speaking · 어휘', en: 'Speaking & Vocab' },
  },
  accessibility: {
    highContrast: { ko: '고대비', en: 'High Contrast' },
  },
  disclaimer: {
    ko: 'AI기본법 제31조 고지: "AI 생성" 표기 피드백은 로컬 오픈 모델(qwen3:8b / gpt-oss:20b)이 생성한 참고용 제안이며 공식 시험 점수를 보장하지 않습니다. 모든 에세이·답안은 로컬 환경에서 처리됩니다.',
    en: 'AI Disclosure: Feedback labeled "AI-Generated" is produced locally (qwen3:8b / gpt-oss:20b) with no score guarantee. Essays remain local with zero external transfer.',
  },
} as const;
