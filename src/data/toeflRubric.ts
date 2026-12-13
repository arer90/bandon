import { TASK, type Track } from './toefl2026';

/**
 * ETS's public 2026 task descriptions/rubrics, summarized for study.
 * The diagnostic facets below are BandOn's teaching breakdown, not independent
 * ETS subscores and not an algorithm for calculating official TOEFL bands.
 */
type Localized = { ko: string; en: string };
export type RubricCriterionId =
  | 'word_form' | 'context' | 'purpose' | 'detail' | 'inference' | 'text_structure'
  | 'vocabulary' | 'response_fit' | 'speaker_intent' | 'action' | 'main_idea' | 'syntax'
  | 'task_fulfillment' | 'elaboration' | 'organization' | 'register' | 'language' | 'mechanics'
  | 'reproduction' | 'meaning_preservation' | 'intelligibility' | 'delivery';

export type RubricCriterion = {
  id: RubricCriterionId;
  label: Localized;
  description: Localized;
  /** Minimal input format required; availability alone is not evidence of a result. */
  evidence: 'objective' | 'text' | 'transcript' | 'audio';
  strengthCue: Localized;
  weaknessCue: Localized;
  coachingTip: Localized;
};

export type RubricAnchor = { score: 0 | 1 | 2 | 3 | 4 | 5; description: Localized };
export type TaskRubric = {
  task: string;
  track: Track;
  kind: 'keyed' | 'holistic';
  summary: Localized;
  officialScoring: Localized;
  sourceUrl: string;
  criteria: readonly RubricCriterion[];
  /** Summary of official whole-response score levels; never a set of point values for facets. */
  anchors?: readonly RubricAnchor[];
};

const l = (ko: string, en: string): Localized => ({ko, en});
const C = (
  id: RubricCriterionId,
  evidence: RubricCriterion['evidence'],
  label: Localized,
  description: Localized,
  strengthCue: Localized,
  weaknessCue: Localized,
  coachingTip: Localized,
): RubricCriterion => ({ id, label, description, evidence, strengthCue, weaknessCue, coachingTip });

const wordForm = C('word_form','objective',
  l('어형·철자','Word form and spelling'),
  l('문장에 맞는 품사·시제·수와 철자를 적용해 빠진 글자를 완성합니다.','Supply the missing letters to produce the required part of speech, inflection, and spelling.'),
  l('문장 구조에 맞는 어미까지 정확함','The ending also fits the grammar of the sentence.'),
  l('어근은 맞지만 굴절 어미나 철자가 틀림','The root is recognizable, but its ending or spelling is wrong.'),
  l('빈칸 앞뒤의 관사·조동사·수 일치부터 확인하세요.','Check articles, auxiliaries, and number agreement before filling the gap.'));

const context = C('context','objective',
  l('문장·문맥 적합성','Fit to the surrounding context'),
  l('문법적으로 가능할 뿐 아니라 앞뒤 내용의 흐름에 맞는 표현을 고릅니다.','Choose wording that is grammatical and fits the surrounding ideas.'),
  l('앞뒤 문맥과 답의 의미가 일치함','The answer makes sense in context.'),
  l('철자는 맞지만 내용이나 상대의 말에 어울리지 않음','The wording is well formed but does not fit the text or the other speaker’s turn.'),
  l('빈칸이 있는 문장과 앞 문장을 함께 소리 내 읽어 보세요.','Read the target sentence and the one before it together.'));

const purpose = C('purpose','objective',
  l('목적·대상','Purpose and audience'),
  l('글이나 공지가 왜 쓰였는지, 누구를 대상으로 하는지 파악합니다.','Identify why the notice or text was produced and whom it addresses.'),
  l('제목이나 첫 문장과 실제 행동 요청을 연결함','Connects the heading or opening to the requested action.'),
  l('주제는 알지만 안내 대상이나 작성 이유를 놓침','Recognizes the topic but misses its audience or communicative purpose.'),
  l('누가, 누구에게, 왜 말하는지 한 줄로 정리하세요.','Summarize who is communicating, to whom, and why.'));

