import type { BilingualText, ExamTrack } from '../types/bandon';
import type { ExamSection } from './examBank';

export interface DiagnosticHardQuestion {
  id: string;
  section: ExamSection;
  title: string;
  passage: string;
  audioScript?: string;
  audioUrl?: string;
  question: string;
  choices: { key: string; text: string }[];
  correctAnswer: string;
  patternTag: string;
  patternLabel: BilingualText;
  ruleSummary: BilingualText;
}

export interface DiagnosticFormPool {
  formId: 'A' | 'B' | 'C' | 'D' | 'E';
  themeKo: string;
  themeEn: string;
  rcHard: DiagnosticHardQuestion;
  lcHard: DiagnosticHardQuestion;
  wrPrompt: {
    id: string;
    title: string;
    prompt: string;
    minWords: number;
  };
  spPrompt: {
    id: string;
    title: string;
    prompt: string;
    audioUrl: string;
    speakSec: number;
  };
}

export interface FoundationDiagnosticItem {
  id: string;
  category: 'vocab' | 'grammar' | 'decoding';
  categoryLabel: BilingualText;
  stem: string;
  question: string;
  choices: { key: string; text: string }[];
  correctAnswer: string;
  patternTag: string;
  patternLabel: BilingualText;
  explanation: BilingualText;
}

/**
 * 5 Completely Distinct Randomized Hard Diagnostic Forms (Form A ~ Form E).
 * Stage 1 = 4 Hard Sessions × 3 min each = 12 minutes total.
 * ALL Listening questions are authentic MCQ (no word-filling in TOEFL LC).
 */
