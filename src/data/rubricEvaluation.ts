import type { BilingualText, ExamTrack } from '../types/bandon';
import type { AttemptRecord, ExamSection } from './examBank';

export interface RubricCriterionEval {
  id: string;
  section: ExamSection;
  name: BilingualText;
  description: BilingualText;
  scorePct: number | null; // null = not yet evaluated
  evaluatedCount: number;
  status: 'untested' | 'weak' | 'developing' | 'strong';
  remediationDrillId: string;
}

export interface RemediationMicroDrill {
  id: string;
  examTracks: ExamTrack[];
  section: ExamSection;
  criterionName: BilingualText;
  targetWeaknessKo: string;
  targetWeaknessEn: string;
  microPassage: string;
  question: string;
  choices: { key: string; text: string }[];
  correctAnswer: string;
  fixRule: BilingualText;
}

/**
 * Computes Official Exam Part-by-Part Rubric Evaluations (4 concrete scoring dimensions per part)
 * instead of an infinitely growing raw miss list!
 */
export function evaluatePartRubrics(
  exam: ExamTrack,
  attempts: AttemptRecord[]
): Record<ExamSection, RubricCriterionEval[]> {
  const examAttempts = attempts.filter((a) => a.exam === exam);

  const scoreFrom = (subset: AttemptRecord[], mode: 'accuracy' | 'pace' = 'accuracy') => {
    if (subset.length === 0) return { pct: null, count: 0, status: 'untested' as const };
    // Weight recent attempts (last 8) so the evaluation reflects CURRENT ability rather than old errors forever!
    const recent = subset.slice(0, 8);
    const passed =
      mode === 'pace'
        ? recent.filter((a) => a.elapsedSec <= a.paceLimitSec).length
        : recent.filter((a) => a.correct).length;
    const pct = Math.round((passed / recent.length) * 100);
    const status =
      pct >= 80 ? ('strong' as const) : pct >= 55 ? ('developing' as const) : ('weak' as const);
    return { pct, count: recent.length, status };
  };

  const rcAll = examAttempts.filter((a) => a.section === 'reading');
  const lcAll = examAttempts.filter((a) => a.section === 'listening');
  const wrAll = examAttempts.filter((a) => a.section === 'writing');
  const spAll = examAttempts.filter((a) => a.section === 'speaking');
  const vrAll = examAttempts.filter((a) => a.section === 'verbal');
  const qrAll = examAttempts.filter((a) => a.section === 'quant');
  const awaAll = examAttempts.filter((a) => a.section === 'awa');

  const mk = (
    id: string,
    section: ExamSection,
    name: BilingualText,
    description: BilingualText,
    subset: AttemptRecord[],
    remediationDrillId: string,
    mode: 'accuracy' | 'pace' = 'accuracy'
  ): RubricCriterionEval => {
    const s = scoreFrom(subset, mode);
    return {
      id,
      section,
      name,
      description,
      scorePct: s.pct,
      evaluatedCount: s.count,
      status: s.status,
      remediationDrillId,
    };
  };

  return {
    reading: [
      mk(
        'rc_main_contrast',
        'reading',
        { ko: '핵심 논지 · 대비 구조 파악', en: 'Main Idea & Contrast' },
        { ko: 'not A but B · However 반전 논리 정확도', en: 'Author stance & contrast pivots' },
        rcAll.filter((a) => /main|contrast|overturn|proportion|boundary|tradeoff|tfng/.test(a.patternTag)),
        'rem_rc_contrast'
      ),
      mk(
        'rc_detail_infer',
        'reading',
        { ko: '세부 사실 · 추론 근거 검증', en: 'Factual Detail & Inference' },
        { ko: '지문 명시 근거와 과장·추측 함정 분리', en: 'Evidence matching vs trap extrapolation' },
        rcAll.filter((a) => /detail|infer|daily|short|numeric/.test(a.patternTag)),
        'rem_rc_inference'
      ),
      mk(
        'rc_vocab_words',
        'reading',
        { ko: '문맥 어휘 · 어근 철자 정확도', en: 'Context Vocab & Spelling' },
        { ko: '학술 동사 어휘력 및 Complete the Words 정확도', en: 'Academic vocabulary & morphology' },
        rcAll.filter((a) => /vocab|complete_words|foundation/.test(a.patternTag)),
        'rem_rc_vocab'
      ),
      mk(
        'rc_pace',
        'reading',
        { ko: '제한시간 페이스 준수율', en: 'Reading Time Pacing' },
        { ko: '문항별 목표 초(36~60s) 이내 해결 비율', en: 'Share of items solved within target pace' },
        rcAll,
        'rem_rc_contrast',
        'pace'
      ),
    ],
    listening: [
      mk(
        'lc_lecture_main',
        'listening',
        { ko: '강의 핵심 대비 · 통설 반박', en: 'Lecture Contrast & Myth-Busting' },
        { ko: '교수의 instead of / actually 핵심 대비 포착', en: 'Tracking professor contrast signals' },
        lcAll.filter((a) => /lecture_term|mythbust|mechanism|cost|bioacoustics/.test(a.patternTag)),
        'rem_lc_contrast'
      ),
      mk(
        'lc_detail_func',
        'listening',
        { ko: '세부 기능 · 말미 단서 청취', en: 'Detail, Function & Caveats' },
        { ko: 'First/Second 열거 및 문장 끝 though 예외 포착', en: 'Enumerations and trailing caveats' },
        lcAll.filter((a) => /detail|function|caveat/.test(a.patternTag)),
        'rem_lc_caveat'
      ),
      mk(
        'lc_self_correct',
        'listening',
        { ko: '화자 번복 · 일정 변경 대응', en: 'Self-Correction & Shifts' },
        { ko: 'Oh, wait / sorry 이후 수정된 최종 정보 추출', en: 'Capturing corrected details cleanly' },
        lcAll.filter((a) => /shift|distractor/.test(a.patternTag)),
        'rem_lc_shift'
      ),
      mk(
        'lc_pace',
        'listening',
        { ko: '청취 즉각 반응 속도', en: 'Listening Response Speed' },
        { ko: '음원 종료 후 목표 시간 내 선택 완료율', en: 'Decisive selection within target seconds' },
        lcAll,
        'rem_lc_shift',
        'pace'
      ),
    ],
    writing: [
      mk(
        'wr_task_stance',
        'writing',
        { ko: '과제 완수 · 논지 명확성', en: 'Task Response & Stance' },
        { ko: '질문 요구 조건 충족 및 분명한 입장 제시', en: 'Clear thesis addressing every prompt requirement' },
        wrAll,
        'rem_wr_concession'
      ),
      mk(
        'wr_concession',
        'writing',
        { ko: '양보 · 반론 및 논리 응집성', en: 'Coherence & Counterargument' },
        { ko: 'Admittedly/However 기반 균형 논증 구조', en: 'Nuanced concession + rebuttal flow' },
        wrAll.filter((a) => /counterarg|writing/.test(a.patternTag)),
        'rem_wr_concession'
      ),
      mk(
        'wr_syntax_build',
        'writing',
        { ko: '문법 · 어순 배열 정확도', en: 'Grammar & Build a Sentence' },
        { ko: '간접의문문·분사구문 어순 및 수일치', en: 'Clause ordering and grammatical accuracy' },
        wrAll.filter((a) => /build_sentence/.test(a.patternTag)),
        'rem_wr_syntax'
      ),
      mk(
        'wr_pace',
        'writing',
        { ko: '시간 내 답안 완결성', en: 'Timed Completion' },
        { ko: '제한 시간 내 최소 단어수 및 결론 마감', en: 'Meeting word targets within clock limit' },
        wrAll,
        'rem_wr_concession',
        'pace'
      ),
    ],
    speaking: [
      mk(
        'sp_fluency',
        'speaking',
        { ko: '유창성 · 침묵 제어 (Fluency)', en: 'Fluency & Pause Control' },
        { ko: '2초 이상 멈춤 최소화 및 자연스러운 발화 속도', en: 'Minimizing >2s hesitation pauses' },
        spAll,
        'rem_sp_opener'
      ),
      mk(
        'sp_structure',
        'speaking',
        { ko: '답변 구조 · 구체적 사례력', en: 'P-E-R-C Structure & Evidence' },
        { ko: '입장→사례→결과→마무리 45초 완결 구성', en: 'Clear point backed by concrete example' },
        spAll,
        'rem_sp_opener'
      ),
      mk(
        'sp_pronunciation',
        'speaking',
        { ko: '발음 · 다음절 강세 명료도', en: 'Pronunciation & Word Stress' },
        { ko: '실제 발화 어휘의 주강세 및 어미 자음 전달력', en: 'Clear primary stress on spoken vocabulary' },
        spAll,
        'rem_sp_stress'
      ),
      mk(
        'sp_time',
        'speaking',
        { ko: '제한시간(45s/2m) 마감 정확도', en: 'Speaking Time Management' },
        { ko: '시간 초과로 문장이 끊기지 않고 완결하는 능력', en: 'Clean closing before timer hits 00:00' },
        spAll,
        'rem_sp_opener',
        'pace'
      ),
    ],
    verbal: [
      mk(
        'vr_vocab',
        'verbal',
        { ko: 'TC/SE 문맥 어휘 정밀도', en: 'TC & SE Context Precision' },
        { ko: '반전 신호어(yet/ironically) 기반 어휘 추론', en: 'Pivot-driven lexical precision' },
        vrAll.filter((a) => /tc|se|vocab/.test(a.patternTag)),
        'rem_rc_vocab'
      ),
      mk(
        'vr_argument',
        'verbal',
        { ko: '장문 논지 · 반박 추론', en: 'RC Argument & Inference' },
        { ko: '학술 논증의 약화/강화 및 저자 논조 평가', en: 'Evaluating claims and author tone' },
        vrAll.filter((a) => !/tc|se/.test(a.patternTag)),
        'rem_rc_contrast'
      ),
      mk(
        'vr_decoding',
        'verbal',
        { ko: '복합 구문 문장 해독', en: 'Complex Syntax Decoding' },
        { ko: '도치·부정 양보 구문 정확한 해석력', en: 'Inversion & negative concession parsing' },
        vrAll.filter((a) => /decoding|grammar/.test(a.patternTag)),
        'rem_rc_inference'
      ),
      mk(
        'vr_pace',
        'verbal',
        { ko: 'Verbal 제한시간 페이스', en: 'Verbal Pacing' },
        { ko: '목표 풀이 시간 내 정확한 정답률 유지', en: 'Target-pace adherence' },
        vrAll,
        'rem_rc_contrast',
        'pace'
      ),
    ],
    quant: [
      mk(
        'qr_qc',
        'quant',
        { ko: 'QC 반례 · 경계값 검증 (0·음수·분수)', en: 'QC Boundary Testing' },
        { ko: 'x=0, 0.5, -1 대입으로 D(판별불가) 판정 정확도', en: 'Testing 0, fractions, and negatives' },
        qrAll.filter((a) => /qc/.test(a.patternTag)),
        'rem_qr_boundary'
      ),
      mk(
        'qr_arith',
        'quant',
        { ko: '연속 증감 · 비율 계산 정확도', en: 'Successive % & Ratios' },
        { ko: '기준값 변동 함정 회피 및 곱연산 정확도', en: 'Avoiding additive percentage traps' },
        qrAll.filter((a) => /percent|ratio/.test(a.patternTag)),
        'rem_qr_boundary'
      ),
      mk(
        'qr_data',
        'quant',
        { ko: '좌표 · 그래프 해석력', en: 'Coordinate & Data Interpretation' },
        { ko: '시각 도표에서 교차점·범위 즉시 추출', en: 'Extracting bounds from visual plots' },
        qrAll,
        'rem_qr_boundary'
      ),
      mk(
        'qr_pace',
        'quant',
        { ko: 'Quant 문항 페이스 준수율', en: 'Quant Pacing' },
        { ko: '문항당 75초 이내 검증 완료율', en: 'Solving under 75s per item' },
        qrAll,
        'rem_qr_boundary',
        'pace'
      ),
    ],
    awa: [
      mk(
        'awa_stance',
        'awa',
        { ko: '입장 명확성 · 복합 논거', en: 'Nuanced Position' },
        { ko: '단순 찬반을 넘는 조건부 입장과 심층 근거', en: 'Qualified thesis with strong reasoning' },
        awaAll,
        'rem_wr_concession'
      ),
      mk(
        'awa_counter',
        'awa',
        { ko: '반론 검토 및 재반박 깊이', en: 'Counterargument Depth' },
        { ko: '가장 강력한 반대 논리를 공정히 검토 후 반박', en: 'Addressing the strongest objection' },
        awaAll,
        'rem_wr_concession'
      ),
      mk(
        'awa_style',
        'awa',
        { ko: '학술 어휘 · 문장 다양성', en: 'Academic Style & Syntax' },
        { ko: '반복 어휘 배제 및 정교한 복문 활용', en: 'Varied syntax and lexical precision' },
        awaAll,
        'rem_wr_syntax'
      ),
      mk(
        'awa_pace',
        'awa',
        { ko: '30분 완결성 · 분량 충족', en: '30-Min Completion' },
        { ko: '30분 내 4문단 300+ 단어 완성', en: '4 structured paragraphs within 30m' },
        awaAll,
        'rem_wr_concession',
        'pace'
      ),
    ],
  };
}

