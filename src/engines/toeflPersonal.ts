import { RETEST, TASK, type Item } from '../data/toefl2026';
import type { AttemptRecord } from '../data/examBank';
import type { Lang } from '../types/bandon';

type Text = { ko: string; en: string };
const b = (ko: string, en: string): Text => ({ko,en});
const local = (value: Text, lang: Lang = 'ko') => value[lang];
type Pattern = {
  key: string;
  category: 'grammar' | 'collocation' | 'register';
  label: Text;
  wrong: RegExp;
  right: RegExp;
  replace: (m: RegExpExecArray) => string;
  why: Text;
  drill: Text;
  promptCue: RegExp;
};
export type PersonalCorrection = {
  key: string; before: string; after: string; reason: string;
  category: Pattern['category']; label: Text; drill: Text;
  start: number; end: number;
};
type CorrectionRef = Pick<PersonalCorrection, 'key' | 'before' | 'after' | 'reason'>;

const countNouns = 'extension|appointment|interview|earlier date|meeting|event|extra day|additional day|room|form';
const vowelSound = /^(?:extension|appointment|interview|earlier|event|extra|additional)(?:\s|$)/i;
const afterCountNoun = '(?=\\s*(?:[,.;?!:]|$)|\\s+(?:after|as|at|because|before|by|despite|during|for|from|if|in|on|so|that|through|to|tomorrow|until|when|where|with|next|early|later|instead|today|this|but|and|or|about|around|between|now)\\b)';
const article = (n: string) => vowelSound.test(n) ? 'an' : 'a';
const ing: Record<string,string> = {send:'sending',share:'sharing',confirm:'confirming',check:'checking',review:'reviewing',bring:'bringing',reply:'replying',copy:'copying',explain:'explaining'};
const asTyped = (original: string, output: string) =>
  original[0] === original[0]?.toUpperCase() ? output[0].toUpperCase()+output.slice(1) : output;
