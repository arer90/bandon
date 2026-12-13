import type { BilingualText, ExamTrack } from '../types/bandon';

export type ExamSection =
  | 'reading'
  | 'listening'
  | 'writing'
  | 'speaking'
  | 'verbal'
  | 'quant'
  | 'awa';

export interface AttemptRecord {
  toefl?: {
    mode: 'exam' | 'coach' | 'retest';
    result: 'scored' | 'ungraded' | 'skipped' | 'media-error';
    correctionKeys?: string[];
    transfer?: 'pass' | 'repeat' | 'not-observed';
    transferTemplateId?: string;
    sessionId?: string;
    form?:'a'|'b';
    transcriptConfirmed?:boolean;
  };
  id: string;
  timestamp: string;
  source: 'diagnostic' | 'practice' | 'mock';
  exam: ExamTrack;
  section: ExamSection;
  taskId?: string;
  itemId: string;
  patternTag: string;
  patternLabel: BilingualText;
  correct: boolean;
  elapsedSec: number;
  paceLimitSec: number;
  userAnswer: string;
  correctAnswer: string;
}

export interface ExamTaskMeta {
  id: string;
  exam: ExamTrack;
  section: ExamSection;
  title: BilingualText;
  subtitle: BilingualText;
  targetMinutes: number;
  kind: 'questions' | 'writing_editor' | 'speaking_studio';
}

export interface ExamQuestion {
  id: string;
  taskId: string;
  exam: ExamTrack;
  section: ExamSection;
  subType?: string;
  format: 'mcq' | 'short_answer' | 'build_sentence';
  inDiagnostic?: boolean;
  inMock?: boolean;
  paceSec: number;
  patternTag: string;
  patternLabel: BilingualText;
  visualType?:
    | 'ielts_green_roof'
    | 'toefl_daily_notice'
    | 'toefl_campus_map'
    | 'gre_qc_graph'
    | 'ielts_task1_chart';
  title: string;
  passage: string;
  audioScript?: string;
  audioUrl?: string;
  question: string;
  choices?: { key: string; text: string }[];
  correctAnswer: string;
  acceptedAnswers?: string[];
  tokens?: string[];
  evidenceSpan: string;
  ruleTitle: BilingualText;
  ruleSummary: BilingualText;
  pronunciationTip?: BilingualText;
  explanation: BilingualText;
}

export const EXAM_SECTIONS: Record<
  ExamTrack,
  { id: ExamSection; shortCode: string; label: BilingualText; diagMinutes: number }[]
> = {
  toefl2026: [
    { id: 'reading', shortCode: 'RC', label: { ko: 'RC · Reading', en: 'RC · Reading' }, diagMinutes: 4 },
    { id: 'listening', shortCode: 'LC', label: { ko: 'LC · Listening', en: 'LC · Listening' }, diagMinutes: 4 },
    { id: 'writing', shortCode: 'WR', label: { ko: 'WR · Writing', en: 'WR · Writing' }, diagMinutes: 4 },
    { id: 'speaking', shortCode: 'SP', label: { ko: 'SP · Speaking', en: 'SP · Speaking' }, diagMinutes: 3 },
  ],
  ielts: [
    { id: 'reading', shortCode: 'RC', label: { ko: 'RC · Reading', en: 'RC · Reading' }, diagMinutes: 4 },
    { id: 'listening', shortCode: 'LC', label: { ko: 'LC · Listening', en: 'LC · Listening' }, diagMinutes: 4 },
    { id: 'writing', shortCode: 'WR', label: { ko: 'WR · Writing', en: 'WR · Writing' }, diagMinutes: 4 },
    { id: 'speaking', shortCode: 'SP', label: { ko: 'SP · Speaking', en: 'SP · Speaking' }, diagMinutes: 3 },
  ],
  gre: [
    { id: 'verbal', shortCode: 'VR', label: { ko: 'Verbal Reasoning', en: 'Verbal Reasoning' }, diagMinutes: 5 },
    { id: 'quant', shortCode: 'QR', label: { ko: 'Quantitative', en: 'Quantitative' }, diagMinutes: 5 },
    { id: 'awa', shortCode: 'WR', label: { ko: 'AWA Essay', en: 'AWA Essay' }, diagMinutes: 5 },
  ],
};

export const EXAM_TASKS: ExamTaskMeta[] = [
  // TOEFL 2026 Tasks
  {
    id: 'toefl_rc_academic',
    exam: 'toefl2026',
    section: 'reading',
    title: { ko: 'Task 1 · Academic Passage (장문 독해 3문항)', en: 'Task 1 · Academic Passage (3Q)' },
    subtitle: { ko: '3문단 학술 지문 + 추론·어휘·단답 핵심 패턴', en: '3-paragraph passage + inference, vocab & detail' },
    targetMinutes: 3,
    kind: 'questions',
  },
  {
    id: 'toefl_rc_complete',
    exam: 'toefl2026',
    section: 'reading',
    title: { ko: 'Task 2 · Complete the Words (어근·철자 3문항)', en: 'Task 2 · Complete the Words (3Q)' },
    subtitle: { ko: '2026 신유형 단답 고속 훈련 (문항당 36초)', en: '2026 rapid spelling & suffix completion' },
    targetMinutes: 2,
    kind: 'questions',
  },
  {
    id: 'toefl_rc_daily',
    exam: 'toefl2026',
    section: 'reading',
    title: { ko: 'Task 3 · Read in Daily Life (실생활 공지 2문항)', en: 'Task 3 · Read in Daily Life (2Q)' },
    subtitle: { ko: '캠퍼스 공지·시간표 빠른 스캔 훈련', en: 'Campus notice & schedule rapid scanning' },
    targetMinutes: 2,
    kind: 'questions',
  },
  {
    id: 'toefl_lc_lecture',
    exam: 'toefl2026',
    section: 'listening',
    title: { ko: 'Task 1 · Academic Lecture (강의 음원 3문항)', en: 'Task 1 · Academic Lecture (3Q)' },
    subtitle: { ko: '심해 열수구 생태학 3분 강의 + 핵심 노트 단답/객관식', en: 'Marine biology lecture audio + 3 comprehension items' },
    targetMinutes: 3,
    kind: 'questions',
  },
  {
    id: 'toefl_lc_campus',
    exam: 'toefl2026',
    section: 'listening',
    title: { ko: 'Task 2 · Campus Conversation (일정 변경 2문항)', en: 'Task 2 · Campus Conversation (2Q)' },
    subtitle: { ko: '캠퍼스 지도 도면 + 화자 번복 청취 훈련', en: 'Campus map schematic + self-correction listening' },
    targetMinutes: 2,
    kind: 'questions',
  },
  {
    id: 'toefl_wr_build',
    exam: 'toefl2026',
    section: 'writing',
    title: { ko: 'Task 1 · Build a Sentence (어순 배열 2문항)', en: 'Task 1 · Build a Sentence (2Q)' },
    subtitle: { ko: 'TOEFL 2026 신규 어순 퍼즐 (0ms 규칙 채점)', en: 'Sentence-ordering drills (instant deterministic scoring)' },
    targetMinutes: 2,
    kind: 'questions',
  },
  {
    id: 'toefl_wr_discussion',
    exam: 'toefl2026',
    section: 'writing',
    title: { ko: 'Task 2 · Academic Discussion (AI 루브릭 첨삭)', en: 'Task 2 · Academic Discussion (AI Review)' },
    subtitle: { ko: '10분 실전 토론 답안 작성 + 로컬 LLM 즉시 첨삭', en: '10-min academic discussion + local LLM rubric coaching' },
    targetMinutes: 10,
    kind: 'writing_editor',
  },
  {
    id: 'toefl_sp_interview',
    exam: 'toefl2026',
    section: 'speaking',
    title: { ko: 'Task 1 · Take an Interview & Listen/Repeat (TTS + AI)', en: 'Task 1 · Take an Interview (TTS + AI)' },
    subtitle: { ko: '실제 음성 면접관 질문 → 답변 → AI 평가 및 음성 꼬리질문', en: 'Audible examiner prompt → response → live LLM & TTS follow-up' },
    targetMinutes: 4,
    kind: 'speaking_studio',
  },

  // IELTS Tasks
  {
    id: 'ielts_rc_passage',
    exam: 'ielts',
    section: 'reading',
    title: { ko: 'Passage 1 · Urban Heat Mitigation (3문항)', en: 'Passage 1 · Urban Heat Mitigation (3Q)' },
    subtitle: { ko: '단면도 도표 + TFNG · 2단어 단답형 · 핵심 추론', en: 'Diagram + TFNG, 2-word short answer & inference' },
    targetMinutes: 4,
    kind: 'questions',
  },
  {
    id: 'ielts_lc_lecture',
    exam: 'ielts',
    section: 'listening',
    title: { ko: 'Part 1 & 4 · Form + Lecture (영국 음성 3문항)', en: 'Part 1 & 4 · Form + Lecture (3Q)' },
    subtitle: { ko: '영국 억양 음원 · 화자 번복 숫자 단답 + 해양 음향학 강의', en: 'British audio · self-correction number + academic lecture' },
    targetMinutes: 4,
    kind: 'questions',
  },
  {
    id: 'ielts_wr_studio',
    exam: 'ielts',
    section: 'writing',
    title: { ko: 'Task 1 (도표) & Task 2 (에세이) · AI 첨삭', en: 'Task 1 (Chart) & Task 2 (Essay) · AI Review' },
    subtitle: { ko: '공식 차트 요약 및 반론 논술 + 로컬 LLM 루브릭 첨삭', en: 'Official chart & essay studio with local LLM review' },
    targetMinutes: 20,
    kind: 'writing_editor',
  },
  {
    id: 'ielts_sp_part3',
    exam: 'ielts',
    section: 'speaking',
    title: { ko: 'Part 3 · Examiner Discussion (영국 음성 + AI)', en: 'Part 3 · Examiner Discussion (UK Voice + AI)' },
    subtitle: { ko: '영국 면접관 실제 음성 + VAD + AI 꼬리질문 음성 재생', en: 'UK examiner audio + VAD + live LLM follow-up audio' },
    targetMinutes: 4,
    kind: 'speaking_studio',
  },

  // GRE Tasks
  {
    id: 'gre_v_set',
    exam: 'gre',
    section: 'verbal',
    title: { ko: 'Verbal · TC 극성 + Short RC (2문항)', en: 'Verbal · TC Polarity & Short RC (2Q)' },
    subtitle: { ko: '역접 논리 극성 및 학술 지문 핵심 추론', en: 'Text Completion polarity & Reading Comprehension' },
    targetMinutes: 4,
    kind: 'questions',
  },
  {
    id: 'gre_q_set',
    exam: 'gre',
    section: 'quant',
    title: { ko: 'Quant · QC 반례 + Numeric Entry (2문항)', en: 'Quant · QC & Numeric Entry (2Q)' },
    subtitle: { ko: '대수 양적 비교 좌표 검증 + 연속 증감률 단답형', en: 'Quantitative comparison graph + numeric entry' },
    targetMinutes: 4,
    kind: 'questions',
  },
  {
    id: 'gre_awa_studio',
    exam: 'gre',
    section: 'awa',
    title: { ko: 'Analyze an Issue · 로컬 AI 논리 첨삭', en: 'Analyze an Issue · Local AI Review' },
    subtitle: { ko: '30분 논설 작성 + 반론·논리 구조 루브릭 평가', en: '30-min Issue essay with local LLM rubric critique' },
    targetMinutes: 30,
    kind: 'writing_editor',
  },
];

