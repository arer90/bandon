import {
  EXAM_QUESTION_BANK,
  isShortAnswerMatch,
  type AttemptRecord,
  type ExamQuestion,
  type ExamSection,
} from './examBank';
import type { BilingualText } from '../types/bandon';

export type OtherExam = 'ielts' | 'gre';
export type OtherExamCriterion = {
  label: BilingualText;
  detail: BilingualText;
  positive: BilingualText;
  improvement: BilingualText;
};
export type OtherExamPart = {
  id: string;
  section: ExamSection;
  label: BilingualText;
  measure: BilingualText;
  scoring: BilingualText;
  source: readonly { label: string; url: string }[];
  kind: 'keyed' | 'performed';
  criteria: readonly OtherExamCriterion[];
};

const bilingual = (ko: string, en: string): BilingualText => ({ ko, en });
const criterion = (
  ko: string, en: string, detail: BilingualText, positive: BilingualText, improvement: BilingualText,
): OtherExamCriterion => ({ label: bilingual(ko, en), detail, positive, improvement });

const ieltsScoring = { label: 'IELTS: scoring in detail', url: 'https://ielts.org/take-a-test/your-results/ielts-scoring-in-detail' };
const ieltsWriting = { label: 'IELTS: Writing band descriptors', url: 'https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf' };
const ieltsFormat = 'https://ielts.org/take-a-test/test-types/ielts-academic-test';
const greScoring = { label: 'ETS: how scores are calculated', url: 'https://www.ets.org/gre/test-takers/general-test/scores/understand-scores.html' };
const greFormat = 'https://www.ets.org/gre/test-takers/general-test/prepare/content';
const greAdaptive = bilingual(
  '정답 수를 세고 문항 난이도와 섹션 적응 차이를 보정해 130–170점으로 보고합니다. 아래 연습 정답률을 GRE 점수로 환산하지 않습니다.',
  'ETS counts correct answers and equates forms and adaptive sections onto the 130–170 scale. Practice accuracy below is not a GRE scaled score.',
);
const ieltsRaw = bilingual(
  '정답 1문항당 1점이고, 40문항 원점수를 0–9 밴드로 환산합니다. 정확한 경계는 시험 버전에 따라 달라질 수 있습니다.',
  'Each correct answer earns one mark; the raw total out of 40 is converted to the 0–9 band scale. Exact thresholds can vary by test version.',
);
const ieltsWritingScoring = bilingual(
  '각 Task에서 네 기준의 비중은 동일합니다. 최종 Writing 밴드에는 Task 2의 비중이 더 큽니다.',
  'All four criteria have equal weight within each task. Task 2 has more weight in the final Writing band.',
);
const writtenCoherence = criterion(
  '논리와 연결', 'Coherence and cohesion',
  bilingual('정보를 논리적으로 배열하고 문단과 문장을 매끄럽게 연결합니다.', 'Order information logically and connect sentences and paragraphs clearly.'),
  bilingual('각 문단의 역할이 분명하고 아이디어가 자연스럽게 이어짐', 'Each paragraph has a purpose and ideas follow naturally.'),
  bilingual('접속사를 반복하기 전에 문단별 요점을 한 문장씩 적고 순서를 다듬기', 'Write one main point for each paragraph and reorder them before adding more connectors.'),
);
const lexical = criterion(
  '어휘 자원', 'Lexical resource',
  bilingual('뜻을 정확히 전달할 수 있는 어휘 범위, 맥락에 맞는 쓰임과 바꾸어 말하는 능력을 봅니다.', 'Use a range of precise, appropriate words and paraphrase when needed.'),
  bilingual('문맥에 맞는 단어와 자연스러운 단어 조합을 선택함', 'The word choice and collocations fit the context.'),
  bilingual('낯선 고급 단어를 억지로 쓰기보다 틀린 단어 조합 하나를 문장째 고치기', 'Fix one incorrect collocation in context rather than forcing a rare word into the answer.'),
);
const grammar = criterion(
  '문법 범위와 정확성', 'Grammatical range and accuracy',
  bilingual('문장 구조를 다양하게 사용하되, 문법 오류가 의미 전달을 방해하지 않아야 합니다.', 'Use a range of structures without letting grammar errors obscure the meaning.'),
  bilingual('단문과 복문을 목적에 맞게 사용하고 의미가 쉽게 전달됨', 'Simple and complex structures are used purposefully and the meaning is easy to follow.'),
  bilingual('자주 틀리는 관사·수일치·시제 하나를 골라 다른 문장에서 재검증하기', 'Pick one recurrent article, agreement or tense error and test it in a new sentence.'),
);