const mainIdea = C('main_idea','objective',
  l('핵심 주제·요지','Main idea and gist'),
  l('지문·대화·강의의 중심 주장이나 상황을 세부 사례와 구분합니다.','Separate the central claim or situation from examples and details.'),
  l('전체를 포괄하는 핵심을 찾음','Identifies the point that covers the whole stimulus.'),
  l('기억에 남는 한 가지 예를 전체 요지로 착각함','Mistakes one memorable example for the main point.'),
  l('선택지를 보기 전에 전체 내용을 한 문장으로 요약하세요.','Summarize the whole stimulus in one sentence before viewing the choices.'));

const detail = C('detail','objective',
  l('핵심 세부 정보','Supporting details'),
  l('시간·조건·근거 사실 등 명시된 정보를 찾아 정확히 대응시킵니다.','Locate and match stated details such as time, conditions, or supporting facts.'),
  l('질문한 대상과 조건 모두 일치함','Matches both the entity and the stated condition.'),
  l('같은 단어가 나오지만 해당 시간·조건은 다름','Chooses overlapping language attached to the wrong time or condition.'),
  l('선택지의 숫자·조건이 지문이나 음원에서 무엇을 수식하는지 확인하세요.','Check exactly what each number or condition applies to.'));

const inference = C('inference','objective',
  l('근거 있는 추론','Evidence-based inference'),
  l('직접 나오지 않은 의미를 주어진 단서에서 도출하되 과도하게 단정하지 않습니다.','Infer what the stimulus implies without going further than its evidence allows.'),
  l('명시된 단서로 뒷받침되는 결론을 선택함','Selects a conclusion supported by the stated clues.'),
  l('일반 상식이나 가능성만으로 답을 정함','Chooses a merely plausible answer that is not supported by the stimulus.'),
  l('결론을 정하기 전에 근거가 되는 짧은 문장을 하나 찾으세요.','Find one supporting sentence before choosing the conclusion.'));

const structure = C('text_structure','objective',
  l('구조·문장의 역할','Structure and rhetorical function'),
  l('대조·인과·예시가 전체 설명에서 어떤 역할을 하는지 파악합니다.','Identify how contrast, cause and effect, or examples advance the explanation.'),
  l('사례 자체와 사례를 든 이유를 구분함','Separates what an example says from why it was included.'),
  l('언급된 내용을 알아도 문장이나 사례의 역할을 놓침','Recognizes the detail but misses its role in the argument.'),
  l('전환어를 표시하고 각 문장 옆에 정의·대조·사례 중 하나를 써 보세요.','Mark signals and label each sentence as definition, contrast, example, or another function.'));

const vocabulary = C('vocabulary','objective',
  l('문맥 속 어휘','Vocabulary in context'),
  l('문장과 주제에 맞는 단어 뜻 또는 관용 표현의 의미를 구분합니다.','Identify the intended sense of a word or expression in its context.'),
  l('문장에 넣어도 전체 의미가 유지됨','A candidate meaning preserves the sentence’s meaning.'),
  l('자주 쓰는 사전 뜻을 골랐으나 이 문장과는 맞지 않음','Selects a common dictionary meaning that does not fit here.'),
  l('고른 뜻을 원래 자리 대신 넣고 문장 전체를 다시 읽으세요.','Substitute your proposed meaning and reread the sentence.'));

const responseFit = C('response_fit','objective',
  l('응답의 적절성','Appropriate response'),
  l('들은 한마디가 질문·요청·제안·사과 중 무엇인지 판단하고 상황에 어울리는 답을 선택합니다.','Identify whether the utterance asks, requests, suggests, or apologizes, and match an appropriate reply.'),
  l('같은 단어의 반복보다 발화의 의도에 답함','Answers the speaker’s intention, not merely a repeated word.'),
  l('단어는 겹치지만 다른 질문에 답하는 선택지를 고름','Chooses a reply that shares words but answers a different question.'),
  l('듣자마자 ‘이 사람이 원하는 건 무엇인가?’라고 한 문장으로 답해 보세요.','After listening, ask yourself in one sentence what the speaker wants.'));

const speakerIntent = C('speaker_intent','objective',
  l('화자 의도·역할','Speaker intention and role'),
  l('화자의 관계와 발화 전후 맥락을 바탕으로 말의 목적이나 태도를 해석합니다.','Use the roles and surrounding turns to interpret an utterance’s purpose or stance.'),
  l('말 그대로의 뜻과 실제로 하려는 일을 구분함','Distinguishes literal meaning from communicative intent.'),
  l('누가 요청하고 누가 동의했는지를 뒤바꿈','Confuses who is making the request and who has agreed.'),
  l('화자별로 요청·답변·결정 하나씩 짧게 적어 보세요.','Note one request, reply, and decision by speaker.'));

