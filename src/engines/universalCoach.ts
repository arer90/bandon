import type {AttemptRecord} from '../data/examBank';
import {TASK, type Item} from '../data/toefl2026';
import {learningSignals, observedLanguage} from './toeflPersonal';
import {getBandOnAiRequestHeaders} from './aiRuntimePrefs';

export const coachTasks:string[]=[TASK.interview,TASK.discussion,TASK.email];
export type Fit={verdict:'relevant'|'partial'|'off_topic'|'unclear';quote:string;reason:string};
export type Universal={
  core:string[]; interview:string; discussion:string; email:string;
  speakingQuote:string; writingQuote:string; change:string; model:string;
};
export type Edition=Universal & {key:string; count:number; created:string};
export type Generated={item:Item; focus:string; model:string; verifier:string};
export function profileFor(history:AttemptRecord[]){
 const seen=new Set<string>();
 const rows=history.filter(a=>{
   if(a.exam!=='toefl2026'||!coachTasks.includes(a.taskId??'')||a.toefl?.result!=='ungraded'||!a.userAnswer.trim()||seen.has(a.itemId))return false;
   seen.add(a.itemId);return true;
 });
 const recent=rows.filter(a=>a.toefl?.fit?.verdict!=='off_topic'&&a.userAnswer.trim().split(/\s+/).length>=5);
 const signals=coachTasks.flatMap(task=>learningSignals(task,recent,'en').filter(x=>x.errors).map(x=>({
   task, key:x.key, errors:x.errors, correct:x.correct, label:x.label.en, drill:x.drill.en, fix:x.sample?.after
 }))).sort((a,b)=>b.errors-a.errors||a.correct-b.correct);
 const samples=['speaking','writing'].flatMap(section=>recent.filter(a=>a.section===section).slice(0,3)
   .map(a=>({skill:section,task:a.taskId,answer:a.userAnswer.slice(0,550)})));
 const habits=coachTasks.flatMap(task=>observedLanguage(task,recent,'en').map(({label,phrase,count})=>({task,label,phrase,count})))
   .sort((a,b)=>b.count-a.count).slice(0,8);
 const focus=signals.find(x=>x.errors>x.correct)??signals[0];
 const key=recent.map(a=>a.id+'-'+a.userAnswer.length).slice(0,60).join('|');
 return {recent,samples,habits,focus,key,signals:signals.slice(0,5)};
}
export const defaultCore=[
 'My main point is that [direct answer].',
 'This matters because [specific reason].',
 'For example, when [situation], [action] led to [result].',
 'That is why [conclusion or next step].',
];
export const examples=[
 'I’d choose [option] because [reason]. Once, I [action], which helped me [result].',
 'I agree with [peer] about [idea]. I would add [new point], because [evidence].',
 'I’m writing about [issue]. Since [context], could you [request] by [date]? Thank you for [help].',
];
export async function coachRequest<T>(action:string,payload:object):Promise<T>{
 const r=await fetch('/api/v1/toefl/coach',{method:'POST',headers:getBandOnAiRequestHeaders(),
   body:JSON.stringify({...payload,action,consent:true}),signal:AbortSignal.timeout(110000)});
 if(!r.ok)throw Error(String(r.status));
 return r.json();
}