export const OTHER_EXAM_CRITERIA: Record<OtherExam, readonly OtherExamPart[]> = {
  ielts: [
    {
      id: 'ielts-reading', section: 'reading', label: bilingual('Reading', 'Reading'),
      measure: bilingual('40문항 · Academic 지문', '40 questions · Academic texts'), scoring: ieltsRaw,
      source: [ieltsScoring, {label:'IELTS: Academic Reading format',url:`${ieltsFormat}/ielts-academic-format-reading`}], kind: 'keyed',
      criteria: [
        criterion('요지와 글의 구조', 'Main ideas and structure',
          bilingual('문단 중심 내용, 제목, 글의 기능과 정보 위치 파악', 'Identify the main ideas, headings, purpose and location of information.'),
          bilingual('예시보다 문단 전체를 설명하는 제목을 고름', 'Choose a heading that covers the paragraph rather than a single example.'),
          bilingual('제목 매칭 전에 문단을 직접 한 줄로 요약하기', 'Write a one-line summary of each paragraph before matching headings.')),
        criterion('정보·주장 검증', 'Verify information and claims',
          bilingual('지문과 진술이 일치하는지, 모순인지, 정보가 없는지 구분', 'Distinguish agreement, contradiction and insufficient information.'),
          bilingual('판단을 뒷받침하는 근거 문장을 정확히 짚음', 'Identify the specific sentence that supports the judgment.'),
          bilingual('비교 근거가 없으면 추측하지 말고 Not Given 검토하기', 'Consider Not Given when the comparison is absent rather than guessing.')),
        criterion('세부와 답안 형식', 'Details and answer format',
          bilingual('필요한 세부를 찾아 단어 수나 숫자 표기 지시 준수', 'Locate the relevant detail and follow word or number limits.'),
          bilingual('질문이 요구한 수치나 표현만 정확히 입력함', 'Enter only the requested figure or phrase.'),
          bilingual('답을 적기 전에 단위와 허용 단어 수를 먼저 표시하기', 'Mark units and the word limit before entering the answer.')),
      ],
    },
    {
      id: 'ielts-listening', section: 'listening', label: bilingual('Listening', 'Listening'),
      measure: bilingual('40문항 · 4개 파트', '40 questions · four parts'), scoring: ieltsRaw,
      source: [ieltsScoring, {label:'IELTS: Listening format',url:`${ieltsFormat}/ielts-academic-format-listening`}], kind: 'keyed',
      criteria: [
        criterion('요지와 세부', 'Main ideas and details',
          bilingual('대화와 강의의 핵심, 장소·날짜·수치 같은 세부 파악', 'Identify main ideas and details such as locations, dates and numbers.'),
          bilingual('여러 수치 중 질문이 지정한 대상의 수치를 고름', 'Pick the figure that belongs to the requested detail.'),
          bilingual('이름·날짜·수치의 대상부터 구분해 메모하기', 'Label notes by the person, date or quantity they refer to.')),
        criterion('화자 관계와 전개', 'Speakers and sequence',
          bilingual('누가 무엇을 말하고 결정이나 설명이 어떻게 이어지는지 파악', 'Track what each person says and how decisions or explanations develop.'),
          bilingual('처음 나온 선택지와 나중에 확정된 답을 구분함', 'Distinguish an initial option from the final decision.'),
          bilingual('정정·역접 신호 뒤의 최종 정보까지 듣기', 'Wait for the final detail after correction or contrast signals.')),
        criterion('입력의 정확성', 'Answer entry',
          bilingual('빈칸이 요구하는 형태, 철자·문법·단어 수 제한 확인', 'Meet the expected form, spelling, grammar and word limit.'),
          bilingual('필요한 단위를 판단하고 요구된 형태 그대로 입력함', 'Use the required format and include units only when appropriate.'),
          bilingual('복수형, 철자, 단어·숫자 제한을 마지막에 각각 확인하기', 'Check plurals, spelling and word or number limits before moving on.')),
      ],
    },
    {
      id: 'ielts-writing-1', section: 'writing', label: bilingual('Writing · Task 1', 'Writing · Task 1'),
      measure: bilingual('Academic 자료 요약 · 150단어 이상', 'Academic visual summary · at least 150 words'), scoring: ieltsWritingScoring,
      source: [ieltsWriting, ieltsScoring, {label:'IELTS: Academic Writing format',url:`${ieltsFormat}/ielts-academic-format-writing`}], kind: 'performed',
      criteria: [
        criterion('과제 달성', 'Task achievement',
          bilingual('자료의 전체 흐름과 핵심 특징을 정확히 골라 비교·요약합니다.', 'Select and accurately summarize or compare the key features of the visual.'),
          bilingual('뚜렷한 개요와 이를 뒷받침하는 정확한 비교가 있음', 'A clear overview is supported by accurate comparisons.'),
          bilingual('수치를 전부 나열하는 대신 주요 추세 두 가지를 개요로 묶기', 'Group two main patterns in the overview instead of listing every figure.')),
        writtenCoherence, lexical, grammar,
      ],
    },
    {
      id: 'ielts-writing-2', section: 'writing', label: bilingual('Writing · Task 2', 'Writing · Task 2'),
      measure: bilingual('주어진 논점에 답하는 에세이 · 250단어 이상', 'Essay addressing an issue · at least 250 words'), scoring: ieltsWritingScoring,
      source: [ieltsWriting, ieltsScoring, {label:'IELTS: Academic Writing format',url:`${ieltsFormat}/ielts-academic-format-writing`}], kind: 'performed',
      criteria: [
        criterion('과제 응답', 'Task response',
          bilingual('문제의 요구를 빠짐없이 답하고 입장을 유지하며 이유와 예로 발전시킵니다.', 'Address the whole prompt and develop a consistent position using reasons and examples.'),
          bilingual('두 부분을 묻는 문제에서 둘 다 답하고 근거가 입장과 연결됨', 'Both parts of a two-part prompt are answered and the support fits the position.'),
          bilingual('누락된 질문에 답하는 문장을 먼저 쓰고 구체적인 근거 한 개 추가하기', 'Answer the missing part directly, then add one concrete supporting reason.')),
        writtenCoherence, lexical, grammar,
      ],
    },
    {
      id: 'ielts-speaking', section: 'speaking', label: bilingual('Speaking', 'Speaking'),
      measure: bilingual('11–14분 · 3개 파트 면접', '11–14-minute interview · three parts'),
      scoring: bilingual('시험관이 네 기준에 같은 비중을 적용해 Speaking 밴드를 산정합니다.', 'An examiner weights the four criteria equally to produce the Speaking band.'),
      source: [ieltsScoring, {label:'IELTS: Speaking format and criteria',url:`${ieltsFormat}/ielts-academic-format-speaking`}], kind: 'performed',
      criteria: [
        criterion('유창성과 일관성', 'Fluency and coherence',
          bilingual('말의 흐름, 멈춤, 순서와 생각을 연결하는 능력을 봅니다.', 'Assess speech flow, pausing, sequencing and how ideas connect.'),
          bilingual('적절한 속도로 계속 말하며 이유와 사례가 잘 이어짐', 'Keep a workable pace and connect a reason with its example.'),
          bilingual('잦은 끊김은 녹음을 듣고 확인한 뒤 한 가지 이유만 30초에 설명하기', 'Check pauses in the recording, then explain a single reason in 30 seconds.')),
        lexical, grammar,
        criterion('발음', 'Pronunciation',
          bilingual('발음, 강세와 억양이 청자가 의미를 이해하는 데 얼마나 도움이 되는지 봅니다.', 'Assess how sounds, stress and intonation help the listener understand.'),
          bilingual('단어와 문장의 강세가 의미를 분명히 전달함', 'Word and sentence stress help convey the intended meaning.'),
          bilingual('억양을 지우려 하기보다 알아듣기 어려웠던 표현을 녹음해 확인하기', 'Replay phrases that were hard to understand rather than trying to remove an accent.')),
      ],
    },
  ],
  gre: [
    {
      id:'gre-verbal',section:'verbal',label:bilingual('Verbal Reasoning', 'Verbal Reasoning'),
      measure:bilingual('2개 섹션 · 27문항','Two sections · 27 questions'),scoring:greAdaptive,
      source:[greScoring,{label:'ETS: Verbal Reasoning question types',url:`${greFormat}/verbal-reasoning.html`},{label:'ETS: General Test structure',url:'https://www.ets.org/gre/test-takers/general-test/prepare/test-structure.html'}],kind:'keyed',
      criteria:[
        criterion('독해', 'Reading Comprehension',
          bilingual('주장, 근거, 추론과 글의 구조를 파악합니다.', 'Recognize claims, evidence, inferences and the structure of a passage.'),
          bilingual('결론을 지문의 근거에 한정함', 'Limit an inference to what the passage supports.'),
          bilingual('범위를 과장하는 선택지를 지문의 표현과 직접 비교하기', 'Compare overstated choices directly with the wording of the passage.')),
        criterion('문장·지문 완성', 'Text Completion',
          bilingual('글 전체의 문맥을 근거로 각 빈칸의 어휘를 선택합니다.', 'Use the whole context to complete each blank.'),
          bilingual('역접이나 인과에 맞는 어조로 빈칸을 채움', 'Match the word’s tone to the contrast or cause in context.'),
          bilingual('선택지를 보기 전에 빈칸에 들어갈 쉬운 표현부터 예측하기', 'Predict a simple word before looking at the choices.')),
        criterion('문장 동등성', 'Sentence Equivalence',
          bilingual('문맥에 맞으면서 완성 문장의 의미가 비슷해지는 두 선택지를 찾습니다.', 'Choose two options that fit the context and yield similar completed meanings.'),
          bilingual('두 단어 모두 문장 전체의 의미를 유지함', 'Both words preserve the meaning of the completed sentence.'),
          bilingual('서로 비슷한 단어인지뿐 아니라 각각을 문장에 넣어 검증하기', 'Check each word in the sentence rather than merely choosing a synonym pair.')),
      ],
    },
    {
      id:'gre-quant',section:'quant',label:bilingual('Quantitative Reasoning','Quantitative Reasoning'),
      measure:bilingual('2개 섹션 · 27문항','Two sections · 27 questions'),scoring:greAdaptive,
      source:[greScoring,{label:'ETS: Quantitative Reasoning content',url:`${greFormat}/quantitative-reasoning.html`},{label:'ETS: General Test structure',url:'https://www.ets.org/gre/test-takers/general-test/prepare/test-structure.html'}],kind:'keyed',
      criteria:[
        criterion('산술과 대수', 'Arithmetic and algebra',
          bilingual('수의 성질, 비율·백분율, 식·부등식과 관계 해석', 'Use number properties, ratios, percentages, equations and inequalities.'),
          bilingual('연속 백분율에 같은 기준값을 잘못 쓰지 않음', 'Use the correct base value for each percentage change.'),
          bilingual('변수가 가질 수 있는 경우와 각 단계 기준값을 먼저 적기', 'Write the allowed cases and the base value for each calculation.')),
        criterion('기하', 'Geometry',
          bilingual('주어진 도형과 조건에서 길이·각·넓이 등을 판단합니다.', 'Reason about length, angles and area from the stated conditions.'),
          bilingual('겉보기 비율이 아니라 명시된 조건을 사용함', 'Use given constraints rather than apparent proportions.'),
          bilingual('그림이 축척에 맞는다고 가정하지 말고 제시된 관계에 표시하기', 'Mark stated relationships instead of assuming the diagram is drawn to scale.')),
        criterion('자료 분석', 'Data analysis',
          bilingual('표와 그래프, 통계, 확률 및 자료의 관계를 해석합니다.', 'Interpret tables, graphs, statistics, probability and relationships in data.'),
          bilingual('단위와 질문이 요구한 집단을 분명히 확인함', 'Identify the correct unit and the relevant group.'),
          bilingual('축, 분모, 비교 기준을 각각 확인한 뒤 계산하기', 'Check the axes, denominator and comparison group before calculating.')),
      ],
    },
    {
      id:'gre-awa',section:'awa',label:bilingual('Analytical Writing','Analytical Writing'),
      measure:bilingual('Analyze an Issue · 30분','Analyze an Issue · 30 minutes'),
      scoring:bilingual('ETS는 한 편의 응답을 총체적으로 보고 0–6점을 0.5점 단위로 보고합니다. 아래 관찰 지표는 각각 별도의 공식 점수가 아닙니다.','ETS rates the essay holistically and reports 0–6 in half-point increments. The observations below are not separate official scores.'),
      source:[greScoring,{label:'ETS: Analyze an Issue scoring guide',url:`${greFormat}/analytical-writing/scoring.html`}],kind:'performed',
      criteria:[
        criterion('지시 대응과 입장','Task and position',
          bilingual('문제의 구체적인 지시를 반영하고 쟁점에 대한 입장을 분명히 합니다.','Answer the specific instructions and articulate a clear position.'),
          bilingual('질문의 조건에 맞는 일관된 입장이 드러남','The position is consistent and responds to the conditions in the prompt.'),
          bilingual('지시문 동사와 조건을 밑줄 긋고 입장 한 문장부터 다시 쓰기','Underline the instruction and conditions, then rewrite the position in one sentence.')),
        criterion('분석과 뒷받침','Analysis and support',
          bilingual('이유나 구체적 예시가 주장에 어떤 방식으로 힘을 더하는지 설명합니다.','Explain how reasons or examples support the position.'),
          bilingual('구체적인 예시와 주장 사이의 연결을 충분히 설명함','The reasoning connects concrete examples to the position.'),
          bilingual('예시 뒤에 “이 사례가 주장을 지지하는 이유”를 한 문장 더 쓰기','Add a sentence after the example explaining why it supports the claim.')),
        criterion('집중도와 구성','Focus and organization',
          bilingual('관련된 생각을 모아 글의 중심에서 벗어나지 않게 전개합니다.','Sustain focus and connect ideas in a logical progression.'),
          bilingual('각 문단이 하나의 논점을 다루고 다음 문단으로 이어짐','Each paragraph advances a distinct point in the argument.'),
          bilingual('문단의 첫 문장만 읽으며 논리의 흐름을 점검하기','Read only the topic sentences and check whether the argument still follows.')),
        criterion('표현과 문장 규범','Language and conventions',
          bilingual('정확한 어휘와 문장, 문법·용법·표기를 사용해 뜻을 명확히 전합니다.','Convey ideas precisely through effective wording and control of grammar, usage and mechanics.'),
          bilingual('추론과 조건이 정확한 어휘와 문장으로 드러남','The wording makes reasons and conditions easy to interpret.'),
          bilingual('의미 해석을 방해하는 문장 하나를 더 짧고 정확하게 다시 쓰기','Rewrite one hard-to-follow sentence so the intended meaning is unambiguous.')),
      ],
    },
  ],
};

