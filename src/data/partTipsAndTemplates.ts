import type { BilingualText } from '../types/bandon';
import type { TemplateSlotKind } from '../engines/personalCoachTools';

export interface StrategyTipItem {
  id: string;
  part: 'rc' | 'lc' | 'wr' | 'sp';
  badge: string;
  title: BilingualText;
  formula: string;
  summary: BilingualText;
}

export type KeywordDomainId =
  | 'env_urban'
  | 'tech_data'
  | 'edu_research'
  | 'econ_policy'
  | 'health_life'
  | 'society_culture';

export interface KeywordChip {
  id: string;
  domain: KeywordDomainId;
  labelKo: string;
  labelEn: string;
  englishSeed: string;
  collocations: string[];
}

export interface GrammarFrameChip {
  id: string;
  slot: TemplateSlotKind;
  labelKo: string;
  labelEn: string;
  pattern: string;
}

export interface PowerWordPaletteGroup {
  id: string;
  titleKo: string;
  titleEn: string;
  words: { word: string; glossKo: string }[];
}

export const KEYWORD_DOMAINS: { id: KeywordDomainId; labelKo: string; labelEn: string }[] = [
  { id: 'env_urban', labelKo: '환경·도시·에너지', labelEn: 'Environment & Urban' },
  { id: 'tech_data', labelKo: '기술·AI·데이터', labelEn: 'Tech, AI & Data' },
  { id: 'edu_research', labelKo: '교육·연구·팀플', labelEn: 'Education & Research' },
  { id: 'econ_policy', labelKo: '경제·정책·예산', labelEn: 'Economy & Policy' },
  { id: 'health_life', labelKo: '보건·심리·삶의 질', labelEn: 'Health & Well-being' },
  { id: 'society_culture', labelKo: '사회·윤리·문화', labelEn: 'Society & Ethics' },
];

/**
 * 18 Rich Exam-Domain Keyword & Collocation Packs (3 per domain)
 * so learners have real academic building blocks for Writing & Speaking templates!
 */
