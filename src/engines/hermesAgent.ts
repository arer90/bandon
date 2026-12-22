import type {
  ExamTrack,
  FSRSCard,
  HermesMemoryState,
  HermesSkill,
  PersonalizationPolicy,
  RoadmapId,
  SkillSplit,
  WeaknessNode,
} from '../types/bandon';
import type { AttemptRecord } from '../data/examBank';

export type FSRSRating = 'again' | 'hard' | 'good' | 'easy';

/**
 * Deterministic FSRS-inspired spacing update (🔵 Personalization Engine).
 */
export function updateFSRSCard(card: FSRSCard, rating: FSRSRating): FSRSCard {
  let { stabilityDays, difficulty, reps } = card;
  const todayIso = new Date().toISOString().slice(0, 10);
  reps += 1;

  if (rating === 'again') {
    stabilityDays = 0.5;
    difficulty = Math.min(10, Number((difficulty + 0.8).toFixed(1)));
    return {
      ...card,
      stabilityDays,
      difficulty,
      reps,
      lastReviewedDate: todayIso,
      nextReviewLabel: { ko: '오늘 세션 끝 (10분 후)', en: 'End of session (10 min)' },
    };
  }

  if (rating === 'hard') {
    stabilityDays = Math.max(1, Number((stabilityDays * 1.2).toFixed(1)));
    difficulty = Math.min(10, Number((difficulty + 0.3).toFixed(1)));
  } else if (rating === 'good') {
    stabilityDays = Math.max(2, Number((stabilityDays * 2.1).toFixed(1)));
    difficulty = Math.max(1, Number((difficulty - 0.1).toFixed(1)));
  } else {
    stabilityDays = Math.max(4, Number((stabilityDays * 3.0).toFixed(1)));
    difficulty = Math.max(1, Number((difficulty - 0.4).toFixed(1)));
  }

  const roundedDays = Math.max(1, Math.round(stabilityDays));
  return {
    ...card,
    stabilityDays,
    difficulty,
    reps,
    lastReviewedDate: todayIso,
    nextReviewLabel: {
      ko: `${roundedDays}일 후 FSRS 재점검`,
      en: `FSRS check in ${roundedDays}d`,
    },
  };
}

/**
 * Hermes Agent Self-Improving Skill Loop:
 * When a learner hits their user-configured mastery streak on a weakness,
 * Hermes distills a reusable personal micro-skill into persistent memory.
 */
export function recordDrillOutcomeInHermes(
  memory: HermesMemoryState,
  weaknessId: string,
  correct: boolean,
  elapsedSec: number,
  topCause: string,
  masteryTarget: number
): { memory: HermesMemoryState; newlyMasteredSkill?: HermesSkill } {
  let newlyMasteredSkill: HermesSkill | undefined;

  const updatedWeaknesses = memory.weaknesses.map((w) => {
    if (w.id !== weaknessId) return w;
    const nextStreak = correct ? w.streak + 1 : 0;
    const nowMastered = w.mastered || nextStreak >= masteryTarget;
    const nextErrorRate = correct
      ? Math.max(8, w.errorRate - 7)
      : Math.min(92, w.errorRate + 6);
    const nextAvgLatency = Math.round((w.avgLatencySec * 2 + elapsedSec) / 3);

    if (!w.mastered && nowMastered) {
      newlyMasteredSkill = {
        id: `skill_${w.id}_${Date.now().toString(36)}`,
        name: {
          ko: `[자동 습득] ${w.label.ko} 정복 전략`,
          en: `[Auto-Learned] ${w.label.en} Playbook`,
        },
        triggerPattern: w.label,
        distilledRule: {
          ko: `${masteryTarget}연속 시간 내 통과 달성 → 다음 주 FSRS 1문항 리마인드 및 Writing/Speaking 전이 활성화`,
          en: `Mastered ${masteryTarget} consecutive timed variants → scheduled FSRS retention check & cross-skill transfer`,
        },
        uses: 1,
        autoLearned: true,
        createdAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
      };
    }

    return {
      ...w,
      streak: nextStreak,
      mastered: nowMastered,
      errorRate: nextErrorRate,
      avgLatencySec: nextAvgLatency,
      topCause: correct ? w.topCause : topCause,
    };
  });

  return {
    memory: {
      ...memory,
      weaknesses: updatedWeaknesses,
      distilledSkills: newlyMasteredSkill
        ? [newlyMasteredSkill, ...memory.distilledSkills]
        : memory.distilledSkills,
    },
    newlyMasteredSkill,
  };
}

/**
 * Smart Roadmap Defaults (🔵 Personalization Rule Engine — always user-overridable).
 */