const action = C('action','objective',
  l('예상 행동·다음 단계','Expected action or next step'),
  l('상황과 제한을 듣고 누가 언제 무엇을 해야 하는지 파악합니다.','Identify who should do what next, and under which conditions.'),
  l('행동 주체·기한·조건이 맞는 선택지를 고름','Matches the action, actor, timing, and constraints.'),
  l('이미 끝난 행동이나 예외 조건을 다음 계획으로 착각함','Mistakes a completed action or exception for the next plan.'),
  l('마지막에 확정된 행동을 주어와 동사로 기록하세요.','Write the final agreed action as subject plus verb.'));

const syntax = C('syntax','objective',
  l('문장 구조·어순','Sentence structure and word order'),
  l('제시된 단어나 구를 배열해 문법에 맞고 앞선 발화에 어울리는 문장을 만듭니다.','Arrange the given words or phrases into a grammatical, contextually appropriate reply.'),
  l('주어·동사·절의 순서가 문법과 의미를 모두 충족함','The order of subject, verb, and clauses fits grammar and meaning.'),
  l('간접의문문·관계절에서 도치나 수식어 위치를 오해함','Misplaces inversion or modifiers in an embedded question or relative clause.'),
  l('유한동사와 주어를 먼저 연결한 후 종속절을 붙이세요.','Find the subject and finite verb before placing dependent clauses.'));

const fulfillment = C('task_fulfillment','text',
  l('과제 요구·목적 달성','Task fulfillment and purpose'),
  l('질문에 직접 답하고, 요구된 요청·설명·의견 등 필요한 요소를 빠뜨리지 않습니다.','Address the prompt directly and cover the required actions, explanations, or position.'),
  l('답안에서 요청 또는 입장과 과제가 묻는 내용이 직접 연결됨','A clear request or position directly answers the task.'),
  l('관련 주제는 언급하지만 요구된 조치나 답이 빠짐','Mentions the topic but leaves out a required action or answer.'),
  l('지시문을 두세 가지로 나누고 답안에서 각각을 충족한 문장을 짚으세요.','Break the prompt into requirements and point to the sentence that fulfills each one.'));

const elaboration = C('elaboration','text',
  l('근거·구체화','Support and elaboration'),
  l('목적이나 입장을 관련 이유·예시·조건·세부 사실로 충분히 뒷받침합니다.','Support the purpose or position with relevant reasons, examples, conditions, or details.'),
  l('이유와 상황에 맞는 세부 사항이 함께 나옴','Gives a reason plus a detail that is specific to the situation.'),
  l('의견이나 요청만 반복하고 왜 필요한지는 설명하지 않음','Repeats the claim or request without explaining why it matters.'),
  l('이유 하나에 날짜·상황·결과처럼 확인할 수 있는 세부 하나를 붙이세요.','Add one tangible detail to your reason: a date, situation, or outcome.'));

const organization = C('organization','text',
  l('전개·연결','Organization and cohesion'),
  l('핵심 답에서 이유와 예시가 자연스럽게 이어지며, 문장 사이의 관계가 분명합니다.','Connect the direct answer, reason, and example so the progression is easy to follow.'),
  l('핵심 답이 먼저 나오고 세부 문장이 그 답을 뒷받침함','Starts with a clear answer that the later details support.'),
  l('접속어는 있지만 문장들이 같은 논점을 설명하지 않음','Uses transition words without connecting the underlying ideas.'),
  l('핵심 답 → 이유 → 관련 예시 순서로 한 번 다시 써 보세요.','Reorder your response into direct answer, reason, and relevant example.'));