/**
 * 100% SEPARATE Remediation Clinic Micro-Drills (ZERO overlap with Section Practice EXAM_QUESTION_BANK!).
 * Short 20-second surgical drills specifically built to cure weak rubric dimensions.
 */
export const REMEDIATION_CLINIC_DRILLS: RemediationMicroDrill[] = [
  {
    id: 'rem_rc_contrast',
    examTracks: ['toefl2026', 'ielts', 'gre'],
    section: 'reading',
    criterionName: { ko: 'RC 평가항목 · 핵심 대비(not A, but B) 교정', en: 'RC Clinic · Contrast Pivot Cure' },
    targetWeaknessKo: '역접/대비 문장에서 저자 입장을 반대로 고르는 실수 교정 (실전 문제와 별개 클리닉 문항)',
    targetWeaknessEn: 'Cures reversing the author stance on contrast sentences (separate from Section Practice)',
    microPassage:
      'Archaeologists now argue that ancient coastal canals were engineered not primarily to irrigate inland barley fields, as nineteenth-century maps assumed, but to drain seasonal storm surges away from low-lying granaries.',
    question: 'Based ONLY on the "not A, but B" frame, what was the primary purpose of the coastal canals?',
    choices: [
      { key: 'A', text: 'Irrigating inland barley fields' },
      { key: 'B', text: 'Draining seasonal storm surges away from low-lying granaries' },
      { key: 'C', text: 'Validating nineteenth-century survey maps' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: `not primarily A, ... but B`가 보이면 A(19세기 통설)를 즉시 X 표시하고 B만 정답 후보로 남기세요.',
      en: 'Prescription: Cross out A ("not primarily A") immediately and anchor strictly on B.',
    },
  },
  {
    id: 'rem_rc_inference',
    examTracks: ['toefl2026', 'ielts', 'gre'],
    section: 'reading',
    criterionName: { ko: 'RC 평가항목 · 과장·극단어 함정 소거 클리닉', en: 'RC Clinic · Extreme Trap Elimination' },
    targetWeaknessKo: '지문에 없는 극단어(always / completely / only) 선지에 속는 습관 교정',
    targetWeaknessEn: 'Cures falling for extreme qualifiers unsupported by academic text',
    microPassage:
      'While acoustic barriers along expressways substantially lower peak traffic noise for adjacent apartments, residents on upper floors above the eighth story still experience moderate sound refraction.',
    question: 'Which inference is strictly supported without over-generalizing?',
    choices: [
      { key: 'A', text: 'Acoustic barriers completely eliminate highway noise for all apartment floors.' },
      { key: 'B', text: 'Lower-floor residents benefit more consistently from expressway barriers than residents above the eighth story.' },
      { key: 'C', text: 'Expressway barriers are ineffective and should be dismantled.' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: A(`completely / all`)와 C(`ineffective`) 같은 극단 진술을 먼저 버리면 절제된 비교 선지(B)가 즉시 남습니다.',
      en: 'Prescription: Eliminate absolutes (A: completely/all, C: ineffective) to isolate the hedged inference (B).',
    },
  },
  {
    id: 'rem_rc_vocab',
    examTracks: ['toefl2026', 'ielts', 'gre'],
    section: 'reading',
    criterionName: { ko: 'RC 평가항목 · 문맥 극성(+/-) 어휘 추론 클리닉', en: 'RC Clinic · Context Polarity Vocab' },
    targetWeaknessKo: '모르는 고급 단어를 만났을 때 문맥 극성(+/-)으로 뜻을 좁히는 훈련',
    targetWeaknessEn: 'Train deducing unfamiliar academic words from clause polarity',
    microPassage:
      'Though early reviews dismissed the battery prototype as EPHEMERAL, five winters of field telemetry proved its cells retained ninety percent capacity.',
    question: 'Using the contrast with "five winters ... 90% capacity", what must EPHEMERAL mean?',
    choices: [
      { key: 'A', text: 'Short-lived and quickly fading' },
      { key: 'B', text: 'Exceptionally heavy and metallic' },
      { key: 'C', text: 'Permanently durable' },
    ],
    correctAnswer: 'A',
    fixRule: {
      ko: '처방 규칙: `Though [X], 5년 내내 90% 유지`의 반대 극성이므로 X는 "금방 사라지는(short-lived, A)"이 됩니다.',
      en: 'Prescription: "Though X, lasted 5 winters" forces X to mean short-lived (A).',
    },
  },
  {
    id: 'rem_lc_contrast',
    examTracks: ['toefl2026', 'ielts'],
    section: 'listening',
    criterionName: { ko: 'LC 평가항목 · 강의 통설 반박 포착 클리닉', en: 'LC Clinic · Myth-vs-Fact Signal' },
    targetWeaknessKo: '강의 초반 통설(assumed)을 교수 주장으로 착각하는 오답 교정',
    targetWeaknessEn: 'Fixes confusing early myths with the lecturer’s actual explanation',
    microPassage:
      '[Audio Cue Simulation] "Most textbooks attribute the bronze statue’s dark patina to deliberate sulfur coating. In reality, X-ray fluorescence revealed the sheen formed naturally from centuries of sea-salt mist."',
    question: 'What is the lecturer’s ACTUAL explanation for the statue’s dark patina?',
    choices: [
      { key: 'A', text: 'Deliberate sulfur coating applied by ancient sculptors' },
      { key: 'B', text: 'Natural reaction from centuries of sea-salt mist' },
      { key: 'C', text: 'Damage caused by modern X-ray fluorescence testing' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: `Most textbooks attribute...`에 X 표시하고, `In reality` 직후 명사구(`sea-salt mist`, B)만 정답으로 확정하세요.',
      en: 'Prescription: Cross out "Most textbooks..." and lock strictly onto the clause after "In reality".',
    },
  },
  {
    id: 'rem_lc_shift',
    examTracks: ['toefl2026', 'ielts'],
    section: 'listening',
    criterionName: { ko: 'LC 평가항목 · 화자 번복 분리 메모 클리닉', en: 'LC Clinic · Self-Correction Split' },
    targetWeaknessKo: '날짜·장소 번복 대화에서 처음 들은 숫자를 그대로 고르는 함정 교정',
    targetWeaknessEn: 'Cures picking the first-mentioned trap time or room number',
    microPassage:
      '[Audio Cue Simulation] "We reserved Lab 305 for Thursday morning—oh, hang on, the autoclave is being calibrated Thursday, so let’s keep Lab 305 but push the session to Friday morning instead."',
    question: 'Which item CHANGED and which item STAYED THE SAME?',
    choices: [
      { key: 'A', text: 'Room changed; day stayed Thursday' },
      { key: 'B', text: 'Room stayed Lab 305; day moved to Friday morning' },
      { key: 'C', text: 'Both room and day were canceled' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: `keep [장소] / push [요일]`을 2줄로 분리 메모해야 절반만 바뀐 함정을 정확히 맞춥니다.',
      en: 'Prescription: Track "keep X" and "push Y" on two separate lines so partial changes never trick you.',
    },
  },
  {
    id: 'rem_lc_caveat',
    examTracks: ['toefl2026', 'ielts'],
    section: 'listening',
    criterionName: { ko: 'LC 평가항목 · 문장 말미 예외(though) 청취 클리닉', en: 'LC Clinic · Trailing Caveat Focus' },
    targetWeaknessKo: '강의 마지막 절의 예외 조건을 흘려듣는 실수 교정',
    targetWeaknessEn: 'Cures missing high-difficulty caveats spoken at the end of a sentence',
    microPassage:
      '[Audio Cue Simulation] "Permeable asphalt cuts urban puddle runoff by sixty percent, though fine winter road sand can clog its pores unless crews vacuum-sweep streets every spring."',
    question: 'What maintenance condition is required for permeable asphalt to remain effective?',
    choices: [
      { key: 'A', text: 'Replacing the entire road surface every sixty days' },
      { key: 'B', text: 'Vacuum-sweeping streets each spring to clear clogged winter sand' },
      { key: 'C', text: 'Banning winter road vehicles completely' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: 장점 수치가 끝난 뒤 `though ... unless ...`가 나오면 조건부 해결책(B)이 출제됩니다.',
      en: 'Prescription: Stay alert after positive stats—"though... unless..." introduces the tested condition.',
    },
  },
  {
    id: 'rem_wr_concession',
    examTracks: ['toefl2026', 'ielts', 'gre'],
    section: 'writing',
    criterionName: { ko: 'WR 평가항목 · 1문장 양보·반론 업그레이드 클리닉', en: 'WR Clinic · Concession Upgrade' },
    targetWeaknessKo: '일방적 주장만 써서 논리 점수(Task Response/Coherence)가 5.5~6.0에 정체되는 문제 교정',
    targetWeaknessEn: 'Fixes one-sided essays stuck at Band 5.5–6.0 by installing balanced concessions',
    microPassage:
      'Weak Draft: "Public transit is good and cars are bad. Cities should only build subways because traffic jams waste time."',
    question: 'Which single revision adds a Band 7.5+ academic concession without losing your main stance?',
    choices: [
      { key: 'A', text: 'Subways are very good and everyone agrees cars should be completely banned.' },
      { key: 'B', text: 'Admittedly, expanding rail networks demands heavy upfront capital; however, its long-term congestion savings far outweigh initial outlay.' },
      { key: 'C', text: 'Traffic jams happen in many big cities every morning and evening.' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: `Admittedly, [상대 비용/우려]; however, [장기 편익]` 1문장만 넣어도 에세이 설득력과 루브릭 점수가 즉시 상승합니다.',
      en: 'Prescription: Insert one "Admittedly [cost]; however, [long-term gain]" pivot to demonstrate nuanced argumentation.',
    },
  },
  {
    id: 'rem_wr_syntax',
    examTracks: ['toefl2026', 'ielts', 'gre'],
    section: 'writing',
    criterionName: { ko: 'WR 평가항목 · 간접의문문·분사구문 어순 클리닉', en: 'WR Clinic · Indirect Syntax Fix' },
    targetWeaknessKo: 'Build a Sentence 및 에세이에서 간접의문문 도치 오류 교정',
    targetWeaknessEn: 'Eliminates word-order inversion bugs in embedded clauses',
    microPassage:
      'Error Pattern: "The committee asked why did the budget exceed projections."',
    question: 'Choose the grammatically accurate academic revision:',
    choices: [
      { key: 'A', text: 'The committee asked why did the budget exceeded projections.' },
      { key: 'B', text: 'The committee asked why the budget had exceeded projections.' },
      { key: 'C', text: 'The committee asked why had exceeded the budget projections.' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: 문장 속 `why / whether / how` 뒤에는 의문문 도치(`did+S`)를 절대 쓰지 말고 평서문(`S + V`, B)으로 배열하세요.',
      en: 'Prescription: Embedded wh-/whether clauses ALWAYS keep Subject + Verb order (B).',
    },
  },
  {
    id: 'rem_sp_opener',
    examTracks: ['toefl2026', 'ielts'],
    section: 'speaking',
    criterionName: { ko: 'SP 평가항목 · 0초 준비 도입 + 45초 완결 클리닉', en: 'SP Clinic · Zero-Prep Opener' },
    targetWeaknessKo: '질문 직후 3초 이상 침묵하거나 시간 초과로 말이 끊기는 현상 교정',
    targetWeaknessEn: 'Cures opening hesitation and mid-sentence cutoffs under 45s timers',
    microPassage:
      'Prompt: "Should universities require an introductory data-literacy course for every major?"',
    question: 'Which opening immediately prevents a 2-second hesitation while setting up a 45-second P-E-R-C answer?',
    choices: [
      { key: 'A', text: 'Um... well... let me think for a second... data is kind of important I guess...' },
      { key: 'B', text: 'Yes, I strongly support it—primarily because empirical literacy helps students in every field verify claims. For instance, during my own project...' },
      { key: 'C', text: 'Universities have many departments such as history, physics, literature, and chemistry.' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: 첫 5초 안에 `Yes/No + primarily because [핵심 이유] → For instance...`로 즉시 진입해야 유창성 감점을 막습니다.',
      en: 'Prescription: Deliver Point + Reason inside the first 5 seconds and pivot directly into "For instance...".',
    },
  },
  {
    id: 'rem_sp_stress',
    examTracks: ['toefl2026', 'ielts'],
    section: 'speaking',
    criterionName: { ko: 'SP 평가항목 · 전환어 강세 명료도 클리닉', en: 'SP Clinic · Transition Stress Clarity' },
    targetWeaknessKo: '단조로운 억양으로 논리 전환이 면접관에게 묻히는 문제 교정',
    targetWeaknessEn: 'Fixes flat delivery where logical contrasts blur together',
    microPassage:
      'Spoken Sentence: "Admittedly, upfront costs feel steep; however, automated sensors lowered our bills by eighteen percent."',
    question: 'Which stress & pause delivery makes your logical contrast clearest to an examiner?',
    choices: [
      { key: 'A', text: 'Rush straight through "however" without pausing so you fit more words.' },
      { key: 'B', text: 'Stress ad-MIT-ted-ly and how-EV-er with a 0.3s beat, and clearly stress eigh-TEEN (not EIGH-ty).' },
      { key: 'C', text: 'Whisper the transition words and stress only the prepositions.' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: 전환어 강세 + 0.3초 호흡 + 숫자 강세(`eigh-TEEN`) 3가지만 지켜도 명료도 체감 점수가 확 올라갑니다.',
      en: 'Prescription: Anchor stress on transition signposts and numeric contrasts with brief 0.3s pauses (B).',
    },
  },
  {
    id: 'rem_qr_boundary',
    examTracks: ['gre'],
    section: 'quant',
    criterionName: { ko: 'QR 평가항목 · GRE QC 경계값 4종 대입 클리닉', en: 'QR Clinic · 4-Point Boundary Check' },
    targetWeaknessKo: '양의 정수(1, 2)만 대입해 QC 정답 D를 A/B로 오판하는 습관 교정',
    targetWeaknessEn: 'Fixes plugging only positive integers on GRE Quantitative Comparison',
    microPassage:
      'Given: y is any real number. Compare Quantity A: y²  vs.  Quantity B: y³.',
    question: 'Which two test values IMMEDIATELY prove the answer is D (Cannot be determined)?',
    choices: [
      { key: 'A', text: 'y = 2 and y = 3' },
      { key: 'B', text: 'y = 2 (A < B) and y = 0.5 (A > B)' },
      { key: 'C', text: 'y = 4 and y = 5' },
    ],
    correctAnswer: 'B',
    fixRule: {
      ko: '처방 규칙: GRE QC는 무조건 `0, 1, -1, 0.5, 2` 5종 경계값 중 두 개로 부등호 역전만 확인하면 15초 만에 D가 확정됩니다.',
      en: 'Prescription: Always test 0, 1, -1, 0.5, and 2—one sign flip locks in D in under 15 seconds.',
    },
  },
];
