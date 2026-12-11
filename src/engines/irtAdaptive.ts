/**
 * 2-Parameter Logistic Item Response Theory (2PL-IRT) Adaptive Ability Engine
 * Used by modern adaptive test-prep platforms (ETS CAT, Riiid Santa) to:
 *   1) Estimate latent learner ability theta in [-3, +3] via regularized Newton-Raphson MLE
 *   2) Convert theta cleanly to official TOEFL 2026 (1-6 / 0-120), IELTS (4-9), GRE (130-170)
 *   3) Select maximum Fisher Information + weakness-boosted next items for 3-Min Micro-Sprints
 */
import type { ExamTrack } from '../types/bandon';
import type { AttemptRecord, ExamQuestion } from '../data/examBank';

export interface IrtEstimate {
  theta: number; // latent ability in [-3, +3]
  standardError: number;
  confidencePct: number;
  primaryScoreLabel: string;
  secondaryScoreLabel?: string;
  sampleSize: number;
}

export interface ScoreTrajectoryPoint {
  step: number;
  accuracyPct: number;
  theta: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function logistic2pl(theta: number, a: number, b: number): number {
  const z = clamp(a * (theta - b), -12, 12);
  return 1 / (1 + Math.exp(-z));
}

/**
 * Deterministic item difficulty b in [-1.4, +1.8] and discrimination a in [0.9, 1.5]
 * calibrated from exam track, question format, and pace demand.
 */
export function getItemIrtParams(q: {
  exam: ExamTrack;
  format?: string;
  paceSec?: number;
  patternTag?: string;
}): { a: number; b: number } {
  let b = 0.0;
  let a = 1.15;
  if (q.exam === 'gre') {
    b += 0.35;
    a = 1.3;
  }
  if (q.format === 'short_answer' || q.format === 'build_sentence') {
    b += 0.25;
  }
  if ((q.paceSec ?? 60) <= 45) {
    b += 0.2;
    a += 0.1;
  }
  const tag = (q.patternTag ?? '').toLowerCase();
  if (/(infer|counter|qc|contrast|not_given|tc|se)/i.test(tag)) {
    b += 0.3;
    a += 0.1;
  }
  return { a: clamp(a, 0.8, 1.6), b: clamp(b, -1.5, 1.8) };
}

export function formatThetaToExamScore(
  theta: number,
  exam: ExamTrack
): { primary: string; secondary?: string } {
  const norm = clamp((theta + 2.5) / 5.0, 0, 1); // 0..1
  if (exam === 'toefl2026') {
    const band = Math.round((1.5 + norm * 4.5) * 2) / 2;
    const legacy = Math.round((band / 6) * 120);
    return {
      primary: `Band ${band.toFixed(1)} / 6.0`,
      secondary: `≈ ${legacy} / 120`,
    };
  }
  if (exam === 'ielts') {
    const band = Math.round((4.5 + norm * 4.5) * 2) / 2;
    return {
      primary: `Band ${band.toFixed(1)} / 9.0`,
    };
  }
  const sectionScore = Math.round(140 + norm * 30);
  return {
    primary: `${sectionScore} / 170`,
    secondary: `≈ ${sectionScore * 2} / 340`,
  };
}

/**
 * Regularized MAP/Newton-Raphson 2PL-IRT estimation (Gaussian prior N(0, 1.2^2))
 */
export function estimateIrtAbility(attempts: AttemptRecord[], exam: ExamTrack): IrtEstimate {
  const examAttempts = attempts.filter((a) => a.exam === exam);
  if (examAttempts.length === 0) {
    const sc = formatThetaToExamScore(0, exam);
    return {
      theta: 0,
      standardError: 1.2,
      confidencePct: 15,
      primaryScoreLabel: sc.primary,
      secondaryScoreLabel: sc.secondary,
      sampleSize: 0,
    };
  }

  let theta = 0;
  const priorPrecision = 1 / (1.2 * 1.2); // N(0, 1.2^2) prevents divergence on all-correct/all-wrong

  for (let iter = 0; iter < 12; iter += 1) {
    let grad = -priorPrecision * theta;
    let info = priorPrecision;

    for (const att of examAttempts) {
      const { a, b } = getItemIrtParams({
        exam: att.exam,
        paceSec: att.paceLimitSec,
        patternTag: att.patternTag,
      });
      // Slight speed penalty when overtime on correct answers
      const effectiveCorrect = att.correct ? (att.elapsedSec > att.paceLimitSec * 1.4 ? 0.85 : 1) : 0;
      const p = logistic2pl(theta, a, b);
      grad += a * (effectiveCorrect - p);
      info += a * a * p * (1 - p);
    }

    const step = clamp(grad / Math.max(info, 0.1), -0.8, 0.8);
    theta = clamp(theta + step, -3, 3);
    if (Math.abs(step) < 1e-4) break;
  }

  let fisherSum = priorPrecision;
  for (const att of examAttempts) {
    const { a, b } = getItemIrtParams({
      exam: att.exam,
      paceSec: att.paceLimitSec,
      patternTag: att.patternTag,
    });
    const p = logistic2pl(theta, a, b);
    fisherSum += a * a * p * (1 - p);
  }
  const se = 1 / Math.sqrt(fisherSum);
  const confidencePct = Math.round(clamp((1 - se / 1.2) * 100, 18, 96));
  const sc = formatThetaToExamScore(theta, exam);

  return {
    theta: Number(theta.toFixed(2)),
    standardError: Number(se.toFixed(2)),
    confidencePct,
    primaryScoreLabel: sc.primary,
    secondaryScoreLabel: sc.secondary,
    sampleSize: examAttempts.length,
  };
}

/**
 * Selects the top N questions maximizing Fisher Information I(theta) + weakness priority
 * for Santa-style 3-minute targeted Micro-Sprints.
 */
export function selectAdaptiveSprintQuestions(
  pool: ExamQuestion[],
  attempts: AttemptRecord[],
  exam: ExamTrack,
  count = 5
): ExamQuestion[] {
  const mcqPool = pool.filter((q) => q.exam === exam && q.format === 'mcq' && Array.isArray(q.choices) && q.choices.length >= 2);
  if (mcqPool.length === 0) return [];

  const est = estimateIrtAbility(attempts, exam);
  const missedTags = new Map<string, number>();
  const recentIds = new Set<string>();
  attempts
    .filter((a) => a.exam === exam)
    .slice(0, 20)
    .forEach((a) => {
      recentIds.add(a.itemId);
      if (!a.correct) missedTags.set(a.patternTag, (missedTags.get(a.patternTag) ?? 0) + 1);
    });

  const scored = mcqPool.map((q) => {
    const { a, b } = getItemIrtParams(q);
    const p = logistic2pl(est.theta, a, b);
    const fisherInfo = a * a * p * (1 - p);
    const weaknessBoost = (missedTags.get(q.patternTag) ?? 0) * 0.45;
    const noveltyBoost = recentIds.has(q.id) ? -0.15 : 0.2;
    return { q, utility: fisherInfo + weaknessBoost + noveltyBoost };
  });

  scored.sort((x, y) => y.utility - x.utility);
  return scored.slice(0, Math.min(count, scored.length)).map((s) => s.q);
}

/**
 * Builds chronological rolling score trajectory points for the Dashboard sparkline.
 */
export function buildScoreTrajectory(
  attempts: AttemptRecord[],
  exam: ExamTrack
): ScoreTrajectoryPoint[] {
  const chrono = [...attempts.filter((a) => a.exam === exam)].reverse();
  if (chrono.length === 0) return [];

  const chunkSize = Math.max(1, Math.ceil(chrono.length / 8));
  const points: ScoreTrajectoryPoint[] = [];
  for (let i = chunkSize; i <= chrono.length; i += chunkSize) {
    const slice = chrono.slice(0, i);
    const acc = Math.round((slice.filter((a) => a.correct).length / slice.length) * 100);
    const est = estimateIrtAbility(slice, exam);
    points.push({ step: points.length + 1, accuracyPct: acc, theta: est.theta });
  }
  if (chrono.length % chunkSize !== 0) {
    const acc = Math.round((chrono.filter((a) => a.correct).length / chrono.length) * 100);
    const est = estimateIrtAbility(chrono, exam);
    points.push({ step: points.length + 1, accuracyPct: acc, theta: est.theta });
  }
  return points;
}