export const PERSONAL_KEYWORD_CHIPS: KeywordChip[] = [
  // Environment & Urban
  {
    id: 'kw_env_grid',
    domain: 'env_urban',
    labelKo: '재생에너지·탄소저감',
    labelEn: 'Renewable Grids & Decarbonization',
    englishSeed: 'decentralized renewable grids that mitigate carbon emissions',
    collocations: ['mitigate carbon emissions', 'grid resilience', 'clean energy transition'],
  },
  {
    id: 'kw_env_transit',
    domain: 'env_urban',
    labelKo: '대중교통·혼잡통행료',
    labelEn: 'Public Transit & Congestion Fees',
    englishSeed: 'equitable public transit investment funded by congestion pricing',
    collocations: ['alleviate traffic congestion', 'commuter accessibility', 'pedestrian infrastructure'],
  },
  {
    id: 'kw_env_climate',
    domain: 'env_urban',
    labelKo: '기후 적응·도시 회복력',
    labelEn: 'Climate Adaptation & Resilience',
    englishSeed: 'proactive climate-resilient infrastructure against extreme heatwaves',
    collocations: ['stormwater runoff', 'urban heat islands', 'preventive retrofit'],
  },

  // Tech, AI & Data
  {
    id: 'kw_data',
    domain: 'tech_data',
    labelKo: '실증 데이터·정량 지표',
    labelEn: 'Empirical Data & Metrics',
    englishSeed: 'empirical pilot data and measurable performance metrics',
    collocations: ['substantiate with empirical data', 'evidence-driven pivot', 'measurable efficiency'],
  },
  {
    id: 'kw_tech_ai',
    domain: 'tech_data',
    labelKo: 'AI 자동화·생산성',
    labelEn: 'AI Automation & Productivity',
    englishSeed: 'automated diagnostic tools that eliminate repetitive bottlenecks',
    collocations: ['accelerate workflow', 'human-in-the-loop oversight', 'augment analytical accuracy'],
  },
  {
    id: 'kw_tech_privacy',
    domain: 'tech_data',
    labelKo: '알고리즘 투명성·프라이버시',
    labelEn: 'AI Governance & Privacy',
    englishSeed: 'transparent algorithmic accountability and strict privacy safeguards',
    collocations: ['mitigate algorithmic bias', 'data minimization', 'public trust'],
  },

  // Education & Research
  {
    id: 'kw_team',
    domain: 'edu_research',
    labelKo: '대학·직장 팀 프로젝트',
    labelEn: 'Cross-Functional Team Project',
    englishSeed: 'a cross-functional university capstone project under tight deadlines',
    collocations: ['resolve conflicting viewpoints', 'reallocate team workload', 'deliverable quality'],
  },
  {
    id: 'kw_edu_hybrid',
    domain: 'edu_research',
    labelKo: '하이브리드·비동기 학습',
    labelEn: 'Hybrid & Asynchronous Learning',
    englishSeed: 'asynchronous lecture modules paired with interactive live seminars',
    collocations: ['self-paced mastery', 'active seminar debate', 'cognitive retention'],
  },
  {
    id: 'kw_edu_inter',
    domain: 'edu_research',
    labelKo: '학제간 융합·기초과학',
    labelEn: 'Interdisciplinary & Basic Science',
    englishSeed: 'interdisciplinary training combining quantitative rigor with ethics',
    collocations: ['narrow specialization', 'long-term scientific payoff', 'holistic problem framing'],
  },

  // Economy & Policy
  {
    id: 'kw_cost',
    domain: 'econ_policy',
    labelKo: '초기 비용 vs 장기 효율(ROI)',
    labelEn: 'Upfront Cost vs Long-Term ROI',
    englishSeed: 'seemingly prohibitive upfront costs offset by durable long-term savings',
    collocations: ['upfront capital outlay', 'long-term fiscal viability', 'cost-benefit ratio'],
  },
  {
    id: 'kw_econ_budget',
    domain: 'econ_policy',
    labelKo: '공공 예산 배분·형평성',
    labelEn: 'Public Budget & Equity',
    englishSeed: 'equitable public budget allocation that narrows regional disparities',
    collocations: ['narrow socioeconomic gaps', 'targeted subsidies', 'fiscally prudent'],
  },
  {
    id: 'kw_econ_work',
    domain: 'econ_policy',
    labelKo: '원격근무·노동 유연성',
    labelEn: 'Remote Work & Labor Flexibility',
    englishSeed: 'flexible hybrid work arrangements that preserve deep analytical focus',
    collocations: ['commuting fatigue', 'spontaneous collaboration', 'asynchronous documentation'],
  },

  // Health & Well-being
  {
    id: 'kw_health_prev',
    domain: 'health_life',
    labelKo: '예방 보건·구조적 지원',
    labelEn: 'Preventive Public Health',
    englishSeed: 'preventive public health investments addressing structural barriers',
    collocations: ['reduce hospital strain', 'accessible primary care', 'durable behavioral change'],
  },
  {
    id: 'kw_health_focus',
    domain: 'health_life',
    labelKo: '인지 집중력·수면·번아웃',
    labelEn: 'Cognitive Focus & Burnout',
    englishSeed: 'sustained cognitive focus and measurable protection against burnout',
    collocations: ['digital distraction', 'deep comprehension', 'mental resilience'],
  },
  {
    id: 'kw_health_aging',
    domain: 'health_life',
    labelKo: '고령화·지역사회 돌봄',
    labelEn: 'Aging Demographics & Care',
    englishSeed: 'community-centered care networks supporting aging urban populations',
    collocations: ['demographic shift', 'intergenerational support', 'healthcare capacity'],
  },

  // Society & Ethics
  {
    id: 'kw_soc_trust',
    domain: 'society_culture',
    labelKo: '시민 신뢰·투명한 합의',
    labelEn: 'Civic Trust & Transparency',
    englishSeed: 'transparent pilot evaluations that earn durable civic trust',
    collocations: ['public accountability', 'stakeholder consensus', 'institutional legitimacy'],
  },
  {
    id: 'kw_soc_heritage',
    domain: 'society_culture',
    labelKo: '역사 보존 vs 도시 개발',
    labelEn: 'Heritage Preservation vs Growth',
    englishSeed: 'reconciling historic neighborhood preservation with affordable housing',
    collocations: ['cultural identity', 'adaptive reuse', 'sustainable urban density'],
  },
  {
    id: 'kw_soc_global',
    domain: 'society_culture',
    labelKo: '글로벌 공급망·상호의존',
    labelEn: 'Global Supply Chains',
    englishSeed: 'diversified international supply networks resilient to geopolitical shocks',
    collocations: ['economic interdependence', 'supply bottleneck', 'regional diversification'],
  },
];

