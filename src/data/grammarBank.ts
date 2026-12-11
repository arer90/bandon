/**
 * Exam Top-10 High-Frequency Grammar Bank (Matches Original BandOn Gist Section 2-3-⑥)
 * 10 Categories x 2 Curated Exam-Style Questions = 20 Verified Grammar Drills
 * (Plus live AI generation via POST /api/v1/open-content/generate-grammar)
 */
import type { BilingualText } from '../types/bandon';

export type GrammarCategoryId =
  | 'tense'
  | 'agreement'
  | 'articles'
  | 'relative'
  | 'participle'
  | 'subjunctive'
  | 'comparison'
  | 'conjunction'
  | 'parallelism'
  | 'inversion';

export interface GrammarCategoryMeta {
  id: GrammarCategoryId;
  num: number;
  label: BilingualText;
  coreRule: BilingualText;
}

export interface GrammarQuestionItem {
  id: string;
  category: GrammarCategoryId;
  examStyle: 'TOEFL/IELTS' | 'GRE/Academic';
  sentence: string;
  question: string;
  choices: { key: string; text: string }[];
  correctAnswer: string;
  explanation: BilingualText;
  aiGenerated?: boolean;
}

export const TOP10_GRAMMAR_CATEGORIES: GrammarCategoryMeta[] = [
  {
    id: 'tense',
    num: 1,
    label: { ko: '1. 시제 일치', en: '1. Verb Tense' },
    coreRule: {
      ko: 'since/over the past decade → 현재완료, 과거 특정 시점(in 2018) → 단순과거',
      en: 'since/over the past decade -> present perfect; specific past date -> simple past',
    },
  },
  {
    id: 'agreement',
    num: 2,
    label: { ko: '2. 주어-동사 수일치', en: '2. Subject-Verb Agreement' },
    coreRule: {
      ko: '전치사구·관계절 수식어를 괄호로 묶어 진짜 핵주어(단수/복수)에 동사를 일치',
      en: 'Strip prepositional/relative modifiers to match verb with the true head subject',
    },
  },
  {
    id: 'articles',
    num: 3,
    label: { ko: '3. 관사 (a/the/Ø)', en: '3. Articles' },
    coreRule: {
      ko: '가산 단수명사는 단독 사용 불가(a/the 필수), 추상·불가산 일반 개념은 무관사',
      en: 'Singular countable nouns require a determiner; general uncountable nouns take zero article',
    },
  },
  {
    id: 'relative',
    num: 4,
    label: { ko: '4. 관계절 (which/where)', en: '4. Relative Clauses' },
    coreRule: {
      ko: '뒷절이 불완전하면 which/that, 뒷절이 완전한 장소·상황이면 where/in which',
      en: 'Use which/that for incomplete clauses; where/in which for complete clauses',
    },
  },
  {
    id: 'participle',
    num: 5,
    label: { ko: '5. 분사구문 (-ing/-ed)', en: '5. Participle Clauses' },
    coreRule: {
      ko: '주절 주어와 능동 관계면 -ing, 수동 관계면 -ed (현수분사 오류 주의)',
      en: 'Match -ing (active) or -ed (passive) strictly to the main clause subject',
    },
  },
  {
    id: 'subjunctive',
    num: 6,
    label: { ko: '6. 가정법 · 제안동사', en: '6. Subjunctive & Conditionals' },
    coreRule: {
      ko: 'recommend/insist/essential that S + 동사원형; 과거 사실 반대는 had p.p. / would have p.p.',
      en: 'recommend/essential that + bare infinitive; past counterfactual uses had p.p. / would have p.p.',
    },
  },
  {
    id: 'comparison',
    num: 7,
    label: { ko: '7. 비교 대상 일치', en: '7. Logical Comparison' },
    coreRule: {
      ko: '비교 대상의 층위를 일치시켜 that of(단수) / those of(복수)로 받기',
      en: 'Compare like with like using that of (singular) or those of (plural)',
    },
  },
  {
    id: 'conjunction',
    num: 8,
    label: { ko: '8. 접속사 vs 전치사', en: '8. Conjunction vs. Preposition' },
    coreRule: {
      ko: 'Although/While/Because + 절(S+V) vs Despite/During/Because of + 명사구',
      en: 'Although/While/Because take a clause (S+V); Despite/During/Because of take a noun phrase',
    },
  },
  {
    id: 'parallelism',
    num: 9,
    label: { ko: '9. 병렬 구조', en: '9. Parallelism' },
    coreRule: {
      ko: 'and/or/not only A but also B 앞뒤의 문법 형태(to부정사·동명사·명사구)를 통일',
      en: 'Keep grammatical forms identical across coordinating & correlative pairs',
    },
  },
  {
    id: 'inversion',
    num: 10,
    label: { ko: '10. 부정어·Only 도치', en: '10. Negative Inversion' },
    coreRule: {
      ko: 'Not only / Rarely / Only by ~가 문두에 오면 조동사 + 주어 + 본동사 어순 도치',
      en: 'Fronted negative/restrictive adverbs trigger auxiliary + subject + verb inversion',
    },
  },
];

