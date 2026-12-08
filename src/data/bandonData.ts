import type {
  BilingualText,
  DrillItem,
  ExamTrack,
  GatewayConfig,
  HermesMemoryState,
  PersonalizationPolicy,
  RoadmapId,
} from '../types/bandon';
import { RICH_FSRS_VOCAB_DECK } from './vocabBank';

export const ROADMAP_META: Record<
  RoadmapId,
  {
    badge: string;
    title: BilingualText;
    dailyTime: BilingualText;
    strategy: BilingualText;
    defaultWeakness: number;
    defaultBuildup: number;
  }
> = {
  '5d': {
    badge: '⚡ D-5',
    title: { ko: '5일 초단기 (긴급 / IELTS OSR)', en: '5-Day Sprint (Urgent / OSR)' },
    dailyTime: { ko: '하루 3–4시간', en: '3–4 hrs/day' },
    strategy: {
      ko: '새 단어장 생략 → 개인화 템플릿 + 만능 예시 4개 + 치명 취약 Top 3 집중 → Day 5 1페이지 노트',
      en: 'Skip new word lists → personal templates + 4 examples + top-3 weak patterns → Day 5 1-page sheet',
    },
    defaultWeakness: 85,
    defaultBuildup: 20,
  },
  '7d': {
    badge: '🔥 D-7',
    title: { ko: '7일 단기압축 (과락 예방)', en: '7-Day Targeted (Cutoff Rescue)' },
    dailyTime: { ko: '하루 2.5–3시간', en: '2.5–3 hrs/day' },
    strategy: {
      ko: '필수 어휘 150개 + 취약 영역 70% 배분 + 취약 패턴 5개 집중 극복 + Day 6 실전 모의',
      en: '150 core words + 70% cutoff-risk focus + master 5 weak patterns + Day 6 timed simulation',
    },
    defaultWeakness: 80,
    defaultBuildup: 25,
  },
  '2w': {
    badge: '🚀 D-14',
    title: { ko: '2주 집중속성 (균형 완성)', en: '2-Week Intensive (Balanced)' },
    dailyTime: { ko: '하루 2–2.5시간', en: '2–2.5 hrs/day' },
    strategy: {
      ko: '필수 어휘 500개 + 핵심 문법 10종 + 문장 업그레이드 + 루브릭 첨삭 10회 + 풀모의 3–4회',
      en: '500 core words + top-10 grammar + sentence upgrades + 10 rubric reviews + 3–4 timed mocks',
    },
    defaultWeakness: 70,
    defaultBuildup: 30,
  },
  '1m': {
    badge: '📈 D-30',
    title: { ko: '1달 표준완성 (단계 도약)', en: '1-Month Standard (Step-Up)' },
    dailyTime: { ko: '하루 1.5–2시간', en: '1.5–2 hrs/day' },
    strategy: {
      ko: '필수 어휘 1,000개 + 발음 쉐도잉 + 매일 문장 만들기 (1주 기본 → 2–3주 집중 → 4주 모의)',
      en: '1,000 core words + prosody shadowing + daily sentence building (Wk 1 base → Wk 2–3 focus → Wk 4 mocks)',
    },
    defaultWeakness: 65,
    defaultBuildup: 40,
  },
  '3m': {
    badge: '🏛️ D-90',
    title: { ko: '3달 완성 · 병행 (어학→GRE 승계)', en: '3-Month Mastery / Dual (→ GRE)' },
    dailyTime: { ko: '하루 1.5–2시간', en: '1.5–2 hrs/day' },
    strategy: {
      ko: '어학(1달) 어휘·문법·예시 자산 구축 후 Hermes 학습자 상태 DB를 GRE(2달)로 자동 승계',
      en: 'Build vocab/grammar/example assets in Exam 1, then carry Hermes Learner State DB into GRE',
    },
    defaultWeakness: 55,
    defaultBuildup: 45,
  },
};

export const EXAM_META: Record<
  ExamTrack,
  { name: string; formatSummary: BilingualText; scale: string }