/**
 * 12 Familiar High-Scoring Grammar & Discourse Frames covering all 4 template slots
 */
export const FAMILIAR_GRAMMAR_FRAMES: GrammarFrameChip[] = [
  // Intro (3)
  {
    id: 'gr_intro_stance',
    slot: 'intro',
    labelKo: '[도입] 양면 대비 입장 (While some argue..., I contend...)',
    labelEn: '[Opening] While some argue..., I contend...',
    pattern:
      'While some commentators favor short-term convenience, I firmly contend that prioritizing [your keyword] yields far more durable value.',
  },
  {
    id: 'gr_intro_context',
    slot: 'intro',
    labelKo: '[도입] 시대 배경 제시 (As ... becomes ubiquitous, ...)',
    labelEn: '[Opening] As ... becomes ubiquitous...',
    pattern:
      'As rapid urban and technological shifts become ubiquitous, investing in [your keyword] is no longer optional but indispensable.',
  },
  {
    id: 'gr_intro_toefl_peer',
    slot: 'intro',
    labelKo: '[도입] 토론 동조·확장 (Building on ...’s point, I would add...)',
    labelEn: '[Opening] Building on peer discussion...',
    pattern:
      'Building on the earlier point about practical constraints, I would add that [your keyword] directly addresses the underlying bottleneck.',
  },

  // Counter / Concession (3)
  {
    id: 'gr_concession',
    slot: 'counter',
    labelKo: '[반론] 1문장 양보+반전 (Admittedly..., however...)',
    labelEn: '[Concession] Admittedly..., however...',
    pattern:
      'Admittedly, critics raise valid concerns about short-term disruption; however, [your keyword] consistently delivers stronger long-term gains.',
  },
  {
    id: 'gr_despite_noun',
    slot: 'counter',
    labelKo: '[반론] 전치사 양보 (Despite prohibitive..., ...)',
    labelEn: '[Concession] Despite prohibitive...',
    pattern:
      'Despite seemingly prohibitive initial barriers, [your keyword] proves economically viable once lifecycle outcomes are measured.',
  },
  {
    id: 'gr_far_from',
    slot: 'counter',
    labelKo: '[반론] 강한 통념 반박 (Far from undermining..., ...)',
    labelEn: '[Rebuttal] Far from undermining...',
    pattern:
      'Far from undermining existing institutions, [your keyword] acts as a complementary safeguard that absorbs peak pressure.',
  },

  // Evidence / Example (3)
  {
    id: 'gr_not_only',
    slot: 'example',
    labelKo: '[근거] 도치 강조 (Not only does..., but it also...)',
    labelEn: '[Evidence] Not only does..., but also...',
    pattern:
      'Not only does [your keyword] curb immediate resource waste, but it also bolsters long-term institutional reliability.',
  },
  {
    id: 'gr_once_pivot',
    slot: 'example',
    labelKo: '[사례] 데이터·경험 전환 (Once ... revealed, we shifted...)',
    labelEn: '[Example] Once ... revealed, we pivoted...',
    pattern:
      'Once [your keyword] exposed the real bottleneck in our project, we reallocated our effort and achieved a measurable 18% improvement.',
  },
  {
    id: 'gr_by_ing',
    slot: 'example',
    labelKo: '[근거] 분사구문 인과 (By integrating..., stakeholders can...)',
    labelEn: '[Evidence] By integrating..., ... can...',
    pattern:
      'By integrating [your keyword] into daily operations, decision-makers can substantiate reforms with concrete outcomes rather than speculation.',
  },

  // Conclusion (3)
  {
    id: 'gr_conclusion',
    slot: 'conclusion',
    labelKo: '[결론] 균형 절충 마무리 (Ultimately, reconciling...)',
    labelEn: '[Conclusion] Ultimately, reconciling...',
    pattern:
      'Ultimately, reconciling immediate fiscal constraints with [your keyword] remains the most pragmatic and equitable path forward.',
  },
  {
    id: 'gr_conclusion_were',
    slot: 'conclusion',
    labelKo: '[결론] 가정법 강조 (Were policymakers to..., ...)',
    labelEn: '[Conclusion] Were policymakers to...',
    pattern:
      'Were policymakers to overlook [your keyword], they would risk exacerbating structural problems that become far costlier later.',
  },
  {
    id: 'gr_conclusion_sp',
    slot: 'conclusion',
    labelKo: '[결론·스피킹] 10초 교훈 마감 (That experience taught me...)',
    labelEn: '[Speaking Close] That taught me...',
    pattern:
      'Ultimately, that experience taught me that anchoring decisions in [your keyword] consistently outperforms guesswork.',
  },
];