export const TOP10_GRAMMAR_QUESTIONS: GrammarQuestionItem[] = [
  {
    id: 'grq_tense_1',
    category: 'tense',
    examStyle: 'TOEFL/IELTS',
    sentence: 'Over the past two decades, battery manufacturing costs _______ by more than 80 percent.',
    question: 'Choose the grammatically accurate verb form for this academic sentence.',
    choices: [
      { key: 'A', text: 'declined' },
      { key: 'B', text: 'have declined' },
      { key: 'C', text: 'are declining yesterday' },
      { key: 'D', text: 'will have been decline' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '"Over the past two decades"는 과거부터 현재까지 이어지는 기간이므로 현재완료(have declined)가 정확합니다.',
      en: '"Over the past two decades" links the past to the present, requiring the present perfect (have declined).',
    },
  },
  {
    id: 'grq_tense_2',
    category: 'tense',
    examStyle: 'GRE/Academic',
    sentence: 'By the time the observatory published its final catalog in 2019, astronomers _______ three exoplanets in that sector.',
    question: 'Select the option that correctly sequences the two past events.',
    choices: [
      { key: 'A', text: 'had confirmed' },
      { key: 'B', text: 'have confirmed' },
      { key: 'C', text: 'confirm' },
      { key: 'D', text: 'will confirm' },
    ],
    correctAnswer: 'A',
    explanation: {
      ko: '2019년 출판(단순과거)보다 앞서 완료된 사건이므로 과거완료(had confirmed)를 써야 합니다.',
      en: 'An action completed prior to a past milestone (published in 2019) requires past perfect (had confirmed).',
    },
  },
  {
    id: 'grq_agree_1',
    category: 'agreement',
    examStyle: 'TOEFL/IELTS',
    sentence: 'The rapid expansion of short-term rentals across historic neighborhoods _______ housing affordability for local residents.',
    question: 'Select the verb that agrees with the true head subject.',
    choices: [
      { key: 'A', text: 'have strained' },
      { key: 'B', text: 'are straining' },
      { key: 'C', text: 'has strained' },
      { key: 'D', text: 'strain' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '전치사구(of short-term rentals across historic neighborhoods)를 빼면 핵주어는 단수 "The rapid expansion"이므로 단수 동사 has strained가 정답입니다.',
      en: 'The head subject is singular "The rapid expansion" (not rentals/neighborhoods), requiring singular "has strained".',
    },
  },
  {
    id: 'grq_agree_2',
    category: 'agreement',
    examStyle: 'GRE/Academic',
    sentence: 'Neither the pilot survey nor the follow-up interviews _______ any measurable drop in student engagement.',
    question: 'Choose the verb following the neither...nor agreement rule.',
    choices: [
      { key: 'A', text: 'indicates' },
      { key: 'B', text: 'was indicating' },
      { key: 'C', text: 'indicate' },
      { key: 'D', text: 'is indicated' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: 'Neither A nor B 구문은 동사에 가까운 B(the follow-up interviews, 복수)에 수를 일치시키므로 복수 동사 indicate가 맞습니다.',
      en: 'With neither A nor B, the verb agrees with the closer subject B ("interviews", plural -> indicate).',
    },
  },
  {
    id: 'grq_art_1',
    category: 'articles',
    examStyle: 'TOEFL/IELTS',
    sentence: 'Although urban transit requires substantial capital, _______ reliable rail network reduces peak-hour congestion.',
    question: 'Choose the most accurate article usage.',
    choices: [
      { key: 'A', text: '(no article)' },
      { key: 'B', text: 'a' },
      { key: 'C', text: 'an' },
      { key: 'D', text: 'many' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: 'network는 가산 단수명사이므로 무관사로 쓸 수 없으며, 자음 발음(reliable) 앞이므로 부정관사 a가 필요합니다.',
      en: '"network" is a singular countable noun requiring an article; "a" precedes the consonant sound in "reliable".',
    },
  },
  {
    id: 'grq_art_2',
    category: 'articles',
    examStyle: 'TOEFL/IELTS',
    sentence: 'Empirical evidence suggests that _______ misinformation spreads faster than verified corrections on algorithmic feeds.',
    question: 'Select the correct determiner for an uncountable general noun.',
    choices: [
      { key: 'A', text: 'a' },
      { key: 'B', text: 'an' },
      { key: 'C', text: '(no article)' },
      { key: 'D', text: 'these' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: 'misinformation은 불가산 명사이며 일반적 개념을 말하므로 관사 없이(no article) 쓰는 것이 정확합니다.',
      en: '"misinformation" is uncountable; general reference takes no article.',
    },
  },
  {
    id: 'grq_rel_1',
    category: 'relative',
    examStyle: 'TOEFL/IELTS',
    sentence: 'The municipality piloted a congestion zone _______ commercial vans receive off-peak toll discounts.',
    question: 'Choose the relative word for a complete following clause.',
    choices: [
      { key: 'A', text: 'which' },
      { key: 'B', text: 'what' },
      { key: 'C', text: 'where' },
      { key: 'D', text: 'whom' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '뒷절(commercial vans receive off-peak toll discounts)이 주어·동사·목적어를 모두 갖춘 완전한 절이므로 관계부사 where(= in which)가 맞습니다.',
      en: 'Because the following clause is grammatically complete (S+V+O), use the relative adverb "where" (= in which).',
    },
  },
  {
    id: 'grq_rel_2',
    category: 'relative',
    examStyle: 'GRE/Academic',
    sentence: 'The committee reviewed twelve proposals, only three of _______ met the strict carbon-accounting threshold.',
    question: 'Select the grammatically correct relative pronoun after a preposition.',
    choices: [
      { key: 'A', text: 'them' },
      { key: 'B', text: 'that' },
      { key: 'C', text: 'which' },
      { key: 'D', text: 'what' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '접속사 없이 두 절을 연결해야 하므로 대명사 them은 불가(comma splice)하며, 전치사 of 뒤에는 관계대명사 which만 올 수 있습니다(that 불가).',
      en: 'A relative pronoun is needed to join the clauses without a comma splice, and only "which" follows a preposition ("of which").',
    },
  },
  {
    id: 'grq_part_1',
    category: 'participle',
    examStyle: 'TOEFL/IELTS',
    sentence: '_______ with reflective coatings, urban rooftops can lower afternoon surface temperatures by over 20 degrees.',
    question: 'Choose the participle matching the main clause subject ("urban rooftops").',
    choices: [
      { key: 'A', text: 'Treating' },
      { key: 'B', text: 'Treated' },
      { key: 'C', text: 'To treating' },
      { key: 'D', text: 'Having treat' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '주절 주어 "urban rooftops"는 코팅 처리를 "받는(수동)" 대상이므로 과거분사 Treated가 정확합니다.',
      en: '"urban rooftops" receive the coating treatment (passive), requiring the past participle "Treated".',
    },
  },
  {
    id: 'grq_part_2',
    category: 'participle',
    examStyle: 'GRE/Academic',
    sentence: 'Recognizing the limitations of self-reported surveys, _______ to measure actual household electricity usage.',
    question: 'Select the main clause that avoids a dangling modifier.',
    choices: [
      { key: 'A', text: 'smart meters were installed by the research team' },
      { key: 'B', text: 'the research team installed smart meters' },
      { key: 'C', text: 'the installation of smart meters occurred' },
      { key: 'D', text: 'it was decided to install smart meters' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '분사구문 "Recognizing..."의 의미상 주어는 연구팀(the research team)이므로 주절 주어로 the research team이 와야 현수분사 오류를 피합니다.',
      en: 'The entity "Recognizing the limitations" is "the research team", so it must appear as the main clause subject (B).',
    },
  },
  {
    id: 'grq_subj_1',
    category: 'subjunctive',
    examStyle: 'TOEFL/IELTS',
    sentence: 'Public health officials recommended that every regional hospital _______ a 14-day reserve of essential antibiotics.',
    question: 'Choose the correct mandative subjunctive verb form.',
    choices: [
      { key: 'A', text: 'maintains' },
      { key: 'B', text: 'maintain' },
      { key: 'C', text: 'maintained' },
      { key: 'D', text: 'maintaining' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '제안·권고 동사(recommend/insist/suggest) 뒤의 that절은 주어의 수와 상관없이 동사원형(maintain)을 씁니다.',
      en: 'After mandative verbs like "recommended that", English uses the bare subjunctive infinitive ("maintain").',
    },
  },
  {
    id: 'grq_subj_2',
    category: 'subjunctive',
    examStyle: 'GRE/Academic',
    sentence: 'Had the utility upgraded its substations earlier, the winter storm _______ far fewer prolonged blackouts.',
    question: 'Complete the inverted past counterfactual conditional.',
    choices: [
      { key: 'A', text: 'will cause' },
      { key: 'B', text: 'caused' },
      { key: 'C', text: 'would have caused' },
      { key: 'D', text: 'would cause yesterday' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '"Had + S + p.p."는 가정법 과거완료 도치(= If the utility had upgraded)이므로 주절에는 would have caused가 짝을 이룹니다.',
      en: 'Inverted third conditional ("Had the utility upgraded") pairs with "would have caused" in the main clause.',
    },
  },
  {
    id: 'grq_comp_1',
    category: 'comparison',
    examStyle: 'TOEFL/IELTS',
    sentence: 'According to the chart, the average commute time in Metro A is significantly shorter than _______ in Metro B.',
    question: 'Choose the pronoun that keeps the two compared items logically parallel.',
    choices: [
      { key: 'A', text: 'Metro B' },
      { key: 'B', text: 'those' },
      { key: 'C', text: 'that' },
      { key: 'D', text: 'it' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '비교 대상은 단수 "the average commute time"이므로 같은 층위로 받기 위해 단수 대명사 that(= the average commute time)을 써야 합니다.',
      en: 'Comparing singular "the average commute time" requires singular "that" (that in Metro B), not "those" or "Metro B".',
    },
  },
  {
    id: 'grq_comp_2',
    category: 'comparison',
    examStyle: 'GRE/Academic',
    sentence: 'Solar installation rates in coastal districts outpaced _______ in inland agricultural counties throughout 2025.',
    question: 'Select the correct demonstrative pronoun for plural comparison.',
    choices: [
      { key: 'A', text: 'that' },
      { key: 'B', text: 'those' },
      { key: 'C', text: 'which' },
      { key: 'D', text: 'this' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '비교 대상이 복수 명사 "Solar installation rates"이므로 복수 대명사 those로 받아야 정확합니다.',
      en: 'Plural "Solar installation rates" must be referenced with plural "those".',
    },
  },
  {
    id: 'grq_conj_1',
    category: 'conjunction',
    examStyle: 'TOEFL/IELTS',
    sentence: '_______ substantial upfront construction costs, geothermal district heating yields lower lifetime operating expenses.',
    question: 'Select the connector that grammatically precedes a noun phrase.',
    choices: [
      { key: 'A', text: 'Although' },
      { key: 'B', text: 'Even though' },
      { key: 'C', text: 'Despite' },
      { key: 'D', text: 'Whereas' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '뒤에 동사 없는 명사구(substantial upfront construction costs)가 오므로 접속사(Although/Even though/Whereas)가 아니라 전치사 Despite가 맞습니다.',
      en: 'A noun phrase without a finite verb requires the preposition "Despite", not a conjunction like "Although".',
    },
  },
  {
    id: 'grq_conj_2',
    category: 'conjunction',
    examStyle: 'TOEFL/IELTS',
    sentence: '_______ remote work lowers daily commuting emissions, it can increase residential heating demand during winter.',
    question: 'Choose the connector suited for a full concession clause (S + V).',
    choices: [
      { key: 'A', text: 'Despite' },
      { key: 'B', text: 'Because of' },
      { key: 'C', text: 'Although' },
      { key: 'D', text: 'During' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '뒤에 주어+동사(remote work lowers...)가 있는 완전한 절이 오므로 양보 접속사 Although가 정답입니다.',
      en: 'A full clause ("remote work lowers...") requires the subordinating conjunction "Although".',
    },
  },
  {
    id: 'grq_para_1',
    category: 'parallelism',
    examStyle: 'TOEFL/IELTS',
    sentence: 'An effective policy brief should define the core bottleneck, evaluate fiscal trade-offs, and _______ measurable milestones.',
    question: 'Select the form that preserves parallel verb structure.',
    choices: [
      { key: 'A', text: 'proposing' },
      { key: 'B', text: 'to propose' },
      { key: 'C', text: 'propose' },
      { key: 'D', text: 'proposal of' },
    ],
    correctAnswer: 'C',
    explanation: {
      ko: '조동사 should에 걸린 동사원형 3개(define ..., evaluate ..., and propose ...)가 병렬 구조를 이루어야 합니다.',
      en: 'Parallel bare infinitives governed by "should": define, evaluate, and "propose".',
    },
  },
  {
    id: 'grq_para_2',
    category: 'parallelism',
    examStyle: 'GRE/Academic',
    sentence: 'The new curriculum emphasizes not only analytical reading but also _______ under strict time constraints.',
    question: 'Choose the parallel noun/gerund phrase.',
    choices: [
      { key: 'A', text: 'to write concisely' },
      { key: 'B', text: 'concise writing' },
      { key: 'C', text: 'writes concisely' },
      { key: 'D', text: 'concisely written' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '"not only A(analytical reading, 형용사+명사/동명사) but also B"에서 같은 명사구 형태인 concise writing이 병렬을 완성합니다.',
      en: '"not only analytical reading" pairs symmetrically with "but also concise writing".',
    },
  },
  {
    id: 'grq_inv_1',
    category: 'inversion',
    examStyle: 'TOEFL/IELTS',
    sentence: 'Not only _______ local air quality, but expanded bike lanes also boost foot traffic for neighborhood shops.',
    question: 'Select the correctly inverted structure after fronted "Not only".',
    choices: [
      { key: 'A', text: 'expanded bike lanes improve' },
      { key: 'B', text: 'do expanded bike lanes improve' },
      { key: 'C', text: 'improve expanded bike lanes' },
      { key: 'D', text: 'did improving expanded bike lanes' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '부정어구 "Not only"가 문두에 나오면 [조동사(do) + 주어(expanded bike lanes) + 동사원형(improve)]으로 도치됩니다.',
      en: 'Fronted "Not only" requires auxiliary-subject-verb inversion: "do expanded bike lanes improve".',
    },
  },
  {
    id: 'grq_inv_2',
    category: 'inversion',
    examStyle: 'GRE/Academic',
    sentence: 'Rarely _______ such rapid convergence between independent climate datasets across separate continents.',
    question: 'Choose the correct inverted clause following "Rarely".',
    choices: [
      { key: 'A', text: 'researchers have observed' },
      { key: 'B', text: 'have researchers observed' },
      { key: 'C', text: 'observed researchers' },
      { key: 'D', text: 'researchers observing' },
    ],
    correctAnswer: 'B',
    explanation: {
      ko: '준부정어 Rarely가 문두로 나가면 현재완료 조동사 have가 주어 앞으로 도치되어 "have researchers observed"가 됩니다.',
      en: 'Fronted "Rarely" triggers auxiliary inversion: "have researchers observed".',
    },
  },
];