> = {
  toefl2026: {
    name: 'TOEFL iBT (Jan 2026)',
    formatSummary: {
      ko: '약 90분 실시험 · Reading(30m 적응형) · Listening(29m 적응형) · Writing(23m) · Speaking(8m)',
      en: '~90m active · Adaptive R(30m) & L(29m) · Linear W(23m) · Streamlined S(8m)',
    },
    scale: 'Band 1–6 (0.5) · 0–120 equiv.',
  },
  ielts: {
    name: 'IELTS Academic / General',
    formatSummary: {
      ko: '약 2시간 45분 · L(30m) · R(60m) · W(60m Task 1·2) · S(11–14m) · One Skill Retake 지원',
      en: '~2h 45m · L(30m) · R(60m) · W(60m Task 1&2) · S(11–14m) · One Skill Retake ready',
    },
    scale: 'Band 0–9 (0.5)',
  },
  gre: {
    name: 'GRE General (Shortened)',
    formatSummary: {
      ko: '1시간 58분 무휴식 · AWA Issue(30m) · Verbal(12+15 적응형) · Quant(12+15 적응형)',
      en: '1h 58m no breaks · AWA Issue(30m) · Adaptive Verbal(12+15) · Adaptive Quant(12+15)',
    },
    scale: 'V 130–170 · Q 130–170 · AWA 0–6',
  },
};

export const DEFAULT_POLICY: PersonalizationPolicy = {
  exam: 'ielts',
  roadmap: '2w',
  targetScore: 'Band 7.0 (min 6.5)',
  currentScore: 'Band 6.0',
  weaknessRatio: 70,
  buildupRatio: 30,
  skillSplit: {
    reading: 25,
    listening: 20,
    writing: 35,
    speaking: 20,
    quant: 0,
  },
  masteryStreakTarget: 3,
  timerMode: 'strict',
  autoHintAfterMisses: 2,
  feedbackDepth: 'top2',
  wordUpgradeEnabled: true,
  speakingTiming: 'summary',
  playbackSpeed: 1.0,
  autonomyMode: 'copilot',
};

export const DEFAULT_GATEWAY_CONFIG: GatewayConfig = {
  piiMaskingEnabled: true,
  promptInjectionShield: true,
  zeroDataRetention: true,
  licenseWhitelistStrict: true,
  simulatePrimaryFailover: false,
  dailyTokenBudget: 50000,
  tokensUsedToday: 1840,
};