/**
 * Click-to-Insert High-Scoring Academic Word Palette for Writing & Speaking Templates
 */
export const POWER_WORD_PALETTES: PowerWordPaletteGroup[] = [
  {
    id: 'pw_stance',
    titleKo: '논지·주장 동사',
    titleEn: 'Stance Verbs',
    words: [
      { word: 'contend', glossKo: '주장하다' },
      { word: 'advocate', glossKo: '옹호하다' },
      { word: 'substantiate', glossKo: '입증하다' },
      { word: 'underscore', glossKo: '강조하다' },
      { word: 'reconcile', glossKo: '절충하다' },
    ],
  },
  {
    id: 'pw_pivot',
    titleKo: '양보·전환 연결어',
    titleEn: 'Concession & Pivots',
    words: [
      { word: 'Admittedly,', glossKo: '인정하건대' },
      { word: 'Nevertheless,', glossKo: '그럼에도' },
      { word: 'Conversely,', glossKo: '반대로' },
      { word: 'Notwithstanding', glossKo: '~에도 불구하고' },
      { word: 'Far from', glossKo: '~하기는커녕' },
    ],
  },
  {
    id: 'pw_effect',
    titleKo: '인과·변화 동사',
    titleEn: 'Cause & Impact',
    words: [
      { word: 'mitigate', glossKo: '완화하다' },
      { word: 'exacerbate', glossKo: '악화시키다' },
      { word: 'bolster', glossKo: '강화하다' },
      { word: 'undermine', glossKo: '약화시키다' },
      { word: 'catalyze', glossKo: '촉발하다' },
    ],
  },
  {
    id: 'pw_eval',
    titleKo: '고득점 평가 형용사',
    titleEn: 'Evaluative Adjectives',
    words: [
      { word: 'viable', glossKo: '실현 가능한' },
      { word: 'prohibitive', glossKo: '감당 못 할 비싼' },
      { word: 'equitable', glossKo: '형평성 있는' },
      { word: 'pragmatic', glossKo: '실용적인' },
      { word: 'disproportionate', glossKo: '불균형적인' },
    ],
  },
];

/**
 * 16 Pre-Built Self-Study Strategy Tips (4 per Skill: RC · LC · WR · SP)
 */