export const DIAGNOSTIC_FIVE_FORMS: DiagnosticFormPool[] = [
  {
    formId: 'A',
    themeKo: 'Form A · 도시 마이크로그리드 · 심해 열수구',
    themeEn: 'Form A · Urban Microgrids & Hydrothermal Vents',
    rcHard: {
      id: 'diag_a_rc',
      section: 'reading',
      title: 'Hard RC (3m) — Decentralized Urban Microgrids',
      passage:
        '[1] Municipal planners increasingly deploy solar microgrids to prevent cascading blackouts during extreme heatwaves. Critics note that high-density lithium-iron batteries require substantial upfront capital.\n\n[2] Yet coastal audits show that when a microgrid enters "island mode"—automatically detaching from a damaged regional grid—hospitals avoid millions in spoiled vaccines and halted emergency surgery. Engineers therefore treat microgrids not as a replacement for national transmission lines, but as a resilience layer absorbing peak thermal stress.',
      question:
        'Which of the following best captures the engineers’ view of distributed microgrids in Paragraph 2?',
      choices: [
        { key: 'A', text: 'They will soon render national transmission lines economically obsolete.' },
        { key: 'B', text: 'They serve as a complementary buffer that safeguards critical sites during grid stress.' },
        { key: 'C', text: 'Their battery procurement costs outweigh vaccine savings in coastal clinics.' },
        { key: 'D', text: 'They function reliably only when permanently disconnected from municipal grids.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_rc_contrast',
      patternLabel: { ko: 'RC 하드 · not A but B 대비 추론', en: 'Hard RC · Contrast & Inference' },
      ruleSummary: {
        ko: 'not A but B 구문에서 A(완전 대체)는 함정, B(보완적 회복 계층)가 정답입니다.',
        en: 'In "not A, but B", A is a trap and B defines the author’s exact stance.',
      },
    },
    lcHard: {
      id: 'diag_a_lc',
      section: 'listening',
      title: 'Hard LC (3m) — Deep-Sea Hydrothermal Vents Lecture',
      passage: 'Listen carefully to the marine biology lecture excerpt.',
      audioScript:
        'Today in marine biology, let’s examine deep-sea hydrothermal vents discovered along mid-ocean ridges. Because sunlight never penetrates below a thousand meters, students often assume no complex ecosystem can thrive there. Actually, instead of photosynthesis, vent bacteria rely on chemosynthesis—converting hydrogen sulfide gas from volcanic fissures into organic nutrients. Notice two key adaptations in giant tube worms living around these vents: first, they have no mouth or digestive tract at all; second, their bright red plumes absorb sulfide and deliver it directly to symbiotic bacteria inside their bodies.',
      audioUrl: '/audio/toefl_vent_lecture.mp3',
      question: 'Why does the professor mention giant tube worms’ bright red plumes?',
      choices: [
        { key: 'A', text: 'To illustrate how deep-sea animals attract prey without sunlight' },
        { key: 'B', text: 'To explain how worms supply sulfide to internal bacteria without a digestive tract' },
        { key: 'C', text: 'To prove that photosynthesis still occurs weakly below 1,000 meters' },
        { key: 'D', text: 'To contrast volcanic vents with shallow coral reef predators' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_lc_function',
      patternLabel: { ko: 'LC 하드 · 강의 세부 기능·인과 청취', en: 'Hard LC · Lecture Function' },
      ruleSummary: {
        ko: '생물학 강의에서 기관(plumes) 뒤 동사(absorb/deliver)를 기능과 연결하세요.',
        en: 'Link biological structures directly to the action verbs that immediately follow.',
      },
    },
    wrPrompt: {
      id: 'diag_a_wr',
      title: 'Hard WR (3m) — Municipal Energy Investment',
      prompt:
        'Should municipal governments prioritize funding decentralized renewable microgrids over expanding urban highways? Write 4–5 focused sentences including one counterargument and a concrete example.',
      minWords: 55,
    },
    spPrompt: {
      id: 'diag_a_sp',
      title: 'Hard SP (45s) — Evidence-Driven Change',
      prompt:
        'Describe one project or experience where new evidence changed your original decision. Explain what you expected at first and why you pivoted.',
      audioUrl: '/audio/diag_sp_prompt.mp3',
      speakSec: 45,
    },
  },
  {
    formId: 'B',
    themeKo: 'Form B · 산호 공생 적응 · 도시 조류 음향학',
    themeEn: 'Form B · Coral Symbiosis & Urban Bioacoustics',
    rcHard: {
      id: 'diag_b_rc',
      section: 'reading',
      title: 'Hard RC (3m) — Thermal Adaptation in Reef Corals',
      passage:
        '[1] Rising sea-surface temperatures routinely trigger coral bleaching, wherein corals expel symbiotic algae that supply most of their metabolic energy. Early models assumed all reefs shared an identical thermal threshold.\n\n[2] Recent field experiments in the Red Sea, however, demonstrate that corals harboring heat-tolerant algal clades withstand temperatures two degrees warmer—at a measurable trade-off: slower skeletal calcification during cooler winter months. Conservation biologists caution that while heat-tolerant symbionts buy valuable time, they cannot substitute for rapid global emissions cuts.',
      question:
        'What trade-off is associated with corals that host heat-tolerant algal clades?',
      choices: [
        { key: 'A', text: 'They expel their symbiotic algae even during normal winter temperatures.' },
        { key: 'B', text: 'They grow their calcium skeletons more slowly during cooler periods.' },
        { key: 'C', text: 'They completely eliminate the need to curb global greenhouse emissions.' },
        { key: 'D', text: 'They survive only in deep waters outside the Red Sea.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_rc_tradeoff',
      patternLabel: { ko: 'RC 하드 · 학술 지문 양면성·트레이드오프', en: 'Hard RC · Scientific Trade-Off' },
      ruleSummary: {
        ko: '대시(—) 뒤 `at a measurable trade-off:` 표현 바로 뒤가 핵심 정답입니다.',
        en: 'Words like "trade-off" or "at the cost of" directly flag tested limitations.',
      },
    },
    lcHard: {
      id: 'diag_b_lc',
      section: 'listening',
      title: 'Hard LC (3m) — Urban Traffic Noise & Songbirds',
      passage: 'Listen carefully to the urban ecology seminar excerpt.',
      audioScript:
        'In urban ecology today, notice how European blackbirds adapt their dawn chorus in noisy city centers. Because low-frequency traffic rumble masks lower pitches, city birds shift their songs upward in frequency and sing earlier—before rush hour peaks. While that acoustic shift keeps their mating calls audible, researchers found it carries a hidden cost: higher-pitched notes attenuate faster through dense buildings, shrinking the territory a single male can effectively defend.',
      audioUrl: '/audio/diag_lc_form_b.mp3',
      question: 'According to the lecture, what is the unintended drawback of city blackbirds singing at higher frequencies?',
      choices: [
        { key: 'A', text: 'Their songs overlap more heavily with low-frequency truck engines.' },
        { key: 'B', text: 'Higher notes weaken more rapidly around buildings, reducing effective territory size.' },
        { key: 'C', text: 'They are forced to delay singing until after morning rush hour ends.' },
        { key: 'D', text: 'Female birds can no longer distinguish urban calls from rural calls.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_lc_cost',
      patternLabel: { ko: 'LC 하드 · 숨겨진 부작용(Hidden Cost) 청취', en: 'Hard LC · Hidden Cost Signal' },
      ruleSummary: {
        ko: '`carries a hidden cost:`처럼 반전/비용 신호어 직후 문장이 1순위 출제 포인트입니다.',
        en: 'Track "hidden cost" or "drawback" signposts to capture lecture cause-effect items.',
      },
    },
    wrPrompt: {
      id: 'diag_b_wr',
      title: 'Hard WR (3m) — Remote Work & Team Innovation',
      prompt:
        'Some executives argue that permanent remote work weakens spontaneous innovation, while employees cite higher focus and lower commuting stress. State your nuanced position with one concession.',
      minWords: 55,
    },
    spPrompt: {
      id: 'diag_b_sp',
      title: 'Hard SP (45s) — Solving a Technical Bottleneck',
      prompt:
        'Tell me about a time when an unexpected technical or logistical problem stalled your group. How did you diagnose the root cause and resolve it?',
      audioUrl: '/audio/diag_sp_form_b.mp3',
      speakSec: 45,
    },
  },
  {
    formId: 'C',
    themeKo: 'Form C · 청동기 주석 교역 · 디지털 독해 인지부하',
    themeEn: 'Form C · Bronze Age Trade & Cognitive Load',
    rcHard: {
      id: 'diag_c_rc',
      section: 'reading',
      title: 'Hard RC (3m) — Bronze Age Tin Supply Chains',
      passage:
        '[1] Manufacturing durable bronze required alloying abundant copper with roughly ten percent tin—a metal geologically scarce across the eastern Mediterranean. Historians once presumed palace treasuries acquired tin through direct royal expeditions.\n\n[2] Isotope analysis of ingots recovered from Bronze Age shipwrecks overturns that assumption: tin traveled thousands of kilometers from Central Asia and Cornwall via decentralized chains of merchant intermediaries. Far from operating in isolation, ancient city-states depended on fragile long-distance trade networks remarkably vulnerable to political upheaval.',
      question:
        'What did isotope analysis of shipwreck ingots reveal that challenged earlier historical assumptions?',
      choices: [
        { key: 'A', text: 'Copper was far rarer in the eastern Mediterranean than tin.' },
        { key: 'B', text: 'Tin arrived through multi-step merchant networks rather than direct royal expeditions.' },
        { key: 'C', text: 'Bronze Age palaces manufactured bronze exclusively from recycled weapons.' },
        { key: 'D', text: 'Long-distance ancient trade was unaffected by regional political conflict.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_rc_overturn',
      patternLabel: { ko: 'RC 하드 · 통념 반박(Overturn Assumption)', en: 'Hard RC · Refuted Assumption' },
      ruleSummary: {
        ko: '`once presumed ... overturns that assumption` 구조에서 새 증거가 뒤집은 핵심을 잡으세요.',
        en: 'Whenever new evidence "overturns" an earlier assumption, the new finding is the key.',
      },
    },
    lcHard: {
      id: 'diag_c_lc',
      section: 'listening',
      title: 'Hard LC (3m) — Screen Skimming & Deep Comprehension',
      passage: 'Listen carefully to the cognitive psychology lecture excerpt.',
      audioScript:
        'Cognitive psychologists comparing print and screen reading noticed a subtle pattern. When participants read short factual news items, accuracy on screens matched paper almost identically. Yet on lengthy, multi-argument texts over a thousand words, screen readers systematically overestimated their own comprehension—a bias called the screen inferiority effect—largely because scrolling disrupts spatial landmarks like remembering whether a key claim sat at the top-left of a page.',
      audioUrl: '/audio/diag_lc_form_c.mp3',
      question: 'According to the professor, why does scrolling hurt comprehension on long complex texts?',
      choices: [
        { key: 'A', text: 'Backlit screens cause severe fatigue within the first two minutes.' },
        { key: 'B', text: 'Scrolling removes fixed spatial cues that help readers mentally map where claims appeared.' },
        { key: 'C', text: 'Screen readers spend twice as long reading short news items.' },
        { key: 'D', text: 'Paper books always contain fewer competing arguments than digital articles.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_lc_mechanism',
      patternLabel: { ko: 'LC 하드 · 심리학 실험 원인 메커니즘', en: 'Hard LC · Experimental Mechanism' },
      ruleSummary: {
        ko: '실험 비교 강의에서는 `largely because ...` 뒤에 나오는 인지 메커니즘을 정확히 포착하세요.',
        en: 'In psychology lectures, "largely because..." introduces the exact causal mechanism tested.',
      },
    },
    wrPrompt: {
      id: 'diag_c_wr',
      title: 'Hard WR (3m) — AI Tutors vs Live University Seminars',
      prompt:
        'As AI tutors become widely available, should universities reduce traditional lecture hours in favor of small discussion seminars? Address the strongest objection to your view.',
      minWords: 55,
    },
    spPrompt: {
      id: 'diag_c_sp',
      title: 'Hard SP (45s) — Navigating Team Disagreement',
      prompt:
        'Recall a time when you disagreed with a teammate or supervisor about the best approach to an assignment. How did you handle the disagreement?',
      audioUrl: '/audio/diag_sp_form_c.mp3',
      speakSec: 45,
    },
  },
  {
    formId: 'D',
    themeKo: 'Form D · 북극 영구동토층 · 고대 원형극장 음향학',
    themeEn: 'Form D · Arctic Permafrost & Ancient Acoustics',
    rcHard: {
      id: 'diag_d_rc',
      section: 'reading',
      title: 'Hard RC (3m) — Permafrost Thaw & Abrupt Slumping',
      passage:
        '[1] Climate projections long modeled Arctic permafrost thaw as a gradual top-down process advancing a few centimeters each summer. Under that linear view, carbon locked in deep frozen soils would release slowly over centuries.\n\n[2] Satellite lidar surveys across Siberia and Alaska, however, document "abrupt thaw"—where melting ice wedges collapse entire hillslopes within weeks, exposing ancient organic carbon to microbes years ahead of schedule. Although abrupt thaw affects less than twenty percent of Arctic terrain, scientists estimate it could double near-term methane and CO2 emissions from northern soils.',
      question:
        'Why do researchers consider "abrupt thaw" disproportionately significant despite covering under 20% of Arctic terrain?',
      choices: [
        { key: 'A', text: 'It freezes shallow soils deeper than gradual summer warming.' },
        { key: 'B', text: 'Rapid hillslope collapse exposes deep organic carbon early, potentially doubling near-term emissions.' },
        { key: 'C', text: 'Satellite lidar cannot detect gradual top-down permafrost melting.' },
        { key: 'D', text: 'It occurs exclusively along coastal shipping corridors in Alaska.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_rc_proportion',
      patternLabel: { ko: 'RC 하드 · 비율 대비 파급력 (Although X, Y)', en: 'Hard RC · Disproportionate Impact' },
      ruleSummary: {
        ko: '`Although abrupt thaw affects <20%, it could double...` 양보절 뒤 주절이 정답의 핵심입니다.',
        en: 'Focus on the main clause immediately following an "Although" concession.',
      },
    },
    lcHard: {
      id: 'diag_d_lc',
      section: 'listening',
      title: 'Hard LC (3m) — Acoustics of the Theater of Epidaurus',
      passage: 'Listen carefully to the architectural acoustics lecture excerpt.',
      audioScript:
        'Visitors to the ancient Greek theater of Epidaurus are often amazed that a whisper on stage is audible from the top row sixty meters away. Tour guides frequently credit prevailing wind currents or theater masks. Actually, acoustic measurements revealed the secret lies in the corrugated limestone seating rows: their spacing acts as an acoustic filter that suppresses low-frequency background murmur—wind rustle and crowd chatter—while preserving higher-frequency speech harmonics.',
      audioUrl: '/audio/diag_lc_form_d.mp3',
      question: 'According to modern measurements, what actually enables clear speech projection at Epidaurus?',
      choices: [
        { key: 'A', text: 'Consistent hillside winds that carry actors’ voices upward' },
        { key: 'B', text: 'Bronze megaphones concealed inside ancient performance masks' },
        { key: 'C', text: 'Stepped limestone seats that filter out low-frequency background noise' },
        { key: 'D', text: 'Wooden stage roofs that reflect sound waves horizontally' },
      ],
      correctAnswer: 'C',
      patternTag: 'diag_lc_mythbust',
      patternLabel: { ko: 'LC 하드 · 통설 반박(Actually...) 청취', en: 'Hard LC · Myth-Busting Lecture' },
      ruleSummary: {
        ko: '가이드 통설(`wind / masks`)은 오답 함정, `Actually` 뒤의 과학적 원인이 정답입니다.',
        en: 'Dismiss tour-guide myths and anchor on the explanation right after "Actually".',
      },
    },
    wrPrompt: {
      id: 'diag_d_wr',
      title: 'Hard WR (3m) — Urban Congestion Pricing',
      prompt:
        'Many megacities charge private cars congestion fees to enter downtown zones and reinvest revenue into public transit. Do the environmental benefits justify the financial burden on commuters?',
      minWords: 55,
    },
    spPrompt: {
      id: 'diag_d_sp',
      title: 'Hard SP (45s) — Learning Outside Your Field',
      prompt:
        'Describe a skill or subject outside your primary major or job that proved unexpectedly valuable to you. Give a concrete situation where you used it.',
      audioUrl: '/audio/diag_sp_form_d.mp3',
      speakSec: 45,
    },
  },
  {
    formId: 'E',
    themeKo: 'Form E · 공중보건 행동 넛지 · 외계행성 대기 분광학',
    themeEn: 'Form E · Behavioral Nudges & Exoplanet Spectra',
    rcHard: {
      id: 'diag_e_rc',
      section: 'reading',
      title: 'Hard RC (3m) — Limits of Behavioral Nudges in Public Health',
      passage:
        '[1] Policymakers widely embrace low-cost "nudges"—such as placing fruit at eye level in cafeterias or sending text reminders for vaccinations—because they steer choices without restricting freedom.\n\n[2] Large-scale meta-analyses, however, reveal a sharp boundary: nudges reliably improve simple one-off actions like appointment attendance, yet fail to reverse structural barriers such as unaffordable transit or food deserts. Behavioral economists therefore warn that treating nudges as a substitute for systemic policy investment risks delaying durable reform.',
      question:
        'According to Paragraph 2, what is the main limitation of behavioral nudges identified by meta-analyses?',
      choices: [
        { key: 'A', text: 'They illegally restrict individual consumer choice in public cafeterias.' },
        { key: 'B', text: 'They work for simple discrete actions but cannot solve deep structural barriers.' },
        { key: 'C', text: 'They cost more to administer than building new public transit lines.' },
        { key: 'D', text: 'They have no measurable effect on vaccination appointment reminders.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_rc_boundary',
      patternLabel: { ko: 'RC 하드 · 정책 효과의 한계선 구분', en: 'Hard RC · Scope & Boundary' },
      ruleSummary: {
        ko: '`reliably improve X, yet fail to reverse Y`에서 적용 가능 범위와 한계선을 정확히 나누세요.',
        en: 'Separate where a method works (X) from where it fails (Y) after "yet".',
      },
    },
    lcHard: {
      id: 'diag_e_lc',
      section: 'listening',
      title: 'Hard LC (3m) — Transit Spectroscopy of Exoplanets',
      passage: 'Listen carefully to the astronomy lecture excerpt.',
      audioScript:
        'How can astronomers tell what gases wrap around a planet orbiting a star hundreds of light-years away? During a transit—when the planet crosses directly in front of its host star—a tiny fraction of starlight filters through the planet’s upper atmosphere. Because each molecule like water vapor or methane absorbs very specific wavelengths, those missing dark lines in the star’s spectrum act like a chemical barcode, though thick high-altitude cloud decks can sometimes flatten the signal and hide lower gases.',
      audioUrl: '/audio/diag_lc_form_e.mp3',
      question: 'What factor can interfere with astronomers reading an exoplanet’s atmospheric "chemical barcode"?',
      choices: [
        { key: 'A', text: 'Water vapor absorbs every wavelength uniformly without leaving dark lines.' },
        { key: 'B', text: 'Dense high-altitude cloud decks can flatten spectral absorption features.' },
        { key: 'C', text: 'Host stars stop emitting visible light whenever a planet transits.' },
        { key: 'D', text: 'Methane molecules exist only on planets within ten light-years of Earth.' },
      ],
      correctAnswer: 'B',
      patternTag: 'diag_lc_caveat',
      patternLabel: { ko: 'LC 하드 · 문장 말미 단서(though...) 포착', en: 'Hard LC · Trailing Caveat' },
      ruleSummary: {
        ko: '강의 마지막 절에 붙는 `though ...` 예외/방해 요인은 고난도 세부 문항의 단골 정답입니다.',
        en: 'Never tune out the final "though..." clause — it frequently holds the hard detail answer.',
      },
    },
    wrPrompt: {
      id: 'diag_e_wr',
      title: 'Hard WR (3m) — Public Funding for Basic vs Applied Science',
      prompt:
        'Should public research funding prioritize applied technologies with immediate commercial use, or long-term basic science with uncertain outcomes? Support your answer with a clear counterargument.',
      minWords: 55,
    },
    spPrompt: {
      id: 'diag_e_sp',
      title: 'Hard SP (45s) — Decision Under Tight Deadline',
      prompt:
        'Describe a situation where you had to make an important decision with incomplete information under a tight deadline. What guided your choice?',
      audioUrl: '/audio/diag_sp_form_e.mp3',
      speakSec: 45,
    },
  },
];

/**
 * Stage 2: UNTIMED Foundation Diagnostic Pool (어휘 · 문법 · 문장해독)
 * Shuffled on every start — learner solves as many as they want with NO timer pressure.
 */
export const FOUNDATION_DIAGNOSTIC_POOL: FoundationDiagnosticItem[] = [
  {
    id: 'fnd_voc_1',
    category: 'vocab',
    categoryLabel: { ko: '기초 어휘', en: 'Core Vocab' },
    stem: 'Strict emissions rules helped MITIGATE urban air pollution within five years.',
    question: 'Choose the closest meaning to MITIGATE in context:',
    choices: [
      { key: 'A', text: 'intensify or worsen' },
      { key: 'B', text: 'reduce the severity of' },
      { key: 'C', text: 'postpone indefinitely' },
      { key: 'D', text: 'measure accurately' },
    ],
    correctAnswer: 'B',
    patternTag: 'foundation_vocab',
    patternLabel: { ko: '기초 진단 · 학술 핵심 어휘', en: 'Foundation · Academic Vocabulary' },
    explanation: {
      ko: 'mitigate는 부정적 영향·심각성을 완화하다(reduce the severity of, B)입니다.',
      en: '"mitigate" means to lessen or reduce severity (B).',
    },
  },
  {
    id: 'fnd_voc_2',
    category: 'vocab',
    categoryLabel: { ko: '기초 어휘', en: 'Core Vocab' },
    stem: 'Because the fossil record is fragmentary, any timeline remains TENTATIVE.',
    question: 'What does TENTATIVE mean in this sentence?',
    choices: [
      { key: 'A', text: 'subject to change and not yet final' },
      { key: 'B', text: 'widely verified by multiple labs' },
      { key: 'C', text: 'irreversible and permanent' },
      { key: 'D', text: 'mathematically impossible' },
    ],
    correctAnswer: 'A',
    patternTag: 'foundation_vocab',
    patternLabel: { ko: '기초 진단 · 학술 핵심 어휘', en: 'Foundation · Academic Vocabulary' },
    explanation: {
      ko: 'fragmentary(단편적인)와 호응하므로 tentative는 잠정적인·변경 가능한(A) 뜻입니다.',
      en: '"tentative" means provisional / subject to change (A).',
    },
  },
  {
    id: 'fnd_voc_3',
    category: 'vocab',
    categoryLabel: { ko: '기초 어휘', en: 'Core Vocab' },
    stem: 'Prolonged drought can EXACERBATE regional water conflicts.',
    question: 'Choose the closest meaning to EXACERBATE:',
    choices: [
      { key: 'A', text: 'resolve peacefully' },
      { key: 'B', text: 'make an existing problem worse' },
      { key: 'C', text: 'predict with precision' },
      { key: 'D', text: 'distribute evenly' },
    ],
    correctAnswer: 'B',
    patternTag: 'foundation_vocab',
    patternLabel: { ko: '기초 진단 · 학술 핵심 어휘', en: 'Foundation · Academic Vocabulary' },
    explanation: {
      ko: 'exacerbate는 기존 문제를 더욱 악화시키다(B)입니다.',
      en: '"exacerbate" means to worsen an already bad condition (B).',
    },
  },
  {
    id: 'fnd_voc_4',
    category: 'vocab',
    categoryLabel: { ko: '기초 어휘', en: 'Core Vocab' },
    stem: 'The two independent surveys yielded CORROBORATING evidence.',
    question: 'What does CORROBORATING mean?',
    choices: [
      { key: 'A', text: 'contradicting' },
      { key: 'B', text: 'confirming and supporting' },
      { key: 'C', text: 'fabricating' },
      { key: 'D', text: 'overlooking' },
    ],
    correctAnswer: 'B',
    patternTag: 'foundation_vocab',
    patternLabel: { ko: '기초 진단 · 학술 핵심 어휘', en: 'Foundation · Academic Vocabulary' },
    explanation: {
      ko: 'corroborate는 기존 주장·증거를 뒷받침하고 확증하다(B)입니다.',
      en: '"corroborating" means confirming or supporting evidence (B).',
    },
  },
  {
    id: 'fnd_grm_1',
    category: 'grammar',
    categoryLabel: { ko: '핵심 문법', en: 'Core Grammar' },
    stem: 'Not only _____ energy costs, but the renovation also improved classroom ventilation.',
    question: 'Select the grammatically correct completion:',
    choices: [
      { key: 'A', text: 'the sensors lowered' },
      { key: 'B', text: 'did the sensors lower' },
      { key: 'C', text: 'lowered the sensors' },
      { key: 'D', text: 'were the sensors lower' },
    ],
    correctAnswer: 'B',
    patternTag: 'foundation_grammar',
    patternLabel: { ko: '기초 진단 · 도치·어순 문법', en: 'Foundation · Inversion & Syntax' },
    explanation: {
      ko: '부정어구 `Not only`가 문두에 오면 조동사 도치(`did + S + 동사원형`, B)가 필수입니다.',
      en: 'Fronted "Not only" requires auxiliary inversion: "did the sensors lower" (B).',
    },
  },
  {
    id: 'fnd_grm_2',
    category: 'grammar',
    categoryLabel: { ko: '핵심 문법', en: 'Core Grammar' },
    stem: 'The advisor asked whether the students _____ the revised safety form before Friday.',
    question: 'Select the correct indirect-question structure:',
    choices: [
      { key: 'A', text: 'had submitted' },
      { key: 'B', text: 'did they submit' },
      { key: 'C', text: 'have been submit' },
      { key: 'D', text: 'submitting' },
    ],
    correctAnswer: 'A',
    patternTag: 'foundation_grammar',
    patternLabel: { ko: '기초 진단 · 간접의문문·시제 문법', en: 'Foundation · Indirect Clauses' },
    explanation: {
      ko: 'whether 간접의문문은 평서문 어순(S+V)을 쓰며 과거 시점 이전 완료는 `had submitted`(A)입니다.',
      en: 'Indirect "whether" clauses use statement order with past perfect "had submitted" (A).',
    },
  },
  {
    id: 'fnd_grm_3',
    category: 'grammar',
    categoryLabel: { ko: '핵심 문법', en: 'Core Grammar' },
    stem: '_____ the high initial installation cost, solar microgrids pay for themselves within six years.',
    question: 'Choose the correct connector for a noun phrase:',
    choices: [
      { key: 'A', text: 'Although' },
      { key: 'B', text: 'Despite' },
      { key: 'C', text: 'Whereas' },
      { key: 'D', text: 'Even though' },
    ],
    correctAnswer: 'B',
    patternTag: 'foundation_grammar',
    patternLabel: { ko: '기초 진단 · 접속사 vs 전치사', en: 'Foundation · Conjunction vs Preposition' },
    explanation: {
      ko: '뒤에 동사 없는 명사구(`the high initial installation cost`)가 오므로 전치사 `Despite`(B)가 정답입니다.',
      en: 'Use preposition "Despite" before a noun phrase; "Although/Whereas" require a full clause (B).',
    },
  },
  {
    id: 'fnd_dec_1',
    category: 'decoding',
    categoryLabel: { ko: '문장 해독', en: 'Sentence Decoding' },
    stem: 'Far from discouraging local commerce, pedestrian-only plazas increased retail foot traffic by 24 percent.',
    question: 'What does this sentence accurately mean?',
    choices: [
      { key: 'A', text: 'Pedestrian plazas seriously harmed nearby retail stores.' },
      { key: 'B', text: 'Pedestrian plazas did NOT hurt commerce; instead, they boosted foot traffic by 24%.' },
      { key: 'C', text: 'Local commerce was relocated far away from pedestrian plazas.' },
      { key: 'D', text: 'Foot traffic fell by 24% once cars were banned.' },
    ],
    correctAnswer: 'B',
    patternTag: 'foundation_decoding',
    patternLabel: { ko: '기초 진단 · 부정·양보 구문 해독', en: 'Foundation · Sentence Decoding' },
    explanation: {
      ko: '`Far from -ing`은 "~하기는커녕 정반대로"라는 강한 부정 구문입니다(B).',
      en: '"Far from -ing" means "not at all; on the contrary" (B).',
    },
  },
  {
    id: 'fnd_dec_2',
    category: 'decoding',
    categoryLabel: { ko: '문장 해독', en: 'Sentence Decoding' },
    stem: 'Had municipal officials upgraded the storm drains earlier, the coastal subway stations would not have flooded.',
    question: 'Which statement matches the real factual outcome implied by this sentence?',
    choices: [
      { key: 'A', text: 'Officials upgraded the drains early, so no flooding occurred.' },
      { key: 'B', text: 'Officials did NOT upgrade the drains in time, and the stations flooded.' },
      { key: 'C', text: 'Subway stations will never flood even without storm drains.' },
      { key: 'D', text: 'Officials refused to build coastal subway stations.' },
    ],
    correctAnswer: 'B',
    patternTag: 'foundation_decoding',
    patternLabel: { ko: '기초 진단 · 가정법 도치 해독', en: 'Foundation · Inverted Conditional Decoding' },
    explanation: {
      ko: '`Had S + p.p., S would not have p.p.`는 과거 사실의 반대 가정법이므로 실제로는 배수관을 제때 고치지 못해 침수됨(B)을 뜻합니다.',
      en: 'Inverted 3rd conditional implies the opposite happened: drains were not upgraded and flooding occurred (B).',
    },
  },
  {
    id: 'fnd_dec_3',
    category: 'decoding',
    categoryLabel: { ko: '문장 해독', en: 'Sentence Decoding' },
    stem: 'The study’s sample size was small enough to warrant caution, yet the effect was too consistent across clinics to dismiss as mere noise.',
    question: 'How does the author evaluate the study’s findings?',
    choices: [
      { key: 'A', text: 'Completely worthless because the sample size was small.' },
      { key: 'B', text: 'Conclusive beyond any doubt with no need for further checks.' },
      { key: 'C', text: 'Needs caution due to small sample size, but too consistent to ignore.' },
      { key: 'D', text: 'Inconsistent across clinics and probably measurement noise.' },
    ],
    correctAnswer: 'C',
    patternTag: 'foundation_decoding',
    patternLabel: { ko: '기초 진단 · 학술 문장 논조 해독', en: 'Foundation · Academic Tone Decoding' },
    explanation: {
      ko: '표본이 작아 신중해야 하지만(`warrant caution`), 여러 병원에서 일관되게 나타나 무시할 수 없다(`too consistent to dismiss`, C)는 균형 논조입니다.',
      en: 'The author balances caution (small sample) with credibility (consistent across clinics) (C).',
    },
  },
];

export function pickRandomDiagnosticForm(excludeFormId?: string): DiagnosticFormPool {
  const candidates = excludeFormId
    ? DIAGNOSTIC_FIVE_FORMS.filter((f) => f.formId !== excludeFormId)
    : DIAGNOSTIC_FIVE_FORMS;
  const idx = Math.floor(Math.random() * candidates.length);
  return candidates[idx] ?? DIAGNOSTIC_FIVE_FORMS[0];
}

export function shuffleFoundationPool(): FoundationDiagnosticItem[] {
  const copy = [...FOUNDATION_DIAGNOSTIC_POOL];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getExamAdaptedSectionLabel(exam: ExamTrack, sec: ExamSection): string {
  if (exam === 'gre') {
    if (sec === 'reading') return 'VR · Verbal Reading';
    if (sec === 'listening') return 'VR · Argument Analysis';
    if (sec === 'writing') return 'AWA · Issue Essay';
  }
  return sec.toUpperCase();
}
