import type { BilingualText } from '../types/bandon';

export interface SpeakingFluencyMetrics {
  durationSec: number;
  speakingSec: number;
  longPauseCount: number; // pauses >= 2.0s
  estimatedWpm: number;
  fillerCount: number;
  fillerRatePct: number;
  intelligibilityScore: number; // 0..100
  weakPhonemeTargets: string[];
  followUpQuestion: BilingualText;
}

const FILLER_RE = /\b(um|uh|er|erm|like|you know|actually)\b/gi;

/**
 * Honest Speaking Telemetry Split:
 * - Web Audio VAD measures ONLY silence duration, speaking duration, and >2s pauses.
 * - WPM & filler ratio below are computed ONLY from a verbatim transcript
 *   (standard Whisper strips fillers like "um/uh" — production requires verbatim STT;
 *    phoneme-level scoring requires Phase 2 Forced Alignment).
 */
export function analyzeSpeakingFluency(params: {
  transcript: string;
  durationSec: number;
  longPauseCount: number;
  speakingSec: number;
}): SpeakingFluencyMetrics {
  const clean = params.transcript.trim();
  const words = clean ? clean.split(/\s+/).length : 0;
  const safeMinutes = Math.max(0.15, params.durationSec / 60);
  const estimatedWpm = Math.round(words / safeMinutes);
  const fillerMatches = clean.match(FILLER_RE) ?? [];
  const fillerCount = fillerMatches.length;
  const fillerRatePct = words > 0 ? Number(((fillerCount / words) * 100).toFixed(1)) : 0;

  // Detect common Korean-learner intelligibility focus targets in transcript
  const weakPhonemeTargets: string[] = [];
  if (/\b\w*(r|l)\w*\b/i.test(clean)) weakPhonemeTargets.push('r / l contrast (e.g., renewable / local)');
  if (/\b\w*(f|v|p|b)\w*\b/i.test(clean)) weakPhonemeTargets.push('f/p · v/b fricatives (e.g., benefit / viable)');
  if (/\b\w*th\w*\b/i.test(clean)) weakPhonemeTargets.push('θ / ð dental clarity (e.g., through / although)');

  let score = 84;
  if (params.longPauseCount >= 2) score -= params.longPauseCount * 6;
  if (fillerRatePct > 6) score -= 8;
  if (estimatedWpm < 105 || estimatedWpm > 175) score -= 6;
  score = Math.max(52, Math.min(96, score));

  const hasCounter = /\b(however|although|but|on the other hand)\b/i.test(clean);

  return {
    durationSec: Number(params.durationSec.toFixed(1)),
    speakingSec: Number(params.speakingSec.toFixed(1)),
    longPauseCount: params.longPauseCount,
    estimatedWpm,
    fillerCount,
    fillerRatePct,
    intelligibilityScore: score,
    weakPhonemeTargets: weakPhonemeTargets.slice(0, 3),
    followUpQuestion: hasCounter
      ? {
          ko: '좋은 반론 관점이었습니다! 그렇다면 소규모 지방 도시에서도 같은 정책이 재정적으로 지속 가능할까요?',
          en: 'Good counterpoint! Would that same policy remain financially viable in smaller rural towns as well?',
        }
      : {
          ko: '방금 의견의 반대 입장에서는 초기 비용 부담을 지적할 수 있는데, 이에 대해 어떻게 답하시겠어요?',
          en: 'Critics might point to high upfront costs for that approach—how would you respond to that concern?',
        },
  };
}
