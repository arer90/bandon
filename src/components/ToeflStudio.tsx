import {UniversalCoach, FitReview, useUniversalCoach,type Coach} from './UniversalCoach';
import {coachTasks,type Fit} from '../engines/universalCoach';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import { ArrowRight, AudioLines, BookOpen, Check, ChevronLeft, ClipboardCheck, Headphones, Lightbulb, LockKeyhole, Mic, PenLine, Play, Sparkles, Timer, X } from 'lucide-react';
import { FULL, PRACTICE_A, ORDER, RETEST, SECTIONS, TASK, audioSrc, type Item, type Track } from '../data/toefl2026';
import { answerFrame, evaluateItem, isObjective, measure, nextFresh, objectiveHistory, practiceBank, repeatEvidence, strategy, transfer, type Correction, type Mode } from '../engines/toeflCoach';
import { FORM_B, FORM_B_PRACTICE } from '../data/toeflFormB';
import { TOEFL_RUBRICS, getToeflRubric } from '../data/toeflRubric';
import { ToeflResultRubric, ToeflReviewMatrix } from './ToeflRubricPanel';
import { ToeflTemplateBuilder } from './ToeflTemplateBuilder';
import { ToeflPlans } from './ToeflPlans';
import { ToeflSpeechEvidence } from './ToeflSpeechEvidence';
import { SkillTechTree } from './SkillTechTree';
import { languageCorrections, buildPersonalFrame, phraseReused, checkTransfer, pickTransferPrompt, learningSignals } from '../engines/toeflPersonal';
import { reviewAttempt } from '../engines/toeflReview';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import { classifyGrammarCategory, type GrammarMistakeEntry } from '../engines/grammarMistakeLog';
import type { PersonalTemplateItem } from '../engines/personalCoachTools';
import type { AttemptRecord } from '../data/examBank';
import { addToeflBenchmark,readToeflCohort,type ToeflCohort } from '../engines/supabaseSync';
import type { Lang } from '../types/bandon';
import './toeflStudio.css';