const patterns: readonly Pattern[] = [
 {
  key:'a-lot', category:'grammar', label:b('수량 표현','Quantity phrase'),
  wrong:/\ba lots of\b/gi, right:/\ba lot of\s+[a-z]{2,}\b/i, replace:m=>asTyped(m[0],'a lot of'),
  why:b('a lot of와 lots of는 가능하지만 a lots of로 섞지 않아요.','Use “a lot of” or “lots of”, not a mixture of the two.'),
  drill:b('시간이나 돈을 얼마나 아낄 수 있는지 다른 명사와 함께 말하세요.','Describe the amount of something using a noun that fits a new answer.'),
  promptCue:/time|cost|save|money|advantage|benefit|help|reason|prefer|efficien/i,
 },
 {
  key:'article', category:'grammar', label:b('단수 가산명사 관사','Singular count-noun article'),
  wrong:new RegExp('\\b(need|request|book|reschedule|have|schedule|arrange|ask for)\\s+(?:(a|an)\\s+)?('+countNouns+')\\b'+afterCountNoun,'gi'),
  right:new RegExp('\\b(?:need|request|book|reschedule|have|schedule|arrange|ask for)\\s+(?:an\\s+(?:extension|appointment|interview|earlier date|event|extra day|additional day)|a\\s+(?:meeting|room|form))\\b'+afterCountNoun,'i'),
  replace:m=>m[2]?.toLowerCase()===article(m[3])?m[0]:m[1]+' '+article(m[3])+' '+m[3],
  why:b('이 표현에서는 단수 가산명사 앞에 첫소리에 맞는 a나 an이 필요해요.','This phrase needs “a” or “an” before the singular count noun; choose by the initial sound.'),
  drill:b('새 이메일에서 an appointment나 a meeting처럼 다른 명사를 써 보세요.','In a new email, request something with a different noun, such as “an appointment” or “a meeting.”'),
  promptCue:/extension|appointment|interview|date|meeting|event|room|schedule|book|deadline/i,
 },
 {
  key:'many-information', category:'grammar', label:b('불가산명사','Noncount nouns'),
  wrong:/\b(many|several|a few|few|these|those)\s+(information|advice|equipment|feedback|homework)s?\b/gi,
  right:/\b(?:some|much|more|less|useful|new|a lot of)\s+(?:information|advice|equipment|feedback|homework)\b|\b(?:pieces|items) of (?:information|advice|equipment|feedback|homework)\b/i,
  replace:m=>asTyped(m[1], ['these','those'].includes(m[1].toLowerCase())?'this':'some')+' '+m[2],
  why:b('information, advice, equipment, feedback, homework는 보통 불가산명사예요.','These nouns are normally noncount in this academic/workplace context.'),
  drill:b('정보나 피드백을 요청하며 some information 또는 some feedback을 쓰세요.','Make an information or feedback request with “some information” or “some feedback.”'),
  promptCue:/information|advice|equipment|feedback|assignment|workshop|request|explain/i,
 },
 {
  key:'prefer-ing', category:'grammar', label:b('선호 비교 구조','Preference comparison'),
  wrong:/\bprefer\s+([a-z]+ing)\s+than\s+([a-z]+ing)\b/gi,
  right:/\bprefer\s+[a-z]+ing\s+(?:to|rather than)\s+[a-z]+ing\b/i, replace:m=>asTyped(m[0], 'prefer')+' '+m[1]+' to '+m[2],
  why:b('두 행동을 비교하는 prefer A to B에서는 A와 B 형태를 맞춰요.','In “prefer A to B,” use parallel forms for A and B.'),
  drill:b('다른 두 행동 중 하나를 선호하는 이유를 동명사 비교로 말하세요.','Compare two different activities using parallel -ing forms.'),
  promptCue:/prefer|would you rather|choose|choice|option|better|instead|compare/i,
 },
 {
  key:'would-mind', category:'register', label:b('정중한 요청','Polite request'),
  wrong:/\b(would|do) you mind to (send|share|confirm|check|review|bring|reply|copy|explain)\b/gi,
  right:/\b(?:would|do) you mind (?:sending|sharing|confirming|checking|reviewing|bringing|replying|copying|explaining)\b/i,
  replace:m=>m[1]+' you mind '+ing[m[2].toLowerCase()],
  why:b('상대방에게 부탁할 때 Would you mind 뒤에는 보통 -ing를 써요.','For a request, use an -ing form after “Would you mind …?”'),
  drill:b('다른 자료를 공유·확인해 달라고 정중하게 요청해 보세요.','Politely ask someone to share or confirm a different detail.'),
  promptCue:/request|ask|confirm|write an email|schedule/i,
 },
 {
  key:'could-you-verb', category:'register', label:b('조동사 뒤 동사 원형','Base form after modal'),
  wrong:/\b(could|would|can|will) you to (send|share|confirm|check|review|bring|reply|copy|explain|help|let|provide|change)\b/gi,
  right:/\b(?:could|would|can|will) you (?:send|share|confirm|check|review|bring|reply|copy|explain|help|let|provide|change)\b/i,
  replace:m=>m[1]+' you '+m[2],
  why:b('Could you 같은 조동사 의문문에서는 주어 다음에 to 없이 동사 원형을 써요.','In a modal question such as “Could you …?”, use the base verb without “to.”'),
  drill:b('새 요청에서 다른 동사로 Could you + 동사 구조를 활용하세요.','Make a new request using a different base verb after “Could you.”'),
  promptCue:/request|ask|could|write an email|look into|help/i,
 },
 {
  key:'look-forward', category:'register', label:b('이메일 맺음말','Email closing language'),
  wrong:/\blook(?:s|ed|ing)? forward to (hear|meet|see|read|receive|speak|work|talk|learn|discuss)\b/gi,
  right:/\blook(?:s|ed|ing)? forward to (?:hearing|meeting|seeing|reading|receiving|speaking|working|talking|learning|discussing)\b/i,
  replace:m=>m[0].slice(0,-m[1].length)+(/^see$/i.test(m[1]) ? 'seeing' : m[1].replace(/e$/i,'')+'ing'),
  why:b('look forward to의 to는 전치사라서 동사라면 -ing가 와요.','The “to” in “look forward to” is a preposition; use an -ing verb after it.'),
  drill:b('회신이나 다음 만남을 기다린다는 뜻으로 다른 맺음말을 써 보세요.','Write a closing that anticipates a reply or a different future event.'),
  promptCue:/write an email|reply|respond|request|hear|organizer/i,
 },
 {
  key:'discuss-about', category:'collocation', label:b('discuss 목적어','Verb + direct object: discuss'),
  wrong:/\bdiscuss(es|ed|ing)? about (this|that|the|my|your|our|their)\s+(issue|topic|plan|question|problem|proposal|idea|result|schedule|subject)s?\b/gi,
  right:/\bdiscuss(?:es|ed|ing)? (?:this|that|the|my|your|our|their)\s+(?:issue|topic|plan|question|problem|proposal|idea|result|schedule|subject)s?\b/i,
  replace:m=>m[0].replace(/ about /i,' '),
  why:b('여기서 discuss 뒤에는 about 없이 논의 대상이 바로 와요.','Here, “discuss” takes its topic directly; do not add “about.”'),
  drill:b('다른 계획이나 쟁점을 discuss the + 명사로 소개하세요.','Introduce a different topic using “discuss” with a direct object.'),
  promptCue:/discussion|discuss|plan|proposal|suggest|workshop|opinion|question/i,
 },
 {
  key:'make-decision', category:'collocation', label:b('decision 연어','Verb–noun collocation: decision'),
  wrong:/\b(do|does|did|done|doing)\s+(a|the|this|that|my|our|your|their)\s+decision\b(?!\s+(?:tree|matrix|chart|diagram|table|analysis|support)\b)/gi,
  right:/\b(?:make|makes|made|making|reach|reaches|reached|reaching)\s+(?:a|the|this|that|my|our|your|their)\s+decision\b(?!\s+(?:tree|matrix|chart|diagram|table|analysis|support)\b)/i,
  replace:m=>asTyped(m[1],({do:'make',does:'makes',did:'made',done:'made',doing:'making'})[m[1].toLowerCase()]!)+m[0].slice(m[1].length),
  why:b('결정을 내린다는 뜻은 do a decision이 아니라 make a decision이에요.','Use “make a decision” (or “reach a decision”), not “do a decision.”'),
  drill:b('다른 선택을 내린 개인 경험을 한 문장으로 말하세요.','Describe making a different decision in a personal example.'),
  promptCue:/decision|choose|choice|why|recommend|reason|experience|advise/i,
 },
 {
  key:'conduct-research', category:'collocation', label:b('research 연어','Academic collocation: research'),
  wrong:/\b(make|makes|made|making)\s+(?:a\s+)?research\s+(on|into|about)\b/gi,
  right:/\b(?:conduct|conducts|conducted|conducting|do|does|did|doing|carry out|carried out)\s+(?:some\s+)?research\s+(?:on|into|about)\b/i,
  replace:m=>asTyped(m[1],({make:'conduct',makes:'conducts',made:'conducted',making:'conducting'})[m[1].toLowerCase()]!)+' research '+m[2],
  why:b('연구를 한다는 뜻에는 conduct research나 do research를 써요.','Use “conduct research” or “do research,” not “make research.”'),
  drill:b('자료를 찾아본 경험을 다른 주제로 한 문장 만들어 보세요.','Use “conducted research on” with a new research topic.'),
  promptCue:/research|study|project|experience|academic|evidence|information/i,
 },
 {
  key:'agree-verb', category:'grammar', label:b('agree의 동사 형태','“Agree” as a main verb'),
  wrong:/\b(i|we|they|you|she|he)\s+(?:am|are|is)\s+agree\b(?!\s+\w+ing\b)/gi,
  right:/\b(?:(?:i|we|they|you)\s+agree|(?:he|she)\s+agrees)\s+(?:with|that)\b/i,
  replace:m=>m[1]+(/[hs]e$/i.test(m[1])?' agrees':' agree'),
  why:b('agree 자체가 일반동사라서 be를 붙이지 않아요.','“Agree” is already the main verb, so it does not take a separate “be.”'),
  drill:b('다른 주장에 I agree with 또는 I agree that로 답한 뒤 이유를 덧붙이세요.','State agreement with a new position and add your reason.'),
  promptCue:/think|agree|reason|view|discussion|position|opinion/i,
 },
 {
  key:'more-comparative', category:'grammar', label:b('이중 비교급','Double comparative'),
  wrong:/\bmore\s+(better|worse|easier|harder|faster|cheaper)\b/gi,
  right:/\b(?:better|worse|easier|harder|faster|cheaper)\s+(?:than|to|because|for|when)\b/i,
  replace:m=>asTyped(m[0],m[1]),
  why:b('better나 easier 자체가 비교급이라 more를 겹치지 않아요.','Words like “better” and “easier” already express comparison; do not add “more.”'),
  drill:b('두 선택지를 비교하고 어떤 조건에서 더 나은지 말해 보세요.','Compare two options and say when one is better.'),
  promptCue:/compare|better|instead|choice|option|alternative|tradeoff|prefer/i,
 },
 {
  key:'depending-on', category:'collocation', label:b('depend와 전치사','Verb + preposition: depend on'),
  wrong:/\bdepend(s|ed|ing)?\s+of\s+(the|this|that|your|our|their|whether)\b/gi,
  right:/\bdepend(?:s|ed|ing)?\s+on\s+(?:the|this|that|your|our|their|whether)\b/i,
  replace:m=>m[0].replace(/\sof\s/i,' on '),
  why:b('조건에 달려 있다는 뜻은 depend on으로 연결해요.','Use “depend on” to introduce a condition.'),
  drill:b('추천이 달라지는 조건을 하나 제시해 보세요.','Give a condition that changes your recommendation.'),
  promptCue:/condition|depends|how|when|choice|option|advantage|pros|prefer/i,
 },
 {
  key:'one-of-agreement', category:'grammar', label:b('one of와 주어–동사 수일치','Agreement with “one of”'),
  wrong:/\bone of (my|our|their|the|these|those)\s+(?:(?:favorite|main|important|strongest|most important|best)\s+)?(?:books|classes|courses|reasons|subjects|things|projects|courses|problems|concerns|factors|examples|options)\s+(are|were|have)\b/gi,
  right:/\bone of (?:my|our|their|the|these|those)\s+(?:(?:favorite|main|important|strongest|most important|best)\s+)?(?:books|classes|courses|reasons|subjects|things|projects|problems|concerns|factors|examples|options)\s+(?:is|was|has)\b/i,
  replace:m=>m[0].slice(0,-m[2].length)+({are:'is',were:'was',have:'has'})[m[2].toLowerCase()],
  why:b('one of + 복수명사에서 주어는 one이므로 뒤 동사는 단수예요.','In “one of + plural noun,” the subject is “one,” so use a singular verb.'),
  drill:b('새 주제에서 여러 이유나 사례 중 하나를 단수 동사와 함께 설명해 보세요.','Explain one among several reasons or examples with a singular verb.'),
  promptCue:/one|reason|example|advantage|problem|benefit|experience|option/i,
 },
 {
  key:'suggest-to', category:'register', label:b('제안 동사의 문형','Verb pattern: suggest'),
  wrong:/\b(suggest|suggests|suggested) (you|he|she|we|they|me|him|her|us|them) to (change|use|join|take|review|send|check|try|open|start)\b/gi,
  right:/\bsuggest(?:s|ed)? (?:that\s+)?(?:you|he|she|we|they|i)\s+(?:change|use|join|take|review|send|check|try|open|start)\b/i,
  replace:m=>m[1]+' that '+(({me:'I',him:'he',her:'she',us:'we',them:'they'})[m[2].toLowerCase()]??m[2])+' '+m[3],
  why:b('누구에게 어떤 행동을 제안하는 문맥에서는 suggest that + 주어 + 동사로 쓸 수 있어요.','For a proposal about someone’s action, “suggest that + subject + base verb” is a useful structure.'),
  drill:b('다른 문제의 해결책을 suggest that으로 제안하세요.','Suggest a different action using a “suggest that” clause.'),
  promptCue:/suggest|propos|recommend|solution|help|option|choice|improve/i,
 },
];

