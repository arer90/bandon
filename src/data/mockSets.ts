import type { BilingualText, ExamTrack } from '../types/bandon';
import { getQuestionsForExam, type ExamQuestion } from './examBank';

export interface MockExamSetMeta {
  setNumber: number;
  id: string;
  exam: ExamTrack;
  title: BilingualText;
  theme: BilingualText;
  durationMinutes: number;
  officialBreakdown: BilingualText;
  difficulty: 'Standard' | 'Hard' | 'Sprint';
}

const TOEFL_THEMES = [
  ['Set 01 · 도시 에너지 · 심해 생태학', 'Set 01 · Urban Microgrids & Marine Biology'],
  ['Set 02 · 천체 광학 · 캠퍼스 정책', 'Set 02 · Atmospheric Optics & Campus Policy'],
  ['Set 03 · 인지심리 · 건축 재료학', 'Set 03 · Cognitive Psychology & Biomaterials'],
  ['Set 04 · 고고학 · 화산 지질학', 'Set 04 · Archaeology & Volcanology'],
  ['Set 05 · 도시 교통 경제 · 음향학', 'Set 05 · Urban Transit Economics & Acoustics'],
  ['Set 06 · 면역학 · 고대 천문학', 'Set 06 · Immunology & Ancient Astronomy'],
  ['Set 07 · 해양 순환 · 언어 습득론', 'Set 07 · Ocean Currents & Language Acquisition'],
  ['Set 08 · 인공지능 윤리 · 행동경제학', 'Set 08 · AI Governance & Behavioral Economics'],
  ['Set 09 · 극지 생태 · 보존 미술사', 'Set 09 · Polar Ecology & Art Conservation'],
  ['Set 10 · 실전 최종 점검 (2026 적응형)', 'Set 10 · Final Adaptive Readiness Simulation'],
] as const;

const IELTS_THEMES = [
  ['Set 01 · 옥상 녹화 · 해양 음향학', 'Set 01 · Urban Green Roofs & Marine Bioacoustics'],
  ['Set 02 · 도서관 운영 · 재생에너지 차트', 'Set 02 · Campus Services & Renewable Grid Trends'],
  ['Set 03 · 도시 주거 · 역사 보존', 'Set 03 · Urban Housing & Heritage Preservation'],
  ['Set 04 · 수면 과학 · 직장 원격 근무', 'Set 04 · Sleep Science & Hybrid Workplaces'],
  ['Set 05 · 토양 미생물 · 대중교통 투자', 'Set 05 · Soil Microbiomes & Public Transit'],
  ['Set 06 · 식품 공급망 · 소비자 행동', 'Set 06 · Food Supply Chains & Consumer Behavior'],
  ['Set 07 · 언어 다양성 · 디지털 교육', 'Set 07 · Linguistic Diversity & Digital Education'],
  ['Set 08 · 기후 적응 · 공중보건 정책', 'Set 08 · Climate Adaptation & Public Health'],
  ['Set 09 · OSR Writing·Reading 집중 모의', 'Set 09 · OSR Intensive Reading & Writing Mock'],
  ['Set 10 · 실전 최종 풀모의 (Academic)', 'Set 10 · Final Full Academic Mock Simulation'],
] as const;

const GRE_THEMES = [
  ['Set 01 · 중세 길드 경제 · 대수 QC 반례', 'Set 01 · Medieval Guilds & Algebraic QC'],
  ['Set 02 · 과학 철학 · 확률·통계 해석', 'Set 02 · Philosophy of Science & Probability'],
  ['Set 03 · 문학 비평 · 기하·좌표 비교', 'Set 03 · Literary Criticism & Coordinate Geometry'],
  ['Set 04 · 진화 생물학 · 연속 증감률', 'Set 04 · Evolutionary Biology & Successive %'],
  ['Set 05 · 정치 이론 · 정수론·나머지', 'Set 05 · Political Theory & Number Properties'],
  ['Set 06 · 미술사 논쟁 · 데이터 해석', 'Set 06 · Art History & Data Interpretation'],
  ['Set 07 · 신경과학 · 부등식·절댓값 QC', 'Set 07 · Neuroscience & Inequality QC'],
  ['Set 08 · 경제사 · 조합·순열 응용', 'Set 08 · Economic History & Combinatorics'],
  ['Set 09 · 고난도 Section 2 적응형 대비', 'Set 09 · Hard Section-2 Adaptive Drill'],
  ['Set 10 · 단축형 GRE 최종 실전 점검', 'Set 10 · Final Shortened GRE Simulation'],
] as const;

export function getTenMockSetsForExam(exam: ExamTrack): MockExamSetMeta[] {
  const themes =
    exam === 'toefl2026' ? TOEFL_THEMES : exam === 'ielts' ? IELTS_THEMES : GRE_THEMES;
  const durationMinutes = exam === 'toefl2026' ? 90 : exam === 'ielts' ? 165 : 118;
  const officialBreakdown: BilingualText =
    exam === 'toefl2026'
      ? {
          ko: 'RC(30m) · LC(29m) · WR(23m) · SP(8m) — 핵심 샘플 집중 시뮬레이션',
          en: 'RC(30m) · LC(29m) · WR(23m) · SP(8m) — Timed CBT Simulation',
        }
      : exam === 'ielts'
        ? {
            ko: 'LC(30m) · RC(60m) · WR(60m) · SP(14m) — 핵심 샘플 집중 시뮬레이션',
            en: 'LC(30m) · RC(60m) · WR(60m) · SP(14m) — Timed CBT Simulation',
          }
        : {
            ko: 'AWA(30m) · Verbal(41m) · Quant(47m) — 단축형 무휴식 시뮬레이션',
            en: 'AWA(30m) · Verbal(41m) · Quant(47m) — Shortened CBT Simulation',
          };

  return themes.map(([ko, en], idx) => ({
    setNumber: idx + 1,
    id: `${exam}_mock_set_${idx + 1}`,
    exam,
    title: { ko, en },
    theme: {
      ko: idx === 8 ? '고난도 취약 함정 집중 세트' : idx === 9 ? '실전 최종 점검 세트' : '전 영역 통합 실전 세트',
      en: idx === 8 ? 'High-Difficulty Trap Set' : idx === 9 ? 'Final Readiness Set' : 'Full Multi-Section Set',
    },
    durationMinutes,
    officialBreakdown,
    difficulty: idx >= 8 ? 'Hard' : idx === 0 ? 'Sprint' : 'Standard',
  }));
}

/**
 * Generates a full ordered multi-section mock sequence for any of the 10 sets
 * by rotating & pairing every question in the exam bank (ensuring every section is represented).
 */
export function buildQuestionsForMockSet(
  exam: ExamTrack,
  setNumber: number
): ExamQuestion[] {
  const pool = getQuestionsForExam(exam);
  if (pool.length === 0) return [];
  const shift = (setNumber - 1) % pool.length;
  return [...pool.slice(shift), ...pool.slice(0, shift)];
}
