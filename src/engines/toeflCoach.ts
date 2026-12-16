import { PRACTICE_A, RETEST, TASK, type Item, type Track } from '../data/toefl2026';
import { FORM_B_PRACTICE } from '../data/toeflFormB';
import type { AttemptRecord } from '../data/examBank';
export type Mode = 'exam' | 'coach' | 'retest';
export type Correction = { key: string; before: string; after: string; reason: string };
const rules = [
 {key:'a-lot', wrong:/\ba lots of\b/i, right:/\ba lot of\b/i, after:'a lot of', reason:'a lot of와 lots of는 가능하지만 a lots of로 섞어 쓰지 않아요.'},
 {key:'article', wrong:/\b(need|request|book|reschedule|have|schedule)\s+(extension|appointment|interview|earlier date|meeting)\b/i, right:/\b(?:need|request|book|reschedule|have|schedule)\s+(?:an?\s+(?:extension|appointment|interview|earlier date|meeting))\b/i, after:'', reason:'여기서는 단수 가산명사 앞에 발음에 맞는 a/an이 필요해요.'},
 {key:'prefer-ing', wrong:/\bprefer studying than\b/i, right:/\bprefer studying (?:to|rather than)\b/i, after:'prefer studying to', reason:'선호를 비교할 때 prefer A to B를 써요. 비교 대상은 같은 형태로 맞춰요.'},
];
const normalization=(raw:string)=>raw.toLowerCase().trim().replace(/[.!?]+$/,'').replace(/\s+/g,' ');
export const isObjective=(i:Item)=>!['speech','essay'].includes(i.kind);
export function evaluateItem(item:Item,response:string){
 return isObjective(item)&&item.answer!==undefined&&normalization(response)===normalization(item.answer);
}
export function corrections(response:string):Correction[]{
 return rules.flatMap(r=>{
   const m=r.wrong.exec(response);
   if(!m) return [];
   const after = r.key==='article' ? m[1]+' '+(/^[aeiou]/i.test(m[2])?'an':'a')+' '+m[2] : r.after;
   return [{key:r.key,before:m[0],after,reason:r.reason}];
 });
}
export function transfer(key:string,response:string):'pass'|'repeat'|'not-observed'{
 const r=rules.find(x=>x.key===key);
 if(!r||!response.trim()) return 'not-observed';
 if(r.wrong.test(response)) return 'repeat';
 return r.right.test(response)?'pass':'not-observed';
}
export function answerFrame(task:string,fix?:Correction){
 if(task===TASK.repeat||task===TASK.build) return '';
 const frames=task===TASK.email?'연락 목적 → 상황 → 구체적 요청 → 감사\nI’m writing to [목적]. [상황]. Could you [구체적 요청]? Thank you for your help.'
 : task===TASK.discussion?'내 입장 → 다른 의견에 답하기 → 내 이유와 예시\nI agree with [이름] that [의견], but I would add [새 관점]. For example, [사례].'
 :'질문에 바로 답하기 → 이유 → 내 경험\nI prefer [선택] because [이유]. For example, [내 경험].';
 return fix?frames+'\n연습할 표현: '+fix.after:frames;
}
export function nextFresh(task:string,history:AttemptRecord[],exclude?:string){
 const seen=new Set(history.map(x=>x.itemId)); if(exclude) seen.add(exclude);
 return RETEST.find(i=>i.task===task&&!seen.has(i.id));
}
export const objectiveHistory=(history:AttemptRecord[],track:Track, mode:Mode)=>history.filter(a=>a.toefl?.mode===mode&&a.exam==='toefl2026'&&a.section===track&&a.toefl.result==='scored');
export function measure(history:AttemptRecord[]){
 const first=new Map<string,AttemptRecord>();
 for(const a of history.slice().reverse()) if(!first.has(a.itemId))first.set(a.itemId,a);
 const fresh=[...first.values()].reverse().slice(0,20);
 return {n:fresh.length,correct:fresh.filter(a=>a.correct).length,sec:fresh.length?Math.round(fresh.reduce((s,a)=>s+a.elapsedSec,0)/fresh.length):null,
   pct:fresh.length?Math.round(100*fresh.filter(a=>a.correct).length/fresh.length):null};
}
export function practiceBank(track:Track,task:string,history:AttemptRecord[],limit:number,criterion?:string){
 const seen=new Set(history.filter(a=>a.toefl).map(a=>a.itemId));
 const complete=[...FORM_B_PRACTICE,...PRACTICE_A].filter(i=>i.track===track&&(!task||i.task===task)&&(!criterion||i.criterion===criterion));
 // Shuffle shared passages and audio as units. Finish unseen questions in
 // partially attempted groups before recycling any completed questions.
 const groups=[...new Set(complete.map(i=>i.group))];
 for(let end=groups.length-1;end>0;end--){
   const pick=Math.floor(Math.random()*(end+1));
   [groups[pick],groups[end]]=[groups[end],groups[pick]];
 }
 const ordered=groups.flatMap(group=>complete.filter(i=>i.group===group));
 return [...ordered.filter(i=>!seen.has(i.id)),...ordered.filter(i=>seen.has(i.id))].slice(0,limit);
}
export function strategy(track:Track,criterion:string){
 const map:Record<string,string>={'어형·철자':'빈칸 앞 품사 단서를 표시하고 어근과 접미사를 확인하세요.','추론':'선지를 보기 전에 지문의 근거 한 문장을 찾고, 단정이 과한 선지는 지우세요.','세부':'질문의 수치·인물·시간을 표시하고 근거가 정확히 일치하는지 확인하세요.','행동':'누가 무엇을 언제까지 하는지 한 줄씩 기록하세요.','응답 적절성':'질문이 요청·제안·사과 중 무엇인지 먼저 판단한 뒤 직접 답하는 선지를 고르세요.','문장 구조':'주어와 동사를 먼저 찾고 수식어와 절을 붙이세요.','누락·대치·순서':'긴 문장을 의미 단위로 나눠 듣고, 관사와 전치사까지 같은 순서로 반복하세요.'};
 return map[criterion]??(track==='listening'?'화자·상황·결론을 구분해 메모하고, 들은 정보로만 답하세요.':track==='writing'?'목적과 요청을 한 문장씩 구분하고, 마지막으로 관사와 동사를 검사하세요.':track==='speaking'?'첫 문장으로 바로 답한 뒤 이유 하나와 실제 사례 하나를 말해 보세요.':'먼저 글의 목적을 한 문장으로 정리하고 근거를 확인하세요.');
}

// Transcript alignment is deliberately separate from any pronunciation estimate.
export function repeatEvidence(reference:string,reply:string){
 const tokenize=(s:string)=>s.toLowerCase().match(/[a-z0-9]+(?:['’][a-z0-9]+)?/g)??[];
 const a=tokenize(reference), b=tokenize(reply);
 if(!b.length)return null;
 const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i===0?j:j===0?i:0));
 for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
  d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
 }
 let i=a.length,j=b.length;
 const missing:string[]=[],inserted:string[]=[],replaced:{expected:string;said:string}[]=[];
 while(i||j){
  if(i&&j&&d[i][j]===d[i-1][j-1]+Number(a[i-1]!==b[j-1])){
   if(a[i-1]!==b[j-1])replaced.unshift({expected:a[i-1],said:b[j-1]});i--;j--;
  }else if(i&&d[i][j]===d[i-1][j]+1){missing.unshift(a[--i]);}
  else{inserted.unshift(b[--j]);}
 }
 return {missing,replaced,inserted};
}