export type StudioTab='board'|'practice'|'mock'|'prescription'|'templates'|'plans';
type Session={id:string; items:Item[]; mode:Mode; title:string; template?:PersonalTemplateItem; timed:boolean; form?:'a'|'b'; example?:boolean};
type Report={session:Session; records:AttemptRecord[]; recordings:Record<string,string>};
type Props={
 tab:StudioTab; navigationVersion:number; lang:Lang; attempts:AttemptRecord[]; templates:PersonalTemplateItem[]; initialSection?:Track;
 onTab:(x:StudioTab)=>void; onRecord:(r:AttemptRecord[])=>void; onTemplate:(t:PersonalTemplateItem)=>void;
 onFit:(a:AttemptRecord,fit:Fit)=>void;
 onDeleteTemplate:(id:string)=>void; onFocus:(x:boolean)=>void; onAccount:()=>void; onTools:()=>void;
 onExamChange:()=>void; isSignedIn:boolean; onLegacyClinic:()=>void;
 grammarMistakes?:GrammarMistakeEntry[];
 onLogGrammarMistake?:(entry:GrammarMistakeEntry)=>void;
};
const uniqueId=()=>globalThis.crypto?.randomUUID?.()??String(Date.now()+Math.random());
const icons={reading:BookOpen,listening:Headphones,writing:PenLine,speaking:Mic};
const labels={exam:'실전 모드',coach:'코치 모드',retest:'무힌트 재시험'};
const tn=(k:Track)=>SECTIONS[k].label;
const normalTokens=(s:string)=>s.match(/[\p{L}\p{N}’']+/gu)??[];
const clock=(t:number)=>Math.floor(t/60).toString().padStart(2,'0')+':'+(t%60).toString().padStart(2,'0');
const newSessionId=()=>uniqueId();
const itemIndex=new Map([...PRACTICE_A,...FORM_B,...FORM_B_PRACTICE,...RETEST].map(x=>[x.id,x]));

const reviewExample=():Report=>{
 const question=FULL.find(x=>x.id==='wr-email-main')!;
 const id='rubric-example';
 return {session:{id,items:[question],mode:'coach',timed:false,title:'Write an Email',example:true},recordings:{},records:[{
  id,itemId:question.id,section:'writing',exam:'toefl2026',source:'practice',taskId:question.task,patternTag:question.criterion,
  patternLabel:{ko:question.criterion,en:'Email'},correct:false,elapsedSec:0,paceLimitSec:420,timestamp:'',
  userAnswer:'Dear Coordinator, could you move our studio booking back to Thursday at two? We need extension because the interview on Wednesday overlaps with our recording slot. Thank you for your help.',
  correctAnswer:'',toefl:{mode:'coach',result:'ungraded'},
 }]};
};

export function ToeflStudio(props:Props){
 const {tab,lang,attempts,templates,onTab,onRecord,onTemplate,onDeleteTemplate,onFocus,initialSection}=props;
 const en=lang==='en'; const T=(ko:string,e:string)=>en?e:ko;
 const [section,setSection]=useState<Track>(initialSection??'reading');
 const [task,setTask]=useState('');
 const [limit,setLimit]=useState(10);
 const [mode,setMode]=useState<Mode>('coach');
 const [criteria,setCriteria]=useState<string>();
 const [session,setSession]=useState<Session|null>(null);
 const [report,setReport]=useState<Report|null>(null);
 const [inspect,setInspect]=useState<Track>('reading');
 const [form,setForm]=useState<'a'|'b'>('a');
 const formItems=form==='a'?FULL:FORM_B;
 const formName=form.toUpperCase();
 const [cohort,setCohort]=useState<ToeflCohort|null>(null);
 const [favorites,setFavorites]=useState(()=>{try{return localStorage.getItem('bandon-toefl-favorites')??''}catch{return ''}});
 const [templateTask,setTemplateTask]=useState<string>('');
 const [sourceId,setSourceId]=useState<string>();
 const [editId,setEditId]=useState<string>();
 const [editText,setEditText]=useState('');
 const [offset,setOffset]=useState(0);
 const [aiMiniMockBusy,setAiMiniMockBusy]=useState(false);
 const [aiMiniMockError,setAiMiniMockError]=useState<string|null>(null);
 const pool=useMemo(()=>practiceBank(section,task,attempts,Infinity,criteria),[section,task,attempts,criteria,props.navigationVersion]);
 const seenIds=new Set(attempts.filter(a=>a.toefl).map(a=>a.itemId));
 const unseen=pool.filter(i=>!seenIds.has(i.id));
 const deck=unseen.length?unseen:pool;
 const starts=deck.flatMap((item,i)=>!i||item.group!==deck[i-1].group?[i]:[]);
 const cut=starts[offset%starts.length]??0;
 const practiceItems=[...deck.slice(cut),...deck.slice(0,cut)].slice(0,limit);
 const myTemplates=templates.filter(t=>t.exam==='toefl2026');
 const reports=attempts.filter(a=>a.exam==='toefl2026'&&a.toefl);
 const generated=useMemo(()=>new Map(attempts.flatMap(a=>a.toefl?.generated&&a.itemId.startsWith('ai-')?[[a.itemId,a.toefl.generated] as const]:[])),[attempts]);
 const lookup=(id:string)=>itemIndex.get(id)??generated.get(id);
 const coach=useUniversalCoach({history:attempts,lang,lookup,preferences:favorites,onFit:props.onFit,
   start:item=>start([item],'coach',T('AI 맞춤 연습','AI targeted practice'))});
 const latestSessions=useMemo(()=>{
  const runs=new Map<string,AttemptRecord[]>();
  for(const a of attempts)if(a.exam==='toefl2026'&&a.toefl?.sessionId&&lookup(a.itemId)){
   const run=a.toefl.sessionId;const rows=runs.get(run)??[];rows.push(a);runs.set(run,rows);
  }
  return [...runs.entries()].slice(0,4);
 },[attempts]);
 const submissions=(k:Track)=>reports.filter(a=>a.section===k&&a.toefl?.result==='ungraded');
 const observed=Object.fromEntries(ORDER.map(k=>[k,measure(objectiveHistory(attempts,k,'exam'))])) as Record<Track,ReturnType<typeof measure>>;
 useEffect(()=>{if(initialSection){setSection(initialSection);setTask('');setCriteria(undefined)}},[initialSection]);
 useEffect(()=>{setReport(null);setSession(null)},[tab,props.navigationVersion]);
 useEffect(()=>{if(tab!=='board')return;let alive=true;void readToeflCohort().then(v=>{if(alive)setCohort(v)}).catch(()=>{});return()=>{alive=false}},[tab]);
 const strict=Boolean(session?.timed&&session.mode==='exam');
 useEffect(()=>{onFocus(strict);return()=>onFocus(false)},[strict,onFocus]);
 useEffect(()=>()=>{if(report)Object.values(report.recordings).forEach(URL.revokeObjectURL)},[report]);
 function start(items:Item[],m:Mode,title:string,timed=false,template?:PersonalTemplateItem,sessionForm?:'a'|'b'){
  if(items.length===0) return;
  window.scrollTo(0,0);setReport(null);setSession({id:newSessionId(),items,mode:m,title,timed,template,form:sessionForm});
 }
 async function startAiMiniMock(){
  if(aiMiniMockBusy)return;
  setAiMiniMockBusy(true);setAiMiniMockError(null);
  try{
   const weakTopics=[...new Set([
    ...attempts.filter(a=>a.exam==='toefl2026'&&!a.correct).map(a=>a.patternTag).filter(Boolean),
    ...(props.grammarMistakes??[]).filter(g=>g.exam==='toefl2026').map(g=>g.category),
   ])].slice(0,5);
   const r=await fetch('/api/v1/open-content/generate-mock-set',{
    method:'POST',
    headers:{'Content-Type':'application/json',...getBandOnAiRequestHeaders()},
    body:JSON.stringify({exam:'toefl2026',lang,weakTopics}),
   });
   if(!r.ok)throw Error(`HTTP ${r.status}`);
   const j=await r.json() as {
    ok?:boolean;setTitle?:string;
    questions?:{id:string;section:string;title?:string;passage?:string;audioScript?:string;question?:string;choices?:{key:string;text:string}[];correctAnswer?:string;explanation?:{ko?:string;en?:string};paceSec?:number}[];
   };
   const rawQs=j.questions??[];
   if(!rawQs.length)throw Error('Empty mock set');
   const mapped:Item[]=rawQs.map((q,idx)=>{
    const track:Track=q.section==='listening'?'listening':q.section==='writing'?'writing':q.section==='speaking'?'speaking':'reading';
    const isMcq=Array.isArray(q.choices)&&q.choices.length>=2;
    const taskName=track==='reading'?TASK.read:track==='listening'?TASK.talk:track==='writing'?TASK.discussion:TASK.interview;
    const ansText=isMcq?(q.choices!.find(c=>c.key===q.correctAnswer)?.text??q.choices![0].text):undefined;
    const audioId = q.audioScript ? `live-tts-${Date.now()}-${idx}` : undefined;
    return {
     id:`ai-mock-${Date.now()}-${idx}`,
     group:`ai-mock-${idx}`,
     title:q.title??taskName,
     task:taskName,
     track,
     kind:isMcq?'choice':track==='speaking'?'speech':'essay',
     criterion:'AI Targeted Mini Mock',
     seconds:q.paceSec??(track==='writing'?300:track==='speaking'?45:75),
     passage:q.audioScript?undefined:q.passage,
     audio:audioId&&q.audioScript?{id:audioId,script:q.audioScript}:undefined,
     question:q.question??q.passage??'Respond clearly with specific support.',
     choices:isMcq?q.choices!.map(c=>c.text):undefined,
     answer:ansText,
     evidence:lang==='en'?q.explanation?.en:q.explanation?.ko,
    };
   });
   start(mapped,'coach',j.setTitle?`AI 미니 모의 · ${j.setTitle}`:T('AI 약점 미니 모의 (RC·LC·WR·SP)','AI Targeted Mini Mock (4 Skills)'),false);
  }catch{
   setAiMiniMockError(T('AI 미니 모의 생성에 실패했습니다. 잠시 후 다시 시도해 주세요.','Could not generate AI mini mock right now. Please try again.'));
  }finally{
   setAiMiniMockBusy(false);
  }
 }
 function finish(result:Report){
  window.scrollTo(0,0);onRecord(result.records);
  if(props.onLogGrammarMistake){
   for(const rec of result.records){
    if(rec.toefl?.result==='ungraded'&&rec.userAnswer.trim()&&rec.taskId!==TASK.repeat){
     const fixes=languageCorrections(rec.taskId??TASK.email,rec.userAnswer);
     for(const fix of fixes){
      props.onLogGrammarMistake({
       id:`toefl_fix_${rec.id}_${fix.key}`,
       exam:'toefl2026',
       skill:rec.section==='speaking'?'speaking':'writing',
       category:classifyGrammarCategory(`${fix.key} ${fix.reason}`),
       original:fix.before,
       corrected:fix.after,
       reason:fix.reason,
       createdAt:new Date().toISOString(),
      });
     }
    }
   }
  }
  setSession(null);
  setReport(result);
 }
 function practice(k:Track,c?:string){
  setReport(null);setSection(k);setTask('');setCriteria(c);onTab('practice');
 }
 function saveFrame(item:Item,fix?:Correction,forceText?:string,sourceResponse?:string,phrase?:string){
  const frame=forceText??buildPersonalFrame(item.task,fix,favorites,lang);
  if(!frame)return;
  if(myTemplates.some(t=>t.lesson?.task===item.task&&t.text===frame&&t.lesson?.sourceItemId===item.id&&t.lesson?.phrase===phrase))return;
  onTemplate({id:uniqueId(),exam:'toefl2026',skill:item.track==='writing'?'writing':'speaking',slot:'intro',
   text:frame,createdAt:new Date().toISOString(),
   lesson:{task:item.task,errorKey:fix?.key,phrase,sourceItemId:item.id,original:fix?.before,correction:fix?.after,sourceResponse:sourceResponse?.slice(0,2400),reviewAt:new Date(Date.now()+86400000).toISOString()}});
 }
 function retest(template:PersonalTemplateItem){
  if(!template.lesson)return;
  const item=pickTransferPrompt({task:template.lesson.task,key:template.lesson.errorKey,attempts,sourceItemId:template.lesson.sourceItemId});
  if(item){start([item],'retest',T('새 주제 재시험','Fresh-prompt retest'),true,template);}
 }
 const latestAnswer=reports.find(a=>a.toefl?.result==='ungraded'&&a.userAnswer.trim()&&[TASK.email,TASK.discussion,TASK.interview].includes(a.taskId??''));
 const pending=myTemplates.find(t=>t.lesson&&(t.lesson.errorKey||t.lesson.phrase)&&
    !reports.some(a=>a.toefl?.transferTemplateId===t.id&&(t.lesson?.errorKey?a.toefl.transfer==='pass':phraseReused(t.lesson?.phrase??'',a.userAnswer,t.lesson?.sourceResponse)))&&
    pickTransferPrompt({task:t.lesson.task,key:t.lesson.errorKey,attempts,sourceItemId:t.lesson.sourceItemId}));
 function nextStep(){
   if(pending){retest(pending);return}
   if(latestAnswer&&latestAnswer.toefl?.transfer!=='pass'){
     setSourceId(latestAnswer.id);setTemplateTask(latestAnswer.taskId!);onTab('templates');return;
   }
   const task=latestAnswer?.taskId===TASK.email?TASK.interview:TASK.email;
   start(practiceBank(task===TASK.email?'writing':'speaking',task,attempts,1),'coach',task);
 }
 if(session)return <TestRoom key={session.id} session={session} finish={finish} lang={lang}
    cancel={()=>setSession(null)} coachTemplates={myTemplates} universal={coach.current?.core}/>;
 if(report)return <TestReport coach={coach} report={report} lang={lang} history={attempts}
    back={()=>setReport(null)} save={saveFrame} openTemplates={(task,id)=>{setSourceId(id);setTemplateTask(task??'');onTab('templates')}} signedIn={props.isSignedIn} onRecord={onRecord} onTools={props.onTools} onLogGrammarMistake={props.onLogGrammarMistake}/>;
 return <div className="tb">
 {tab==='board'&&<>
   <section className="tb-overview">
    <div className="tb-overview-main">
     <p className="tb-kicker">TOEFL iBT</p>
     <h1>{T('어디서 부족한지부터','Know what to work on')}</h1>
     <p>{pending?T('지난 표현을 다른 주제에서도 쓸 수 있는지 힌트 없이 확인하세요.','Check your correction without hints on a new topic.'):
      latestAnswer&&latestAnswer.toefl?.transfer!=='pass'?T('최근 답안에서 내 표현을 골라 다음 연습에 쓸 틀을 만드세요.','Build a reusable template from your recent answer.'):
      T('한 문제를 풀고, 내 표현으로 템플릿을 만든 뒤 새 주제로 확인하세요.','Try one prompt, shape a template from your words and test it on a new topic.')}</p>
     <div className="tb-actions"><button className="tb-primary" onClick={nextStep}>{pending?T('내 표현 재시험','Retest correction'):latestAnswer&&latestAnswer.toefl?.transfer!=='pass'?T('최근 답안으로 만들기','Use latest answer'):latestAnswer?.taskId===TASK.email?T('인터뷰 한 문제','Try an interview'):T('이메일 한 문제','Try an email')}<ArrowRight size={17}/></button>
      <button className="tb-outline" onClick={()=>onTab('practice')}>{T('유형 연습 시작','Start practice')}</button>
      <button className="tb-outline" onClick={()=>setReport(reviewExample())}>{T('답안 평가 예시 보기','See a sample review')}</button></div>
    </div>
    <aside className="tb-overview-side">
      <div><span>{T('나의 응시 기록','My responses')}</span><strong>{reports.length}</strong></div>
      <div><span>{T('저장한 템플릿','Saved templates')}</span><strong>{myTemplates.length}</strong></div>
      <button className="tb-overview-link" onClick={()=>onTab('mock')}>{T('정규 모의 둘러보기','Browse full-length tests')} <ArrowRight size={15}/></button>
    </aside>
   </section>
   <UniversalCoach coach={coach}/>
   <div className="tb-caption"><div><h2>{T('파트별 평가','Your four sections')}</h2><p>{T('실전의 최근 고유 문항 최대 20개 · 코치 연습 평균은 상세에 별도 표시','Up to 20 recent unique exam-mode items · coached practice shown separately')}</p></div>
    <span className="tb-tag">{T('BandOn 자체 지표','BandOn practice metrics')}</span></div>
   <div className="tb-grid four">{ORDER.map(k=>{const I=icons[k],m=observed[k];return <button key={k} className={'tb-card tb-part '+(k===inspect?'tb-selected':'')} type="button" onClick={()=>setInspect(k)} aria-pressed={k===inspect}>
    <span className="tb-icon"><I size={18}/></span><strong>{SECTIONS[k].short} · {tn(k)}</strong><span className="tb-number">{m.n?m.pct+'%':T('미평가','Not evaluated')}</span>
    <small>{m.n?m.correct+' / '+m.n+' '+T('정답','correct'):k==='speaking'?submissions(k).length+' '+T('말하기 응답 · 점수 미산정','spoken responses · no score'):T('실전 객관식·조립 기록 없음','No scored exam-mode items')}</small>
   </button>})}</div>
   {latestSessions.length>0&&<section className="tb-card tb-latest"><h3>{T('최근 답안 다시 보기','Review recent sessions')}</h3>
    {latestSessions.map(([id,rows])=>{
      const first=rows[0];const track=first.section as Track;const name=first.toefl?.form?T('정규 모의 ','Form ')+first.toefl.form.toUpperCase():tn(track)+' · '+(first.toefl?.mode==='exam'?T('실전','Exam'):first.toefl?.mode==='retest'?T('재시험','Retest'):T('코치','Coach'));
      return <button type="button" key={id} onClick={()=>{
       const mode=first.toefl?.mode??'coach';
       const template=myTemplates.find(t=>t.id===first.toefl?.transferTemplateId);
       setReport({session:{id,items:rows.map(a=>lookup(a.itemId)!),mode,timed:false,title:name,form:first.toefl?.form,template},records:rows,recordings:{}});
      }}><span><b>{name}</b><small>{new Date(first.timestamp).toLocaleDateString()} · {rows.length}{T('개 답안',' answers')}</small></span><ArrowRight size={16}/></button>;
    })}</section>}
   <ToeflReviewMatrix track={inspect} attempts={attempts} lang={lang} lookup={lookup} onPractice={(k,taskID)=>{setSection(k);setTask(taskID);setCriteria(undefined);onTab('practice')}}/>
   <SkillTechTree
     lang={lang}
     exam="toefl2026"
     attempts={attempts}
     grammarMistakes={props.grammarMistakes ?? []}
     onSelectNode={(node) => {
       if (node.section === 'grammar') {
         props.onLegacyClinic();
         onTab('prescription');
         return;
       }
       setSection(node.section as Track);
       setTask(node.targetTask ?? '');
       setCriteria(undefined);
       onTab('practice');
     }}
   />
   <section className="tb-card tb-benchmark">
    <h3>{T('사용자 평균','Learner benchmark')}</h3>
    {cohort?<><p className="tb-stat-note">{T('정규 모의 A · 최근 90일 · 동의한 사용자','Form A · last 90 days · opt-in test takers')}: {cohort.n}</p>
    <p>RC {cohort.reading_pct}% · LC {cohort.listening_pct}% · Build a Sentence {cohort.writing_build_pct}%</p></>:
    <p className="tb-stat-note">{T('비교 데이터 수집 중','Comparison data not available yet')}</p>}
    <p>{T('같은 세트·모드의 충분한 완주 기록이 있을 때만 비교합니다. BandOn 연습 결과는 ETS 점수가 아닙니다.','Compare only enough completions of the same form and mode. This is not an ETS score.')}</p>
    <a className="tb-link" href="https://www.in.ets.org/toefl/teachers-advisors-agents/ibt/scores.html#test-and-score-data" target="_blank" rel="noreferrer">{T('ETS 공식 성적 통계 보기','Official ETS results and statistics')} ↗</a>
   </section>
 </>}
 {tab==='practice'&&<><Title icon={<Headphones size={19}/>} title={T('실전 학습','Practice')} sub={T('영역과 유형을 고른 뒤 혼자 풀거나 코치와 바로 복습하세요.','Choose a section and task, then work alone or review with a coach.')}/>
  <div className="tb-grid two tb-practice">
   <section className="tb-card"><h2>{T('01 · 문제 선택','01 · Pick questions')}</h2>
    <div className="tb-choice">{ORDER.map(k=><button key={k} aria-pressed={section===k} onClick={()=>{setSection(k);setTask('');setCriteria(undefined)}}>{SECTIONS[k].short} · {tn(k)}</button>)}</div>
    <label className="tb-field">{T('과제 유형','Task type')}<select aria-label={T('과제 유형','Task type')} value={task} onChange={e=>{setTask(e.target.value);setCriteria(undefined)}}><option value="">{T('모든 유형','All tasks')}</option>
     {[...new Set(FULL.filter(i=>i.track===section).map(i=>i.task))].map(t=><option key={t}>{t}</option>)}</select></label>
    <label className="tb-field">{T('최대 문항 수','Max items')}<select aria-label={T('최대 문항 수','Max items')} value={limit} onChange={e=>setLimit(Number(e.target.value))}>{[1,5,10,20,50].map(n=><option key={n}>{n}</option>)}</select></label>
    {criteria&&<button className="tb-outline" onClick={()=>setCriteria(undefined)}>{criteria} <X size={14}/></button>}
    <p><b>{practiceItems.length}{T('문항 선택됨',' items selected')}</b> · {T('전체','Pool')} {pool.length} · {T('미응시','Unseen')} {unseen.length}</p>
    <p>{!pool.length?T('조건에 맞는 문항이 없어요. 위 필터를 해제해 주세요.','No matches. Clear the filter above.'):unseen.length?T('미응시 문제만 무작위로 골랐어요.','Random selection from unseen items only.'):T('새 문항을 모두 풀었어요. 복습 모드로 진행합니다.','Pool completed. Reviewing previous items.')}</p>
    {practiceItems.some(i=>i.kind==='speech'&&!i.audio)&&<p>{T('텍스트로 질문을 읽고 말하는 연습이 포함됩니다.','Includes spoken responses to written prompts.')}</p>}
    {starts.length>1&&<button className="tb-outline" onClick={()=>setOffset(v=>v+1+Math.floor(Math.random()*(starts.length-1)))}>{T('다시 뽑기','Reshuffle')}</button>}
    {practiceItems[0]?.id.startsWith('studio-')&&<p className="tb-kicker">{T('첫 주제','First topic')} · {practiceItems[0].id.split('-')[1]}</p>}
    <p>{T('일부 유형 연습은 A형과 겹치지만, B형과 무힌트 재시험 문제는 연습과 분리했어요.','Some drills overlap Form A. Form B and fresh retests are kept separate.')}</p>
   </section>
   <section className="tb-card"><h2>{T('02 · 풀이 방식','02 · Choose a mode')}</h2>
    <div className="tb-mode"><button aria-pressed={mode==='exam'} onClick={()=>setMode('exam')}><Timer size={18}/><span><strong>{T('실전 모드','Exam mode')}</strong><small>{T('제한 시간 · 답안 제출 전 힌트 없음','Timed · no hints before submission')}</small></span></button>
     <button aria-pressed={mode==='coach'} onClick={()=>setMode('coach')}><Lightbulb size={18}/><span><strong>{T('코치 모드','Coach mode')}</strong><small>{T('재생·복습 허용 · 한 문항씩 근거 확인','Replay and inspect evidence after each answer')}</small></span></button></div>
    <button className="tb-primary" disabled={!practiceItems.length} onClick={()=>start(practiceItems,mode,tn(section)+' · '+T('유형 훈련','Practice'),mode==='exam')}>{T('연습 시작','Begin practice')} <ArrowRight size={16}/></button>
   </section></div></>}
 {tab==='mock'&&<><Title icon={<ClipboardCheck size={19}/>} title={T('TOEFL 모의고사','TOEFL mocks')} sub={T('공식 문항이 아닌 BandOn 자체 제작 모의입니다. 적응형·공식 점수는 제공하지 않습니다.','Original BandOn items, not an official exam. Fixed form; no official score.')}/>
   <div className="tb-grid two tb-form-grid">{(['a','b'] as const).map(f=>{
    const isA=f==='a';return <button key={f} type="button" className="tb-card tb-form-choice" aria-pressed={form===f} onClick={()=>setForm(f)}>
      <span className="tb-form-letter">{f.toUpperCase()}</span><span><b>{T('정규 모의 ','Full-length Form ')}{f.toUpperCase()}</b>
       <small>{isA?T('첫 응시 권장 · 일부 연습 문항과 공유','First attempt · overlaps some drills'):T('별도 문제·지문·음원 · 새 실력 확인','Independent items, texts, and audio')}</small></span><span className="tb-form-dot" aria-hidden="true"/></button>;
   })}</div>
   <section className="tb-hero tb-mockhero"><div><p className="tb-kicker">{T('고정형 · 정규 길이','FIXED FORM · FULL LENGTH')}</p>
     <h2>{T('정규 모의 ','Full-Length Form ')}{formName}</h2><p>{T('RC → LC → WR → SP · 120문항 · 영역 합계 90분','RC → LC → WR → SP · 120 items · 90 timed minutes')}</p>
     <button className="tb-primary" disabled={!formItems.length} onClick={()=>start(formItems,'exam',T('정규 모의 ','Form ')+formName,true,undefined,form)}>{T('120문항 모의 시작','Start 120-item mock')}<ArrowRight size={17}/></button>
   </div><div className="tb-mock-meta">{ORDER.map(k=><div key={k}><b>{SECTIONS[k].short}</b><span>{SECTIONS[k].count} {T('문항','items')}</span><small>{SECTIONS[k].minutes}{T('분',' min')}</small></div>)}</div></section>
   <section className="tb-card">
    <div className="tb-between">
     <div>
      <p className="tb-kicker">{T('AI 약점 맞춤 · 4영역 · Blind-Solve 검수','AI TARGETED · 4 SKILLS · BLIND-SOLVE VERIFIED')}</p>
      <h3>{T('AI 약점 미니 모의 (RC · LC · WR · SP)','AI Targeted Mini Mock (RC · LC · WR · SP)')}</h3>
      <p>{T('내 최근 오답과 문법 약점을 바탕으로 4영역 각 1문항씩 실시간 생성·검수해 바로 풀어봅니다.','Generates and cross-verifies 1 fresh item per skill tailored to your recent mistakes.')}</p>
     </div>
     <button className="tb-primary" disabled={aiMiniMockBusy} onClick={()=>void startAiMiniMock()}>
      <Sparkles size={15}/> {aiMiniMockBusy?T('AI 4영역 생성·검수 중…','Generating 4 skills…'):T('AI 미니 모의 생성','Generate AI Mini Mock')}
     </button>
    </div>
    {aiMiniMockError&&<p className="tb-stat-note">{aiMiniMockError}</p>}
   </section>
   <div className="tb-caption"><h2>{T('섹션 모의','Section mocks')}</h2><span className="tb-tag">{T('현재 선택한 세트의 문항','Items from the selected form')}</span></div>
   <div className="tb-grid four">{ORDER.map(k=>{const I=icons[k];return <section className="tb-card" key={k}><span className="tb-icon"><I size={18}/></span><h3>{tn(k)}</h3><p>{SECTIONS[k].count}{T('문항 · ',' items · ')}{SECTIONS[k].minutes}{T('분',' min')}</p>
    <button className="tb-outline" onClick={()=>start(formItems.filter(i=>i.track===k),'exam',tn(k)+' · '+T('섹션 모의','Section mock'),true,undefined,form)}>{T('섹션 시작','Start section')}<ArrowRight size={15}/></button></section>})}</div>
   <p className="tb-hint">{T('ETS와 과제 유형·공개 기준 분량을 맞췄습니다. 초판 콘텐츠와 합성 음원은 난이도·측정 타당성 검증 전입니다.','Task types and published counts are reflected. Original content and synthetic audio have not been psychometrically calibrated.')} <a className="tb-link" href="https://www.kr.ets.org/toefl/test-takers/ibt/about/content.html" target="_blank" rel="noreferrer">ETS ↗</a></p>
 </>}
 {tab==='prescription'&&<><Title icon={<Lightbulb size={19}/>} title={T('약점 처방','Your study strategy')} sub={T('같은 유형의 정오·답안 근거로 강점과 약점을 나눕니다. 표본이 적으면 판단을 보류합니다.','Separate strengths and weaknesses from actual answers; wait when evidence is thin.')}/>
  <Diagnosis attempts={reports} onPractice={practice} lang={lang}/>
  <LearningPatterns attempts={reports} lang={lang} onPractice={(track,taskId)=>{setSection(track);setTask(taskId);setCriteria(undefined);onTab('practice')}}/>
  <div className="tb-choice" aria-label={T('평가 영역 선택','Choose an assessment section')}>{ORDER.map(k=><button key={k} aria-pressed={inspect===k} onClick={()=>setInspect(k)}>{tn(k)}</button>)}</div>
  <ToeflReviewMatrix track={inspect} attempts={attempts} lang={lang} lookup={lookup} onPractice={(k,taskID)=>{setSection(k);setTask(taskID);setCriteria(undefined);onTab('practice')}}/>
  <button className="tb-outline" onClick={props.onLegacyClinic}>{T('문법·단어장 도구 열기','Open grammar drills and vocabulary tools')}<ArrowRight size={15}/></button>
 </>}
 {tab==='templates'&&<><Title icon={<PenLine size={19}/>} title={T('내 템플릿','My templates')} sub={T('익숙한 표현과 실제 교정이 출발점입니다. 같은 답을 외우지 말고 새 주제에서 검증하세요.','Start with familiar phrases and actual corrections; verify on a different prompt.')}/>
  <UniversalCoach coach={coach}/>
  <details className="tb-card" open={!!sourceId}><summary>{T('과제별 세부 편집 · 표현과 문법 선호 설정','Task editor and language preferences')}</summary>
  <ToeflTemplateBuilder {...{reports,lang,lookup,favorites,setFavorites,sourceId}} initialTask={templateTask}
    tools={props.onTools} save={saveFrame} fallback={task=>FULL.find(i=>i.task===task)!}
    practice={value=>{setSection(value===TASK.interview?'speaking':'writing');setTask(value);setLimit(1);setCriteria(undefined);setMode('coach');onTab('practice')}}/></details>
  <div className="tb-caption" id="saved-frames"><h2>{T('저장된 답안 구조','Saved answer structures')}</h2><span className="tb-tag">{myTemplates.length}</span></div>
  {!myTemplates.length&&<div className="tb-card tb-empty">{T('아직 저장한 템플릿이 없어요. 과제를 고르거나 제출 후 교정을 저장하세요.','No templates yet. Pick a task or save a correction after submission.')}</div>}
  <div className="tb-grid two">{myTemplates.map(t=>{
    const result=reports.find(a=>a.toefl?.transferTemplateId===t.id);
    const fresh=t.lesson&&pickTransferPrompt({task:t.lesson.task,key:t.lesson.errorKey,attempts,sourceItemId:t.lesson.sourceItemId});
    return <section className="tb-card" key={t.id}><div className="tb-between"><h3>{t.lesson?.task??t.skill}</h3><button className="tb-link" onClick={()=>{if(window.confirm(T('이 템플릿을 삭제할까요?','Delete this template?')))onDeleteTemplate(t.id)}}>{T('삭제','Delete')}</button></div>
     {t.lesson?.original&&<p><del>{t.lesson.original}</del> → <strong>{t.lesson.correction}</strong></p>}
     {editId===t.id?<><textarea aria-label={T('템플릿 수정','Edit template')} rows={6} value={editText} maxLength={2400} onChange={e=>setEditText(e.target.value)}/>
     <div className="tb-actions"><button className="tb-primary" disabled={!editText.trim()} onClick={()=>{onTemplate({...t,text:editText.trim(),updatedAt:new Date().toISOString()});setEditId(undefined)}}>{T('수정 저장','Save changes')}</button>
     <button className="tb-outline" onClick={()=>setEditId(undefined)}>{T('취소','Cancel')}</button></div></>:<><pre>{t.text}</pre>
     <button className="tb-link" onClick={()=>{setEditText(t.text);setEditId(t.id)}}>{T('수정','Edit')}</button></>}
     {t.lesson&&<p>{T('다음 복습 권장일','Suggested review')}: {new Date(t.lesson.reviewAt).toLocaleDateString()} · {result?lessonOutcome(t,result,lang):T('아직 재시험 없음','Not retested')}</p>}
     {t.lesson&&<button className="tb-outline" disabled={!fresh} onClick={()=>retest(t)}>{fresh?T('새 주제로 무힌트 재시험','Retest on an unseen prompt'):T('이 유형의 새 문제를 모두 풀었어요','No unused prompt left')}<ArrowRight size={15}/></button>}
    </section>;
  })}</div></>}
 {tab==='plans'&&<ToeflPlans lang={lang} isSignedIn={props.isSignedIn} onAccount={props.onAccount} attempts={reports}/>}
 </div>
}

function Title({title,sub,icon}:{title:string;sub:string;icon:React.ReactNode}){
 return <div className="tb-title"><span className="tb-icon">{icon}</span><h1>{title}</h1><p>{sub}</p></div>;
}
function lessonOutcome(t:PersonalTemplateItem,a:AttemptRecord,lang:Lang){
 const lesson=t.lesson;
 if(lesson?.errorKey)return transferLabel(a.toefl?.transfer,lang);
 if(!lesson?.phrase)return lang==='ko'?'직접 비교할 연습 답안':'Practice answer for self-review';
 const used=phraseReused(lesson.phrase,a.userAnswer,lesson.sourceResponse);
 return '“'+lesson.phrase+'” · '+(used?(lang==='ko'?'다른 답안에서 사용함':'Reused in a different answer'):(lang==='ko'?'새로운 사용 확인 보류':'New use unconfirmed'));
}
function transferLabel(status:string|undefined,lang:Lang){
 return status==='pass'?(lang==='ko'?'새 답안에서 확인됨':'Verified on a new answer'):
 status==='repeat'?(lang==='ko'?'같은 오류 반복':'Same error repeated'):
 lang==='ko'?'표현이 없어 검증 보류':'Not observed in the answer';
}
function Diagnosis({attempts,onPractice,lang}:{attempts:AttemptRecord[];onPractice:(k:Track,c?:string)=>void;lang:Lang}){
 const T=(a:string,b:string)=>lang==='ko'?a:b;
 const obj=attempts.filter(a=>a.toefl?.result==='scored');
 const p=new Map<string,AttemptRecord[]>();
 for(const a of obj){const mode=a.toefl?.mode;const key=[a.section,a.patternTag,mode].join('|');const set=p.get(key)??[];p.set(key,[...set,a]);}
 const stats=[...p.values()].map(a=>({m:measure(a),track:a[0].section as Track,k:a[0].patternTag,example:a.find(x=>!x.correct),mode:a[0].toefl?.mode}));
 const weak=stats.filter(s=>s.m.n>=3&&(s.m.pct??0)<65).sort((a,b)=>(a.m.pct??0)-(b.m.pct??0)).slice(0,4);
 const strong=stats.filter(s=>s.m.n>=3&&(s.m.pct??0)>=80).sort((a,b)=>(b.m.pct??0)-(a.m.pct??0)).slice(0,4);
 const written=attempts.find(a=>a.toefl?.correctionKeys?.length&&a.userAnswer);
 return <>
  <div className="tb-grid two">
  {[[T('먼저 고칠 약점','Priority weaknesses'),weak],[T('유지할 강점','Strengths to maintain'),strong]].map(([label,data])=><section className="tb-card" key={String(label)}><h2>{String(label)}</h2>
    {!(data as typeof weak).length&&<p className="tb-stat-note">{T('판단 보류 · 같은 모드의 유형별 기록 3개 이상 필요','Not enough evidence yet: at least three distinct items per type and mode')}</p>}
    {(data as typeof weak).map(x=><div className="tb-diagnosis" key={x.track+x.k+x.mode}><h3>{SECTIONS[x.track]?.short} · {x.k}</h3>
     <p>{x.m.correct}/{x.m.n} · {x.m.pct}% · {x.m.sec}s · {x.mode==='exam'?T('실전','Exam'):T('코치','Coach')}</p>
     {x.example&&<p>{T('최근 내 답','Recent answer')}: {x.example.userAnswer||'—'} · {T('정답','Expected')}: {x.example.correctAnswer}</p>}
     <p>{strategy(x.track,x.k)}</p><button className="tb-outline" onClick={()=>onPractice(x.track,x.k)}>{T('맞춤 유형 훈련','Targeted drill')}<ArrowRight size={14}/></button>
    </div>)}
  </section>)}</div>
  {written&&<section className="tb-card"><h2>{T('최근 답안에서 발견한 교정','Recent answer evidence')}</h2>{languageCorrections(written.taskId??TASK.email,written.userAnswer).map(x=><p key={x.key}><del>{x.before}</del> → <b>{x.after}</b> · {x.reason}</p>)}</section>}
  <section className="tb-card"><h2>{T('오늘의 전략','Today’s plan')}</h2><p>{weak[0]?strategy(weak[0].track,weak[0].k):T('처음이라면 RC 또는 LC에서 같은 유형을 3문항 풀어 보세요. WR·SP는 실제 답안의 교정을 템플릿에 저장하고 다른 주제에서 재시도하세요.','Try three items of one Reading or Listening task. For Writing or Speaking, save a correction and try a different prompt.')}</p>
   <button className="tb-outline" onClick={()=>onPractice(weak[0]?.track??'listening',weak[0]?.k)}>{T('추천 연습 시작','Start recommended practice')}<ArrowRight size={15}/></button>
  </section>
 </>
}

function LearningPatterns({attempts,lang,onPractice}:{attempts:AttemptRecord[];lang:Lang;onPractice:(k:Track,taskID:string)=>void}){
 const T=(ko:string,en:string)=>lang==='ko'?ko:en;
 const signals=[TASK.email,TASK.discussion,TASK.interview].flatMap(task=>learningSignals(task,attempts,lang).map(x=>({...x,task})));
 if(!signals.length)return null;
 const ordered=signals.sort((a,b)=>Number(b.state==='repeating')-Number(a.state==='repeating')||b.opportunities-a.opportunities).slice(0,5);
 return <section className="tb-card"><h2>{T('답안에서 실제로 나타난 문법·표현','Observed language patterns')}</h2>
   <p>{T('서로 다른 답안에서 이 표현을 쓴 경우만 집계합니다. 한 번 틀렸다고 반복 약점으로 표시하지 않아요.','Only observable uses in different answers are counted. One error is not labeled a recurring problem.')}</p>
   <div className="tb-grid two">{ordered.map(x=><div className="tb-vocab" key={x.task+x.key}>
     <div className="tb-between"><strong>{x.label[lang]}</strong><span className={x.state==='consistent'?'tr-state tr-plus':x.state==='repeating'?'tr-state tr-minus':'tr-state tr-pending'}>{x.state==='consistent'?T('+ 강점 관찰','+ Observed strength'):x.state==='repeating'?T('− 반복 오류','− Repeated error'):T('· 관찰 중','· Still observing')}</span></div>
     <p>{x.task} · + {x.correct} · − {x.errors} · {x.opportunities} {T('회 확인','observations')}</p>
     {x.sample&&<p><del>{x.sample.before}</del> → <b>{x.sample.after}</b></p>}
     <p>{x.drill[lang]}</p><button className="tb-link" onClick={()=>onPractice(x.task===TASK.interview?'speaking':'writing',x.task)}>{T('같은 과제 연습','Practice this task')}</button>
   </div>)}</div>
 </section>;
}
function TestRoom({session,finish,cancel,lang,coachTemplates,universal}:{universal?:string[];session:Session;finish:(r:Report)=>void;cancel:()=>void;lang:Lang;coachTemplates:PersonalTemplateItem[]}){
 const T=(ko:string,en:string)=>lang==='ko'?ko:en;
 const [idx,setIdx]=useState(0), [armed,setArmed]=useState(!session.timed), [now,setNow]=useState(Date.now);
 const [deadline,setDeadline]=useState<number|null>(null);
 const [phaseDeadline,setPhaseDeadline]=useState<number|null>(null);
 const [checked,setChecked]=useState(false);
 const [recording,setRecording]=useState(false);
 const [answers,setAnswers]=useState<Record<string,string>>({});
 const [tokenIds,setTokenIds]=useState<number[]>([]);
 const [audioState,setAudioState]=useState<'loading'|'ready'|'playing'|'heard'|'failed'>('loading');
 const [replayPrompt,setReplayPrompt]=useState(false);
 const [liveAudioUrl,setLiveAudioUrl]=useState<string|null>(null);
 const ref=useRef<HTMLAudioElement>(null);
 const clips=useRef<Record<string,string>>({});
 const handedOff=useRef(false);
 const readyAt=useRef(Date.now());
 const logs=useRef<Record<string,AttemptRecord>>({});
 const heard=useRef(new Set<string>());
 const finished=useRef(false);
 const item=session.items[idx];
 const coachTemplate=coachTemplates.find(t=>t.lesson?.task===item.task);
 const gapGroup=session.form&&item.kind==='gap'?session.items.slice(idx).filter(x=>x.group===item.group):[];
 const inlineGap=gapGroup.length>1;
 const currentTrack=session.items.filter(i=>i.track===item.track);
 const indexInTrack=currentTrack.indexOf(item)+1;
 const strict=session.mode!=='coach';
 const needsAudio=Boolean(item.audio);
 const hasSound=!item.audio || heard.current.has(item.audio.id);
 const mayShowQuestion=!needsAudio||hasSound||(!strict&&item.kind!=='speech');
 const sec=deadline?Math.max(0,Math.ceil((deadline-now)/1000)):null;
 const stageSec=phaseDeadline?Math.max(0,Math.ceil((phaseDeadline-now)/1000)):null;
 const answer=answers[item.id]??'';
 const prior=session.items[idx-1];
 const canGoBack = strict&&item.track==='reading'&&idx>0&&prior?.track==='reading';
 const goBack=()=>{mark(item,answer);if(inlineGap)for(const gap of gapGroup.slice(1))mark(gap,answers[gap.id]??'');setIdx(prior.kind==='gap'&&session.form?session.items.findIndex(x=>x.group===prior.group):idx-1);};
 const clockLabel=item.kind==='essay'?'과제 제한':'과제 묶음 제한';
 const order=item.kind==='order' ? [...normalTokens(item.answer??''),...(item.choices??[])].map((text,id)=>({text,id,seed:(id*13+item.id.length*9)%23})).sort((a,b)=>a.seed-b.seed) : [];
 const rt=(x:string)=>lang==='ko'?x:({'실전 모드':'Exam mode','코치 모드':'Coach mode','무힌트 재시험':'Hint-free retest'} as Record<string,string>)[x]??x;
 useEffect(()=>{
  const timer=window.setInterval(()=>setNow(Date.now()),200);
  return()=>window.clearInterval(timer);
 },[]);
 useEffect(()=>()=>{if(!handedOff.current)Object.values(clips.current).forEach(URL.revokeObjectURL)},[]);
 useEffect(()=>{readyAt.current=Date.now();setChecked(false);setTokenIds([]);setRecording(false);return()=>{if(ref.current){ref.current.pause();ref.current.currentTime=0;}}},[item.id]);
 useEffect(()=>{
  setAudioState(item.audio&&heard.current.has(item.audio.id)?'heard':'loading');
  setReplayPrompt(false);
  if(!item.audio||!item.audio.id.startsWith('live-tts-')){
   setLiveAudioUrl(null);
   return;
  }
  let cancelled=false;
  let objectUrl:string|null=null;
  setLiveAudioUrl(null);
  const accent=item.track==='speaking'?'us_female':'us_male';
  fetch('/api/v1/tts/speak',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({text:item.audio.script,accent,speed:1.0}),
  })
   .then(async(r)=>{
    if(!r.ok)throw Error(`TTS HTTP ${r.status}`);
    const blob=await r.blob();
    if(cancelled)return;
    objectUrl=URL.createObjectURL(blob);
    setLiveAudioUrl(objectUrl);
    setAudioState('ready');
   })
   .catch(()=>{
    if(!cancelled)setAudioState('failed');
   });
  return()=>{
   cancelled=true;
   if(objectUrl)URL.revokeObjectURL(objectUrl);
  };
 },[item.audio?.id]);
 useEffect(()=>{
  if(!armed||!item.audio||heard.current.has(item.audio.id))return;
  if(item.audio.id.startsWith('live-tts-')&&!liveAudioUrl)return;
  const el=ref.current;
  if(!el)return;
  const timer=window.setTimeout(()=>{
   el.currentTime=0;
   el.play().catch((failure)=>{
    if(failure?.name==='NotAllowedError')setReplayPrompt(true);
   });
  },180);
  return()=>window.clearTimeout(timer);
 },[armed,item.audio?.id,liveAudioUrl]);
 useEffect(()=>{
   if(!armed||!session.timed||item.track!=='writing') {setPhaseDeadline(null);return}
   const seconds=item.kind==='essay'?item.seconds??600:360;
   setPhaseDeadline(Date.now()+seconds*1000);
   // Same Build a Sentence group shares its time.
 },[armed,item.track,item.group,item.kind==='essay'?item.id:'build',session.timed]);
 useEffect(()=>{
   if(!armed||finished.current)return;
   if(deadline&&now>=deadline) {advance('section');return}
   if(phaseDeadline&&now>=phaseDeadline){advance('group');}
 // State is sampled at the current tick; do not reset a deadline when an answer changes.
 },[now,deadline,phaseDeadline,armed,idx]);

 function mark(i:Item,value:string,result?:NonNullable<AttemptRecord['toefl']>['result']){
   const previous=logs.current[i.id];
   if(previous&&i.track!=='reading')return;
   const status=result??(isObjective(i)?'scored':value.trim()||clips.current[i.id]?'ungraded':'skipped');
   const fixes=status==='ungraded'&&i.task!==TASK.repeat?languageCorrections(i.task,value):[];
   const template=session.template;
   logs.current[i.id]={
     id:previous?.id??uniqueId(),timestamp:new Date().toISOString(), exam:'toefl2026', section:i.track,
     source:session.timed&&session.mode==='exam'?'mock':'practice',taskId:i.task,itemId:i.id,
     patternTag:i.criterion,patternLabel:{ko:i.criterion,en:i.task},
     correct:status==='scored'&&evaluateItem(i,value), elapsedSec:(previous?.elapsedSec??0)+Math.max(1,Math.round((Date.now()-readyAt.current)/1000)),
     paceLimitSec:i.seconds??Math.round(SECTIONS[i.track].minutes*60/SECTIONS[i.track].count),
     userAnswer:value,correctAnswer:i.answer??'',
     toefl:{mode:session.mode,result:status,generated:i.id.startsWith('ai-')?i:undefined,correctionKeys:fixes.map(f=>f.key),sessionId:session.id,form:session.form,
       ...(template ? {transferTemplateId:template.id,transfer:template.lesson?.errorKey?checkTransfer({task:i.task,key:template.lesson.errorKey,response:value,sourceItemId:template.lesson.sourceItemId,itemId:i.id,sourceResponse:template.lesson.sourceResponse,lang}).status:'not-observed'}:{})},
   };
 }
 function complete(){
   if(finished.current)return;
   finished.current=true;handedOff.current=true;
   finish({session,records:session.items.flatMap(i=>logs.current[i.id]?[logs.current[i.id]]:[]),recordings:{...clips.current}});
 }
 function advance(skip?:'section'|'group'|'media'){
   if(finished.current)return;
   mark(item,skip==='media'?'':answer,skip==='media'?'media-error':needsAudio&&!hasSound?'media-error':undefined);
   let next=idx+1;
   if(inlineGap){for(const gap of gapGroup.slice(1))mark(gap,answers[gap.id]??'');next+=gapGroup.length-1;}
   if(skip==='media'&&item.audio){
     while(session.items[next]?.audio?.id===item.audio.id){mark(session.items[next],'','media-error');next++;}
   }
   if(skip==='section'||skip==='group'){
     while(session.items[next]&&(skip==='section'?session.items[next].track===item.track:session.items[next].group===item.group)){
       mark(session.items[next],'','skipped');next++;
     }
   }
   if(next>=session.items.length){complete();return;}
   if(session.items[next].track!==item.track&&session.timed){setDeadline(null);setPhaseDeadline(null);setArmed(false);}
   setIdx(next);
 }
 function begin(){
   const m=!session.form&&item.track==='writing'
    ?currentTrack.reduce((sum,i)=>sum+(i.kind==='essay'?(i.seconds??600)/60:0.6),0)
    :currentTrack.length===SECTIONS[item.track].count?SECTIONS[item.track].minutes:Math.max(2,Math.ceil(SECTIONS[item.track].minutes*currentTrack.length/SECTIONS[item.track].count)+(needsAudio?1:0));
   const base=Date.now();
   readyAt.current=base;setNow(base);setDeadline(base+m*60000);setArmed(true);
 }
 function put(value:string,id=item.id){setAnswers(old=>({...old,[id]:value}));}
 function play(){
   const e=ref.current;if(!e)return;
   setReplayPrompt(false);
   if(!strict||audioState==='failed')e.currentTime=0;
   e.play().catch((failure)=>{
     if(failure?.name==='NotAllowedError'){setReplayPrompt(true);return}
     setAudioState('failed');
   });
 }
 function exit(){if(window.confirm(T('이 시험을 종료할까요? 제출하지 않은 결과는 저장되지 않습니다.','Exit without saving this unfinished session?')))cancel();}
 if(!armed)return <div className="tb"><section className="tb-card tb-intro">
   <span className="tb-icon"><Timer size={21}/></span><h1>{tn(item.track)} · {T('시험 안내','Instructions')}</h1>
   <p>{session.title} · {currentTrack.length} {T('문항','items')} · {session.mode==='retest'?T('템플릿 없이 답하세요','Answer without the template'):T('시작 후 타이머가 진행됩니다','The timer starts after you begin')}</p>
   {needsAudio&&<p>{T('소리를 켜고, 문항의 ‘음원 재생’을 눌러 주세요. 소리가 나지 않으면 음원 문제로 건너뛸 수 있습니다.','Enable sound and press Play in each audio group. You can skip a technical audio failure without a wrong answer.')}</p>}
   {item.track==='speaking'&&<p>{T('녹음은 이 세션에서만 재생할 수 있으며 자동으로 전송되지 않습니다.','Recordings are replayable in this session only and are never uploaded automatically.')}</p>}
   <div className="tb-actions"><button className="tb-primary" onClick={begin}>{T('섹션 시작','Begin section')}<ArrowRight size={16}/></button><button className="tb-outline" onClick={exit}>{T('나가기','Exit')}</button></div>
 </section></div>;
 return <div className="tb tb-room">
   <header className="tb-examhead">
    <b>BandOn <span>{session.title}</span></b>
    <div><span>{SECTIONS[item.track].short} · {indexInTrack}{inlineGap?'–'+(indexInTrack+gapGroup.length-1):''} / {currentTrack.length}</span>{sec!==null&&<time aria-label={T('섹션 남은 시간','Section time remaining')}><Timer size={16}/>{clock(sec)}</time>}
    <button onClick={exit}>{T('나가기','Exit')}</button></div>
   </header>
   <div className="tb-progress" style={{width:100*(idx+1)/session.items.length+'%'}}/>
   <div className={'tb-paper '+(item.passage&&!inlineGap?'split':'')}>
    {item.passage&&!inlineGap&&<article aria-label={T('지문','Passage')}><p className="tb-kicker">{item.task}</p><h2>{item.title}</h2><p className="tb-passage">{item.passage}</p></article>}
    <article>
     <p className="tb-kicker">{item.task} {!strict&&' · '+rt(labels[session.mode])}</p>
     {needsAudio&&item.audio&&<section className="tb-sound" aria-label={T('문제 음원','Prompt audio')}>
      <audio key={item.audio.id+(liveAudioUrl??'')} ref={ref} preload="auto" src={item.audio.id.startsWith('live-tts-')?(liveAudioUrl??undefined):audioSrc(item.audio.id)}
       onCanPlay={()=>setAudioState(a=>a==='loading'?'ready':a)} onPlaying={()=>setAudioState('playing')}
       onEnded={()=>{heard.current.add(item.audio!.id);setAudioState('heard')}}
       onError={()=>setAudioState('failed')}/>
      <AudioLines size={24}/>
      <div>
       <strong>{T('문제 음원','Prompt audio')}</strong>
       <p role="status">{audioState==='failed'?T('음원에 문제가 있습니다. 오답으로 기록되지 않습니다.','Audio error; this will not count as a wrong answer.'):
        replayPrompt?T('브라우저가 재생을 막았습니다. 버튼을 다시 눌러 주세요.','Playback was blocked; press Play again.'):
        audioState==='playing'?T('재생 중','Playing'):hasSound?T('청취 완료','Played'):T('합성 음원 · 볼륨을 확인하세요','Synthetic audio · check your volume')}</p>
       <div className="tb-actions">
        {(!hasSound||!strict)&&audioState!=='playing'&&<button className="tb-outline" onClick={()=>{if(audioState==='failed'){ref.current?.load();setAudioState('loading')}play()}}><Play size={15}/>{audioState==='failed'?T('음원 다시 불러오기','Reload audio'):hasSound?T('다시 듣기','Replay'):T('음원 재생','Play audio')}</button>}
        {!hasSound&&audioState!=='playing'&&<button className="tb-link" onClick={()=>advance('media')}>{T('음원 문제로 건너뛰기','Skip because audio is unavailable')}</button>}
       </div>
      </div>
     </section>}
     {mayShowQuestion&&<>
       {item.id.startsWith('ai-')&&<span className="tb-tag">{T('AI 생성 · 별도 모델 검수','AI-generated · second model checked')}</span>}
       {item.kind==='speech'&&!item.audio&&<span className="tb-tag">{T('텍스트 질문 · 말하기 연습','Text prompt · spoken response')}</span>}
       <h2>{inlineGap?T('문맥에 맞게 빠진 글자를 완성하세요.','Complete the missing letters in context.'):item.kind==='speech'?item.task===TASK.repeat?T('들은 문장을 그대로 말해 보세요.','Repeat the sentence as you heard it.'):strict&&needsAudio?T('지금 질문에 말로 답하세요.','Answer the prompt now.'):item.question:item.question}</h2>
       {stageSec!==null&&<p className="tb-timehint">{T(clockLabel,'Task clock')}: {clock(stageSec)}</p>}
       {item.kind==='choice'&&<div className="tb-answers" role="group" aria-label={T('선택지','Answer choices')}>{item.choices?.map((choice,i)=><button key={choice} type="button" disabled={checked}
        aria-pressed={answer===choice} onClick={()=>put(choice)}><span>{'ABCD'[i]}</span>{choice}</button>)}</div>}
       {inlineGap&&<div className="tb-gap-stage"><div className="tb-gap-stats"><span>{T('글자만 입력','Enter letters only')}</span><strong>{gapGroup.filter(x=>(answers[x.id]??'').trim()).length} / {gapGroup.length} {T('입력','entered')}</strong></div><p className="tb-passage tb-gap-text">{(item.passage??'').split(/(\[\d+: [^\]]+\])/g).map((part,n)=>{
         const m=/^\[(\d+): ([^＿_]+)([＿_]+)\]$/.exec(part);
         const gap=m?gapGroup[Number(m[1])-1]:undefined;
         return m&&gap?<label key={n}>{m[2]}<input aria-label={T('빈칸 ','Gap ')+m[1]} autoComplete="off" spellCheck={false} maxLength={m[3].length} style={{width:(m[3].length+1.6)+'ch'}} value={answers[gap.id]??''} onChange={e=>put(e.target.value,gap.id)}/></label>:<React.Fragment key={n}>{part}</React.Fragment>;
       })}</p></div>}
       {item.kind==='gap'&&!inlineGap&&<label className="tb-field">{T('빠진 글자','Missing letters')}<input maxLength={32} autoComplete="off" spellCheck={false} value={answer} onChange={e=>put(e.target.value)} disabled={checked}/></label>}
       {item.kind==='order'&&<><div className="tb-tokenanswer" aria-live="polite">{answer||T('아래에서 단어를 선택하세요.','Select words below.')}</div>
        <div className="tb-choice">{order.map(o=><button key={o.id} disabled={tokenIds.includes(o.id)||checked} onClick={()=>{setTokenIds([...tokenIds,o.id]);put([answer,o.text].filter(Boolean).join(' '))}}>{o.text}</button>)}<button disabled={checked||!tokenIds.length} onClick={()=>{setTokenIds([]);put('')}}>{T('다시 배열','Reset')}</button></div></>}
       {item.kind==='essay'&&<><label className="tb-field">{T('영어 답안','English answer')}
        <textarea rows={9} value={answer} maxLength={3800} spellCheck={!strict} disabled={checked} onChange={e=>put(e.target.value)}/></label><small>{normalTokens(answer).length} {T('단어','words')}</small></>}
       {item.kind==='speech'&&<><LocalRecorder key={item.id} lang={lang} seconds={item.seconds??45} onBusy={setRecording} onClip={url=>{
         if(clips.current[item.id])URL.revokeObjectURL(clips.current[item.id]); clips.current[item.id]=url;
       }}/>
        {session.mode!=='exam'&&<label className="tb-field">{T('내가 실제로 말한 내용 (텍스트 코칭용, 선택)','Your actual words (optional, for text coaching)')}
         <textarea rows={3} value={answer} maxLength={2000} spellCheck={false} disabled={checked} onChange={e=>put(e.target.value)}/></label>}
       </>}
       {!strict&&universal&&coachTasks.includes(item.task)&&!checked&&<details className="tb-details"><summary>{T('범용 추천 템플릿 보기','See my universal template')}</summary><pre>{universal.join('\n')}</pre></details>}
       {!strict&&coachTemplate?.lesson?.task===item.task&&!checked&&<details className="tb-details"><summary>{T('내 템플릿 보기','Show my template')}</summary><pre>{coachTemplate.text}</pre></details>}
       {checked&&<div className="tb-feedback" role="status">
         {isObjective(item)?<><strong>{evaluateItem(item,answer)?T('정답','Correct'):T('오답','Incorrect')}</strong><p>{item.evidence??item.answer}</p><p>{strategy(item.track,item.criterion)}</p>
          {item.audio&&<details><summary>{T('복습 스크립트','Review transcript')}</summary>{item.audio.script}</details>}</>:<><strong>{T('응답을 기록했습니다. 결과에서 코칭을 확인하세요.','Answer recorded. See coaching in the report.')}</strong>
          {languageCorrections(item.task,answer).map(x=><p key={x.key}><del>{x.before}</del> → <b>{x.after}</b></p>)}</>}
       </div>}
     </>}
    </article>
   </div>
   <footer className="tb-examfoot"><small>{session.timed&&session.mode==='exam'?T('시험 중에는 힌트·정답을 표시하지 않습니다.','Hints and answers are hidden while testing.'):T('응답은 이 시험의 기록에만 반영됩니다.','Answers count only for this session.')}</small>
    <div className="tb-actions">
     {canGoBack&&<button className="tb-outline" onClick={goBack}><ChevronLeft size={16}/>{T('이전 문항','Previous item')}</button>}
     {strict? <button className="tb-primary" disabled={recording||(needsAudio&&!hasSound)} onClick={()=>advance()}>{idx===session.items.length-1?T('시험 제출','Submit test'):inlineGap?T('다음 문제 묶음','Next item group'):T('다음 문항','Next item')}<ArrowRight size={16}/></button>
      :checked?<button className="tb-primary" onClick={()=>advance()}>{idx===session.items.length-1?T('결과 보기','View results'):T('다음 문항','Next item')}<ArrowRight size={16}/></button>
      :<button className="tb-primary" disabled={recording||(needsAudio&&!hasSound)||(isObjective(item)&&!answer)||(item.kind==='essay'&&!answer.trim())} onClick={()=>setChecked(true)}>{T('답안 확인','Check answer')}<Check size={16}/></button>}
    </div>
   </footer>
 </div>
}