export const PART_STRATEGY_TIPS: StrategyTipItem[] = [
  // RC (4 tips)
  {
    id: 'tip_rc_1',
    part: 'rc',
    badge: 'RC 비법 #1',
    title: { ko: 'not A, but B / However 직결 스캔법', en: 'Contrast-First Scanning' },
    formula: 'not A, but B  →  A는 함정 오답 · B가 정답',
    summary: {
      ko: '시간이 부족할 때 문단 전체를 정독하지 말고 However · Yet · not A but B 문장만 먼저 찾아 저자의 진짜 입장을 확정하세요.',
      en: 'Under time pressure, jump straight to However/Yet/not-A-but-B pivots where test-makers place the answer.',
    },
  },
  {
    id: 'tip_rc_2',
    part: 'rc',
    badge: 'RC 비법 #2',
    title: { ko: '따옴표("...") · 대시(—) 5초 정의 추출', en: 'Quoted Term & Em-Dash Extraction' },
    formula: '"Term" — definition  →  세부 문항 100% 근거',
    summary: {
      ko: '학술 지문에 처음 등장하는 전문 용어는 따옴표나 대시(—) 바로 뒤에 정의됩니다. 세부 사실 문제는 이 표시부터 눈으로 스캔하세요.',
      en: 'Scan for quotation marks and em-dashes first to locate technical definitions in seconds.',
    },
  },
  {
    id: 'tip_rc_3',
    part: 'rc',
    badge: 'RC 비법 #3',
    title: { ko: '극단어(always/only/completely) 즉시 소거', en: 'Extreme Qualifier Elimination' },
    formula: 'only / completely / never  →  지문 근거 없으면 90% 오답',
    summary: {
      ko: '학술 글은 단정을 피합니다. 선지에 complete replacement, completely obsolete 같은 극단어가 있으면 우선 소거해 2지선다로 좁히세요.',
      en: 'Academic passages hedge claims; eliminate ungrounded absolutes like "completely" or "only" immediately.',
    },
  },
  {
    id: 'tip_rc_4',
    part: 'rc',
    badge: 'RC 비법 #4',
    title: { ko: '시간 부족 방어: 문항당 45초 컷 + 마킹 패스', en: '45-Second Pace Guard' },
    formula: '45초 초과 시 2선지 압축 → 검토 표시(Mark) 후 다음 이동',
    summary: {
      ko: '1문제에 2분 매달리면 뒤의 쉬운 3문제를 놓칩니다. 45초에 근거가 안 보이면 소거 후 Mark하고 남은 문항을 먼저 확보하세요.',
      en: 'Never sacrifice 3 easy items for 1 hard item; eliminate 2 options at 45s, mark, and move on.',
    },
  },

  // LC (4 tips)
  {
    id: 'tip_lc_1',
    part: 'lc',
    badge: 'LC 비법 #1',
    title: { ko: '화자 번복 시그널(Oh, wait / Actually) 집중', en: 'Self-Correction Signal Capture' },
    formula: 'A안 언급 → "Oh, wait / Actually" → B안이 진짜 정답',
    summary: {
      ko: '캠퍼스 대화·일정 안내에서 처음 나온 방 번호/시간은 대부분 함정입니다. wait/actually 뒤에 수정된 정보만 최종 정답으로 적으세요.',
      en: 'Initial room numbers or times are routinely traps; only record the revised detail after "wait/actually".',
    },
  },
  {
    id: 'tip_lc_2',
    part: 'lc',
    badge: 'LC 비법 #2',
    title: { ko: '교수 열거 신호(First / Second / Two key) 화살표 메모', en: 'Enumeration Arrow Note-Taking' },
    formula: '2 adaptations: ① no mouth  ② plumes → absorb/deliver',
    summary: {
      ko: '전체 문장을 받아적지 말고 교수가 "two key...", "first..., second..."라고 말할 때 명사+동사 2단어만 화살표로 적으세요.',
      en: 'Log only Noun → Verb pairs whenever a professor announces numbered points.',
    },
  },
  {
    id: 'tip_lc_3',
    part: 'lc',
    badge: 'LC 비법 #3',
    title: { ko: '숨은 부작용(hidden cost / though...) 말미 포착', en: 'Trailing Caveat Focus' },
    formula: '장점 설명 → "carries a hidden cost / though..." → 고난도 출제',
    summary: {
      ko: '강의가 끝날 무렵 집중력이 풀릴 때 나오는 `though ...`, `hidden cost` 절이 고난도 추론·세부 문항으로 직결됩니다.',
      en: 'Stay sharpest in the last 15 seconds: trailing "though" caveats are prime hard-item targets.',
    },
  },
  {
    id: 'tip_lc_4',
    part: 'lc',
    badge: 'LC 비법 #4',
    title: { ko: '통념 vs 새 증거(assumed → actually) 2단 메모', en: 'Old Myth vs New Evidence Split' },
    formula: '기존 통설(X) ≠ 실제 연구 결과(O)',
    summary: {
      ko: '교수가 "tour guides claim..." / "students assume..."으로 시작하면 곧바로 반박이 나옵니다. 통설은 X 표시해 오답 함정을 피하세요.',
      en: 'Cross out early myths ("students assume") so you never pick them as the professor’s claim.',
    },
  },

  // WR (4 tips)
  {
    id: 'tip_wr_1',
    part: 'wr',
    badge: 'WR 비법 #1',
    title: { ko: '1문장 양보 + 반박 공식 (점수 점프 핵심)', en: 'One-Sentence Concession & Pivot' },
    formula: 'Admittedly, [상대 논리]; however, [내 핵심 근거].',
    summary: {
      ko: 'IELTS Task 2·TOEFL Discussion·GRE AWA 모두 "상대 측 강점을 1문장 인정한 뒤 뒤집는 구조"만으로 논리 점수가 0.5~1.0점 상승합니다.',
      en: 'A single crisp concession-pivot sentence reliably lifts Task Response / Coherence by 0.5–1.0 band.',
    },
  },
  {
    id: 'tip_wr_2',
    part: 'wr',
    badge: 'WR 비법 #2',
    title: { ko: '만능 개인 키워드 3개 돌려쓰기 전략', en: 'Reusable Personal Evidence Bank' },
    formula: '내 익숙한 사례(예: 데이터 분석·도시 에너지·대학 팀) → 어떤 주제든 연결',
    summary: {
      ko: '시험장에서 새 아이디어를 짜내지 마세요. 미리 익혀 둔 내 키워드 3개(비용·데이터·지속가능성)를 모든 주제에 적용하는 것이 빠르고 정확합니다.',
      en: 'Stop inventing fresh ideas under pressure—reuse 3 familiar personal evidence domains across prompts.',
    },
  },
  {
    id: 'tip_wr_3',
    part: 'wr',
    badge: 'WR 비법 #3',
    title: { ko: '약한 동사 → 학술 정밀 동사 치환 규칙', en: 'Academic Verb Upgrade Rule' },
    formula: 'help/make/good  →  mitigate / accelerate / viable',
    summary: {
      ko: '문장 구조를 억지로 어렵게 쓰기보다, 자주 쓰는 일반 동사 3개만 학술 동사로 바꿔도 Lexical Resource가 크게 안정됩니다.',
      en: 'Swapping 3 vague verbs (make/get/good) for precise verbs improves lexical scoring cleanly.',
    },
  },
  {
    id: 'tip_wr_4',
    part: 'wr',
    badge: 'WR 비법 #4',
    title: { ko: '마지막 2분 체크리스트 (단어수 · 시제 · 연결어)', en: 'Final 2-Minute Audit' },
    formula: '최소 단어수 충족 → 양보 접속사 1회 확인 → 수일치 점검',
    summary: {
      ko: '새 문장을 쓰려다 미완성으로 끝내지 말고, 종료 2분 전에는 무조건 멈춰서 오타·수일치·양보 표현만 점검하세요.',
      en: 'Stop drafting 2 minutes early to check word count, subject-verb agreement, and transitions.',
    },
  },

  // SP (4 tips)
  {
    id: 'tip_sp_1',
    part: 'sp',
    badge: 'SP 비법 #1',
    title: { ko: '45초 만능 P-E-R-C 말하기 공식', en: '45-Second P-E-R-C Frame' },
    formula: 'Point(5s) → Example(20s) → Result(12s) → Close(8s)',
    summary: {
      ko: 'TOEFL 2026 인터뷰(준비시간 0초)에서는 결론 1문장 후 곧바로 내 익숙한 경험 1개로 들어가 수치 결과로 닫아야 2초 이상 침묵을 막습니다.',
      en: 'With 0s prep, state your Point in 5s, jump into a familiar personal Example, and close with a measurable Result.',
    },
  },
  {
    id: 'tip_sp_2',
    part: 'sp',
    badge: 'SP 비법 #2',
    title: { ko: '생각 정리 시간 벌어주는 자연스러운 첫 문장', en: 'Natural Thinking-Time Opener' },
    formula: 'Honestly, one experience that stands out immediately is...',
    summary: {
      ko: '"음..." 침묵 대신 입에 익힌 도입 문장 1개를 반사적으로 내뱉는 동안 머릿속으로 내 키워드 사례를 꺼내세요.',
      en: 'Replace awkward silences with one memorized natural opener while retrieving your example.',
    },
  },
  {
    id: 'tip_sp_3',
    part: 'sp',
    badge: 'SP 비법 #3',
    title: { ko: '전환어 강세 + 0.3초 호흡으로 유창성 인상 UP', en: 'Transition Stress & Micro-Pause' },
    formula: 'how-EV-er (0.3s) ... / CON-se-quent-ly (0.3s) ...',
    summary: {
      ko: '빠르게 몰아치기보다 전환어에 강세를 주고 0.3초만 끊어 읽으면 면접관에게 훨씬 논리적이고 명료하게 들립니다.',
      en: 'Stressing signposts with a brief 0.3s beat boosts perceived fluency far more than rushing.',
    },
  },
  {
    id: 'tip_sp_4',
    part: 'sp',
    badge: 'SP 비법 #4',
    title: { ko: '10초 남았을 때 깔끔하게 문장 닫기', en: 'Clean 10-Second Landing' },
    formula: '"That taught me that [핵심 교훈]."',
    summary: {
      ko: '타이머가 10초 이하로 빨개지면 새 예시를 꺼내지 말고 한 문장 교훈으로 딱 끊어 마무리해야 완성도 감점을 피합니다.',
      en: 'When the countdown turns red (<=10s), skip new ideas and close cleanly with one takeaway sentence.',
    },
  },
];
