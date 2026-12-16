import {useMemo,useState} from 'react';
import {TASK, type Item} from '../data/toefl2026';
import type {AttemptRecord} from '../data/examBank';
import type {Lang} from '../types/bandon';
import {buildPersonalFrame, languageCorrections, observedLanguage, parseLearningPreferences, vocabularyForTask} from '../engines/toeflPersonal';
import {getBandOnAiRequestHeaders} from '../engines/aiRuntimePrefs';
import type {Correction} from '../engines/toeflCoach';

const tasks:string[]=[TASK.interview,TASK.email,TASK.discussion];
type Props={
 lang:Lang; reports:AttemptRecord[]; initialTask:string; sourceId?:string;
 lookup:(id:string)=>Item|undefined; fallback:(task:string)=>Item;
 save:(item:Item,fix?:Correction,text?:string,answer?:string,phrase?:string)=>void;
 practice:(task:string)=>void; tools:()=>void;
 favorites:string; setFavorites:(value:string)=>void;
};
export function ToeflTemplateBuilder(props:Props){
 const {reports,lang,lookup,favorites,setFavorites}=props;
 const T=(ko:string,en:string)=>lang==='ko'?ko:en;
 const rows=reports.filter(a=>a.toefl?.result==='ungraded'&&tasks.includes(a.taskId??'')&&a.userAnswer.trim()&&lookup(a.itemId));
 const [task,setTask]=useState(tasks.includes(props.initialTask)?props.initialTask:rows[0]?.taskId??TASK.interview);
 const [sourceId,setSourceId]=useState(props.sourceId);
 const answers=rows.filter(a=>a.taskId===task);
 const source=answers.find(a=>a.id===sourceId)??answers[0];
 const item=source?lookup(source.itemId)!:props.fallback(task);
 const fix=source?languageCorrections(task,source.userAnswer,lang)[0]:undefined;
 const [status,setStatus]=useState('');
 const [page,setPage]=useState(0);
 const [pattern,setPattern]=useState('');
 const signals=observedLanguage(task,answers,lang);
 const chosen=signals.find(s=>s.label===pattern)??signals.find(s=>source?.userAnswer.toLowerCase().includes(s.phrase.toLowerCase()))??signals[0];
 const preferences=parseLearningPreferences(favorites);
 // Preserve the order while the learner edits. Rank phrases that overlap
 // the selected response, then vary the remaining suggestions per session.
 const cards=useMemo(()=>{
   const bank=vocabularyForTask(task,{},10);
   const context=(source?.userAnswer??'').toLowerCase();
   return bank.map(card=>{
     const tokens=card.phrase.toLowerCase().match(/[a-z]{4,}/g)??[];
     const matches=tokens.filter(token=>context.includes(token)).length;
     return {card,rank:matches+Math.random()};
   }).sort((a,b)=>b.rank-a.rank).map(x=>x.card);
 },[task,source?.userAnswer]);
 const selection=cards.slice(page,page+3);
 const evidence=chosen?T('내 표현','My wording')+' · “'+chosen.phrase+'” → '+chosen.frame:'';
 const local=[evidence,buildPersonalFrame(task,fix,preferences,lang)].filter(Boolean).join('\n\n');
 const profile=[favorites,evidence].filter(Boolean).join('\n');
 function change(value:string){setFavorites(value);setStatus('')}
 return <>
 <div className="tb-grid two tb-builder">
  <section className="tb-card">
   <h2>{T('1 · 내 답안에서 찾기','1 · Start from your words')}</h2>
   <label className="tb-field">{T('과제','Task')}<select value={task} onChange={e=>{setTask(e.target.value);setPattern('');setPage(0);setSourceId(undefined)}}>
    {tasks.map(t=><option key={t}>{t}</option>)}</select></label>
   {source?<><label className="tb-field">{T('기준 답안 · 최신순','Source · newest first')}<select value={source.id} onChange={e=>{setSourceId(e.target.value);setPage(0);setPattern('')}}>
    {answers.map(a=><option key={a.id} value={a.id}>{a.userAnswer.slice(0,55)}</option>)}</select></label>
    <div className="tb-source">{source.userAnswer}</div>
    {fix&&<p><del>{fix.before}</del> → <strong>{fix.after}</strong></p>}
    {signals.length>0&&<><p>{T('최근 서로 다른 문제에서 쓴 표현이에요. 다음 답안에도 쓰고 싶은 하나를 고르세요.','Choose a pattern to reuse. Counts refer to distinct recent prompts.')}</p>
    <div className="tb-choice">{signals.map(s=><button key={s.label} aria-pressed={chosen===s} onClick={()=>setPattern(s.label)}>{s.phrase} · {s.label} × {s.count}</button>)}</div></>}
   </>:<><p>{T('먼저 한 문제를 풀면 답안이나 말하기 전사에서 표현을 찾아요. 지금은 선호를 넣어 기본형을 만들 수 있어요.','Answer once to find patterns in your writing or transcript. You can also start with preferences.')}</p>
    <button className="tb-primary" onClick={()=>props.practice(task)}>{T('한 문제로 시작','Try one question')}</button></>}
   <h2>{T('2 · 선호 표현과 경험','2 · Your preferences')}</h2>
   <textarea aria-label={T('선호 표현·문법·경험','Familiar language and topics')} rows={3} maxLength={500} value={favorites} placeholder={T('표현: stay on track\n문법: 조건절\n경험: 팀 프로젝트','Phrase: stay on track\nGrammar: conditional\nTopic: team project')} onChange={e=>change(e.target.value)}/>
   <div className="tb-actions"><button className="tb-outline" onClick={()=>{try{localStorage.setItem('bandon-toefl-favorites',favorites);setStatus(T('이 브라우저에 저장됨','Saved in this browser'))}catch{setStatus(T('저장 실패','Save failed'))}}}>{T('선호 저장','Save preferences')}</button>
    <span role="status">{status||T('표현 ','Phrases ')+preferences.vocabulary.length+T(' · 문법 ',' · Grammar ')+preferences.grammar.length+T(' · 주제 ',' · Topics ')+preferences.topics.length}</span></div>
   <div className="tb-between"><b>{T('추천 표현','Suggestions')}</b><button className="tb-link" onClick={()=>setPage(page+3>=cards.length?0:page+3)}>{T('다른 표현','More phrases')}</button></div>
   <div className="tb-choice">{selection.map(card=><button key={card.phrase} title={card.example} disabled={favorites.length+card.phrase.length+10>500||preferences.vocabulary.includes(card.phrase)} onClick={()=>change('Phrase: '+card.phrase+'\n'+favorites)}>+ {card.phrase}</button>)}</div>
   <details><summary>{T('뜻과 예문','Meanings and examples')}</summary>{selection.map(card=><p key={card.phrase}><strong>{card.gloss[lang]}</strong> · {card.example}</p>)}</details>
  </section>
  <Draft key={JSON.stringify([lang,task,source?.id,profile])} {...{source,profile,local,T}} tools={props.tools} save={text=>props.save(item,fix,text,source?.userAnswer,chosen?.phrase??preferences.vocabulary[0])} lang={lang}/>
 </div>
 </>
}