export function getRoadmapDefaults(
  roadmap: RoadmapId,
  exam: ExamTrack
): Partial<PersonalizationPolicy> {
  const isGre = exam === 'gre';
  const baseSplit = isGre
    ? { reading: 35, listening: 0, writing: 20, speaking: 0, quant: 45 }
    : { reading: 25, listening: 20, writing: 35, speaking: 20, quant: 0 };

  switch (roadmap) {
    case '5d':
      return {
        roadmap,
        weaknessRatio: 85,
        buildupRatio: 20,
        skillSplit: baseSplit,
        masteryStreakTarget: 2,
      };
    case '7d':
      return {
        roadmap,
        weaknessRatio: 80,
        buildupRatio: 25,
        skillSplit: baseSplit,
        masteryStreakTarget: 3,
      };
    case '2w':
      return {
        roadmap,
        weaknessRatio: 70,
        buildupRatio: 30,
        skillSplit: baseSplit,
        masteryStreakTarget: 3,
      };
    case '1m':
      return {
        roadmap,
        weaknessRatio: 65,
        buildupRatio: 40,
        skillSplit: baseSplit,
        masteryStreakTarget: 3,
      };
    case '3m':
      return {
        roadmap,
        weaknessRatio: 55,
        buildupRatio: 45,
        skillSplit: baseSplit,
        masteryStreakTarget: 5,
      };
  }
}

/**
 * Cross-Exam Learner State Transfer (TOEFL/IELTS → GRE):
 * Carries over vocabulary FSRS stability, personal example bank, and grammar/logic weaknesses.
 */
export function transferHermesStateToGRE(memory: HermesMemoryState): HermesMemoryState {
  if (memory.crossExamTransferred) return memory;
  const carriedSkill: HermesSkill = {
    id: 'skill_cross_exam_transfer',
    name: {
      ko: '어학 → GRE 상태 DB 자동 승계 완료',
      en: 'English Test → GRE State DB Transfer Active',
    },
    triggerPattern: {
      ko: 'IELTS/TOEFL 어휘·반론·예시 뱅크 → GRE Verbal & AWA 연동',
      en: 'IELTS/TOEFL vocab, counterarguments & example bank linked to GRE Verbal/AWA',
    },
    distilledRule: {
      ko: `FSRS 어휘 ${memory.fsrsDeck.length}개와 개인 만능 예시 ${memory.examples.length}개가 GRE AWA Issue 반론 및 Verbal 극성 훈련으로 승계됨`,
      en: `Carried ${memory.fsrsDeck.length} FSRS words and ${memory.examples.length} personal examples into GRE AWA counterarguments & Verbal polarity drills`,
    },
    uses: 1,
    autoLearned: true,
    createdAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
  };

  return {
    ...memory,
    crossExamTransferred: true,
    distilledSkills: [carriedSkill, ...memory.distilledSkills],
  };
}

function mapAttemptSectionToHermesSkill(section: string): keyof SkillSplit {
  if (section === 'listening') return 'listening';
  if (section === 'writing' || section === 'awa') return 'writing';
  if (section === 'speaking') return 'speaking';
  if (section === 'quant') return 'quant';
  return 'reading';
}

/**
 * Live Personalization Loop: folds newly completed scored/diagnostic/practice attempts
 * into HermesMemoryState, updating error rates, latency bottlenecks, mastery streaks,
 * and auto-distilling personal micro-skills upon hitting masteryStreakTarget.
 */
export function syncAttemptsIntoHermes(
  memory: HermesMemoryState,
  records: AttemptRecord[],
  masteryTarget = 3
): HermesMemoryState {
  let next = memory;
  for (const rec of records) {
    if (rec.toefl && rec.toefl.result !== 'scored') continue;
    if (!rec.patternTag) continue;

    const skillKey = mapAttemptSectionToHermesSkill(rec.section);
    const slug = rec.patternTag.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '_').slice(0, 28);
    const autoId = `w_auto_${rec.exam}_${skillKey}_${slug}`;
    const overPace = rec.paceLimitSec > 0 && rec.elapsedSec > rec.paceLimitSec * 1.1;
    const cause = overPace ? 'Time' : 'Trap';

    const existing = next.weaknesses.find(
      (w) =>
        w.id === autoId ||
        (w.exam === rec.exam &&
          w.skill === skillKey &&
          (w.label.en.toLowerCase().includes(rec.patternTag.toLowerCase()) ||
            w.label.ko.includes(rec.patternLabel?.ko ?? rec.patternTag)))
    );

    if (existing) {
      next = recordDrillOutcomeInHermes(
        next,
        existing.id,
        rec.correct,
        rec.elapsedSec,
        cause,
        masteryTarget
      ).memory;
    } else if (!rec.correct || overPace) {
      const created: WeaknessNode = {
        id: autoId,
        exam: rec.exam,
        skill: skillKey,
        label: {
          ko: `${rec.exam.toUpperCase()} ${rec.section.toUpperCase()}: ${rec.patternLabel?.ko ?? rec.patternTag}`,
          en: `${rec.exam.toUpperCase()} ${rec.section.toUpperCase()}: ${rec.patternLabel?.en ?? rec.patternTag}`,
        },
        errorRate: rec.correct ? 38 : 68,
        avgLatencySec: Math.max(1, rec.elapsedSec),
        streak: rec.correct ? 1 : 0,
        mastered: false,
        topCause: cause,
      };
      next = {
        ...next,
        weaknesses: [created, ...next.weaknesses].slice(0, 24),
      };
    }
  }
  return next;
}