export const INITIAL_HERMES_MEMORY: HermesMemoryState = {
  learnerName: 'Minjun (Grad Applicant)',
  learnerGoal: {
    ko: '해외 석사 원서 마감 D-14 · IELTS 7.0 달성 후 GRE 승계 목표',
    en: 'MS Application Deadline D-14 · Target IELTS 7.0 then carry over to GRE',
  },
  weaknesses: [
    {
      id: 'w_tfng',
      exam: 'ielts',
      skill: 'reading',
      label: { ko: 'IELTS Reading: False vs Not Given 함정', en: 'IELTS Reading: False vs Not Given Traps' },
      errorRate: 44,
      avgLatencySec: 96,
      streak: 2,
      mastered: false,
      topCause: 'Trap',
    },
    {
      id: 'w_counterarg',
      exam: 'ielts',
      skill: 'writing',
      label: { ko: 'Writing Task 2: 반론(Counterargument) 누락', en: 'Writing Task 2: Missing Counterargument' },
      errorRate: 52,
      avgLatencySec: 112,
      streak: 1,
      mastered: false,
      topCause: 'Syntax',
    },
    {
      id: 'w_listening_selfcorr',
      exam: 'toefl2026',
      skill: 'listening',
      label: { ko: 'Listening: 화자 번복 함정 (Actually / However)', en: 'Listening: Speaker Self-Correction Traps' },
      errorRate: 36,
      avgLatencySec: 42,
      streak: 1,
      mastered: false,
      topCause: 'Trap',
    },
    {
      id: 'w_gre_qc_fraction',
      exam: 'gre',
      skill: 'quant',
      label: { ko: 'GRE Quant: QC 0 < x < 1 분수 반례 누락', en: 'GRE Quant: QC 0 < x < 1 Fraction Counterexample' },
      errorRate: 48,
      avgLatencySec: 108,
      streak: 2,
      mastered: false,
      topCause: 'Missed QC Counterexample',
    },
  ],
  distilledSkills: [
    {
      id: 'skill_seed_1',
      name: {
        ko: 'TFNG 본문 대조 앵커링',
        en: 'TFNG Evidence-Span Anchoring',
      },
      triggerPattern: {
        ko: 'False와 Not Given 사이에서 60초 이상 망설일 때',
        en: 'Hesitating >60s between False and Not Given',
      },
      distilledRule: {
        ko: '본문에 정면 모순되는 동사/수치가 있으면 FALSE, 비교 기준 자체가 없으면 NOT GIVEN으로 확정',
        en: 'Direct textual contradiction = FALSE; absent comparison baseline = NOT GIVEN',
      },
      uses: 6,
      autoLearned: true,
      createdAt: '09:15:20',
    },
    {
      id: 'skill_seed_2',
      name: {
        ko: 'GRE QC FROZEN 반례 루틴',
        en: 'GRE QC FROZEN Counterexample Routine',
      },
      triggerPattern: {
        ko: 'integer / positive 조건이 빠진 대수 비교 문항',
        en: 'Algebraic QC missing integer/positive constraints',
      },
      distilledRule: {
        ko: 'x=2 대입 직후 x=0.5(분수)와 x=0(영)을 즉시 대입해 부등호 역전 여부 확인',
        en: 'Immediately test x=0.5 (fraction) and x=0 right after testing x=2 to detect sign flip',
      },
      uses: 4,
      autoLearned: true,
      createdAt: '11:42:08',
    },
  ],
  templates: [
    {
      id: 'tpl_ielts_t2',
      exam: 'ielts',
      taskLabel: { ko: 'IELTS Task 2 반론 + 주장 슬롯', en: 'IELTS Task 2 Counterargument + Claim Slot' },
      skeleton:
        '[CONCESSION_SLOT], critics contend that [OPPOSING_VIEW]. However, [PERSONAL_EVIDENCE_SLOT], demonstrating that [CORE_CLAIM].',
      slots: [
        {
          key: 'CONCESSION_SLOT',
          userPhrase: 'Admittedly, upfront costs are high',
          aiNaturalized: 'Admittedly, initial implementation expenses can strain municipal budgets',
        },
        {
          key: 'PERSONAL_EVIDENCE_SLOT',
          userPhrase: 'my university lab reduced energy use by 20%',
          aiNaturalized: 'pilot data from public campus retrofits showed a 20% drop in peak consumption',
        },
      ],
      memorizedRisk: 0.11,
    },
    {
      id: 'tpl_toefl_disc',
      exam: 'toefl2026',
      taskLabel: { ko: 'TOEFL 2026 Academic Discussion 슬롯', en: 'TOEFL 2026 Academic Discussion Slot' },
      skeleton:
        'Building on [PEER_NAME]’s point about [TOPIC], I believe [POSITION] primarily because [REASON_SLOT].',
      slots: [
        {
          key: 'REASON_SLOT',
          userPhrase: 'remote study saves commute time',
          aiNaturalized: 'asynchronous modules eliminate commuting fatigue and allow deeper revision',
        },
      ],
      memorizedRisk: 0.09,
    },
  ],
  examples: [
    {
      id: 'ex_1',
      domain: { ko: '전공 · 환경/에너지 프로젝트', en: 'Major · Clean Energy Project' },
      coreStory:
        'During my undergraduate capstone project, installing smart solar sensors on campus dormitories reduced electricity waste by 18% within one semester.',
      pivots: [
        {
          topic: { ko: '환경/정책', en: 'Environment / Policy' },
          sentence:
            'Even small-scale solar monitoring incentives can tangibly mitigate institutional carbon emissions.',
        },
        {
          topic: { ko: '기술/교육', en: 'Tech / Education' },
          sentence:
            'Integrating real-time sensor dashboards into student dormitories turned abstract sustainability lectures into measurable daily habits.',
        },
      ],
    },
    {
      id: 'ex_2',
      domain: { ko: '직장 · 원격 협업 경험', en: 'Work · Remote Collaboration' },
      coreStory:
        'While interning with a distributed data team, adopting written asynchronous decision logs cut unproductive status meetings in half.',
      pivots: [
        {
          topic: { ko: '직장/생산성', en: 'Work / Productivity' },
          sentence:
            'Structured asynchronous documentation often outperforms constant live meetings in preserving deep analytical focus.',
        },
        {
          topic: { ko: '기술/사회', en: 'Tech / Society' },
          sentence:
            'Digital tools improve equity when teams replace rigid office hours with transparent outcome tracking.',
        },
      ],
    },
  ],
  fsrsDeck: RICH_FSRS_VOCAB_DECK,
  blankSlateTools: [
    {
      id: 'fsrs_scheduler',
      name: 'fsrs_scheduler',
      layer: 'personalization',
      description: { ko: '개인 망각곡선 기반 FSRS 복습 스케줄러', en: 'Personal memory-curve FSRS scheduler' },
      enabled: true,
    },
    {
      id: 'template_slot_store',
      name: 'template_slot_store',
      layer: 'personalization',
      description: { ko: '개인화 템플릿 · 만능 예시 뱅크 MCP 저장소', en: 'Personal template & example bank MCP store' },
      enabled: true,
    },
    {
      id: 'sympy_verifier',
      name: 'sympy_verifier',
      layer: 'verified',
      description: { ko: 'GRE Quant 전용 격리 SymPy 수식·반례 검산기', en: 'Sandboxed SymPy math & QC counterexample verifier' },
      enabled: true,
    },
    {
      id: 'open_content_whitelist',
      name: 'open_content_whitelist',
      layer: 'verified',
      description: { ko: 'Public Domain / CC0 / CC BY 4.0 라이선스 필터', en: 'Public Domain / CC0 / CC BY 4.0 license gate' },
      enabled: true,
    },
    {
      id: 'web_scraper_disabled',
      name: 'raw_news_scraper',
      layer: 'ai',
      description: { ko: '[보안/저작권 차단] 언론사·기출 스크래핑 영구 비활성화', en: '[Copyright Blocked] News/Exam scraping permanently disabled' },
      enabled: false,
    },
  ],
  channels: {
    web: true,
    telegramReminder: true,
    slackDigest: false,
  },
  crossExamTransferred: false,
  pendingAiSuggestion: {
    id: 'sug_writing_boost',
    message: {
      ko: '어제 Reading 정답률이 85%로 안정되고 Writing 반론 누락이 2회 반복되었습니다. 내일은 Writing 비중을 35% → 45%로 높일까요?',
      en: 'Your Reading accuracy stabilized at 85% yesterday, while essay counterarguments were missed twice. Raise Writing from 35% → 45% tomorrow?',
    },
    proposedChange: {
      skillSplit: { reading: 20, listening: 15, writing: 45, speaking: 20, quant: 0 },
    },
    jevNoulProb: 0.91,
    status: 'pending',
  },
};