const register = C('register','text',
  l('어조·사회적 관습','Register and social conventions'),
  l('수신자와 상황에 맞는 공손함, 정보 순서, 요청·거절 등의 표현을 사용합니다.','Match the audience with appropriate politeness, information order, and wording for requests or refusals.'),
  l('상대와 목적에 맞는 어조로 필요한 조치를 요청함','Requests an appropriate action politely for the audience.'),
  l('부탁해야 하는 상황에서 명령처럼 말하거나 수신자와 어조가 맞지 않음','Sounds like a command when requesting help, or uses the wrong register.'),
  l('기관에 보내는 이메일은 “Could you …?”처럼 요청을 직접적이되 공손하게 쓰세요.','Make institutional requests direct but polite, for example with “Could you …?”'));

const language = C('language','text',
  l('문법·어휘의 범위와 정확성','Grammar and vocabulary range and accuracy'),
  l('의도를 정확히 전달하도록 문장 구조를 다양하게 쓰고, 자연스럽고 정확한 어휘를 고릅니다.','Use varied structures and accurate, natural wording to convey the intended meaning.'),
  l('문맥에 맞는 어휘와 정확한 문장 구조가 확인됨','Uses contextually precise vocabulary and accurate structure.'),
  l('관사·수 일치·어형 또는 어휘 오류가 반복되어 의미가 흐려짐','Repeated errors in articles, agreement, word form, or vocabulary obscure meaning.'),
  l('우선 반복 오류 한 종류를 교정하고 다른 문맥에서도 같은 형태를 써 보세요.','Fix one recurring error and reuse the corrected form in a different context.'));

const mechanics = C('mechanics','text',
  l('철자·문장부호·대문자','Spelling, punctuation, and capitalization'),
  l('표기 관습을 지켜 읽기 쉽고 명료하게 전달합니다.','Use English writing conventions to make the answer easy to read.'),
  l('문장 경계와 주요 단어의 철자가 명확함','Sentence boundaries and key spellings are clear.'),
  l('문장 경계나 반복 오탈자 때문에 독자가 읽기 어려움','Repeated typos or unclear boundaries make the text harder to read.'),
  l('마지막에 문장 시작·마침표·요청 핵심어의 철자만 빠르게 훑으세요.','In the final check, scan sentence starts, endings, and key words in your request.'));

const reproduction = C('reproduction','transcript',
  l('문장 재현·단어 순서','Exact reproduction and word sequence'),
  l('들은 문장을 어휘·기능어·어미·어순까지 정확하고 완전하게 반복합니다.','Repeat the sentence completely, preserving words, function words, inflections, and their order.'),
  l('비교한 전사에서 누락·대치·추가가 없음','The compared transcript has no noted omissions, substitutions, or insertions.'),
  l('관사·전치사·단어 끝 또는 문장 후반을 빠뜨림','Drops an article, preposition, ending, or the latter part of the sentence.'),
  l('문장을 의미 단위로 나누되 각 덩어리 처음과 끝의 기능어를 살리세요.','Chunk the sentence by meaning without losing function words at the edges.'));

const preservation = C('meaning_preservation','transcript',
  l('원문 의미 보존','Preservation of the source meaning'),
  l('표면적인 오류가 있어도 핵심 내용·부정·수량·조건을 바꾸지 않고 전달합니다.','Preserve key information, negation, quantity, and conditions despite surface differences.'),
  l('작은 형태 차이가 있어도 원문의 상황과 요지가 유지됨','The situation and main meaning survive small surface differences.'),
  l('핵심 동사·수량·부정이 바뀌어 원뜻이 달라짐','Changing a key verb, quantity, or negation alters the original meaning.'),
  l('내용어와 부정·수량을 먼저 표시한 뒤 같은 의미로 반복했는지 비교하세요.','Compare the main content words, negation, and quantities first.'));

const intelligibility = C('intelligibility','audio',
  l('발화 명료도','Speech intelligibility'),
  l('처음 듣는 청자가 다시 듣지 않고 단어와 문장 의미를 이해할 수 있는지 봅니다.','Check whether an unfamiliar listener can understand the words and meaning without replay.'),
  l('주요 단어의 음가와 강세가 또렷하게 들림','The pronunciation and stress of key words are readily understandable.'),
  l('연결 발음이나 강세 문제로 중요한 단어를 알아듣기 어려움','Stress or connected speech makes important words difficult to understand.'),
  l('마지막 음절과 강세를 살려 녹음하고, 들리는 단어를 전사와 비교하세요.','Record with clear endings and stress, then compare what you hear with the transcript.'));