function LocalRecorder({lang,seconds,onClip,onBusy}:{lang:Lang;seconds:number;onClip:(url:string)=>void;onBusy:(b:boolean)=>void}){
 const T=(ko:string,en:string)=>lang==='ko'?ko:en;
 const [status,setStatus]=useState<'idle'|'requesting'|'recording'|'ready'|'error'>('idle');
 const [url,setUrl]=useState('');
 const [remaining,setRemaining]=useState(seconds);
 const active=useRef<MediaRecorder|null>(null);
 const stream=useRef<MediaStream|null>(null);
 const time=useRef<number>();
 const alive=useRef(true);
 useEffect(()=>onBusy(status==='recording'||status==='requesting'),[status,onBusy]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;window.clearInterval(time.current);if(active.current?.state==='recording'){active.current.onstop=null;active.current.stop()}stream.current?.getTracks().forEach(x=>x.stop())}},[]);
 async function begin(){
   if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){setStatus('error');return;}
   setStatus('requesting');
   try{
     const media=await navigator.mediaDevices.getUserMedia({audio:true});
     if(!alive.current){media.getTracks().forEach(x=>x.stop());return}
     stream.current=media;
     const chunks:Blob[]=[];
     const rec=new MediaRecorder(media);active.current=rec;
     rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
     rec.onstop=()=>{
       window.clearInterval(time.current);media.getTracks().forEach(x=>x.stop());
       if(!alive.current||!chunks.length){if(alive.current)setStatus('error');return}
       const newUrl=URL.createObjectURL(new Blob(chunks,{type:rec.mimeType||'audio/webm'}));
       setUrl(newUrl);onClip(newUrl);setStatus('ready');
     };
     rec.onerror=()=>{media.getTracks().forEach(x=>x.stop());window.clearInterval(time.current);if(alive.current)setStatus('error')};
     rec.start();setRemaining(seconds);setStatus('recording');
     const end=Date.now()+seconds*1000;
     time.current=window.setInterval(()=>{const rem=Math.max(0,Math.ceil((end-Date.now())/1000));setRemaining(rem);if(!rem&&rec.state==='recording')rec.stop()},200);
   }catch{stream.current?.getTracks().forEach(x=>x.stop());if(alive.current)setStatus('error')}
 }
 return <section className="tb-tools">
   <p><LockKeyhole size={14}/> {T('이 브라우저에서만 녹음하고 재생합니다. 자동 전송 없음.','Record and replay in this browser. No automatic upload.')}</p>
   {status==='recording'?<button className="tb-outline" onClick={()=>active.current?.state==='recording'&&active.current.stop()}>{T('녹음 정지','Stop recording')} · {clock(remaining)}</button>:
   <button className="tb-outline" disabled={status==='requesting'} onClick={()=>void begin()}><Mic size={15}/>{status==='requesting'?T('마이크 권한 확인 중','Waiting for microphone'):T('녹음 시작','Start recording')}</button>}
   {status==='error'&&<p role="alert">{T('마이크를 열지 못했습니다. 권한을 확인하거나 문항을 건너뛰세요.','Microphone unavailable. Check permissions or move on.')}</p>}
   {url&&<audio src={url} controls aria-label={T('내 녹음','My recording')}/>}
 </section>;
}