export const VERIFIED_DRILL_ITEMS: DrillItem[] = [
  {
    id: 'drill_ielts_tfng_01',
    exam: 'ielts',
    skill: 'reading',
    weaknessId: 'w_tfng',
    typeTag: { ko: 'IELTS Reading · TFNG 함정', en: 'IELTS Reading · True / False / Not Given' },
    title: {
      ko: '도시 열섬 완화와 옥상 녹화 (자체 저작 오리지널 지문)',
      en: 'Urban Heat Mitigation & Green Roofs (BandOn Original Passage)',
    },
    passage:
      'Municipal climate studies show that vegetated roofs can lower rooftop surface temperatures by up to 15°C during peak summer afternoons. While building owners often hesitate due to structural reinforcement expenses, longitudinal measurements indicate that green roofs extend membrane lifespans by shielding waterproofing layers from ultraviolet degradation.',
    question:
      'Statement: Green roofs cost less to install than conventional reflective white roofs over a five-year period.',
    choices: [
      { key: 'TRUE', text: 'TRUE — agrees with the information' },
      { key: 'FALSE', text: 'FALSE — directly contradicts the information' },
      { key: 'NOT GIVEN', text: 'NOT GIVEN — no comparison information provided' },
    ],
    correctKey: 'NOT GIVEN',
    evidenceSpan:
      'While building owners often hesitate due to structural reinforcement expenses, longitudinal measurements indicate that green roofs extend membrane lifespans...',
    hint30Sec: {
      ko: '💡 30초 힌트: 지문에 "conventional reflective white roofs"나 "five-year cost comparison"이 아예 언급되지 않았습니다. 반박 근거가 없으면 FALSE가 아니라 NOT GIVEN입니다.',
      en: '💡 30s Hint: The passage never mentions "reflective white roofs" or a "five-year" cost comparison. Without direct contradiction, choose NOT GIVEN rather than FALSE.',
    },
    explanation: {
      ko: '지문은 구조 보강 비용에 대한 소유주의 우려와 방수층 수명 연장만 언급하며, 반사형 흰색 지붕과의 5년 비용 비교는 전혀 제시하지 않으므로 NOT GIVEN이 정답입니다.',
      en: 'The text discusses structural reinforcement concerns and membrane lifespan, but makes zero comparison against reflective white roofs over 5 years → NOT GIVEN.',
    },
    licenseMeta: {
      sourceName: 'BandOn Self-Authored Original',
      license: 'Original (BandOn)',
      url: 'https://bandon.app/licenses',
      blindSolveVerified: true,
    },
  },
  {
    id: 'drill_toefl_daily_01',
    exam: 'toefl2026',
    skill: 'reading',
    weaknessId: 'w_tfng',
    typeTag: { ko: 'TOEFL 2026 Reading · Daily Life + Complete the Words', en: 'TOEFL 2026 Reading · Read in Daily Life' },
    title: {
      ko: '도서관 연장 개방 안내문 (TOEFL 2026 일상 실용 지문 · 36초 기준)',
      en: 'Library Extended Hours Notice (TOEFL 2026 Daily Life · 36s Target)',
    },
    passage:
      'Notice — Main Science Library (Finals Week):\nStarting Monday, Study Floors 2 and 3 will remain open until 2:00 AM. Please note that the print desk closes at 9:00 PM as usual, and group pods must be reserved at least two hours in advance via the campus portal.',
    question:
      'What must a student do to use a group pod at 11:00 PM on Tuesday?',
    choices: [
      { key: 'A', text: 'Pick up a printed pass at the print desk before 11:00 PM' },
      { key: 'B', text: 'Reserve the pod online by 9:00 PM at the latest' },
      { key: 'C', text: 'Move to Floor 1 after the 9:00 PM desk closing' },
      { key: 'D', text: 'Submit a professor’s signature at the entrance' },
    ],
    correctKey: 'B',
    evidenceSpan: 'group pods must be reserved at least two hours in advance via the campus portal.',
    hint30Sec: {
      ko: '💡 30초 힌트: TOEFL 2026 Daily Life는 문항당 평균 ~36초 속도전입니다! 11:00 PM 기준 "2시간 전 온라인 예약" = 9:00 PM까지 포털 예약.',
      en: '💡 30s Hint: TOEFL 2026 Daily Life averages ~36s/item! "Two hours in advance" before 11:00 PM = reserve online by 9:00 PM.',
    },
    explanation: {
      ko: '프린트 데스크는 9 PM에 닫히지만 그룹 포드는 캠퍼스 포털에서 최소 2시간 전 예약해야 하므로 11 PM 이용 시 늦어도 9 PM까지 온라인 예약(B)이 정답입니다.',
      en: 'Group pods require booking via the campus portal at least 2 hours ahead → by 9:00 PM for an 11:00 PM slot (B).',
    },
    licenseMeta: {
      sourceName: 'BandOn Synthetic Daily-Life Corpus',
      license: 'Original (BandOn)',
      url: 'https://bandon.app/licenses',
      blindSolveVerified: true,
    },
  },
  {
    id: 'drill_gre_qc_01',
    exam: 'gre',
    skill: 'quant',
    weaknessId: 'w_gre_qc_fraction',
    typeTag: { ko: 'GRE Quant · QC 분수 반례 (SymPy 검산)', en: 'GRE Quant · QC Fraction Counterexample (SymPy Verified)' },
    title: {
      ko: '대수 양적 비교(QC): 정수 조건 누락 함정',
      en: 'Algebraic Quantitative Comparison: Missing Integer Constraint',
    },
    passage:
      'Condition: x > 0 (Note: x is NOT restricted to integers.)\n\nQuantity A: x²\nQuantity B: x',
    question: 'Compare Quantity A and Quantity B.',
    choices: [
      { key: 'A', text: 'Quantity A is greater' },
      { key: 'B', text: 'Quantity B is greater' },
      { key: 'C', text: 'The two quantities are equal' },
      { key: 'D', text: 'The relationship cannot be determined from the information given' },
    ],
    correctKey: 'D',
    evidenceSpan: 'x > 0 with no integer constraint allows both x = 2 (A > B) and x = 0.5 (B > A).',
    hint30Sec: {
      ko: '💡 30초 힌트: FROZEN 반례 점검! x가 정수(integer)라는 조건이 없으므로 0 < x < 1 구간의 분수(x = 0.5)를 바로 대입해 보세요.',
      en: '💡 30s Hint: Run FROZEN! Because x is not restricted to integers, immediately plug in a fraction (x = 0.5).',
    },
    explanation: {
      ko: 'x = 2일 때는 x² = 4 > 2 (A > B)이지만, x = 0.5일 때는 x² = 0.25 < 0.5 (B > A)로 대소가 역전되므로 정답은 D(판단 불가)입니다.',
      en: 'At x = 2, A = 4 > B = 2; at x = 0.5, A = 0.25 < B = 0.5. Because the inequality flips, the answer is D.',
    },
    licenseMeta: {
      sourceName: 'BandOn Original Math + SymPy Sandbox',
      license: 'CC0',
      url: 'https://www.sympy.org/',
      blindSolveVerified: true,
    },
    sympyProof: {
      expression: 'diff(x) = x**2 - x = x*(x - 1), domain: x > 0',
      testCases: [
        { input: 'x = 2', qtyA: '4', qtyB: '2', relation: 'A > B' },
        { input: 'x = 1', qtyA: '1', qtyB: '1', relation: 'A = B' },
        { input: 'x = 0.5', qtyA: '0.25', qtyB: '0.5', relation: 'B > A (Sign Flip!)' },
      ],
      verdict: {
        ko: '🟢 SymPy 증명 완료: x ∈ (0, 1)에서 x² - x < 0, x > 1에서 x² - x > 0 → 확정 정답 D',
        en: '🟢 SymPy Verified Proof: x² - x < 0 on (0, 1) and > 0 on (1, ∞) → Confirmed Answer D',
      },
    },
  },
  {
    id: 'drill_toefl_listen_01',
    exam: 'toefl2026',
    skill: 'listening',
    weaknessId: 'w_listening_selfcorr',
    typeTag: { ko: 'TOEFL 2026 Listening · 화자 번복 함정', en: 'TOEFL 2026 Listening · Speaker Self-Correction' },
    title: {
      ko: '캠퍼스 연구실 세미나 일정 변경 (TTS 음성 재생 지원)',
      en: 'Campus Lab Seminar Schedule Update (TTS Audio Ready)',
    },
    passage:
      '[Audio Transcript — Click 🔊 Play Audio to listen at your custom speed]\nAdvisor: "Let’s schedule the atmospheric optics briefing for Tuesday at 2 PM in Hall B. Oh—wait, actually, Professor Lin booked Hall B for freshman lab orientation until 3:30. Let’s keep the 2 PM slot, but shift it over to Science Annex Room 204 instead."',
    question: 'Where and when will the atmospheric optics briefing take place?',
    choices: [
      { key: 'A', text: 'Tuesday at 2:00 PM in Hall B' },
      { key: 'B', text: 'Tuesday at 3:30 PM in Hall B' },
      { key: 'C', text: 'Tuesday at 2:00 PM in Science Annex Room 204' },
      { key: 'D', text: 'Tuesday at 3:30 PM in Science Annex Room 204' },
    ],
    correctKey: 'C',
    evidenceSpan:
      'Oh—wait, actually... Let’s keep the 2 PM slot, but shift it over to Science Annex Room 204 instead.',
    hint30Sec: {
      ko: '💡 30초 힌트: 신호어 "Oh—wait, actually" 뒤의 번복 정보를 끝까지 들으세요! 시간(2 PM)은 유지(keep)하고 장소만 Room 204로 이동(shift)했습니다.',
      en: '💡 30s Hint: Track the signpost "Oh—wait, actually": the time (2 PM) stays the same, while only the room shifts to Room 204.',
    },
    explanation: {
      ko: '화자가 "actually" 이후 Hall B 예약 충돌을 언급하며 3:30은 신입생 오리엔테이션 종료 시각일 뿐이고, 세미나는 2 PM 그대로 Science Annex Room 204로 옮긴다고 확정했습니다.',
      en: 'After the "actually" self-correction, 3:30 refers to the other class; the briefing keeps the 2:00 PM slot and moves to Science Annex Room 204.',
    },
    licenseMeta: {
      sourceName: 'VOA Learning English / NASA Atmospheric Script Style (Original)',
      license: 'Public Domain',
      url: 'https://www.nasa.gov',
      blindSolveVerified: true,
    },
  },
];