export interface PassPlan {
  id: 'free' | '5d' | '7d' | '2w' | '1m' | '3m';
  title: BilingualText;
  durationDays: number;
  priceKrw: string;
  priceUsd: string;
  badge?: BilingualText;
  description: BilingualText;
  features: BilingualText[];
}

export const PASS_PLANS: PassPlan[] = [
  {
    id: 'free',
    title: { ko: '무료 체험 (현재)', en: 'Free Trial' },
    durationDays: 0,
    priceKrw: '₩0',
    priceUsd: '$0',
    description: {
      ko: '15분 실력 진단 + 영역별 맛보기 1세트 + 주 1회 Writing 첨삭',
      en: '15-min diagnostic + 1 sample set per skill + 1 weekly Writing review',
    },
    features: [
      { ko: '15분 실력 진단 및 취약점 리포트', en: '15-min diagnostic & weakness profile' },
      { ko: '체험판 제공 (전자상거래법 제17조 준수)', en: 'Full preview trial before purchase' },
    ],
  },
  {
    id: '5d',
    title: { ko: '5일 초단기 스프린트', en: '5-Day Sprint Pass' },
    durationDays: 5,
    priceKrw: '₩19,000',
    priceUsd: '$14',
    badge: { ko: '긴급 / OSR', en: 'Urgent / OSR' },
    description: {
      ko: '시험 D-5 긴급 보완 · IELTS OSR 단일 영역 압축 교정',
      en: 'D-5 rapid cleanup · IELTS OSR single-skill sprint',
    },
    features: [
      { ko: '치명 취약 유형 Top 3 무제한 반복', en: 'Unlimited Top-3 weak-pattern drills' },
      { ko: 'Writing/Speaking 로컬 AI 첨삭 일 5회', en: '5 daily Writing/Speaking reviews' },
    ],
  },
  {
    id: '7d',
    title: { ko: '7일 과락 구제 패스', en: '7-Day Cutoff Rescue' },
    durationDays: 7,
    priceKrw: '₩27,000',
    priceUsd: '$20',
    description: {
      ko: '부족한 1–2개 영역 집중 보완 + 실전 모의고사 2세트',
      en: 'Focus on 1–2 lagging sections + 2 timed mock sets',
    },
    features: [
      { ko: '취약 영역 70% 집중 배분 + 규칙 처방', en: '70% cutoff-risk focus + rule prescriptions' },
      { ko: '실전 모의고사 2세트 + 누적 약점 분석', en: '2 timed mocks + cumulative diagnosis' },
    ],
  },
  {
    id: '2w',
    title: { ko: '2주 집중속성 패스', en: '2-Week Intensive Pass' },
    durationDays: 14,
    priceKrw: '₩42,000',
    priceUsd: '$31',
    badge: { ko: '가장 인기', en: 'Most Popular' },
    description: {
      ko: 'IELTS Writing OSR 14일 스프린트 · 전 영역 균형 실전 완성',
      en: 'IELTS Writing OSR 14-day sprint · full balanced prep',
    },
    features: [
      { ko: '전 영역 Task 무제한 + 모의고사 4세트', en: 'All section tasks + 4 timed mocks' },
      { ko: '매일 Writing·Speaking 첨삭 + AI 취약 패턴 분석', en: 'Daily coaching + AI pattern diagnosis' },
    ],
  },
  {
    id: '1m',
    title: { ko: '1달 표준완성 패스', en: '1-Month Standard Pass' },
    durationDays: 30,
    priceKrw: '₩69,000',
    priceUsd: '$50',
    description: {
      ko: '단일 시험 기초·어휘·발음부터 실전 모의까지 체계 완성',
      en: 'Structured single-exam mastery from fundamentals to mocks',
    },
    features: [
      { ko: 'FSRS 어휘 1,000개 + 발음 명료도 훈련', en: '1,000 FSRS words + pronunciation clarity lab' },
      { ko: '전 영역 무제한 연습 + 모의고사 8세트', en: 'Unlimited drills + 8 timed mock tests' },
    ],
  },
  {
    id: '3m',
    title: { ko: '3달 유학 올인원 (어학→GRE)', en: '3-Month Study-Abroad Dual' },
    durationDays: 90,
    priceKrw: '₩139,000',
    priceUsd: '$100',
    badge: { ko: '어학+GRE 승계', en: 'Dual Exam' },
    description: {
      ko: 'TOEFL/IELTS 완료 후 누적 학습 DB를 GRE까지 그대로 승계',
      en: 'Carry over vocabulary & weakness history directly from English test to GRE',
    },
    features: [
      { ko: 'TOEFL 2026 + IELTS + GRE 3개 시험 전체 해금', en: 'Full access to TOEFL 2026, IELTS, and GRE' },
      { ko: '누적 어휘·오답 패턴 DB 시험 간 자동 승계', en: 'Cross-exam learner state transfer' },
    ],
  },
];

const TOEFL_MICROGRID_PASSAGE =
  '[Paragraph 1] Urban planners increasingly deploy neighborhood solar microgrids to prevent cascading blackouts during summer heatwaves. Unlike legacy centralized power plants that transmit electricity over hundreds of kilometers of vulnerable lines, microgrids generate and store power close to hospitals, transit hubs, and residential blocks.\n\n[Paragraph 2] Critics often point to higher initial battery procurement costs. However, municipal audits in coastal cities reveal that when microgrids enter "island mode"—automatically disconnecting from a damaged regional grid—emergency facilities avoid millions of dollars in spoiled vaccines and halted clinic operations.\n\n[Paragraph 3] Consequently, engineers now view distributed microgrids not as a full replacement for national transmission networks, but as a resilience layer that absorbs peak thermal demand while decarbonizing municipal infrastructure.';

