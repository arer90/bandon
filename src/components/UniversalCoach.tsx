import {useEffect,useMemo,useRef,useState} from 'react';
import {Sparkles} from 'lucide-react';
import type {AttemptRecord} from '../data/examBank';
import {TASK,type Item} from '../data/toefl2026';
import type {Lang} from '../types/bandon';
import {usePersistentState} from '../engines/flueSdk';
import {coachRequest,coachTasks,defaultCore,examples,profileFor,type Edition,type Fit,type Generated,type Universal} from '../engines/universalCoach';

type Props={
 history:AttemptRecord[];lang:Lang;preferences:string;lookup:(id:string)=>Item|undefined;
 onFit:(a:AttemptRecord,fit:Fit)=>void;start:(item:Item)=>void;
};
export function useUniversalCoach(props:Props){
 const {history,lang,preferences,lookup,onFit}=props;
 const [versions,setVersions]=usePersistentState<Edition[]>('bandon-universal-v1',[]);
 const [auto,setAuto]=useState(false);
 const [busy,setBusy]=useState('');
 const [error,setError]=useState('');
 const [ready,setReady]=useState<Generated>();
 const [chosen,setChosen]=useState('');
 const lastRun=useRef('');
 const active=useRef(0);
 useEffect(()=>()=>{active.current++},[]);
 const profile=useMemo(()=>profileFor(history),[history]);
 const latest=history.find(a=>a.exam==='toefl2026'&&coachTasks.includes(a.taskId??'')&&a.toefl?.result==='ungraded'&&a.userAnswer.trim());
 const current=versions[0];
 const T=(ko:string,en:string)=>lang==='ko'?ko:en;
 const target=chosen||profile.focus?.task||latest?.taskId||TASK.interview;
 const versionKey=(p:typeof profile)=>p.key+'|'+preferences;
 const stale=current?.key!==versionKey(profile);
 async function run(action:'fit'|'evolve'|'generate',answer=latest){
  if(busy)return;
  const token=++active.current;
  setError('');setBusy(action);
  try{
   if(action==='generate'){
     setReady(undefined);
     const signal=profile.signals.find(x=>x.task===target)??profile.focus;
     const focus=latest?.toefl?.fit?.verdict==='off_topic'?'Address the specific situation and support your response with relevant details':
      signal?signal.label+' · '+signal.drill:'Support a direct response with a specific example and its effect';
     const avoid=history.filter(x=>x.taskId===target).map(x=>lookup(x.itemId)).filter((x):x is Item=>!!x)
       .slice(0,20).map(x=>[x.passage,x.question].filter(Boolean).join(' ').slice(0,330));
     const result=await coachRequest<Generated>('generate',{task:target,focus,avoid,lang});
     if(active.current===token)setReady(result);
     return;
   }
   let selected=profile;
   if(answer?.toefl&&!answer.toefl.fit){
     setBusy('fit');
     const fit=await coachRequest<Fit>('fit',{itemId:answer.itemId,custom:answer.toefl.generated,answer:answer.userAnswer,lang});
     if(active.current!==token)return;
     onFit(answer,fit);
     selected=profileFor(history.map(x=>x.id===answer.id?{...answer,toefl:{...answer.toefl!,fit}}:x));
   }
   if(action==='fit'||!selected.samples.length)return;
   setBusy('evolve');
   const {samples,signals,habits}=selected;
   const output=await coachRequest<Universal>('evolve',{samples,signals,habits,preferences,previous:current?.core,lang});
   if(active.current!==token)return;
   const edition={...output,key:versionKey(selected),count:selected.recent.length,created:new Date().toISOString()};
   setVersions(v=>[edition,...v].slice(0,8));
  }catch(e){
   if(active.current===token)setError(String(e).includes('422')?T('새 문제 검수를 통과하지 못했어요. 다른 상황으로 다시 생성해 보세요.','No prompt passed verification. Try again.'):
     T('AI 연결 또는 결과 검증에 실패했습니다. 이전 추천은 유지돼요. 다시 시도할 수 있습니다.','AI unavailable or output unverified. The previous recommendation is unchanged.'));
  }finally{if(active.current===token)setBusy('')}
 }
 const marker=latest?.id+'|'+latest?.userAnswer;
 useEffect(()=>{
   if(!auto||busy||!latest||lastRun.current===marker)return;
   lastRun.current=marker;
   void run('evolve');
 },[auto,busy,marker]);
 function toggle(){
   if(auto){active.current++;setBusy('');setAuto(false)}
   else{lastRun.current='';setAuto(true)}
 }
 return {...props,profile,current,versions,auto,toggle,latest,stale,run,ready,busy,error,target,
   select:(task:string)=>{setChosen(task);setReady(undefined)},launch:()=>{if(ready){props.start(ready.item);setReady(undefined)}}};
}
export type Coach=ReturnType<typeof useUniversalCoach>;
const labels=['Interview','Discussion','Email'];
export function UniversalCoach({coach}:{coach:Coach}){
 const {lang,current,versions,profile,stale,busy,run,latest,auto,target,ready}=coach;
 const [tab,setTab]=useState(0);
 const T=(a:string,b:string)=>lang==='ko'?a:b;
 const live=location.protocol!=='file:';
 const steps=lang==='ko'?['핵심','이유','사례','연결']:['Point','Reason','Example','Link'];
 const spoken=profile.recent.filter(a=>a.section==='speaking').length;
 const written=profile.recent.length-spoken;
 const core=current?.core??defaultCore;
 const useCase=current?[current.interview,current.discussion,current.email]:examples;
 return <section className="tb-card uc" aria-label={T('추천 템플릿','Recommended template')}>
  <div className="tb-between"><h2><Sparkles size={19}/>{T('나의 범용 추천 템플릿','My reusable response template')}</h2>
   <span className="tb-tag">{current?current.model+' · '+current.count+T('개 답안 반영',' responses'):T('시작용 예시','Starter')}</span></div>
  <div className="uc-grid">
   <div>
    <p>{T('말하기와 글쓰기에 함께 쓰는 네 단계예요. 질문에 맞는 부분만 골라 빈칸을 바꾸세요.','One structure for speaking and writing. Use only the steps that answer the prompt.')}</p>
    <ol>{core.map((text,i)=><li key={i}><b>{steps[i]}</b><span>{text.split(/(\[[^\]]+\])/).map((s,j)=>j%2?<em key={j}>{s}</em>:s)}</span></li>)}</ol>
    <div className="tb-choice">{labels.map((label,i)=><button key={label} aria-pressed={tab===i} onClick={()=>setTab(i)}>{label}</button>)}</div>
    <p className="uc-variant">{useCase[tab]}</p>
   </div>
   <div className="uc-proof">
    <b>Speaking {spoken} · Writing {written}</b>
    {(!spoken||!written)&&<p>{T('말하기 전사와 글쓰기 답안이 모두 있으면 두 영역을 함께 반영해요.','Add both a transcript and a written answer for cross-skill evidence.')}</p>}
    {profile.habits.length>0&&<p>{T('내 표현','My phrases')} · {profile.habits.slice(0,3).map(x=>x.phrase+' ×'+x.count).join(' · ')}</p>}
    {profile.focus&&<p>{T('교정 목표','Focus')} · {profile.focus.label} ×{profile.focus.errors} → <strong>{profile.focus.fix}</strong></p>}
    {current&&<><p>{current.change}</p>
     {current.speakingQuote&&<small>Speaking · “{current.speakingQuote}”</small>}
     {current.writingQuote&&<small>Writing · “{current.writingQuote}”</small>}
     {stale&&<p>{T('새 기록이나 선호가 아직 반영되지 않았어요.','New evidence or preferences pending.')}</p>}</>}
    {live&&<><p className="uc-note">{T('동의하면 영어 답안·전사 각 최대 3개, 선호와 학습 요약, 이전 틀을 BandOn AI(연동한 외부 AI 또는 클라우드 모델)로 보내요. 녹음은 제외됩니다. 자동 갱신은 이 화면을 사용하는 동안만 유지돼요.','With consent, send up to 3 transcripts and 3 written samples, preferences, progress and prior structure to BandOn AI (connected external AI or cloud model). No audio. Auto-update lasts for this study session.')}</p>
     <div className="tb-actions"><button className="tb-primary" disabled={!!busy||!profile.samples.length} onClick={()=>void run('evolve')}>{T('동의하고 AI 추천 받기','Agree and personalize')}</button>
      <button className="tb-outline" aria-pressed={auto} disabled={!auto&&!!busy} onClick={coach.toggle}>{auto?T('자동 갱신 끄기','Stop auto-update'):T('동의하고 자동 갱신','Agree and auto-update')}</button></div></>}
    {versions.length>1&&<details><summary>{T('이전 버전 비교','Compare versions')} · {versions.length-1}</summary>{versions.slice(1).map(v=><div key={v.created}><b>{new Date(v.created).toLocaleString()} · {v.count}</b><p>{v.core.join(' ')}</p></div>)}</details>}
   </div>
  </div>
  {live&&<div className="uc-train">
    <b>{T('약점 맞춤 새 문제','New targeted practice')}</b>
    <select aria-label={T('생성할 과제','Generation task')} disabled={!!busy} value={target} onChange={e=>coach.select(e.target.value)}>{coachTasks.map(t=><option key={t}>{t}</option>)}</select>
    <button className="tb-outline" disabled={!!busy} onClick={()=>void run('generate')}>{T('AI 문제 생성 및 검증','Generate and verify')}</button>
    <small>{T('목표와 최근 문제를 로컬 AI로 보내고 별도 모델로 검수해요.','Sends the target and recent prompts to local AI for generation and a separate model check.')}</small>
   </div>}
  {ready&&<div className="tb-feedback"><b>{ready.item.task} · {T('검수 통과','Verified')} · {ready.model} → {ready.verifier}</b><p>{ready.focus}</p>
   <button className="tb-primary" onClick={coach.launch}>{T('검증된 문제 풀기','Start verified practice')}</button></div>}
  {busy&&<p role="status">{busy==='generate'?T('새 상황을 만들고 별도 모델로 풀어보는 중…','Generating and checking…'):busy==='fit'?T('질문과 답안의 관련성 확인 중…','Checking relevance…'):T('내 표현과 교정 이력 반영 중…','Adapting to your history…')}</p>}
  {coach.error&&<p role="alert">{coach.error}</p>}
 </section>
}

export function FitReview({coach,answer}:{coach:Coach;answer:AttemptRecord}){
 const T=(ko:string,en:string)=>coach.lang==='ko'?ko:en;
 const fit=answer.toefl?.fit;
 return <div className="tb-feedback uc-fit">
  <strong>{T('질문 적합성','Relevance')} · {fit?({
    off_topic:T('주제 이탈','Off topic'),partial:T('일부 충족','Partial'),relevant:T('질문에 부합','Relevant'),unclear:T('판단 보류','Unclear')
  })[fit.verdict]:T('미확인','Unchecked')}</strong>
  {fit?<><p>“{fit.quote}”</p><p>{fit.reason}</p></>:<>
    <p>{T('문법과 별개로 실제 질문에 답했는지 확인해요. 답안 텍스트와 문제만 서버의 로컬 모델로 보냅니다.','Check actual prompt coverage separately from grammar. Sends the prompt and response text to server-local AI.')}</p>
    <button className="tb-outline" disabled={!!coach.busy} onClick={()=>void coach.run('fit',answer)}>{T('동의하고 적합성 확인','Agree and check relevance')}</button></>}
 </div>
}