export const TOP_10_GRAMMAR_LAB = [
  {
    id: 'g1',
    name: { ko: '시제 일관성 (Tense Consistency)', en: 'Tense Consistency' },
    buggy: 'Last year, the municipality launches a bike-sharing network that reduces traffic.',
    fixed: 'Last year, the municipality launched a bike-sharing network that reduced traffic.',
    tip: {
      ko: '과거 시점 부사(`Last year`)가 열리면 종속절 시제도 일치시키세요.',
      en: 'Align main and subordinate verbs when anchored to a past marker (`Last year`).',
    },
  },
  {
    id: 'g2',
    name: { ko: '주어-동사 수일치 (Subject-Verb Agreement)', en: 'Subject-Verb Agreement' },
    buggy: 'The rapid expansion of urban transit corridors have lowered commuting stress.',
    fixed: 'The rapid expansion of urban transit corridors has lowered commuting stress.',
    tip: {
      ko: '핵심 주어(`expansion`)는 단수이므로 전치사구(`of urban transit corridors`)에 속지 마세요.',
      en: 'Match the singular head noun (`expansion`), not the plural object inside the `of` phrase.',
    },
  },
  {
    id: 'g3',
    name: { ko: '분사구문 (Participial Framing)', en: 'Participial Framing' },
    buggy: 'Governments invest in solar energy, and it mitigates carbon emissions.',
    fixed: 'By investing in solar energy, governments can significantly mitigate carbon emissions.',
    tip: {
      ko: '`and it` 단문 나열 대신 `By + -ing`로 연결하면 Writing 문법 범위(Band 7.0+)가 올라갑니다.',
      en: 'Replace flat `and it` coordination with `By + -ing` framing to lift Grammatical Range.',
    },
  },
];