const TOEFL_VENT_LECTURE =
  'Professor: "Today in marine biology, let’s examine deep-sea hydrothermal vents discovered along mid-ocean ridges. Because sunlight never penetrates below a thousand meters, students often assume no complex ecosystem can thrive there. Actually, instead of photosynthesis, vent bacteria rely on chemosynthesis—converting hydrogen sulfide gas from volcanic fissures into organic nutrients. Notice two key adaptations in giant tube worms living around these vents: first, they have no mouth or digestive tract at all; second, their bright red plumes absorb sulfide and deliver it directly to symbiotic bacteria inside their bodies. Remember this contrast for the quiz—photosynthesis uses solar energy, whereas vent ecosystems run entirely on chemical energy from Earth’s crust."';

const IELTS_BIOACOUSTICS_LECTURE =
  'Professor: "In Part 4 today, we turn to marine bioacoustics—specifically, how commercial shipping noise interferes with baleen whale migration. Low-frequency engine rumble travels hundreds of kilometres underwater, overlapping directly with the frequency band whales use to locate breeding partners. Recent trials off the Scottish coast showed that reducing vessel speed by just 15 percent lowered underwater acoustic intensity by nearly 40 percent, while also cutting fuel consumption. Keep in mind that policymakers initially worried slower transit would disrupt port schedules, yet coordinated arrival slots offset most of the delay."';