const delivery = C('delivery','audio',
  l('유창성·속도·억양','Fluency, pace, and intonation'),
  l('대화에 적절한 속도로 말하고, 멈춤·리듬·억양이 뜻 전달을 돕는지 봅니다.','Check whether conversational pace, pauses, rhythm, and intonation support meaning.'),
  l('의미 단위에서 자연스럽게 멈추고 중요한 정보에 강세를 둠','Pauses naturally between ideas and stresses key information.'),
  l('긴 침묵이나 잦은 끊김으로 문장이 이어지지 않음','Long or frequent breaks interrupt the train of thought.'),
  l('문장 안에서 멈추는 대신 의미 단위 사이에서 짧게 숨을 쉬어 보세요.','Pause briefly at idea boundaries instead of in the middle of a phrase.'));

const overview = 'https://www.jp.ets.org/pdfs/toefl/toefl-ibt-test-at-a-glance.pdf';
export const TOEFL_ETS_SOURCES = {
  overview,
  specs: 'https://www.kr.ets.org/pdfs/toefl/toefl-ibt-test-specifications-2026.pdf',
  scoreScale: 'https://www.ets.org/toefl/test-takers/ibt/scores/understand-scores.html',
} as const;
export const TOEFL_SCORE_SCOPE = l(
  '아래 기준은 ETS 자료를 바탕으로 정리한 BandOn 학습 지표입니다. 실제 TOEFL의 영역 및 총점은 1–6 척도이며, 서술형 과제의 0–5 채점 척도나 BandOn 정답률과 동일하지 않습니다.',
  'BandOn organizes these study indicators around ETS materials. Official TOEFL section and overall bands are on a 1–6 scale, not the 0–5 task rubric or BandOn answer accuracy.',
);

const rcScoring = l(
  '읽기는 정답 대조 방식이며 실제 시험은 두 단계 적응형입니다. 아래 항목은 연습 문항의 학습 진단에 쓰이며, ETS가 항목별 점수로 따로 보고하지 않습니다.',
  'Reading uses keyed answers on the real two-stage adaptive section. These practice facets are not separate ETS subscores.',
);
const lcScoring = l(
  '듣기는 정답 대조 방식이며 실제 시험은 두 단계 적응형입니다. 정답 여부로 발음이나 특정 인지 오류까지 판단할 수는 없습니다.',
  'Listening uses keyed answers on the real two-stage adaptive section. A selected answer cannot establish pronunciation or the exact cause of a comprehension error.',
);
const writtenScoring = l(
  'ETS는 과제별 루브릭으로 답안 전체를 0–5점으로 평가합니다. 아래 학습 지표는 각각 독립 점수를 받지 않으며, 더해서 과제 점수를 만들 수 없습니다.',
  'ETS applies a task-specific holistic 0–5 rubric. These study facets are not separately scored and cannot be added up.',
);
const spokenScoring = l(
  'ETS는 녹음 응답 전체를 과제별 0–5 기준으로 평가합니다. BandOn의 텍스트·전사 지표는 전달력이나 발음 점수를 뜻하지 않습니다.',
  'ETS applies a task-specific holistic 0–5 rubric to the spoken response. BandOn text or transcript evidence does not rate delivery or pronunciation.',
);
const anchor = (score: RubricAnchor['score'], ko: string, en: string): RubricAnchor =>
  ({ score, description: l(ko, en) });

const noWriting = anchor(0,
  '공란, 주제 거부, 영어 답변 아님, 지시문 전부 복사, 주제와 무관한 문장 또는 무의미한 입력.',
  'Blank, off-topic, topic rejected, not written in English, entirely copied from the prompt, or meaningless keystrokes.');
const noSpeaking = anchor(0,
  '응답하지 않았거나, 전혀 알아들을 수 없거나, 영어 응답이 아니거나, 질문과 무관합니다.',
  'No answer, no intelligible English, or speech unrelated to the task.');