const constructive = new Set<string>([TASK.interview,TASK.email,TASK.discussion]);
const byKey = new Map<string, Pattern>(patterns.map(r=>[r.key,r]));
function quotedRanges(text: string){
 // Apostrophes in contractions do not start a quotation.
 return [...text.matchAll(/“[^”\n]+”|"[^"\n]+"|(?<![\p{L}])'[^'\n]*\s[^'\n]*'(?![\p{L}])/gu)].map(m=>[m.index!,m.index!+m[0].length] as const);
}
function wordCount(text: string){
 return (text.match(/[\p{L}\p{N}]+/gu)??[]).length;
}
export function languageCorrections(task: string, text: string, lang: Lang = 'ko'): PersonalCorrection[] {
 if(!constructive.has(task) || !text.trim()) return [];
 const quotes=quotedRanges(text);
 const results:PersonalCorrection[]=[];
 for(const p of patterns){
  const re=new RegExp(p.wrong.source,p.wrong.flags);
  for(const m of text.matchAll(re)){
   const start=m.index!,end=start+m[0].length;
   if(quotes.some(([a,z])=>start>=a&&end<=z))continue;
   const after=p.replace(m as RegExpExecArray);
   if(m[0]===after)continue;
   if(results.some(r=>r.start<end&&r.end>start))continue;
   results.push({key:p.key,before:m[0],after,reason:local(p.why,lang),category:p.category,label:p.label,drill:p.drill,start,end});
  }
 }
 return results.sort((a,z)=>a.start-z.start).slice(0,16);
}

export type LearningPreferences = {
 vocabulary: string[];
 grammar: string[];
 topics: string[];
};
const emptyPreferences=():LearningPreferences=>({vocabulary:[],grammar:[],topics:[]});
const MAX_LIST=8;
const grammarWords=/공손|정중|양보|대조|조동사|although|관사|접속사|조건절|가정법|도치|비교급|관계절|분사|수일치|전치사|병렬|시제|동명사|가산명사|불가산|문장 구조|subjunctive|relative clause|conditional|past tense|articles?|agreement|modals?|parallel|comparative|connectors?|preposition|noncount|gerund|subordinate/i;
const specialPhrases=/^(?:i\s|could you|would you|one of|a lot of|for example|it depends on|it saves|in my experience|compared to|one reason|while |this matters because)/i;
function normalizeFragment(raw:string){
 return raw.replace(/[\u0000-\u001F\u007F<>]/g,' ').trim().replace(/^[\s“”"「」]+|[\s“”"「」]+$/g,'').replace(/\s+/g,' ').slice(0,110);
}
function appendUnique(target:string[], raw:string){
 const value=normalizeFragment(raw);
 if(!value||!/[\p{L}\p{N}]/u.test(value)||target.length>=MAX_LIST||target.some(x=>x.toLowerCase()===value.toLowerCase()))return;
 target.push(value);
}
export function parseLearningPreferences(raw:string | Partial<LearningPreferences> | null | undefined): LearningPreferences {
 const prefs=emptyPreferences();
 if(typeof raw!=='string'){
  if(raw)for(const k of Object.keys(prefs) as (keyof LearningPreferences)[]){
   if(Array.isArray(raw[k]))for(const s of raw[k]!)if(typeof s==='string')appendUnique(prefs[k],s);
  }
  return prefs;
 }
 let active:keyof LearningPreferences|undefined;
 for(let line of raw.slice(0,2200).split(/[\n;]+|\s+[/|]\s+|,(?=\s*(?:vocabulary|phrases?|grammar|topics?|experience|어휘|표현|문법|주제|경험)\s*[:=])/i)){
  const tag=/^\s*(어휘|단어|표현|선호 표현|vocab(?:ulary)?|words?|phrases?|문법|문장 구조|grammar|structures?|주제|경험|관심사|topics?|experience|interest)\s*[:=：]\s*/i.exec(line);
  if(tag){
   const k=tag[1];
   active=/^(?:문법|문장 구조|grammar|structures?)$/i.test(k)?'grammar':/^(?:주제|경험|관심사|topics?|experience|interest)$/i.test(k)?'topics':'vocabulary';
   line=line.slice(tag[0].length);
  }else if(line.includes(':')||line.includes('=')){
   active=undefined;
  }
  for(const x of line.split(/\s*,\s*(?![^()]*\))/)){
   const value=normalizeFragment(x);
   if(!value)continue;
   const k=tag?active! : grammarWords.test(value)?'grammar':specialPhrases.test(value)?'vocabulary':
    active??(/^[\p{Script=Latin}\s'’\-]+$/u.test(value)&&wordCount(value)<=2?'vocabulary':'topics');
   appendUnique(prefs[k],value);
  }
  // Explicit tags bind their own segment, not unrelated text on the next line.
  active=undefined;
 }
 return prefs;
}

export type VocabularyCard={ phrase:string; gloss:Text; example:string; task:string; type:'collocation'|'organizer'|'purpose' };
const v=(task:string,phrase:string,ko:string,en:string,example:string,type:VocabularyCard['type']):VocabularyCard=>({task,phrase,gloss:b(ko,en),example,type});
const VOCABULARY: readonly VocabularyCard[]=[
 v(TASK.interview,'in my experience','직접 겪은 사례로 넘어가기','Introduce your own experience','In my experience, a short weekly check-in prevents misunderstandings.','organizer'),
 v(TASK.interview,'save time','시간을 아끼다','Spend less time on a task','Planning my route the night before saves time.','collocation'),
 v(TASK.interview,'stay on track','계획에서 벗어나지 않다','Keep to a plan','A simple checklist helps me stay on track.','collocation'),
 v(TASK.interview,'make a decision','결정을 내리다','Choose a course of action','I made a decision after I compared both schedules.','collocation'),
 v(TASK.interview,'the main reason is that','가장 중요한 이유를 구체화','Set up a reason with a full clause','The main reason is that the quiet room helps me concentrate.','organizer'),
 v(TASK.interview,'it depends on','조건에 따라 달라지다','State the deciding condition','It depends on how much equipment I need to carry.','organizer'),
 v(TASK.interview,'make the most of','자원이나 시간을 잘 활용하다','Use something available effectively','I make the most of my commuting time by reviewing notes.','collocation'),
 v(TASK.interview,'split the workload','할 일을 나누다','Share responsibilities','We split the workload after outlining the report.','collocation'),
 v(TASK.interview,'get feedback on','특정 대상에 대한 피드백을 받다','Receive comments on a specific thing','I got feedback on the first draft from a classmate.','collocation'),
 v(TASK.interview,'a practical example','현실적인 예시','An example showing use in practice','A practical example is the way I organized my lab notes.','organizer'),
 v(TASK.email,'I’m writing to request','요청 목적을 직접 알리기','State the purpose of a request','I’m writing to request an extension on the lab report.','purpose'),
 v(TASK.email,'an extension','기한 연장','Extra time beyond a deadline','Could you grant an extension until Thursday?','collocation'),
 v(TASK.email,'reschedule a meeting','회의 날짜나 시간을 변경하다','Change a meeting time','Could we reschedule our meeting for Thursday morning?','collocation'),
 v(TASK.email,'due to a scheduling conflict','일정이 겹쳐서','Because two events overlap','I cannot attend the workshop due to a scheduling conflict.','organizer'),
 v(TASK.email,'would you mind confirming','확인해 달라는 정중한 부탁','Politely request confirmation','Would you mind confirming that the new room is available?','purpose'),
 v(TASK.email,'be available on','특정 날짜에 가능하다','Offer availability','I would be available on Tuesday after 3 p.m.','collocation'),
 v(TASK.email,'propose an alternative','대안을 제시하다','Offer a different option','I can propose an alternative meeting time if Friday is not possible.','collocation'),
 v(TASK.email,'provide additional information','추가 정보를 제공하다','Offer more details','I can provide additional information about the technical problem.','collocation'),
 v(TASK.email,'I look forward to hearing from you','정중하게 답변을 기다린다고 하기','Close by looking ahead to a reply','Thank you for your help. I look forward to hearing from you.','purpose'),
 v(TASK.email,'thank you for considering my request','요청을 검토해 준 것에 감사하기','Close a request courteously','Thank you for considering my request.','purpose'),
 v(TASK.discussion,'I would argue that','입장을 분명히 제시','Introduce a position','I would argue that classes should offer one remote option.','organizer'),
 v(TASK.discussion,'I agree with the point that','다른 사람의 논지를 이어가기','Engage a specific idea','I agree with the point that cost matters, but scheduling matters too.','organizer'),
 v(TASK.discussion,'a further consideration is','새로운 고려 사항을 보태기','Add a relevant factor','A further consideration is whether the policy is affordable to smaller colleges.','organizer'),
 v(TASK.discussion,'weigh the costs and benefits','비용과 편익을 비교하다','Assess both costs and benefits','The committee should weigh the costs and benefits before changing the policy.','collocation'),
 v(TASK.discussion,'support a claim with evidence','주장을 근거로 뒷받침하다','Use evidence to support an argument','A survey of commuters could support the claim with evidence.','collocation'),
 v(TASK.discussion,'make a trade-off','한 가지를 얻고 다른 부분을 양보하다','Accept a cost for another benefit','The department made a trade-off between flexibility and staffing costs.','collocation'),
 v(TASK.discussion,'have a measurable impact on','측정 가능한 영향을 미치다','Produce an effect that can be measured','Clearer reminders can have a measurable impact on attendance.','collocation'),
 v(TASK.discussion,'address a concern','우려에 답하다','Respond to a concern','A pilot program could address a concern raised by the students.','collocation'),
 v(TASK.discussion,'by contrast','대조되는 점을 표시하기','Introduce a contrast','Large classes can rotate activities. By contrast, small classes may need shared sessions.','organizer'),
 v(TASK.discussion,'conduct research on','특정 주제로 연구하다','Investigate a particular topic','The department should conduct research on how students use quiet spaces.','collocation'),
];
export function vocabularyForTask(task:string, preferences?: Partial<LearningPreferences>, limit=6):VocabularyCard[] {
 const wanted=preferences?.vocabulary?.map(x=>x.toLowerCase())??[];
 const score=(entry:VocabularyCard)=>{
  const p=entry.phrase.toLowerCase();
  return wanted.some(x=>p===x)?2:wanted.some(x=>x.length>=4&&(p.includes(x)||x.includes(p)))?1:0;
 };
 return VOCABULARY.filter(x=>x.task===task).slice().sort((a,z)=>score(z)-score(a)).slice(0,Math.min(10,Math.max(0,Number.isFinite(limit)?limit:6)));
}

export type TemplateSlot={ id:string; title:Text; instruction:Text; sentenceStarts:string[]; seconds?:number };
export type PersonalTemplate={
 task:string; text:string; slots:TemplateSlot[]; phraseChoices:VocabularyCard[];
 preferences:LearningPreferences; focus?:CorrectionRef; strategy:Text; reviewAt:string;
};
const slot=(id:string,ko:string,en:string,iko:string,ien:string,sentenceStarts:string[],seconds?:number):TemplateSlot=>({id,title:b(ko,en),instruction:b(iko,ien),sentenceStarts,seconds});
const PLAN: Record<string,{slots:TemplateSlot[];strategy:Text}>={
 [TASK.interview]:{
   slots:[
     slot('answer','직답','Direct answer','질문이 선호인지 경험인지 구분하고 첫 문장에서 답해요.','Identify the prompt as an opinion or experience question and answer in your first sentence.',['I’d choose [option].','One time I [specific action] was when [event].'],8),
     slot('reason','이유 하나','One reason','왜 그 선택이 나에게 도움이 되는지 결과까지 연결해요.','Connect the reason to a concrete effect on you.',['The main reason is that [reason as a full sentence].','This helped me [specific outcome].'],11),
     slot('example','짧은 경험','A brief example','언제·무엇을 했는지·결과 중 최소 두 가지를 자연스럽게 써요.','Include at least two of time, action, and result naturally.',['For example, last [time], I [action], and [result].','When I [situation], I [action], so [result].'],19),
     slot('close','여유가 있을 때 마무리','Close if time permits','새 주장을 추가하지 말고 이미 말한 이유와 직접 연결해요.','Tie back to your reason rather than opening a new argument.',['That’s why I’d choose [option].'],5),
   ],strategy:b('45초는 상한이에요. 첫 문장·이유·사례를 우선하고, 마무리가 없다고 내용을 늘리지 않아요.','Within 45 seconds, prioritize the answer, reason, and example; a concluding line is optional.'),
 },
 [TASK.email]:{
   slots:[
     slot('purpose','수신자와 연락 목적','Recipient and purpose','누구에게 무엇 때문에 쓰는지 바로 알려요.','State who the email is for and why you are writing.',['Dear [name or role], I’m writing about [specific issue].','Hello [name], I’m writing to request [specific outcome].']),
     slot('context','관련 상황과 영향','Relevant context and impact','요구된 배경을 모두 확인하고 상대가 알아야 할 사실만 적어요.','Cover the requested context; include only details the recipient needs.',['[Event] happened on [day], so [consequence].','The booking shows [detail], but [what differs].']),
     slot('request','구체적 요청 또는 대안','Concrete request or alternative','받는 사람이 다음 행동을 알도록 날짜·자료·조치 중 필요한 것을 명시해요.','Specify the action, document, or time the reader needs to respond.',['Could you [action] by [date]?','If [option A] is not possible, would [option B] work?']),
     slot('close','어조와 끝맺음','Tone and closing','상대와 상황에 맞게 감사나 회신 요청으로 마무리해요.','Close with a tone appropriate for the recipient and situation.',['Thank you for considering my request.','Best, [name]']),
   ],strategy:b('7분 연습: 1분에 요구사항 확인, 5분 작성, 1분에 요청의 구체성·어조·관사 점검.','For seven minutes: one minute to read the requirements, five to draft, and one to check the specific request, tone, and articles.'),
 },
 [TASK.discussion]:{
   slots:[
     slot('position','질문에 대한 내 입장','Your position','논의의 쟁점을 직접 좁히고 나의 입장을 분명하게 써요.','Address the actual issue and take a clear stand.',['I would argue that [position for this question].','In this situation, [option] is the better choice because [reason].']),
     slot('engage','논의와 연결','Engage the discussion','앞선 글을 연결하면 논지를 간단히 바꾸어 쓰고 거기에 새 관점을 보태요. 이름만 쓰진 않아요.','When engaging an earlier post, paraphrase its point and add your own contribution rather than naming it alone.',['[Name] is right that [idea], but [new consideration].','A further consideration is [your own idea].']),
     slot('support','근거를 전개','Develop support','사례에서 무엇이 일어났고 왜 내 주장을 지지하는지 설명해요.','Explain what happened in your example and how it supports your claim.',['For example, [concrete situation]. This matters because [link to claim].','If [specific condition], [practical consequence] is likely.']),
   ],strategy:b('10분 연습: 논점과 입장을 먼저 잡고 설명·예시에 시간을 쓰세요. 연결어만으로는 근거가 되지 않아요.','For ten minutes: identify the issue and your position, then spend time developing your explanation or example. A transition is not support by itself.'),
 },
};
// Preferences change usable language in the structure; we leave the prompt topic to the learner.
type GrammarChoice={match:RegExp; slots:string[]; example:string; explanation:Text};
const GRAMMAR:readonly GrammarChoice[]=[
 {match:/조건|가정|conditional|subjunctive/i, slots:['request','support','reason'], example:'If [condition that matters], [specific outcome or option].', explanation:b('조건과 결과를 연결할 때만 사용해요.','Use this only to connect a real condition to its effect.')},
 {match:/관사|가산명사|articles?|noun phrase/i, slots:['request','context','example'], example:'an [appointment/extension] · a [meeting/form] · the [specific item already identified]', explanation:b('처음 등장하는 하나와 이미 특정된 대상을 구분하세요.','Distinguish a newly introduced singular item from one already identified.')},
 {match:/과거|시제|past tense|tenses?/i, slots:['context','example','support'], example:'When [specific time/event], I [past action], so [past result].', explanation:b('실제로 이미 끝난 경험을 설명할 때만 사용해요.','Use only for a completed experience that really happened.')},
 {match:/접속|대조|양보|contrast|concession|although|connector/i, slots:['engage','context','reason'], example:'Although [real limit or opposing idea], [your main point].', explanation:b('실제 예외나 반대 이유가 있을 때 비교 내용을 구체화해요.','Use only if you can name a meaningful limitation or opposing reason.')},
 {match:/비교|comparative|prefer/i, slots:['answer','engage','reason'], example:'I prefer [activity in -ing form] to [comparable activity in -ing form] because [specific reason].', explanation:b('선호형 질문에서만 두 선택의 형식을 맞춰요.','Use for a preference question; make both choices parallel.')},
 {match:/관계절|관계대명사|relative clause/i, slots:['example','context','support'], example:'[Specific person/thing] who/that [relevant detail] [main action].', explanation:b('수식이 누구·무엇을 가리키는지 분명히 하세요.','Use a modifier that clearly identifies the noun it describes.')},
 {match:/공손|정중|조동사|polite|modals?|request/i, slots:['request','purpose'], example:'Would you be able to [specific action] by [date]? ', explanation:b('이메일 요청의 사람·행동·기한 중 필요한 항목을 채우세요.','Specify the recipient’s action and a deadline if needed.')},
];
const PHRASE_SLOT:Record<string,string>={[TASK.interview]:'reason',[TASK.email]:'request',[TASK.discussion]:'support'};
const TOPIC_SLOT:Record<string,string>={[TASK.interview]:'example',[TASK.email]:'context',[TASK.discussion]:'support'};
export function personalizedTemplate(options:{
 task:string; preferences?:string | Partial<LearningPreferences>; focus?:CorrectionRef; lang?:Lang; now?:Date;
}):PersonalTemplate|null {
 const outline=PLAN[options.task];
 if(!outline)return null;
 const lang=options.lang??'ko';
 const preferences=parseLearningPreferences(options.preferences);
 const phraseChoices=vocabularyForTask(options.task,preferences,3);
 const now=options.now?.getTime()??Date.now();
 const focus=options.focus;
 const chosenGrammar=preferences.grammar.flatMap(g=>{
   const choice=GRAMMAR.find(x=>x.match.test(g)&&outline.slots.some(s=>x.slots.includes(s.id)));
   return choice?[{choice,slotId:choice.slots.find(id=>outline.slots.some(x=>x.id===id))!}]:[];
 }).slice(0,2);
 const sections=outline.slots.map((p,i)=>(
   `${i+1}. ${local(p.title,lang)}${p.seconds?' · '+p.seconds+(lang==='ko'?'초 목표':'s target'):''}\n`+
   `   ${local(p.instruction,lang)}\n   ${p.sentenceStarts.join(' / ')}`+
   chosenGrammar.filter(g=>g.slotId===p.id).map(g=>`\n   ${local(g.choice.explanation,lang)} ${g.choice.example}`).join('')+
   (PHRASE_SLOT[options.task]===p.id&&preferences.vocabulary.length?`\n   ${lang==='ko'?'문맥이 맞으면 활용할 선호 표현':'Optional preferred phrase if it fits'}: ${preferences.vocabulary[0]}`:'')+
   (TOPIC_SLOT[options.task]===p.id&&preferences.topics.length?`\n   ${lang==='ko'?'질문과 관련 있다면 쓸 사례 후보':'Possible example only if relevant to this prompt'}: ${preferences.topics[0]}`:'')
 ));
 const learner=[
   preferences.vocabulary[0] ? local(b('선호 어휘 · 자연스럽게 맞는 것만','Preferred language · use only when natural'),lang)+': '+preferences.vocabulary.slice(0,3).join(' · ') : '',
   preferences.grammar[0] ? local(b('선호 문법 · 알맞은 한 가지 선택','Preferred grammar · choose one that fits'),lang)+': '+preferences.grammar.slice(0,2).join(' · ') : '',
   preferences.topics[0] ? local(b('사례 후보 · 실제로 한 일만','Possible examples · use only your actual experience'),lang)+': '+preferences.topics.slice(0,2).join(' · ') : '',
 ].filter(Boolean);
 const rule=focus?byKey.get(focus.key):undefined;
 const linked=focus?[
    local(b('이번에 고칠 한 가지','One correction target'),lang)+': '+focus.before+' → '+focus.after,
    rule?local(rule.drill,lang):focus.reason,
 ]:[];
 return {
   task:options.task,
   text:[sections.join('\n\n'),[...linked,...learner].join('\n'),local(outline.strategy,lang)].filter(Boolean).join('\n\n'),
   slots:outline.slots,phraseChoices,preferences,focus,strategy:outline.strategy,reviewAt:new Date(now+86400000).toISOString(),
 };
}
export function buildPersonalFrame(task:string, focus?:CorrectionRef, raw?:string | Partial<LearningPreferences>, lang:Lang='ko'): string {
 return personalizedTemplate({task,focus,preferences:raw,lang})?.text??'';
}

export type LearningSignal = {
 key:string; label:Text; category:Pattern['category']; errors:number; correct:number; opportunities:number;
 state:'repeating'|'observed-once'|'consistent'|'mixed';
 sample:PersonalCorrection|null; itemId?:string; drill:Text;
};
function withoutQuotedText(text:string){
 let next=text;
 for(const [start,end] of [...quotedRanges(text)].reverse()) next=next.slice(0,start)+' '.repeat(end-start)+next.slice(end);
 return next;
}
export function learningSignals(task:string, attempts:readonly AttemptRecord[], lang:Lang='ko'):LearningSignal[] {
 if(!constructive.has(task))return [];
 const distinct=new Set<string>();
 const rows=attempts.filter(x=>{
   if(x.exam!=='toefl2026'||x.taskId!==task||!x.itemId||wordCount(x.userAnswer)<5||x.toefl?.result==='media-error'||x.toefl?.result==='skipped'||distinct.has(x.itemId))return false;
   distinct.add(x.itemId);
   return distinct.size<=20;
 });
 const perAnswer=rows.map(a=>({
   attempt:a,clean:withoutQuotedText(a.userAnswer),errors:languageCorrections(task,a.userAnswer,lang),
 }));
 return patterns.flatMap(p=>{
   const wrong=perAnswer.filter(a=>a.errors.some(x=>x.key===p.key));
   const clean=perAnswer.filter(a=>!a.errors.some(x=>x.key===p.key)&&p.right.test(a.clean));
   const opportunities=wrong.length+clean.length;
   if(!opportunities)return [];
   const state:LearningSignal['state']=wrong.length>=2?'repeating':wrong.length===1?'observed-once':clean.length>=2?'consistent':'mixed';
   return [{
      key:p.key,label:p.label,category:p.category,errors:wrong.length,correct:clean.length,opportunities,state,
      sample:wrong[0]?.errors.find(x=>x.key===p.key)??null,itemId:wrong[0]?.attempt.itemId,drill:p.drill,
   }];
 }).sort((a,z)=>z.errors-a.errors||z.errors/z.opportunities-a.errors/a.opportunities||z.opportunities-a.opportunities);
}

export type TransferResult={
 status:'pass'|'repeat'|'not-observed';
 evidence?:string; reason:string;
 code:'observed'|'repeated'|'no-opportunity'|'new-item-unverified'|'coached'|'same-item'|'too-short'|'copied'|'unsupported-target';
};
function tokenList(text:string){return text.toLowerCase().normalize('NFKC').match(/[a-z0-9]+(?:'[a-z0-9]+)?/g)??[];}
function sameContext(a:string,b:string){
 const lhs=tokenList(a),rhs=tokenList(b);
 if(lhs.length<6||rhs.length<6)return false;
 function phrases(tokens:string[]){
   const grams=new Set<string>();
   for(let i=0;i+3<tokens.length;i++)grams.add(tokens.slice(i,i+4).join(' '));
   return grams;
 }
 const x=phrases(lhs),z=phrases(rhs);
 const overlap=[...x].filter(p=>z.has(p)).length;
 return overlap/(x.size+z.size-overlap)>=.72;
}
export function checkTransfer(options:{
 task:string; key:string; response:string; sourceItemId?:string; itemId?:string; sourceResponse?:string;
 coached?:boolean; lang?:Lang;
}):TransferResult {
 const {task,key,response,sourceItemId,itemId,sourceResponse,coached}=options;
 const lang=options.lang??'ko';
 const no=(code:TransferResult['code'],ko:string,en:string):TransferResult=>({status:'not-observed',code,reason:local(b(ko,en),lang)});
 const p=byKey.get(key);
 if(!p||!constructive.has(task))return no('unsupported-target','자동으로 확인하는 교정 항목이 아니에요.','This target is not supported by the local check.');
 if(!sourceItemId||!itemId)return no('new-item-unverified','서로 다른 두 문항인지 확인되지 않았어요.','A distinct source and retest prompt could not be verified.');
 if(itemId===sourceItemId)return no('same-item','같은 문항은 교정 연습으로만 기록해요. 다른 문항에서 다시 확인하세요.','The same prompt counts as revision, not transfer. Use a new one.');
 if(coached)return no('coached','힌트를 참고한 이번 답변은 독립 재시험으로 계산하지 않아요.','This answer used support and does not count as an independent retest.');
 const clean=withoutQuotedText(response);
 if(wordCount(clean)<6)return no('too-short','표현이 문장 안에서 어떻게 쓰였는지 판단하기 어려워요.','There is not enough surrounding language to check the phrase in context.');
 const wrong=languageCorrections(task,clean,lang).find(r=>r.key===key);
 if(wrong)return {status:'repeat',code:'repeated',evidence:wrong.before,reason:wrong.reason};
 const evidence=p.right.exec(clean);
 if(!evidence)return no('no-opportunity','이번 답변에 목표 표현을 확인할 기회가 없었어요. 맞거나 틀린 것으로 집계하지 않아요.','The response supplied no observable use of this target. It counts as neither correct nor incorrect.');
 if(sourceResponse){
   let corrected=sourceResponse;
   for(const f of [...languageCorrections(task,corrected,lang)].reverse()){
     if(f.key===key)corrected=corrected.slice(0,f.start)+f.after+corrected.slice(f.end);
   }
   if(sameContext(corrected,clean))return no('copied','수정한 원답과 거의 같아서 새 상황에 적용한 것으로 보지 않아요.','The answer closely repeats the corrected source response, so it is not evidence of transfer.');
 }
 return {
   status:'pass',code:'observed',evidence:evidence[0],
   reason:local(b('다른 문항의 답변에서 목표 표현을 문맥 안에 썼어요. 답변 전체의 점수나 음성 평가는 아니에요.','The target occurred in context on a different prompt. This is not a grade for the whole response or for speaking audio.'),lang),
 };
}
export function pickTransferPrompt(options:{
 task:string; key?:string; attempts:readonly AttemptRecord[]; sourceItemId?:string; candidates?:readonly Item[];
}):Item|undefined {
 const {task,key,attempts,sourceItemId}=options;
 const candidates=options.candidates??RETEST;
 const seen=new Set(attempts.map(a=>a.itemId));
 if(sourceItemId)seen.add(sourceItemId);
 const available=candidates.filter(x=>x.task===task&&!seen.has(x.id));
 if(!available.length)return undefined;
 if(key){
   const rule=byKey.get(key);
   if(rule){
     const specific=available.filter(x=>rule.promptCue.test(x.question));
     if(specific.length)return specific[Math.floor(Math.random()*specific.length)];
   }
 }
 return available[Math.floor(Math.random()*available.length)];
}

// Observations are suggestions, never inferred consent or a proficiency grade.
export function observedLanguage(task:string, history:readonly AttemptRecord[], lang:Lang) {
 const distinct=new Map<string,string>();
 for(const a of history){
  if(a.exam!=='toefl2026'||a.taskId!==task||a.toefl?.result!=='ungraded'||!a.userAnswer.trim()||distinct.has(a.itemId))continue;
  distinct.set(a.itemId,withoutQuotedText(a.userAnswer));
  if(distinct.size===20)break;
 }
 const patterns:[RegExp,string,string,string][]=[
  [/\b(?:although|even though)\b/i,'양보절','concession','Although [limit], [main point].'],
  [/\bif\b/i,'조건절','conditional','If [condition], [outcome].'],
  [/\b(?:would|could) you\b/i,'정중한 요청','polite request','Could you [action] by [time]?'],
  [/\bI prefer\b/i,'비교','comparative','I prefer [option] to [alternative].'],
  [/\bbecause\b/i,'이유절','reason clause','[My choice] because [specific reason].'],
  [/\bwhen I\b/i,'시간절','time clause','When I [action], [result].'],
  [/\b(?:in my experience|for instance|for example)\b/i,'사례 제시','example','For example, [event] led to [outcome].'],
 ];
 return patterns.flatMap(([pattern,ko,en,frame])=>{
  const hits=[...distinct.values()].map(answer=>answer.match(pattern)?.[0]).filter((x):x is string=>!!x);
  return hits.length?[{label:lang==='ko'?ko:en,phrase:hits[0],count:hits.length,frame}]:[];
 }).sort((a,b)=>b.count-a.count);
}

// This is only an occurrence check. Never convert it to a grammar pass.
export function phraseReused(phrase:string, response:string, source?:string){
 const clean=withoutQuotedText(response);
 const words=tokenList(clean);
 const target=tokenList(phrase);
 if(!target.length||words.length<6||(source&&sameContext(source,clean)))return false;
 return (' '+words.join(' ')+' ').includes(' '+target.join(' ')+' ');
}