export const EXAM_QUESTION_BANK: ExamQuestion[] = [
  // ===================== TOEFL iBT (Jan 2026) — RC Academic Passage (3Q on 1 full passage!) =====================
  {
    id: 'toefl_rc_ac_1',
    taskId: 'toefl_rc_academic',
    exam: 'toefl2026',
    section: 'reading',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 55,
    patternTag: 'toefl_rc_main_purpose',
    patternLabel: { ko: 'TOEFL RC · 학술 지문 핵심 요지 & 반론 구조', en: 'TOEFL RC · Academic Main Idea & Contrast' },
    title: 'Academic Passage: Decentralized Urban Microgrids (Q1/3)',
    passage: TOEFL_MICROGRID_PASSAGE,
    question: 'According to Paragraph 3, how do engineers currently view distributed microgrids?',
    choices: [
      { key: 'A', text: 'As a complete replacement that makes national power lines obsolete' },
      { key: 'B', text: 'As a supplementary resilience layer that handles peak demand' },
      { key: 'C', text: 'As a temporary solution useful only for non-coastal inland cities' },
      { key: 'D', text: 'As an overly expensive system that fails during heatwaves' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'not as a full replacement for national transmission networks, but as a resilience layer that absorbs peak thermal demand',
    ruleTitle: { ko: 'not A but B 대비 구문 직결 규칙', en: '"Not A, but B" Direct Contrast Rule' },
    ruleSummary: {
      ko: '학술 지문의 `not A, but B` 문장은 90% 이상 오답 선지(A)와 정답 선지(B)를 그대로 갈라놓습니다. 극단어(complete replacement)를 소거하고 B에 집중하세요.',
      en: 'In academic passages, "not A, but B" almost always maps A to a distractor and B to the key.',
    },
    explanation: {
      ko: '3문단에서 마이크로 그리드는 국가 전력망의 완전 대체(A)가 아니라 피크 수요를 흡수하는 회복탄력성 계층(B)으로 명시되어 있습니다.',
      en: 'Paragraph 3 explicitly frames microgrids as a resilience layer rather than a full replacement (B).',
    },
  },
  {
    id: 'toefl_rc_ac_2',
    taskId: 'toefl_rc_academic',
    exam: 'toefl2026',
    section: 'reading',
    subType: 'Academic — Factual Detail',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 45,
    patternTag: 'toefl_rc_detail_term',
    patternLabel: { ko: 'TOEFL RC · 학술 지문 세부 사실 (Factual Detail)', en: 'TOEFL RC · Factual Detail' },
    title: 'Academic Passage: Decentralized Urban Microgrids (Q2/4)',
    passage: TOEFL_MICROGRID_PASSAGE,
    question:
      'According to Paragraph 2, what happens when a neighborhood microgrid enters "island mode"?',
    choices: [
      { key: 'A', text: 'It shuts down nearby hospitals to conserve battery capacity.' },
      { key: 'B', text: 'It automatically detaches from a damaged regional grid to keep local facilities powered.' },
      { key: 'C', text: 'It transfers surplus solar power across national transmission corridors.' },
      { key: 'D', text: 'It switches from solar batteries back to legacy centralized power plants.' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'when microgrids enter "island mode"—automatically disconnecting from a damaged regional grid—emergency facilities avoid millions of dollars in spoiled vaccines',
    ruleTitle: { ko: '따옴표·대시(—) 정의 구문 스캔 규칙', en: 'Quoted Term & Em-Dash Definition Scan' },
    ruleSummary: {
      ko: '학술 지문에서 따옴표("...")와 대시(—) 사이에는 핵심 용어의 정확한 작동 방식이 정의됩니다. 인과 방향을 뒤집는 함정(A, D)을 소거하세요.',
      en: 'Quoted terms paired with em-dashes (—) directly define functional behavior; eliminate reversed-cause traps.',
    },
    explanation: {
      ko: '2문단에서 "island mode"는 손상된 지역 전력망에서 자동 분리되어 응급 시설 전력을 유지하는 모드(B)로 정의됩니다.',
      en: 'Paragraph 2 defines "island mode" as automatic disconnection from a damaged regional grid to protect emergency facilities (B).',
    },
  },
  {
    id: 'toefl_rc_ac_3',
    taskId: 'toefl_rc_academic',
    exam: 'toefl2026',
    section: 'reading',
    format: 'mcq',
    inMock: true,
    paceSec: 45,
    patternTag: 'toefl_rc_vocab_context',
    patternLabel: { ko: 'TOEFL RC · 문맥 어휘 (cascading / vulnerable)', en: 'TOEFL RC · Vocabulary in Context' },
    title: 'Academic Passage: Decentralized Urban Microgrids (Q3/4)',
    passage: TOEFL_MICROGRID_PASSAGE,
    question: 'In Paragraph 1, the word "vulnerable" is closest in meaning to:',
    choices: [
      { key: 'A', text: 'easily damaged' },
      { key: 'B', text: 'recently built' },
      { key: 'C', text: 'strictly regulated' },
      { key: 'D', text: 'financially profitable' },
    ],
    correctAnswer: 'A',
    evidenceSpan: 'transmit electricity over hundreds of kilometers of vulnerable lines',
    ruleTitle: { ko: '문맥 어휘 인과 단서 규칙', en: 'Vocabulary Causal-Clue Rule' },
    ruleSummary: {
      ko: '앞 문장의 `prevent cascading blackouts`(연쇄 정전 방지)와 연결하면 장거리 송전선은 "손상되기 쉬운(easily damaged)" 속성임을 문맥으로 즉시 확정할 수 있습니다.',
      en: 'Link "vulnerable lines" to "cascading blackouts" to confirm "easily damaged" (A).',
    },
    explanation: {
      ko: '정전을 유발하기 쉬운 장거리 송전선을 가리키므로 `easily damaged`(A)가 정답입니다.',
      en: 'In the context of preventing blackouts, "vulnerable" means "easily damaged" (A).',
    },
  },
  {
    id: 'toefl_rc_ac_4',
    taskId: 'toefl_rc_academic',
    exam: 'toefl2026',
    section: 'reading',
    subType: 'Inference',
    format: 'mcq',
    inMock: true,
    paceSec: 50,
    patternTag: 'toefl_rc_inference',
    patternLabel: { ko: 'TOEFL RC · 추론(Inference) & 반론 근거 연결', en: 'TOEFL RC · Logical Inference' },
    title: 'Academic Passage: Decentralized Urban Microgrids (Q4/4 · Inference)',
    passage: TOEFL_MICROGRID_PASSAGE,
    question: 'What can be inferred from Paragraph 2 about coastal cities that rely solely on a regional grid?',
    choices: [
      { key: 'A', text: 'They face greater risk of medical supply loss during regional grid failures.' },
      { key: 'B', text: 'They spend more on battery procurement than microgrid cities.' },
      { key: 'C', text: 'They are legally prohibited from auditing municipal hospitals.' },
      { key: 'D', text: 'They never experience peak summer thermal demand.' },
    ],
    correctAnswer: 'A',
    evidenceSpan: 'emergency facilities avoid millions of dollars in spoiled vaccines and halted clinic operations',
    ruleTitle: { ko: '추론(Inference) 역산 규칙 — 지나친 비약 소거', en: 'Inference Reverse-Logic Rule' },
    ruleSummary: {
      ko: '마이크로그리드가 "백신 손실과 진료 중단을 막아준다"고 했으므로, 반대로 지역망에만 의존하면 그 손실 위험이 더 크다(A)가 유일한 논리적 추론입니다.',
      en: 'If island-mode microgrids prevent spoiled vaccines, facilities without them face higher medical supply loss risk (A).',
    },
    explanation: {
      ko: '2문단의 백신 변질·진료 중단 방지 근거에서 지역망 단독 의존 시 의료 손실 위험이 높음(A)을 직접 추론할 수 있습니다.',
      en: 'Avoiding spoiled vaccines via island mode directly implies higher loss risk without it (A).',
    },
  },

  // TOEFL 2026 — Complete the Words (3 rapid short-answer items)
  {
    id: 'toefl_r_complete_1',
    taskId: 'toefl_rc_complete',
    exam: 'toefl2026',
    section: 'reading',
    format: 'short_answer',
    inDiagnostic: true,
    inMock: true,
    paceSec: 30,
    patternTag: 'toefl_complete_words',
    patternLabel: { ko: 'TOEFL 2026 · Complete the Words (어근/품사)', en: 'TOEFL 2026 · Complete the Words' },
    title: 'Complete the Words — Rapid Item 1/3',
    passage:
      'Urban planners deploy solar microgrids to miti____ power outages during summer heatwaves.',
    question: 'Type the complete word for "miti____" (verb meaning to make less severe):',
    correctAnswer: 'mitigate',
    acceptedAnswers: ['mitigate', 'gate'],
    evidenceSpan: 'deploy solar microgrids to mitigate power outages',
    ruleTitle: { ko: 'to + 동사원형 + 어근 철자 규칙', en: 'Infinitive + Stem Spelling Rule' },
    ruleSummary: {
      ko: '`to` 뒤 동사 원형 자리이므로 명사형(-gation)이 아니라 동사 원형 `mitigate`를 입력해야 합니다.',
      en: 'After infinitive "to", supply the bare verb form "mitigate", not a noun suffix.',
    },
    pronunciationTip: {
      ko: '`mitigate` (/ˈmɪt.ɪ.ɡeɪt/): 첫 음절 `MI-` 강세 + 가운데 /t/ 명료도 유지.',
      en: 'Stress the first syllable MI- in mitigate (/ˈmɪt.ɪ.ɡeɪt/).',
    },
    explanation: {
      ko: '정전을 완화하다는 뜻의 동사 원형 `mitigate`가 정답입니다.',
      en: '"mitigate" fits the infinitive slot and means to make less severe.',
    },
  },
  {
    id: 'toefl_r_complete_2',
    taskId: 'toefl_rc_complete',
    exam: 'toefl2026',
    section: 'reading',
    format: 'short_answer',
    inDiagnostic: true,
    paceSec: 30,
    patternTag: 'toefl_complete_words',
    patternLabel: { ko: 'TOEFL 2026 · Complete the Words (형용사/부사)', en: 'TOEFL 2026 · Complete the Words' },
    title: 'Complete the Words — Rapid Item 2/3',
    passage:
      'Before approving the bridge renovation, engineers must substan_____ their cost estimates with independent soil data.',
    question: 'Type the complete verb for "substan_____" (meaning to prove with evidence):',
    correctAnswer: 'substantiate',
    acceptedAnswers: ['substantiate', 'tiate'],
    evidenceSpan: 'must substantiate their cost estimates with independent soil data',
    ruleTitle: { ko: '조동사(must) + 동사 접미사(-ate) 규칙', en: 'Modal + Verb Suffix (-ate) Rule' },
    ruleSummary: {
      ko: '조동사 `must` 뒤이므로 형용사 `substantial`이 아니라 동사 `substantiate`(입증하다)로 끝맺어야 합니다.',
      en: 'After modal "must", use verb "substantiate", not adjective "substantial".',
    },
    explanation: {
      ko: '독립 토양 데이터로 추정치를 입증한다는 뜻의 동사 `substantiate`가 정답입니다.',
      en: '"substantiate" means to support a claim with evidence.',
    },
  },
  {
    id: 'toefl_r_complete_3',
    taskId: 'toefl_rc_complete',
    exam: 'toefl2026',
    section: 'reading',
    format: 'short_answer',
    paceSec: 30,
    patternTag: 'toefl_complete_words',
    patternLabel: { ko: 'TOEFL 2026 · Complete the Words (명사화)', en: 'TOEFL 2026 · Complete the Words' },
    title: 'Complete the Words — Rapid Item 3/3',
    passage:
      'Prolonged drought can exacer____ regional food shortages by reducing reservoir levels.',
    question: 'Type the complete verb for "exacer____" (meaning to make worse):',
    correctAnswer: 'exacerbate',
    acceptedAnswers: ['exacerbate', 'bate'],
    evidenceSpan: 'can exacerbate regional food shortages',
    ruleTitle: { ko: '부정 극성 동사 철자 주의 (exacerbate)', en: 'Negative-Polarity Verb Spelling' },
    ruleSummary: {
      ko: '악화시키다(`exacerbate`)는 `c-e-r-b-a-t-e` 철자 실수가 잦은 최빈출 TOEFL/GRE 어휘입니다.',
      en: 'Watch the spelling c-e-r-b-a-t-e in "exacerbate" (to worsen).',
    },
    explanation: {
      ko: '식량 부족을 악화시키다는 뜻의 `exacerbate`가 정답입니다.',
      en: '"exacerbate" means to make an existing problem worse.',
    },
  },

  // TOEFL 2026 — Read in Daily Life (2 items)
  {
    id: 'toefl_r_daily_1',
    taskId: 'toefl_rc_daily',
    exam: 'toefl2026',
    section: 'reading',
    format: 'mcq',
    inMock: true,
    paceSec: 36,
    patternTag: 'toefl_daily_life',
    patternLabel: { ko: 'TOEFL 2026 · Read in Daily Life (시간 계산)', en: 'TOEFL 2026 · Read in Daily Life' },
    visualType: 'toefl_daily_notice',
    title: 'Main Science Library — Finals Week Extended Schedule (Q1/2)',
    passage: 'See the official university library notice.',
    question: 'What must a student do to use a group study pod at 11:00 PM on Tuesday?',
    choices: [
      { key: 'A', text: 'Pick up a printed pass at the print desk before 11:00 PM' },
      { key: 'B', text: 'Reserve the pod online by 9:00 PM at the latest' },
      { key: 'C', text: 'Move to Floor 1 after the 9:00 PM closing' },
      { key: 'D', text: 'Submit a professor’s signature at the entrance' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'Must be reserved online at least 2 hours in advance',
    ruleTitle: { ko: 'TOEFL Daily Life 표 직행 스캔 규칙', en: 'Daily Life Direct Row-Scan Rule' },
    ruleSummary: {
      ko: '공지 표에서 `Group Study Pods` 행만 찾아 `2 hours in advance`를 11 PM에서 빼면 36초 내 정답(B)이 확정됩니다.',
      en: 'Scan directly to the Group Study Pods row and subtract 2 hours from 11:00 PM → 9:00 PM (B).',
    },
    explanation: {
      ko: '11 PM 이용 시 최소 2시간 전인 9 PM까지 온라인 예약(B)이 필요합니다.',
      en: 'At least 2 hours before 11:00 PM is 9:00 PM (B).',
    },
  },
  {
    id: 'toefl_r_daily_2',
    taskId: 'toefl_rc_daily',
    exam: 'toefl2026',
    section: 'reading',
    subType: 'Read in Daily Life',
    format: 'mcq',
    paceSec: 36,
    patternTag: 'toefl_daily_life',
    patternLabel: { ko: 'TOEFL 2026 · Read in Daily Life (세부 규정)', en: 'TOEFL 2026 · Read in Daily Life Policy' },
    visualType: 'toefl_daily_notice',
    title: 'Main Science Library — Finals Week Extended Schedule (Q2/2)',
    passage: 'See the official university library notice.',
    question: 'Which policy applies specifically to Study Floors 2 & 3 during Finals Week?',
    choices: [
      { key: 'A', text: 'Students must leave the floors promptly at 9:00 PM.' },
      { key: 'B', text: 'A Student ID swipe is required to remain or enter after 10:00 PM.' },
      { key: 'C', text: 'Online reservations are required 2 hours before entry.' },
      { key: 'D', text: 'Only graduate students with lab passes may use those floors.' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'Student ID swipe after 10:00 PM',
    ruleTitle: { ko: '세부 조건(Policy 열) 확인 규칙', en: 'Policy Column Verification Rule' },
    ruleSummary: {
      ko: '시간 열(Hours)과 규정 열(Policy)을 혼동하지 않도록 질문 키워드(`Floors 2 & 3`) 행의 Policy 열만 정확히 읽으세요.',
      en: 'Check the Policy column for the exact target row instead of mixing rules from other rows.',
    },
    explanation: {
      ko: 'Study Floors 2 & 3의 Policy 열에 10:00 PM 이후 학생증 태그 필수(B)가 명시되어 있습니다.',
      en: 'The Policy column states "Student ID swipe after 10:00 PM" (B).',
    },
  },

  // TOEFL 2026 — LC Academic Lecture (3 authentic MCQ items on 1 REAL audible lecture!)
  {
    id: 'toefl_lc_lec_1',
    taskId: 'toefl_lc_lecture',
    exam: 'toefl2026',
    section: 'listening',
    subType: 'Academic Lecture — Main Contrast',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 45,
    patternTag: 'toefl_lc_lecture_term',
    patternLabel: { ko: 'TOEFL LC · 학술 강의 핵심 대비 (객관식)', en: 'TOEFL LC · Lecture Key Contrast' },
    title: 'Marine Biology Lecture: Hydrothermal Vents (Q1/3)',
    passage: 'Listen to the marine biology lecture excerpt using the audio player above.',
    audioScript: TOEFL_VENT_LECTURE,
    audioUrl: '/audio/toefl_vent_lecture.mp3',
    question:
      'According to the professor, how do bacteria near deep-sea hydrothermal vents produce organic nutrients?',
    choices: [
      { key: 'A', text: 'By capturing faint sunlight filtered through mid-ocean ridges' },
      { key: 'B', text: 'By converting hydrogen sulfide gas into nutrients via chemosynthesis' },
      { key: 'C', text: 'By consuming falling plankton swept down from coastal reefs' },
      { key: 'D', text: 'By absorbing dissolved oxygen released by giant tube worms' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'instead of photosynthesis, vent bacteria rely on chemosynthesis—converting hydrogen sulfide gas from volcanic fissures into organic nutrients',
    ruleTitle: { ko: '강의 대비 신호어(instead of / whereas) 포착 규칙', en: 'Lecture Contrast Signal Rule' },
    ruleSummary: {
      ko: 'TOEFL LC는 객관식입니다. 교수가 `instead of X, rely on Y`라고 대비하면 X(광합성)를 매력 오답(A)으로, Y(화학합성)를 정답(B)으로 출제합니다.',
      en: 'In TOEFL LC, "instead of X, rely on Y" routinely maps X to a distractor and Y to the correct option.',
    },
    explanation: {
      ko: '교수는 광합성 대신 화산 틈의 황화수소 가스를 영양분으로 전환하는 화학합성(chemosynthesis, B)에 의존한다고 설명했습니다.',
      en: 'The professor contrasts photosynthesis with chemosynthesis converting hydrogen sulfide gas (B).',
    },
  },
  {
    id: 'toefl_lc_lec_2',
    taskId: 'toefl_lc_lecture',
    exam: 'toefl2026',
    section: 'listening',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 40,
    patternTag: 'toefl_lc_lecture_detail',
    patternLabel: { ko: 'TOEFL LC · 강의 열거 구조 (First / Second)', en: 'TOEFL LC · Lecture Enumeration' },
    title: 'Marine Biology Lecture: Hydrothermal Vents (Q2/3)',
    passage: 'Refer to the marine biology lecture audio above.',
    audioScript: TOEFL_VENT_LECTURE,
    audioUrl: '/audio/toefl_vent_lecture.mp3',
    question: 'What is one anatomical adaptation of giant tube worms mentioned by the professor?',
    choices: [
      { key: 'A', text: 'They possess oversized eyes to detect dim volcanic glow.' },
      { key: 'B', text: 'They completely lack a mouth and digestive tract.' },
      { key: 'C', text: 'They migrate to shallow sunlit waters during winter.' },
      { key: 'D', text: 'They filter plankton directly through calcified shells.' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'first, they have no mouth or digestive tract at all',
    ruleTitle: { ko: '강의 번호 열거(First / Second) 포착 규칙', en: 'First / Second Enumeration Rule' },
    ruleSummary: {
      ko: '`Notice two key adaptations: first..., second...`처럼 숫자를 예고하면 바로 1·2번 키워드만 짧게 적으세요.',
      en: 'When a lecturer announces "two key adaptations", immediately log bullet 1 and bullet 2.',
    },
    explanation: {
      ko: '첫 번째 적응 특성으로 입과 소화관이 전혀 없다(`no mouth or digestive tract`, B)고 설명했습니다.',
      en: 'Adaptation #1 explicitly states they have no mouth or digestive tract (B).',
    },
  },
  {
    id: 'toefl_lc_lec_3',
    taskId: 'toefl_lc_lecture',
    exam: 'toefl2026',
    section: 'listening',
    format: 'mcq',
    paceSec: 40,
    patternTag: 'toefl_lc_lecture_detail',
    patternLabel: { ko: 'TOEFL LC · 강의 기능/역할 파악', en: 'TOEFL LC · Function Question' },
    title: 'Marine Biology Lecture: Hydrothermal Vents (Q3/3)',
    passage: 'Refer to the marine biology lecture audio above.',
    audioScript: TOEFL_VENT_LECTURE,
    audioUrl: '/audio/toefl_vent_lecture.mp3',
    question: 'What is the role of the giant tube worm’s bright red plumes?',
    choices: [
      { key: 'A', text: 'To absorb sulfide and deliver it to internal symbiotic bacteria' },
      { key: 'B', text: 'To repel predatory deep-sea crabs using bright coloration' },
      { key: 'C', text: 'To capture falling sunlight from upper ocean layers' },
      { key: 'D', text: 'To anchor the worm permanently onto coral reefs' },
    ],
    correctAnswer: 'A',
    evidenceSpan: 'their bright red plumes absorb sulfide and deliver it directly to symbiotic bacteria',
    ruleTitle: { ko: '원인·기능 동사(absorb / deliver) 청취 규칙', en: 'Function Verb Tracking Rule' },
    ruleSummary: {
      ko: '생물학 강의에서 기관 명칭(`plumes`)이 나오면 바로 뒤 동사(`absorb`, `deliver`)를 묶어 기능으로 기억하세요.',
      en: 'Pair anatomical nouns ("plumes") directly with their action verbs ("absorb", "deliver").',
    },
    explanation: {
      ko: '붉은 깃털 기관은 황화물을 흡수해 체내 공생 박테리아에 전달(A)하는 역할을 합니다.',
      en: 'The plumes absorb sulfide and deliver it to symbiotic bacteria (A).',
    },
  },

  // TOEFL 2026 — LC Campus Conversation (2Q)
  {
    id: 'toefl_l_map_1',
    taskId: 'toefl_lc_campus',
    exam: 'toefl2026',
    section: 'listening',
    format: 'mcq',
    inMock: true,
    paceSec: 45,
    patternTag: 'toefl_listening_shift',
    patternLabel: { ko: 'TOEFL LC · 캠퍼스 일정 변경(번복)', en: 'TOEFL LC · Schedule Shift' },
    visualType: 'toefl_campus_map',
    title: 'Atmospheric Optics Briefing — Schedule Update (Q1/2)',
    passage: 'Listen to the advisor updating the seminar room location.',
    audioScript:
      'Advisor: "Let’s schedule the atmospheric optics briefing for Tuesday at 2 PM in Hall B. Oh—wait, actually, Professor Lin booked Hall B for freshman lab orientation until 3:30. Let’s keep the 2 PM slot, but shift it over to Science Annex Room 204 instead."',
    audioUrl: '/audio/toefl_campus_shift.mp3',
    question: 'Where and when will the atmospheric optics briefing take place?',
    choices: [
      { key: 'A', text: 'Tuesday at 2:00 PM in Hall B' },
      { key: 'B', text: 'Tuesday at 3:30 PM in Hall B' },
      { key: 'C', text: 'Tuesday at 2:00 PM in Science Annex Room 204' },
      { key: 'D', text: 'Tuesday at 3:30 PM in Science Annex Room 204' },
    ],
    correctAnswer: 'C',
    evidenceSpan: 'Let’s keep the 2 PM slot, but shift it over to Science Annex Room 204 instead.',
    ruleTitle: { ko: '유지(keep) vs 변경(shift) 분리 메모 규칙', en: 'Keep vs. Shift Note Rule' },
    ruleSummary: {
      ko: '일정 변경 대화에서는 시간과 장소 중 하나만 바뀌는 경우가 많습니다. 시간(2 PM 유지)과 장소(Room 204 변경)를 분리해 적으세요.',
      en: 'Separate Time (kept: 2 PM) from Place (shifted: Room 204) during campus scheduling dialogs.',
    },
    explanation: {
      ko: '시간은 2 PM 그대로 두고 장소만 Science Annex Room 204로 이동(C)합니다.',
      en: 'Time stays 2:00 PM while location moves to Science Annex Room 204 (C).',
    },
  },
  {
    id: 'toefl_l_map_2',
    taskId: 'toefl_lc_campus',
    exam: 'toefl2026',
    section: 'listening',
    subType: 'Campus Conversation — Reason',
    format: 'mcq',
    paceSec: 40,
    patternTag: 'toefl_listening_shift',
    patternLabel: { ko: 'TOEFL LC · 캠퍼스 대화 변경 사유 (객관식)', en: 'TOEFL LC · Conflict Reason' },
    visualType: 'toefl_campus_map',
    title: 'Atmospheric Optics Briefing — Schedule Update (Q2/2)',
    passage: 'Listen to the advisor explaining why Hall B is unavailable.',
    audioScript:
      'Advisor: "Let’s schedule the atmospheric optics briefing for Tuesday at 2 PM in Hall B. Oh—wait, actually, Professor Lin booked Hall B for freshman lab orientation until 3:30. Let’s keep the 2 PM slot, but shift it over to Science Annex Room 204 instead."',
    audioUrl: '/audio/toefl_campus_shift.mp3',
    question: 'Why must the atmospheric optics briefing be moved out of Hall B?',
    choices: [
      { key: 'A', text: 'Hall B is being repainted on Tuesday afternoon.' },
      { key: 'B', text: 'Professor Lin reserved Hall B for freshman lab orientation until 3:30.' },
      { key: 'C', text: 'Science Annex Room 204 has better projector equipment for optics.' },
      { key: 'D', text: 'The briefing time was moved back to 3:30 PM.' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'Professor Lin booked Hall B for freshman lab orientation until 3:30.',
    ruleTitle: { ko: '번복 사유(Wait, actually...) 청취 규칙', en: 'Self-Correction Reason Rule' },
    ruleSummary: {
      ko: '화자가 `Oh—wait, actually...`로 말을 끊으면 바로 뒤에 변경 사유(누가 무엇 때문에 예약했는지)가 나옵니다.',
      en: 'Immediately after "wait, actually", track the exact reason causing the room conflict.',
    },
    explanation: {
      ko: 'Professor Lin이 오후 3시 30분까지 신입생 실험 오리엔테이션으로 Hall B를 예약했기 때문(B)입니다.',
      en: 'Professor Lin booked Hall B for freshman lab orientation until 3:30 (B).',
    },
  },

  // TOEFL 2026 — Build a Sentence (2 items)
  {
    id: 'toefl_w_build_1',
    taskId: 'toefl_wr_build',
    exam: 'toefl2026',
    section: 'writing',
    format: 'build_sentence',
    inDiagnostic: true,
    inMock: true,
    paceSec: 40,
    patternTag: 'toefl_build_sentence',
    patternLabel: { ko: 'TOEFL 2026 WR · Build a Sentence (도입 분사구문)', en: 'TOEFL 2026 · Build a Sentence' },
    title: 'Build a Sentence (Q1/2)',
    passage: 'Arrange the phrase tiles to form a grammatical sentence.',
    question: 'Build a complete grammatical sentence:',
    tokens: ['can', 'By investing', 'governments', 'in solar grids,', 'mitigate emissions.'],
    correctAnswer: 'By investing in solar grids, governments can mitigate emissions.',
    evidenceSpan: 'By investing in solar grids, governments can mitigate emissions.',
    ruleTitle: { ko: 'By -ing 도입구 + S + 조동사 + V 어순', en: 'By -ing Framing + Main Clause Order' },
    ruleSummary: {
      ko: '쉼표가 붙은 `By investing in solar grids,`를 앞에 두고 바로 `governments can mitigate emissions.`를 연결합니다.',
      en: 'Start with the comma-ended framing clause, followed by Subject + Modal + Verb.',
    },
    explanation: {
      ko: '정답 어순: "By investing in solar grids, governments can mitigate emissions."',
      en: 'Correct order: "By investing in solar grids, governments can mitigate emissions."',
    },
  },
  {
    id: 'toefl_w_build_2',
    taskId: 'toefl_wr_build',
    exam: 'toefl2026',
    section: 'writing',
    format: 'build_sentence',
    paceSec: 40,
    patternTag: 'toefl_build_sentence',
    patternLabel: { ko: 'TOEFL 2026 WR · Build a Sentence (양보절 Although)', en: 'TOEFL 2026 · Build a Sentence (Concession)' },
    title: 'Build a Sentence (Q2/2)',
    passage: 'Arrange the phrase tiles to form a concession sentence.',
    question: 'Build a complete grammatical sentence:',
    tokens: ['long-term savings', 'Although upfront', 'are high,', 'costs', 'outweigh them.'],
    correctAnswer: 'Although upfront costs are high, long-term savings outweigh them.',
    evidenceSpan: 'Although upfront costs are high, long-term savings outweigh them.',
    ruleTitle: { ko: 'Although 종속절 + 주절(S + V + O) 어순', en: 'Although Clause + Main Clause Order' },
    ruleSummary: {
      ko: '`Although`로 시작하는 종속절이 쉼표(`are high,`)에서 닫히고, 주절 `long-term savings outweigh them.`이 이어집니다.',
      en: 'Close the Although clause at the comma ("are high,"), then attach Subject + Verb + Object.',
    },
    explanation: {
      ko: '정답 어순: "Although upfront costs are high, long-term savings outweigh them."',
      en: 'Correct order: "Although upfront costs are high, long-term savings outweigh them."',
    },
  },

  // ===================== IELTS — RC Passage (3Q) & LC (3Q) =====================
  {
    id: 'ielts_r_tfng_1',
    taskId: 'ielts_rc_passage',
    exam: 'ielts',
    section: 'reading',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 75,
    patternTag: 'ielts_tfng',
    patternLabel: { ko: 'IELTS RC · False vs Not Given 구분', en: 'IELTS RC · False vs Not Given' },
    visualType: 'ielts_green_roof',
    title: 'Passage 1: Urban Heat Mitigation (Q1/3 · TFNG)',
    passage:
      '[A] Municipal climate studies show that vegetated roofs can lower rooftop surface temperatures by up to 15°C during peak summer afternoons. By combining shaded foliage with moisture retention in lightweight mineral substrates, cities reduce the urban heat-island effect across dense commercial districts.\n\n[B] While building owners often hesitate due to structural reinforcement expenses, longitudinal measurements indicate that green roofs extend membrane lifespans by shielding waterproofing layers from ultraviolet degradation.',
    question:
      'Statement: Green roofs cost less to install than conventional reflective white roofs over a five-year period.',
    choices: [
      { key: 'TRUE', text: 'TRUE — agrees with the information' },
      { key: 'FALSE', text: 'FALSE — directly contradicts the information' },
      { key: 'NOT GIVEN', text: 'NOT GIVEN — no comparison information given' },
    ],
    correctAnswer: 'NOT GIVEN',
    evidenceSpan: 'While building owners often hesitate due to structural reinforcement expenses...',
    ruleTitle: { ko: 'TFNG 3단계 판별 규칙', en: 'TFNG 3-Step Verification Rule' },
    ruleSummary: {
      ko: '비교 대상(reflective white roofs) 자체가 지문에 없으면 FALSE로 추론하지 말고 즉시 NOT GIVEN으로 확정하세요.',
      en: 'When the comparison baseline is absent from the text, choose NOT GIVEN—never infer FALSE.',
    },
    explanation: {
      ko: '반사형 흰색 지붕과의 5년 비용 비교가 지문에 전혀 없으므로 NOT GIVEN입니다.',
      en: 'No comparison with white roofs over five years appears → NOT GIVEN.',
    },
  },
  {
    id: 'ielts_r_short_1',
    taskId: 'ielts_rc_passage',
    exam: 'ielts',
    section: 'reading',
    format: 'short_answer',
    inDiagnostic: true,
    inMock: true,
    paceSec: 50,
    patternTag: 'ielts_word_limit',
    patternLabel: { ko: 'IELTS RC · 단답형(NO MORE THAN TWO WORDS)', en: 'IELTS RC · Short-Answer Word Limit' },
    visualType: 'ielts_green_roof',
    title: 'Passage 1: Urban Heat Mitigation (Q2/3 · Short Answer)',
    passage:
      '[B] While building owners often hesitate due to structural reinforcement expenses, longitudinal measurements indicate that green roofs extend membrane lifespans by shielding waterproofing layers from ultraviolet degradation.',
    question:
      'NO MORE THAN TWO WORDS: What type of degradation do green roofs shield waterproofing layers from?',
    correctAnswer: 'ultraviolet degradation',
    acceptedAnswers: ['ultraviolet degradation', 'ultraviolet'],
    evidenceSpan: 'shielding waterproofing layers from ultraviolet degradation.',
    ruleTitle: { ko: 'IELTS 단답형 단어 수 엄수 규칙', en: 'Strict Word-Count Rule' },
    ruleSummary: {
      ko: '지정 단어 수(2단어)를 초과하면 오답 처리됩니다. 본문 원형 철자 그대로 `ultraviolet degradation`을 입력하세요.',
      en: 'Never exceed the word cap; copy exact spelling directly from the text.',
    },
    explanation: {
      ko: '본문 표현 그대로 `ultraviolet degradation`(2단어)이 정답입니다.',
      en: 'Exact 2-word answer: "ultraviolet degradation".',
    },
  },
  {
    id: 'ielts_r_num_1',
    taskId: 'ielts_rc_passage',
    exam: 'ielts',
    section: 'reading',
    format: 'short_answer',
    paceSec: 40,
    patternTag: 'ielts_word_limit',
    patternLabel: { ko: 'IELTS RC · 수치 스캔 단답', en: 'IELTS RC · Numeric Detail Scan' },
    visualType: 'ielts_green_roof',
    title: 'Passage 1: Urban Heat Mitigation (Q3/3 · Numeric Scan)',
    passage:
      '[A] Municipal climate studies show that vegetated roofs can lower rooftop surface temperatures by up to 15°C during peak summer afternoons.',
    question: 'WRITE ONE NUMBER ONLY: By up to how many degrees Celsius can vegetated roofs lower surface temperatures?',
    correctAnswer: '15',
    acceptedAnswers: ['15', '15°c', '15c'],
    evidenceSpan: 'lower rooftop surface temperatures by up to 15°C',
    ruleTitle: { ko: '수치 지시문(ONE NUMBER ONLY) 규칙', en: 'ONE NUMBER ONLY Format Rule' },
    ruleSummary: {
      ko: '단위가 이미 질문에 적혀 있으면 숫자(`15`)만 간결하게 입력해야 채점 오류를 막습니다.',
      en: 'When the unit is already in the prompt, enter only the number ("15").',
    },
    explanation: {
      ko: '최대 `15`도까지 표면 온도를 낮출 수 있습니다.',
      en: 'The passage states "by up to 15°C" → 15.',
    },
  },
  {
    id: 'ielts_l_short_1',
    taskId: 'ielts_lc_lecture',
    exam: 'ielts',
    section: 'listening',
    format: 'short_answer',
    inDiagnostic: true,
    inMock: true,
    paceSec: 45,
    patternTag: 'ielts_listening_correction',
    patternLabel: { ko: 'IELTS LC · Part 1 화자 정정(숫자)', en: 'IELTS LC · Part 1 Self-Correction' },
    title: 'IELTS Part 1 — Room Booking Form (Q1/3)',
    passage: 'Listen to the British receptionist updating the induction room number.',
    audioScript:
      'Receptionist: "Right, I have booked your study induction for Thursday in Room 108—oh, sorry, my mistake, 108 is being painted this week. We have moved it to Room 214 on the second floor instead."',
    audioUrl: '/audio/ielts_room_booking.mp3',
    question: 'WRITE ONE NUMBER ONLY: New Induction Room Number: ______',
    correctAnswer: '214',
    acceptedAnswers: ['214', 'room 214'],
    evidenceSpan: 'oh, sorry, my mistake... moved it to Room 214',
    ruleTitle: { ko: 'IELTS Part 1 번복 신호어 규칙', en: 'Part 1 Self-Correction Signal Rule' },
    ruleSummary: {
      ko: '첫 숫자(108) 직후 `oh, sorry / instead`가 나오면 앞 숫자를 지우고 최종 숫자(214)로 확정하세요.',
      en: 'Cross out the first number when you hear "sorry / instead" and keep the final number (214).',
    },
    pronunciationTip: {
      ko: '영국식 발음에서 `two-one-four`의 또렷한 자음과 `sorry, my mistake` 억양 전환을 익히세요.',
      en: 'Notice the crisp British digit cluster "two-one-four" after "my mistake".',
    },
    explanation: {
      ko: '108호는 도색 중이라 최종 호수는 `214`입니다.',
      en: 'Room 108 is being painted; final room is 214.',
    },
  },
  {
    id: 'ielts_l_lec_2',
    taskId: 'ielts_lc_lecture',
    exam: 'ielts',
    section: 'listening',
    format: 'short_answer',
    inDiagnostic: true,
    inMock: true,
    paceSec: 45,
    patternTag: 'ielts_listening_lecture',
    patternLabel: { ko: 'IELTS LC · Part 4 학술 강의 수치 단답', en: 'IELTS LC · Part 4 Lecture Numeric Note' },
    title: 'IELTS Part 4 Lecture — Marine Bioacoustics (Q2/3)',
    passage: 'Listen to the Part 4 lecture excerpt on shipping noise and baleen whales.',
    audioScript: IELTS_BIOACOUSTICS_LECTURE,
    audioUrl: '/audio/ielts_bioacoustics_lecture.mp3',
    question:
      'WRITE ONE NUMBER ONLY: Reducing vessel speed by 15% lowered underwater acoustic intensity by nearly ____ percent.',
    correctAnswer: '40',
    acceptedAnswers: ['40', '40%'],
    evidenceSpan: 'reducing vessel speed by just 15 percent lowered underwater acoustic intensity by nearly 40 percent',
    ruleTitle: { ko: 'Part 4 인과 수치 쌍(15% → 40%) 노트 규칙', en: 'Part 4 Cause-Effect Number Pairing' },
    ruleSummary: {
      ko: 'Part 4 강의는 원인 수치(속도 15% 감소)와 결과 수치(소음 40% 감소)를 나란히 불러주므로 질문의 빈칸이 원인인지 결과인지 먼저 밑줄 치세요.',
      en: 'Distinguish cause figures (15% slower) from effect figures (40% quieter) while taking notes.',
    },
    explanation: {
      ko: '속도 15% 감속으로 수중 소음 강도가 거의 `40`% 감소했습니다.',
      en: 'Underwater acoustic intensity fell by nearly 40 percent.',
    },
  },
  {
    id: 'ielts_l_lec_3',
    taskId: 'ielts_lc_lecture',
    exam: 'ielts',
    section: 'listening',
    format: 'mcq',
    paceSec: 40,
    patternTag: 'ielts_listening_lecture',
    patternLabel: { ko: 'IELTS LC · Part 4 정책 우려 및 해결책', en: 'IELTS LC · Part 4 Policy Resolution' },
    title: 'IELTS Part 4 Lecture — Marine Bioacoustics (Q3/3)',
    passage: 'Refer to the marine bioacoustics lecture above.',
    audioScript: IELTS_BIOACOUSTICS_LECTURE,
    audioUrl: '/audio/ielts_bioacoustics_lecture.mp3',
    question: 'How were initial concerns about port schedule delays addressed?',
    choices: [
      { key: 'A', text: 'By exempting large container ships from speed limits' },
      { key: 'B', text: 'By using coordinated arrival slots at ports' },
      { key: 'C', text: 'By constructing new deep-water ports further south' },
      { key: 'D', text: 'By banning nocturnal shipping along the Scottish coast' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'yet coordinated arrival slots offset most of the delay',
    ruleTitle: { ko: '역접 전환어(yet / however) 해결책 포착', en: 'Contrast Signal (yet) Resolution Rule' },
    ruleSummary: {
      ko: 'Part 4 후반부의 `initially worried..., yet...` 구조에서 `yet` 뒤가 실제 해결책 정답(B)입니다.',
      en: 'In "initially worried..., yet...", the solution directly follows "yet" (B).',
    },
    explanation: {
      ko: '항구 도착 시간 조율(`coordinated arrival slots`, B)이 지연 대부분을 상쇄했다고 언급했습니다.',
      en: 'Coordinated arrival slots offset most of the delay (B).',
    },
  },

  // ===================== GRE General =====================
  {
    id: 'gre_v_tc_1',
    taskId: 'gre_v_set',
    exam: 'gre',
    section: 'verbal',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 60,
    patternTag: 'gre_tc_polarity',
    patternLabel: { ko: 'GRE Verbal · Text Completion 역접 극성 (+/-)', en: 'GRE Verbal · TC Polarity' },
    title: 'GRE Text Completion (Q1/2)',
    passage:
      'Although the committee’s preliminary report was praised for its incisive methodology, its policy recommendations remained frustratingly _______, leaving municipal agencies uncertain about how to act.',
    question: 'Select one entry for the blank:',
    choices: [
      { key: 'A', text: 'equivocal' },
      { key: 'B', text: 'lucid' },
      { key: 'C', text: 'exhaustive' },
      { key: 'D', text: 'unanimous' },
      { key: 'E', text: 'trenchant' },
    ],
    correctAnswer: 'A',
    evidenceSpan: 'Although... praised for its incisive methodology, ... leaving municipal agencies uncertain',
    ruleTitle: { ko: 'GRE TC 선지 보기 전 극성(+/-) 예측 규칙', en: 'GRE TC Pre-Choice Polarity Rule' },
    ruleSummary: {
      ko: '`Although` + `uncertain` 단서로 "모호한(-)"을 먼저 예측한 뒤 `equivocal`을 고르세요.',
      en: 'Predict "vague/ambiguous (-)" from "Although" + "uncertain" before checking choices.',
    },
    explanation: {
      ko: '행동 방향을 불확실하게 만든다는 단서에 부합하는 `equivocal`(A)이 정답입니다.',
      en: '"Uncertain about how to act" maps directly to "equivocal" (A).',
    },
  },
  {
    id: 'gre_v_rc_2',
    taskId: 'gre_v_set',
    exam: 'gre',
    section: 'verbal',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 60,
    patternTag: 'gre_rc_inference',
    patternLabel: { ko: 'GRE Verbal · Short RC 논리 추론', en: 'GRE Verbal · Short RC Inference' },
    title: 'GRE Reading Comprehension (Q2/2)',
    passage:
      'Historians once attributed the rapid decline of medieval guild monopolies solely to state deregulation. Recent archival tax ledgers, however, show that artisan guilds were already losing market share to rural household workshops decades before royal edicts formally dissolved guild privileges.',
    question: 'Which statement is most strongly supported by the archival tax ledgers?',
    choices: [
      { key: 'A', text: 'Royal edicts were the sole cause of rural workshop growth.' },
      { key: 'B', text: 'Guild market erosion began prior to formal state deregulation.' },
      { key: 'C', text: 'Medieval tax ledgers deliberately overstated guild revenues.' },
      { key: 'D', text: 'Urban artisans eventually merged with rural workshops.' },
    ],
    correctAnswer: 'B',
    evidenceSpan: 'already losing market share to rural household workshops decades before royal edicts',
    ruleTitle: { ko: 'GRE RC 시간 순서(decades before) 추론 규칙', en: 'Chronological Priority Inference Rule' },
    ruleSummary: {
      ko: 'GRE RC는 극단어(`sole`, `deliberately`)를 소거하고 지문의 시간 선후(`decades before`)를 재진술한 선지(B)를 고르는 것이 핵심입니다.',
      en: 'Eliminate extreme modifiers ("sole") and pick the exact chronological paraphrase (B).',
    },
    explanation: {
      ko: '왕실 칙령 수십 년 전부터 이미 점유율이 하락하고 있었으므로 B가 정확히 뒷받침됩니다.',
      en: 'Market share declined decades before royal edicts → B.',
    },
  },
  {
    id: 'gre_q_qc_1',
    taskId: 'gre_q_set',
    exam: 'gre',
    section: 'quant',
    format: 'mcq',
    inDiagnostic: true,
    inMock: true,
    paceSec: 90,
    patternTag: 'gre_qc_fraction',
    patternLabel: { ko: 'GRE Quant · QC 분수(0 < x < 1) 반례 누락', en: 'GRE Quant · QC Fraction Counterexample' },
    visualType: 'gre_qc_graph',
    title: 'GRE Quantitative Comparison (Q1/2)',
    passage: 'x > 0 (Note: x is NOT restricted to integers.)\nQuantity A: x²\nQuantity B: x',
    question: 'Compare Quantity A and Quantity B.',
    choices: [
      { key: 'A', text: 'Quantity A is greater' },
      { key: 'B', text: 'Quantity B is greater' },
      { key: 'C', text: 'The two quantities are equal' },
      { key: 'D', text: 'The relationship cannot be determined from the information given' },
    ],
    correctAnswer: 'D',
    evidenceSpan: 'At x = 2, A(4) > B(2); at x = 0.5, A(0.25) < B(0.5).',
    ruleTitle: { ko: 'GRE QC FROZEN 반례 점검 규칙', en: 'GRE QC FROZEN Counterexample Rule' },
    ruleSummary: {
      ko: '`integer` 조건이 없으면 반드시 x=0.5(분수)와 x=2를 대입해 대소 역전 여부를 확인하세요.',
      en: 'Without an integer constraint, test x=0.5 and x=2 immediately.',
    },
    explanation: {
      ko: 'x=2이면 A > B, x=0.5이면 B > A로 대소가 바뀌므로 정답은 D입니다.',
      en: 'Inequality flips between x=2 and x=0.5 → D.',
    },
  },
  {
    id: 'gre_q_short_1',
    taskId: 'gre_q_set',
    exam: 'gre',
    section: 'quant',
    format: 'short_answer',
    inDiagnostic: true,
    inMock: true,
    paceSec: 75,
    patternTag: 'gre_numeric_percent',
    patternLabel: { ko: 'GRE Quant · Numeric Entry 연속 증감률 함정', en: 'GRE Quant · Successive % Trap' },
    title: 'GRE Numeric Entry (Q2/2)',
    passage:
      'A municipal transit fare was increased by 20% in January and then decreased by 20% in July. By what percent is the July fare LOWER than the original fare?',
    question: 'Enter a single number (without %): ______ %',
    correctAnswer: '4',
    acceptedAnswers: ['4', '4%', '4.0'],
    evidenceSpan: '100 × 1.20 = 120; 120 × 0.80 = 96 → 4% lower.',
    ruleTitle: { ko: '연속 증감률 100 대입 규칙', en: 'Successive % Base-100 Rule' },
    ruleSummary: {
      ko: '+20% 후 -20%는 0%가 아니라 100 → 120 → 96으로 항상 4% 감소합니다.',
      en: 'Plug in 100 → 120 → 96 to verify the 4% net decrease.',
    },
    explanation: {
      ko: '원래 요금 100 기준 96이 되어 원래보다 `4`% 낮습니다.',
      en: '96 is 4% lower than 100 → 4.',
    },
  },
];

export function getTasksForExam(exam: ExamTrack): ExamTaskMeta[] {
  return EXAM_TASKS.filter((t) => t.exam === exam);
}

export function getQuestionsForExam(exam: ExamTrack): ExamQuestion[] {
  return EXAM_QUESTION_BANK.filter((q) => q.exam === exam);
}

export function getQuestionsForTask(taskId: string): ExamQuestion[] {
  return EXAM_QUESTION_BANK.filter((q) => q.taskId === taskId);
}

export function getDiagnosticQuestionsForExam(exam: ExamTrack): ExamQuestion[] {
  return EXAM_QUESTION_BANK.filter((q) => q.exam === exam && q.inDiagnostic);
}

export function isShortAnswerMatch(input: string, q: ExamQuestion): boolean {
  const norm = input.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!norm) return false;
  const accepted = (q.acceptedAnswers ?? [q.correctAnswer]).map((a) =>
    a.trim().toLowerCase()
  );
  return accepted.includes(norm);
}
