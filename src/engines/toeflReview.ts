import type { AttemptRecord } from '../data/examBank';
import { getToeflRubric, objectiveCriterionId, type RubricCriterionId } from '../data/toeflRubric';
import { type Item, TASK } from '../data/toefl2026';
import { languageCorrections } from './toeflPersonal';
import { repeatEvidence, strategy } from './toeflCoach';

type Bi={ko:string;en:string};
export type FindingStatus='plus'|'minus'|'pending';
export type Finding={criterion:RubricCriterionId;status:FindingStatus;note:Bi; next?:Bi; quote?:string; accepted?:string; meta?:Bi};
const bi=(ko:string,en:string)=>({ko,en});
const clean=(s:string)=>s.trim().replace(/\s+/g,' ');
const snippet=(s:string)=>s.trim().slice(0,220);
const segments=(s:string)=>s.match(/[^.!?\n]+[.!?]?/gu)?.map(x=>x.trim()).filter(Boolean)??[];
const first=(s:string,re:RegExp)=>segments(s).find(x=>re.test(x));
const oneSentence=(s:string)=>segments(s).filter(x=>x.split(/\s+/).length>1).length===1;
const qualityTags:Partial<Record<RubricCriterionId,Bi>>={
 task_fulfillment:bi('문항이 요구하는 행동·질문에 첫 문장부터 답했는지 확인하세요.','Answer the requested action or question directly, starting in your first sentence.'),
 elaboration:bi('이유를 한 문장, 구체적 근거·경험을 한 문장으로 덧붙이세요.','Add one reason and one concrete example or detail.'),
 register:bi('받는 사람을 고려한 인사와 구체적·공손한 요청을 사용하세요.','Use a greeting and a clear, polite request appropriate for the recipient.'),
 organization:bi('직답 → 이유 → 구체적 사례 순서로 다시 구성하세요.','Use a direct answer, then a reason, then an example.'),
};
const request=/\b(?:could|would|can|may) (?:you|we|i)\b|\b(?:i am|i'm) writing to (?:ask|request|confirm|report|explain|suggest)\b|\b(?:please|i (?:would like to|need to|request))\b/i;
const opinion=/\b(?:i (?:prefer|would choose|think|believe|recommend|agree|disagree)|in my (?:view|opinion)|my preference is|i'd (?:choose|rather)|i am in favor of)\b/i;
const reason=/\b(?:because|since|as a result|one reason|the reason)\b\s+\S+\s+\S+/i;
const specific=/\b(?:for example|for instance|last (?:week|month|year)|when i|at my)\b\s*[, ]\s*\S+/i;
const connective=/\b(?:for example|however|therefore|first|as a result|in addition|instead|finally)\b/i;
const polite=/\b(?:could you|would you|would it be possible|thank you(?: for)?|i appreciate)\b/i;
const abrupt=/\b(?:gimme|shut up|do it now)\b/i;
const targeted=/\ba lot of\b|\b(?:need|request|book|reschedule|have|schedule) (?:an extension|an appointment|an interview|a meeting|an earlier date)\b/i;

export function reviewAttempt(item:Item,a:AttemptRecord):Finding[]{
 const rubric=getToeflRubric(item.task);
 if(!rubric)return [];
 const answer=a.userAnswer.trim();
 const settled=new Map<RubricCriterionId,Finding>();
 const mark=(criterion:RubricCriterionId,status:FindingStatus,note:Bi,quote?:string,next?:Bi,accepted?:string)=>{
  if(rubric.criteria.some(c=>c.id===criterion)) settled.set(criterion,{criterion,status,note,quote:quote?snippet(quote):undefined,next,accepted});
 };
 if(a.toefl?.result==='media-error'){
  return rubric.criteria.map(c=>({criterion:c.id,status:'pending',note:bi('재생을 완료하지 못했습니다. 실력 평가에 반영하지 않았어요.','Playback was not completed. This did not count against your performance.')}));
 }
 if(a.toefl?.result==='scored'){
  const id=objectiveCriterionId(item.task,item.criterion)??rubric.criteria[0]?.id;
  if(id)mark(id,a.correct?'plus':'minus',a.correct?
   bi('이 문항에서 정답을 골랐어요. 동일 기준의 다른 문항으로 다시 확인할 수 있어요.','Your answer met the key on this item. Verify with another item on the same skill.'):
   answer?bi('내 답이 이 문항의 정답 근거와 달랐어요.','Your answer differed from the keyed response.'):
   bi('시간 내에 답하지 않았어요. 이해 부족과 시간 부족은 구분해야 합니다.','No answer was entered. This does not identify the reason.'),
   answer,bi(strategy(item.track,item.criterion),'Find the supporting part of the prompt or passage and try another item of this type.'),
   item.evidence??item.answer);
 }else if(item.task===TASK.repeat&&answer){
  const comp=repeatEvidence(item.question,answer);
  if(comp){
   const mistakes=[...comp.missing.map(w=>'누락: '+w),...comp.replaced.map(x=>x.said+' → '+x.expected),...comp.inserted.map(w=>'추가: '+w)];
   const exact=mistakes.length===0;
   mark('reproduction',exact?'plus':'minus',
    exact?bi('직접 확인한 전사가 원문과 일치합니다. 발음 평가는 아니에요.','The confirmed transcript matches the prompt. This is not a pronunciation judgment.'):
      bi('확인된 전사의 차이: '+mistakes.join(' · '),'Transcript differences: '+[...comp.missing.map(w=>'missing '+w),...comp.replaced.map(x=>x.said+' → '+x.expected),...comp.inserted.map(w=>'added '+w)].join(' · ')),
    answer,bi('짧은 의미 단위로 끊어서 듣고 관사·전치사까지 같은 순서로 반복하세요.','Chunk the sentence and preserve short function words in order.'),item.question);
   if(exact)mark('meaning_preservation','plus',bi('전사에서 원문의 단어와 순서가 그대로 남아 있어요.','The transcript retains the original wording and order.'),answer);
  }
 }else if(answer&&(a.toefl?.result==='ungraded'||a.toefl?.result===undefined)){
   const taskSignal=first(answer,item.task===TASK.email?request:opinion);
   if(taskSignal)mark('task_fulfillment','plus',item.task===TASK.email?
    bi('상대에게 요청하는 표현이 확인돼요. 세부 지시를 모두 충족했는지는 별도 판단이에요.','A request is visible. That alone does not confirm every requirement was met.'):
    bi('내 입장을 직접 밝힌 문장이 있어요. 주제 적합성 전체를 평가한 것은 아니에요.','A direct position is stated. Overall relevance has not been inferred.'),
    taskSignal,qualityTags.task_fulfillment);
   const support=first(answer,specific)??first(answer,reason);
   if(support)mark('elaboration','plus',first(answer,specific)?
    bi('이 문장에서 사례를 제시하는 표현이 확인됐어요. 사례의 정확성·관련성은 별도 확인이 필요해요.','This sentence signals an example. Its relevance and accuracy are separate questions.'):
    bi('이유를 덧붙이는 구문이 확인됐어요. 근거가 충분한지는 별도 확인이 필요해요.','A reason is explicitly signaled. Its adequacy is a separate question.'),support,qualityTags.elaboration);
   else if(oneSentence(answer)&&(item.task===TASK.email||item.task===TASK.discussion||item.task===TASK.interview))
    mark('elaboration','minus',bi('답안이 한 문장으로 끝났고 이유·사례를 명시하는 표현을 확인하지 못했어요.','The response ends after one sentence with no explicit reason or example detected.'),answer,qualityTags.elaboration);
   const marker=first(answer,connective);
   if(marker)mark('organization','plus',bi('문장 사이의 흐름을 드러내는 연결 표현이 있어요. 글 전체의 일관성은 별도 확인이 필요해요.','A signpost is present; the overall organization still needs review.'),marker,qualityTags.organization);
   const courtesy=first(answer,polite), rough=first(answer,abrupt);
   if(rough&&item.task===TASK.email)mark('register','minus',bi('학업 상황의 요청에 지나치게 직설적인 표현입니다.','This expression is unusually abrupt for an academic request.'),rough,qualityTags.register);
   else if(courtesy&&item.task===TASK.email)mark('register','plus',bi('공손한 요청 또는 감사 표현을 썼어요.','The wording contains a polite request or thanks.'),courtesy);
   const fixes=languageCorrections(item.task,answer);
   if(fixes.length){
    const f=fixes[0];
    mark('language','minus',bi(f.reason,'A specific grammar or usage correction was detected.'),f.before,
     bi('이 표현을 '+f.after+'로 고쳐서 다른 문장에 써 보세요.','Try '+f.after+' in a different sentence.'),f.after);
   }else{
    const target=first(answer,targeted);
    if(target)mark('language','plus',bi('검사 가능한 관사·수량어 표현을 올바르게 쓴 예가 있어요. 전체 문법을 합격으로 판단하지 않아요.','An observable article or quantifier form is used correctly. This is not a whole-answer grammar grade.'),target);
   }
   const lowercaseI=answer.match(/(?:^|\s)(i\s+(?:am|think|have|went|want|prefer|need)\b)/);
   if(lowercaseI)mark('mechanics','minus',bi('영어에서 주어 I는 대문자로 씁니다.','The English subject pronoun I takes a capital letter.'),lowercaseI[1],bi('소문자 i를 I로 고쳐 보세요.','Capitalize the subject pronoun.'),lowercaseI[1][0].toUpperCase()+lowercaseI[1].slice(1));
 }
 const fit=a.toefl?.fit;
 if(fit){
   const status=fit.verdict==='relevant'?'plus':fit.verdict==='unclear'?'pending':'minus';
   mark('task_fulfillment',status,bi(fit.reason,fit.reason),fit.quote,qualityTags.task_fulfillment);
   if(fit.verdict==='off_topic'||fit.verdict==='unclear'){
     for(const id of ['elaboration','organization'] as const)settled.delete(id);
   }
 }else if(answer&&[TASK.interview,TASK.discussion,TASK.email].includes(item.task)){
   mark('task_fulfillment','pending',bi('문장 형식만으로 주제 적합성을 판단하지 않아요. 질문 적합성을 확인하세요.','A sentence pattern cannot establish relevance. Check the response against the task.'));
 }
 return rubric.criteria.map(c=>settled.get(c.id)??{
  criterion:c.id,status:'pending',
  note:!answer?bi('이 항목을 판단할 답안 근거가 아직 없어요.','No answer evidence is available yet.'):
   c.evidence==='audio'?bi('전사만으로는 이 기준을 판단할 수 없어요.','This criterion cannot be judged from text alone.'):
   rubric.kind==='keyed'?bi('이 문항의 직접 측정 항목이 아니에요.','This item did not directly test this criterion.'):
   bi('확실한 근거를 찾지 못했어요. 이 상태는 실패나 감점을 뜻하지 않아요.','The evidence was inconclusive. This is not a deduction.'),
  next:qualityTags[c.id],
 });
}

export type CriterionSignal={criterion:RubricCriterionId;n:number;positive:number;negative:number;status:FindingStatus;example?:Finding;task:string};
export function summarizeTask(task:string,attempts:AttemptRecord[],lookup:(id:string)=>Item|undefined,mode:'exam'|'coach'|'retest'):CriterionSignal[]{
 const rubric=getToeflRubric(task);if(!rubric)return[];
 const firsts=new Map<string,AttemptRecord>();
 for(const a of [...attempts].reverse()) if(a.toefl?.mode===mode&&a.taskId===task&&!firsts.has(a.itemId))firsts.set(a.itemId,a);
 const sample=[...firsts.values()].reverse().slice(0,20);
 const evaluations=sample.flatMap(a=>{const item=lookup(a.itemId);return item?reviewAttempt(item,a):[]});
 return rubric.criteria.map(c=>{
  const rows=evaluations.filter(x=>x.criterion===c.id&&x.status!=='pending');
  const positive=rows.filter(x=>x.status==='plus').length;
  const negative=rows.length-positive;
  const status:FindingStatus=rows.length<3?'pending':positive/rows.length>=.8?'plus':negative/rows.length>=.5?'minus':'pending';
  return {criterion:c.id,n:rows.length,positive,negative,status,example:rows.find(x=>x.status===(negative>0?'minus':'plus')),task};
 });
}