const keyedQuestions = new Map(EXAM_QUESTION_BANK
  .filter((question) =>
    (question.exam === 'ielts' && (question.section === 'listening' || question.section === 'reading'))
    || (question.exam === 'gre' && (question.section === 'verbal' || question.section === 'quant')))
  .filter((question) => question.format === 'mcq' || question.format === 'short_answer')
  .map((question) => [question.id, question]));

const normalized = (input: string) => input.trim().replace(/\s+/g, ' ').toUpperCase();
const blank = (input: string) => /^(?:\(\s*)?(?:미응답|blank|no answer|unanswered)(?:\s*\))?$/i.test(input.trim());
export type OtherExamEvidence = { attempt: AttemptRecord; question: ExamQuestion; correct: boolean };

/** App sends newest records first. Keep only the first comparable, submitted result per bank item. */
export function otherExamEvidence(exam: OtherExam, section: ExamSection, attempts: readonly AttemptRecord[]) {
  const seen = new Set<string>();
  const answers: OtherExamEvidence[] = [];
  for (const attempt of attempts) {
    if (!attempt || attempt.exam !== exam || attempt.section !== section || seen.has(attempt.itemId)) continue;
    const q = keyedQuestions.get(attempt.itemId);
    if (!q || q.exam !== exam || q.section !== section) continue;
    if (typeof attempt.correctAnswer !== 'string' || normalized(attempt.correctAnswer) !== normalized(q.correctAnswer)) continue;
    if (typeof attempt.userAnswer !== 'string' || !attempt.userAnswer.trim() || blank(attempt.userAnswer)) continue;
    const isChoice = q.format === 'mcq';
    if (isChoice && !q.choices?.some(c => normalized(c.key) === normalized(attempt.userAnswer))) continue;
    const correct = isChoice
      ? normalized(attempt.userAnswer) === normalized(q.correctAnswer)
      : isShortAnswerMatch(attempt.userAnswer, q);
    seen.add(attempt.itemId);
    answers.push({ attempt, question: q, correct });
  }
  return {
    attempted: answers.length,
    correct: answers.filter(r => r.correct).length,
    positives: answers.filter(r => r.correct),
    improvements: answers.filter(r => !r.correct),
  };
}