function Draft({source,profile,local,T,tools,save,lang}:{
 source?:AttemptRecord;profile:string;local:string;T:(ko:string,en:string)=>string;tools:()=>void;save:(text:string)=>void;lang:Lang;
}){
 const [busy,setBusy]=useState(false);
 const [model,setModel]=useState('');
 const [error,setError]=useState('');
 const [draft,setDraft]=useState(local);
 const [saved,setSaved]=useState(false);
 async function generate(){
  if(!source||busy)return;
  setBusy(true);setError('');
  try{
   const response=await fetch('/api/v1/toefl/deep-review',{method:'POST',headers:getBandOnAiRequestHeaders(),
     body:JSON.stringify({consent:true,mode:'template',itemId:source.itemId,custom:source.toefl?.generated,answer:source.userAnswer,preferences:profile,lang}),signal:AbortSignal.timeout(32000)});
   if(!response.ok)throw Error();
   const {quote,frame,why,drill,model}=await response.json();
   if(![quote,frame,why,drill,model].every(v=>typeof v==='string'&&v.trim())||!source.userAnswer.includes(quote))throw Error();
   setDraft(['“'+quote+'” · '+why,frame,T('다음 연습','Next drill')+' · '+drill].join('\n\n'));
   setModel(model);setSaved(false);
  }catch{setError(T('AI 연결 또는 원문 확인에 실패했어요. 현재 초안은 유지됩니다.','AI unavailable or quote unverified. Your current draft is unchanged.'))}
  finally{setBusy(false)}
 }
 return <section className="tb-card">
  <div className="tb-between"><h2>{T('3 · 초안 검토','3 · Review your draft')}</h2><span className="tb-tag">{model||T('기기 내 기본형','Local scaffold')}</span></div>
  {source&&location.protocol!=='file:'&&<>
   <p>{T('AI로 다듬으면 선택한 답안 또는 전사, 문제, 선호 내용과 선택한 패턴이 설정된 모델로 전송됩니다. 외부 제공자가 처리할 수 있으며 녹음은 보내지 않아요.','The configured model may be external. Sends this answer or transcript, task, preferences and pattern. No audio.')}</p>
   <div className="tb-actions"><button className="tb-outline" disabled={busy} onClick={generate}>{busy?T('작성 중…','Drafting…'):T('전송에 동의하고 AI 초안 만들기','Agree and generate AI draft')}</button><button className="tb-link" onClick={tools}>{T('AI 설정','AI settings')}</button></div>
   {error&&<p role="alert">{error}</p>}
  </>}
  <p>{T('빈칸을 남겨 새 주제에 맞게 바꾸세요. 위 선택을 바꾸면 초안이 다시 만들어집니다.','Leave slots for a new topic. Changing inputs resets the draft.')}</p>
  <textarea aria-label={T('답안 구조 초안','Template draft')} rows={13} disabled={busy} value={draft} maxLength={2400} onChange={e=>{setDraft(e.target.value);setSaved(false)}}/>
  <div className="tb-actions"><button className="tb-primary" disabled={!draft.trim()||busy} onClick={()=>{save(draft.trim());setSaved(true);requestAnimationFrame(()=>document.getElementById('saved-frames')?.scrollIntoView({block:'start'}))}}>{T('내 답안 구조 저장','Save my answer structure')}</button>
  <button className="tb-link" disabled={busy} onClick={()=>{setDraft(local);setModel('');setSaved(false)}}>{T('기본형 복원','Restore scaffold')}</button></div>
  {saved&&<p role="status">{T('저장 목록에서 새 주제로 재시험하세요.','Choose a fresh retest below.')}</p>}
 </section>
}