export const TOEFL_RUBRICS: readonly TaskRubric[] = [
  {
    task:TASK.gap, track:'reading', kind:'keyed', officialScoring:rcScoring, sourceUrl:overview+'#page=5',
    summary:l('문장과 단락의 뜻, 문법, 철자를 함께 사용해 단어 뒷부분을 복원합니다.','Restore missing letters in a paragraph using its meaning, grammar, and spelling.'),
    criteria:[wordForm,context],
  },
  {
    task:TASK.daily, track:'reading', kind:'keyed', officialScoring:rcScoring, sourceUrl:overview+'#page=6',
    summary:l('공지·메뉴·일정·이메일 등 일상 글에서 작성 목적, 필요한 정보와 함의를 이해합니다.','Understand the purpose, details, and implications of everyday texts such as notices, menus, schedules, or emails.'),
    criteria:[purpose,mainIdea,detail,inference,vocabulary],
  },
  {
    task:TASK.read, track:'reading', kind:'keyed', officialScoring:rcScoring, sourceUrl:overview+'#page=7',
    summary:l('배경지식 없이 학술 설명문의 요지, 세부, 문맥 어휘, 추론, 논리 구조를 파악합니다.','Identify gist, details, word meanings, inferences, and structure in a short academic text without specialist knowledge.'),
    criteria:[mainIdea,detail,inference,vocabulary,structure],
  },
  {
    task:TASK.reply, track:'listening', kind:'keyed', officialScoring:lcScoring, sourceUrl:overview+'#page=8',
    summary:l('음성으로만 제시된 짧은 질문이나 발언에 가장 적절한 응답을 고릅니다.','Choose the most appropriate reply to a short question or remark presented in audio.'),
    criteria:[responseFit,speakerIntent,inference,vocabulary],
  },
  {
    task:TASK.conversation, track:'listening', kind:'keyed', officialScoring:lcScoring, sourceUrl:overview+'#page=9',
    summary:l('일상·캠퍼스 대화의 맥락, 중요한 사실, 화자의 역할과 의도, 예상 행동을 파악합니다.','Understand the situation, key facts, speaker roles and intentions, and likely actions in a short conversation.'),
    criteria:[mainIdea,detail,inference,speakerIntent,action,vocabulary],
  },
  {
    task:TASK.notice, track:'listening', kind:'keyed', officialScoring:lcScoring, sourceUrl:overview+'#page=11',
    summary:l('학내 공지의 목적과 요지, 변경 사항, 시간·장소·행동 지침을 알아듣습니다.','Identify an announcement’s purpose, topic, changes, and directions involving time, place, or action.'),
    criteria:[purpose,mainIdea,detail,inference,action,vocabulary],
  },
  {
    task:TASK.talk, track:'listening', kind:'keyed', officialScoring:lcScoring, sourceUrl:overview+'#page=12',
    summary:l('학술 발화의 핵심·뒷받침 내용과 설명 구조, 함의, 문맥 속 표현을 이해합니다.','Follow the main and supporting ideas, structure, implications, and wording of a short academic talk.'),
    criteria:[mainIdea,detail,inference,structure,vocabulary],
  },
  {
    task:TASK.build, track:'writing', kind:'keyed', sourceUrl:overview+'#page=13',
    officialScoring:l(
      '문장 배열은 정해진 정답 규칙으로 평가합니다. 이메일·학술 토론과 달리 서술형 0–5 루브릭을 적용하지 않습니다.',
      'Sentence assembly is assessed with predefined answer rules, not the holistic 0–5 rubric used for the writing responses.',
    ),
    summary:l('대화의 앞 문장에 어울리도록 단어·구를 문법적인 순서로 배열합니다.','Arrange words or phrases into a grammatical reply that fits the preceding turn.'),
    criteria:[syntax,context],
  },
  {
    task:TASK.email, track:'writing', kind:'holistic', officialScoring:writtenScoring, sourceUrl:overview+'#page=23',
    summary:l('학교·일상 상황에서 구체적인 의사소통 목적을 달성하도록 이메일을 씁니다.','Write an email that accomplishes a specific purpose in an academic or social situation.'),
    criteria:[fulfillment,elaboration,register,language,mechanics],
    anchors:[
      anchor(5,'목적을 분명하고 효과적으로 달성합니다. 관련 세부가 충분하고 상황에 맞는 어조와 정확하고 다양한 표현을 씁니다.','Purpose is achieved clearly and effectively, with relevant detail, suitable register, and varied, precise language.'),
      anchor(4,'대체로 효과적이고 쉽게 이해됩니다. 세부 정보와 어조가 적절하고, 어휘·문법 오류는 적습니다.','Generally effective and easy to follow, with adequate detail, suitable conventions, and few language errors.'),
      anchor(3,'기본 목적에는 대체로 도달하지만 일부 내용은 충분히 명확하거나 효과적이지 않습니다. 전개가 부분적이고 표현·어조 오류가 드러납니다.','Generally addresses the task, but some parts lack clarity or effectiveness; development is partial and errors are noticeable.'),
      anchor(2,'시도는 했지만 해결에 필요한 정보가 부족하거나 무관합니다. 표현 폭이 좁고 오류가 누적되어 읽기 어렵습니다.','Attempts the task, yet limited or irrelevant detail and accumulated language errors make the message hard to follow.'),
      anchor(1,'관련 내용이 거의 없고 단편적입니다. 표현이 지나치게 제한되거나, 심각한 오류 또는 지시문 표현 의존이 두드러집니다.','Little relevant development; fragmentary or severely limited language, frequent serious errors, or heavy dependence on the prompt.'),
      noWriting,
    ],
  },
  {
    task:TASK.discussion, track:'writing', kind:'holistic', officialScoring:writtenScoring, sourceUrl:overview+'#page=24',
    summary:l('수업 토론에 자신의 입장을 분명히 제시하고 이유·사례로 새로운 관점을 보탭니다.','Make a clear contribution to an academic discussion, using reasons or examples to develop your position.'),
    criteria:[fulfillment,elaboration,organization,language,mechanics],
    anchors:[
      anchor(5,'토론에 명확하고 관련성 높은 기여를 합니다. 충분한 설명·사례와 다양하고 정확한 표현을 씁니다.','Makes a clear, relevant contribution with developed support and precise, varied language.'),
      anchor(4,'토론에 적절히 답하고 이해하기 쉽습니다. 근거가 충분하고 표현이 적절하며 오류는 적습니다.','Contributes relevant, readily understandable ideas with adequate support and few errors.'),
      anchor(3,'대체로 관련 있고 이해할 수 있지만 설명·예시의 일부가 빠지거나 불분명합니다. 표현 오류가 눈에 띕니다.','Mostly relevant and understandable, but some support is missing or unclear and language errors are noticeable.'),
      anchor(2,'토론에는 참여했지만 뒷받침이 빈약하거나 부분적으로만 관련 있습니다. 제한된 표현과 잦은 오류로 흐름을 따라가기 어렵습니다.','Attempts to contribute, but ideas are thin or only partly relevant and language problems hinder understanding.'),
      anchor(1,'관련 표현이 조금 있어도 일관된 생각이 거의 전달되지 않습니다. 심각한 오류, 빈약한 표현, 지시문 의존이 나타납니다.','Shows little coherent thought, with severely limited expression, frequent serious errors, or dependence on the prompt.'),
      noWriting,
    ],
  },
  {
    task:TASK.repeat, track:'speaking', kind:'holistic', officialScoring:spokenScoring, sourceUrl:overview+'#page=26',
    summary:l('화자가 말한 문장의 단어·어순·뜻을 보존하며 알아듣기 쉽게 반복합니다.','Listen and reproduce the sentence intelligibly, preserving its wording, order, and meaning.'),
    criteria:[reproduction,preservation,intelligibility],
    anchors:[
      anchor(5,'원문과 정확히 일치하며 처음 듣는 청자도 쉽게 알아들을 수 있습니다.','The prompt is reproduced exactly and is fully intelligible.'),
      anchor(4,'작은 단어·어형·순서 차이는 있으나 원문 의미가 유지되고 대부분 또렷합니다.','There are small departures in form or wording, but original meaning and intelligibility are largely preserved.'),
      anchor(3,'대부분을 이어 말했지만 중요한 단어가 바뀌거나 빠져 원뜻이 정확하지 않습니다. 일부 발화는 이해하기 어려울 수 있습니다.','Substantially complete, but changes or pronunciation problems can distort the original meaning.'),
      anchor(2,'원문의 큰 부분이나 중요한 뜻이 빠집니다. 문장이 단편적이거나 정확도·명료도가 낮습니다.','A substantial portion of the prompt is missing or inaccurate; the result is fragmentary or difficult to understand.'),
      anchor(1,'몇 단어만 남고 원문의 대부분을 재현하지 못하거나, 발화를 거의 알아듣기 어렵습니다.','Only a few words or ideas are recoverable, or the attempted repetition is mostly unintelligible.'),
      noSpeaking,
    ],
  },
  {
    task:TASK.interview, track:'speaking', kind:'holistic', officialScoring:spokenScoring, sourceUrl:overview+'#page=27',
    summary:l('면접 질문에 바로 답하고 경험이나 견해를 이유·예시로 풀어 자연스럽고 명료하게 말합니다.','Answer the interviewer directly and develop the experience or opinion with intelligible, natural speech.'),
    criteria:[fulfillment,elaboration,organization,language,delivery,intelligibility],
    anchors:[
      anchor(5,'질문에 충분히 답하고 관련 경험·이유를 구체화합니다. 말이 자연스럽고 명료하며 문법·어휘를 다양하고 정확하게 사용합니다.','Answers fully with concrete development, intelligible natural delivery, and a precise range of grammar and vocabulary.'),
      anchor(4,'질문에 답하고 대체로 분명합니다. 적절한 전개와 보통의 말하기 속도를 유지하지만 연결이나 명료도에 작은 문제가 있을 수 있습니다.','Addresses the question with generally clear development and pace, despite occasional issues with links or intelligibility.'),
      anchor(3,'질문과 관련은 있지만 근거 또는 명료도가 제한됩니다. 잦은 멈춤·강세 문제·단순한 표현이 전달을 약하게 만들 수 있습니다.','Mostly on topic, but thin elaboration, frequent hesitation, or limited language may reduce clarity.'),
      anchor(2,'질문과 연결이 약하고 관련 설명이 거의 없습니다. 언어 폭이 좁고 말하려는 뜻을 자주 알아듣기 어렵습니다.','Only weakly linked to the question, with little relevant development and meaning that is often hard to recover.'),
      anchor(1,'질문과 모호하게 관련된 단어나 구 위주입니다. 말한 내용을 대부분 알아듣기 어렵습니다.','Mainly isolated words or phrases loosely tied to the question; mostly unintelligible.'),
      noSpeaking,
    ],
  },
];