type DeepFinding={id:string;status:'plus'|'minus';quote:string;criterion:string;analysis:string;revision:string;nextStep:string};
type Deep = {findings:DeepFinding[];model:string};
function TestReport({coach,report,back,lang,save,openTemplates,history,signedIn,onRecord,onTools,onLogGrammarMistake}:{coach:Coach;report:Report;back:()=>void;lang:Lang;
 save:(i:Item,f?:Correction,forceText?:string,sourceResponse?:string)=>void;openTemplates:(task?:string,id?:string)=>void;history:AttemptRecord[];signedIn:boolean;onRecord:(r:AttemptRecord[])=>void;onTools:()=>void;onLogGrammarMistake?:(entry:GrammarMistakeEntry)=>void}){
 const T=(ko:string,en:string)=>lang==='ko'?ko:en;
 const {session,records,recordings}=report;
 const [transcriptById,setTranscriptById]=useState<Record<string,AttemptRecord>>({});
 const [detailsTab,setDetailsTab]=useState<'rubric'|'deep'>('rubric');
 const match=(rec:AttemptRecord)=>session.items.find(i=>i.id===rec.itemId)!;
 const scored=records.filter(a=>a.toefl?.result==='scored');
 const media=records.filter(a=>a.toefl?.result==='media-error');
 const [pickId,setPickId]=useState(records.find(a=>a.toefl?.result==='ungraded')?.id??records[0]?.id);
 const [deep,setDeep]=useState<Record<string,Deep>>({});
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [benchmarkState,setBenchmarkState]=useState('');
 const [saved,setSaved]=useState('');
 const record=records.find(r=>r.id===pickId);
 const a=record?(history.find(r=>r.id===record.id)??transcriptById[record.id]??record):undefined;
 const item=a?match(a):undefined;
 const fixes=a&&item?.task!==TASK.repeat?languageCorrections(item?.task??TASK.email,a.userAnswer):[];
 const fix=fixes[0];
 const repeated=a&&item?.task===TASK.repeat?repeatEvidence(item.question,a.userAnswer):null;
 const savedToken=a?.id+'-'+(fix?.key??'base');
 const deepOut=a?deep[a.id]:undefined;
 const offline=window.location.protocol==='file:';
 const totalForm=session.form==='a'&&session.items.length===120&&session.mode==='exam'&&scored.length===107;
 const seenFormalRun=new Map<string,number>();
 for(const r of history){const run=r.toefl?.sessionId;if(run&&r.toefl?.mode==='exam'&&r.toefl?.form==='a')seenFormalRun.set(run,(seenFormalRun.get(run)??0)+1);}
 const earlierFull=[...seenFormalRun].some(([run,n])=>run!==session.id&&n===120);
 async function donate(){
   setBenchmarkState('busy');
   const correct=(k:Track)=>scored.filter(a=>a.section===k&&a.correct).length;
   try{setBenchmarkState(await addToeflBenchmark(correct('reading'),correct('listening'),correct('writing')))}catch{setBenchmarkState('unavailable')}
 }
 function confirmTranscript(confirmed:string){
  if(!a||!item||session.example||!confirmed.trim())return;
  const keys=languageCorrections(item.task,confirmed).map(f=>f.key);
  const lesson=session.template?.lesson;
  const verdict=lesson?.errorKey?
    checkTransfer({task:item.task,key:lesson.errorKey,response:confirmed,sourceItemId:lesson.sourceItemId,itemId:item.id,sourceResponse:lesson.sourceResponse,lang}).status:
    undefined;
  if(!a.toefl)return;
  const updated:AttemptRecord={...a,userAnswer:confirmed,toefl:{...a.toefl,result:'ungraded',fit:undefined,transcriptConfirmed:true,correctionKeys:keys,...(verdict?{transfer:verdict}:{})}};
  onRecord([updated]);setTranscriptById(old=>({...old,[a.id]:updated}));
 }
 async function runDeep(){
  if(!a||!item||!a.userAnswer.trim()||busy)return;
  setBusy(true);setError('');
  try{
   const res=await fetch('/api/v1/toefl/deep-review',{
    method:'POST',headers:{'Content-Type':'application/json',...getBandOnAiRequestHeaders()},
    body:JSON.stringify({itemId:item.id,custom:a.toefl?.generated,answer:a.userAnswer,lang,consent:true}),signal:AbortSignal.timeout(32000),
   });
   if(!res.ok)throw Error('unavailable');
   const data=await res.json() as Deep;
   const findings=Array.isArray(data.findings)?data.findings.filter(f=>f.quote&&a.userAnswer.includes(f.quote)&&f.analysis):[];
   if(!findings.length)throw Error('missing evidence');
   setDeep(old=>({...old,[a.id]:{...data,findings}}));
   if(onLogGrammarMistake){
     findings.filter(f=>f.status==='minus'&&f.revision).forEach((f,fi)=>{
       onLogGrammarMistake({
         id:`toefl_deep_${Date.now()}_${fi}`,
         exam:'toefl2026',
         skill:item.track==='speaking'?'speaking':'writing',
         category:classifyGrammarCategory(`${f.criterion} ${f.analysis} ${f.quote} ${f.revision}`),
         original:f.quote,
         corrected:f.revision,
         reason:`${f.criterion}: ${f.analysis}`,
         createdAt:new Date().toLocaleTimeString('en-GB',{hour12:false}),
       });
     });
   }
  }catch{setError(T('심층 AI가 지금 응답하지 않았거나 답안에서 근거를 확인할 수 없습니다. 아래 기본 교정은 그대로 볼 수 있어요.','Deep AI was unavailable or could not substantiate its feedback. Basic corrections are still available.'))}
  finally{setBusy(false)}
 }
 return <div className="tb">
   <div className="tb-report-top"><div>
      <p className="tb-kicker">{session.example?T('학습용 예시 · 저장되지 않음','EXAMPLE · NOT SAVED'):session.title}</p>
      <h1>{session.example?T('답안 평가 예시','Sample answer review'):T('제출 결과','Session report')}</h1>
      <p>{T('잘한 점, 보완할 점, 아직 판단할 수 없는 항목을 답안 근거로 나눴어요.','See what worked, what to improve, and what still lacks enough evidence.')}</p>
    </div><div className="tb-actions"><button className="tb-outline" onClick={back}><ChevronLeft size={15}/>{T('목록으로','Back to list')}</button>
    {!session.example&&<button className="tb-outline" onClick={()=>openTemplates(item?.task,a?.id)}>{T('내 템플릿','My templates')}<ArrowRight size={15}/></button>}</div>
   </div>
   {!session.example&&<div className="tb-report-summary">{[...new Set(session.items.map(i=>i.track))].map(k=>{
     const q=scored.filter(a=>a.section===k);
     const assessed=records.filter(a=>a.section===k&&a.toefl?.result==='ungraded').length;
     return <div key={k}><b>{tn(k)}</b><strong>{q.length?q.filter(a=>a.correct).length+' / '+q.length:T('점수 미산정','No score')}</strong>
      {assessed>0&&<small>· {assessed} {T('서술/녹음 응답','open responses')}</small>}
     </div>;
   })}</div>}
   {totalForm&&!earlierFull&&signedIn&&!offline&&<section className="tb-card"><h3>{T('익명 평균에 기여','Contribute to the aggregate')}</h3>
    <p>{T('동의하면 내 계정당 최초 A형 결과의 RC·LC·문장 배열 정답 수만 보냅니다. 원답안과 음성은 보내지 않아요. 30명 이상일 때만 평균이 공개됩니다.','With your consent, send only three correct-item counts from your first Form A. No answers or audio. Published only in aggregates of at least 30.')}</p>
    <button className="tb-outline" disabled={['busy','saved','exists'].includes(benchmarkState)} onClick={()=>void donate()}>{T('정답 수만 비교 통계에 제공','Share item counts only')}</button>
    {benchmarkState&&<p role="status">{benchmarkState==='saved'?T('비교 표본에 추가했어요.','Contribution saved.'):benchmarkState==='exists'?T('이 계정은 이미 참여했어요.','This account already contributed.'):benchmarkState==='busy'?T('저장 중','Saving'):T('비교 통계가 아직 연결되지 않았어요.','Benchmark service is not enabled yet.')}</p>}
   </section>}
   {media.length>0&&<div className="tb-hint" role="status">{media.length}{T('개 음원 미재생 문항은 채점에서 제외했습니다.',' audio issue(s) excluded from grading.')}</div>}
   {session.template&&a&&<div className="tb-feedback"><b>{T('새 문제 재시험','Fresh-prompt retest')} · {lessonOutcome(session.template,a,lang)}</b><p>{!session.template.lesson?.errorKey?T('선택한 표현의 사용 여부만 표시합니다. 문법과 발음의 정확성은 판단하지 않아요.','Checks phrase reuse only, without judging grammar or pronunciation.'):a.section==='speaking'?T('직접 입력한 전사의 표현만 검사합니다. 녹음 자체는 평가하지 않았습니다.','Only the typed transcript was checked, not the recording.'):T('새 과제에서 이번 교정 표현을 썼는지만 확인한 결과입니다.','This checks only the target expression in the new task.')}</p></div>}
   {a&&item&&<><label className="tb-field tb-reportselect">{T('답안 선택','Choose an answer')}<select value={pickId} onChange={e=>{setPickId(e.target.value);setError('');setDetailsTab('rubric')}}>{records.map((x,n)=><option value={x.id} key={x.id}>{n+1}. {SECTIONS[x.section as Track].short} · {x.taskId}{x.toefl?.result==='scored'?(x.correct?' ✓':' ×'):''}</option>)}</select></label>
   <div className="tb-review-workbench">
    <section className="tb-card"><h2>{T('과제와 내 답안','Task and answer')}</h2>
     <p className="tb-kicker">{item.task}</p>
     {(item.track!=='speaking'||!item.audio)&&<p>{item.question}</p>}
     {item.audio&&<details className="tb-details"><summary>{T('복습용 음원과 스크립트','Review audio and transcript')}</summary><p>{item.audio.script}</p><audio controls src={audioSrc(item.audio.id)}/></details>}
     {item.passage&&item.task===TASK.discussion&&<p className="tb-passage">{item.passage}</p>}
     {item.track==='speaking'&&a.toefl?.result!=='media-error'
      ?<ToeflSpeechEvidence key={item.id} lang={lang} recordingUrl={recordings[item.id]} transcript={a.userAnswer}
        onConfirmTranscript={confirmTranscript} allowTranscription={!session.example&&!offline}/>
      :a.userAnswer?<div className="tb-report-raw">{a.userAnswer}</div>:<p className="tb-stat-note">{T('텍스트 답안 없음','No text answer')}</p>}
    </section>
    <section className="tb-card"><h2>{T('한 가지 먼저 고치기','Start with one change')}</h2>
     {a.toefl?.result==='media-error'?<p>{T('음원이 재생되지 않아 채점하지 않았습니다.','This item was not scored because audio did not play.')}</p>
      :fix?<div className="tb-review-focus"><p><del>{fix.before}</del> → <b>{fix.after}</b></p><p>{fix.reason}</p></div>
      :isObjective(item)?<p>{T('정답','Expected')}: <b>{item.answer}</b></p>:repeated?<p>{T('누락·대치 단어부터 한 번 더 확인하세요.','Start by checking missing and substituted words.')}</p>:
        <p>{T('현재 확인되는 구체적 교정이 없다면, 아래 기준별 점검에서 평가 가능한 항목부터 보세요.','Start with the criterion-level evidence if no correction was confirmed.')}</p>}
     <p>{strategy(item.track,item.criterion)}</p>
     {!session.example&&coachTasks.includes(item.task)&&a.userAnswer.trim()&&!offline&&<FitReview coach={coach} answer={a}/>}
     {!session.example&&!isObjective(item)&&item.task!==TASK.repeat&&a.userAnswer.trim()&&<div className="tb-actions"><button className="tb-outline" onClick={()=>{save(item,fix,undefined,a.userAnswer);setSaved(savedToken)}}>{saved===savedToken?T('템플릿 저장됨','Template saved'):T('내 템플릿에 저장','Save to my templates')} <Check size={15}/></button><button className="tb-primary" onClick={()=>openTemplates(item.task,a.id)}>{T('내 표현으로 맞춤 설계','Build from my answer')}<ArrowRight size={15}/></button></div>}
    </section>
   </div>
   {!session.example&&coachTasks.includes(item.task)&&<UniversalCoach coach={coach}/>}
   <div className="tr-tabs" role="group"  aria-label={T('결과 보기 방식','Review view')}>
      <button type="button" aria-pressed={detailsTab==='rubric'} onClick={()=>setDetailsTab('rubric')}>{T('평가 기준 · 근거','Rubric and evidence')}</button>
      {!session.example&&!isObjective(item)&&item.task!==TASK.repeat&&a.userAnswer.trim()&&<button type="button" aria-pressed={detailsTab==='deep'} onClick={()=>setDetailsTab('deep')}>{T('심층 AI 코칭','Deep AI coaching')}</button>}
   </div>
   {detailsTab==='rubric'&&<ToeflResultRubric key={item.id} item={item} attempt={a} lang={lang}/>}
   {detailsTab==='deep'&&!session.example&&!isObjective(item)&&a.userAnswer.trim()&&a.toefl?.result==='ungraded'&&item.task!==TASK.repeat&&<section className="tb-card tb-deep">
    <span className="tb-icon"><Sparkles size={19}/></span><div><h2>{T('심층 AI 코칭','Deep AI coaching')}</h2>
     <p>{T('과제 요구를 충족한 부분과 부족한 부분을 답안 인용으로 확인합니다. 버튼을 누르면 문항 ID와 텍스트 답안을 BandOn 서버에 보내며, 설정된 외부 AI로 처리될 수 있습니다. 녹음은 보내지 않습니다.','This checks task fulfillment against a quote from your answer. The button sends the question ID and your text to BandOn, possibly through its configured AI provider. No recording is sent.')}</p>
     {offline&&<p>{T('오프라인 작업본입니다. 심층 AI는 BandOn 서버 실행본에서 사용할 수 있어요.','Offline preview: run the BandOn server for deep AI.')}</p>}
     <div className="tb-actions">
      <button className="tb-primary" disabled={busy||offline} onClick={()=>void runDeep()}><Sparkles size={16}/>{busy?T('답안 분석 중','Analyzing'):T('텍스트 전송에 동의하고 분석','Send text and analyze')}</button>
      <button type="button" className="tb-outline" onClick={onTools}>{T('외부 AI · MCP 연결','Connect AI / MCP')}</button>
     </div>
     {error&&<p role="alert">{error}</p>}
     {deepOut&&<div className="tr-result-list"><small>{T('AI 참고 의견 · 근거가 확인된 항목만 표시','AI suggestions; only evidence-backed observations shown')} · {deepOut.model}</small>
      {deepOut.findings.map(f=><article className={'tr-criterion tr-border-'+f.status} key={f.id+f.status}>
       <header><h3>{f.criterion}</h3><span className={'tr-state tr-'+f.status}>{f.status==='plus'?T('+ 잘한 점','+ Strength'):T('− 보완할 점','− Needs work')}</span></header>
       <blockquote>“{f.quote}”</blockquote><p>{f.analysis}</p>{f.revision&&<p><b>{T('수정 예시','Possible revision')}:</b> {f.revision}</p>}
       <p><b>{T('다음 훈련','Next drill')}:</b> {f.nextStep}</p>
      </article>)}
     </div>}
    </div>
   </section>}
   </>}
 </div>;
}