export const IELTS_OSR_ELIGIBILITY_CHECKS = [
  {
    id: 'osr_computer',
    label: {
      ko: '컴퓨터 기반 IELTS로 원시험을 응시했나요? (2026년 한국은 전량 컴퓨터 시험)',
      en: 'Did you take your original IELTS on computer? (Paper IELTS is ineligible)',
    },
  },
  {
    id: 'osr_60days',
    label: {
      ko: '원시험일로부터 60일 이내에 OSR 응시가 가능한가요?',
      en: 'Can you complete OSR within 60 days of your original test date?',
    },
  },
  {
    id: 'osr_institution',
    label: {
      ko: '제출처가 OSR을 인정하나요? (⚠️ 캐나다 IRCC Express Entry · 영국 NMC는 미인정!)',
      en: 'Does your target institution accept OSR? (⚠️ Canada IRCC Express Entry & UK NMC do NOT accept OSR!)',
    },
  },
];

export const TOEFL_BUILD_SENTENCE_PUZZLES = [
  {
    id: 'bs_1',
    prompt: {
      ko: 'TOEFL 2026 Writing — Build a Sentence (결정론적 규칙 채점 · 0ms · ₩0)',
      en: 'TOEFL 2026 Writing — Build a Sentence (Deterministic Rule Check · 0ms · $0)',
    },
    tokens: ['can', 'By investing', 'governments', 'in solar grids,', 'mitigate emissions.'],
    expected: ['By investing', 'in solar grids,', 'governments', 'can', 'mitigate emissions.'],
  },
];

export const SAMPLE_ESSAYS: Record<ExamTrack, string> = {
  ielts:
    'Many cities are debating whether public funding should prioritize renewable energy grids over expanding highways. Governments invest in solar energy, and it helps reduce carbon emissions. For instance, during my university project, installing smart solar sensors reduced dormitory energy waste by 18%.\n\nMany people think highway expansion is very good because it is convenient for drivers. In conclusion, governments should invest more in green infrastructure.',
  toefl2026:
    'Building on Maya’s point about remote university lectures, I believe hybrid classes are more effective for graduate students. For example, during my research internship, asynchronous recordings helped me review difficult statistical proofs at my own pace. However, live seminars remain vital for interactive debate.',
  gre:
    'Universities should require all students to take courses outside their major field of study. While specialization deepens technical expertise, interdisciplinary exposure prevents narrow problem framing. Admittedly, extra general courses can increase tuition pressure; however, students who pair quantitative training with ethics evaluate real-world trade-offs far more responsibly.',
};