const index = new Map(TOEFL_RUBRICS.map(rubric => [rubric.task, rubric]));
export function getToeflRubric(task: string): TaskRubric | undefined {
  return index.get(task);
}

/** Resolve one objective observation from an authored tag; do not double-count it as multiple facets. */
export function objectiveCriterionId(task: string, tag: string): RubricCriterionId | undefined {
  const rubric = getToeflRubric(task);
  if (rubric?.kind !== 'keyed') return;
  const key = tag.trim().toLowerCase().replace(/[\s-]+/g,'_');
  if (!key) return;
  let id: RubricCriterionId | undefined;
  if (rubric.criteria.some(c => c.id === key)) id = key as RubricCriterionId;
  else if (/철자|어형|spelling|morphology|inflection/.test(key)) id = 'word_form';
  else if (/맥락|문맥_적합|context/.test(key)) id = 'context';
  else if (/응답_적절성|response_appropriateness/.test(key)) id = 'response_fit';
  else if (/화자|의도|speaker|intent/.test(key)) id = 'speaker_intent';
  else if (/목적|대상|audience|purpose/.test(key)) {
    id = task === TASK.conversation || task === TASK.reply ? 'speaker_intent' : 'purpose';
  }
  else if (/요지|주제|문제|gist|main_?idea|topic|problem/.test(key)) id = 'main_idea';
  else if (/세부|details?|fact/.test(key)) id = 'detail';
  else if (/추론|함의|inferen|impli/.test(key)) id = 'inference';
  else if (/글의_기능|구성|수사|structure|rhetoric/.test(key)) id = task === TASK.build ? 'syntax' : 'text_structure';
  else if (/어휘|관용|vocab|idiom/.test(key)) id = 'vocabulary';
  else if (/행동|조치|action|next_step|predict/.test(key)) {
    id = task === TASK.talk ? 'detail' : task === TASK.daily ? 'inference' : 'action';
  }
  else if (/문장|어순|syntax|ordering/.test(key)) id = 'syntax';
  if (id && rubric.criteria.some(c => c.id === id)) return id;
  // An unrecognized tag is not evidence for an arbitrary criterion.
  return undefined;
}
