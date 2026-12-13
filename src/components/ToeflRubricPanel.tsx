import React,{useMemo,useState} from 'react';
import { ArrowDownRight, ArrowRight, Check, CircleHelp, ClipboardList, ExternalLink, Minus, Plus } from 'lucide-react';
import { getToeflRubric, TOEFL_RUBRICS, type TaskRubric } from '../data/toeflRubric';
import type { AttemptRecord } from '../data/examBank';
import { type Item, type Track, SECTIONS } from '../data/toefl2026';
import { reviewAttempt,summarizeTask, type Finding, type FindingStatus } from '../engines/toeflReview';
import type { Lang } from '../types/bandon';
import './toeflRubricPanel.css';

type Bi={ko:string;en:string};
const b=(x:Bi|undefined,lang:Lang)=>x?.[lang]??'';
const stateText=(s:FindingStatus,lang:Lang)=>s==='plus'?(lang==='ko'?'잘한 점':'Strength'):s==='minus'?(lang==='ko'?'보완할 점':'Needs work'):(lang==='ko'?'판단 보류':'Not assessed');
const code=(s:FindingStatus)=>s==='plus'?'+':s==='minus'?'−':'·';
function StateBadge({state,lang}:{state:FindingStatus;lang:Lang}){
 return <span className={'tr-state tr-'+state}><span aria-hidden="true">{code(state)}</span>{stateText(state,lang)}</span>;
}
function ScoreGuide({rubric,lang}:{rubric:TaskRubric;lang:Lang}){
 return <aside className="tr-guide">
  <div className="tr-guide-kicker"><ClipboardList size={16}/>{lang==='ko'?'ETS 공개 기준':'ETS framework'}</div>
  <h3>{rubric.task}</h3><p>{b(rubric.summary,lang)}</p>
  <p className="tr-method">{b(rubric.officialScoring,lang)}</p>
  {rubric.anchors?.length&&<details className="tr-anchors"><summary>{lang==='ko'?'공개 루브릭 0–5점 설명':'Official task-level 0–5 descriptors'}</summary>
   <dl>{[...rubric.anchors].sort((x,y)=>y.score-x.score).map(x=><div key={x.score}><dt>{x.score}</dt><dd>{b(x.description,lang)}</dd></div>)}</dl></details>}
  <a className="tr-source" href={rubric.sourceUrl} target="_blank" rel="noreferrer">{lang==='ko'?'ETS 원문 보기':'Read the ETS source'} <ExternalLink size={14}/></a>
 </aside>;
}

export function ToeflResultRubric({item,attempt,lang}:{item:Item;attempt:AttemptRecord;lang:Lang}){
 const rubric=getToeflRubric(item.task);
 const findings=useMemo(()=>reviewAttempt(item,attempt),[item,attempt]);
 if(!rubric)return null;
 const filter=(s:FindingStatus)=>findings.filter(f=>f.status===s).length;
 return <section className="tr-section" aria-label={lang==='ko'?'답안별 평가 기준과 결과':'Per-answer rubric and evidence'}>
  <div className="tr-heading"><div><h2>{lang==='ko'?'기준별 답안 평가':'Criterion-by-criterion review'}</h2><p>{lang==='ko'?'ETS가 보는 기준과 이 답안에서 확인한 근거를 분리했어요.':'See the ETS framework separately from evidence in your answer.'}</p></div>
   <div className="tr-totals">{(['plus','minus','pending'] satisfies FindingStatus[]).map(s=><span className={'tr-'+s} key={s}><b aria-hidden="true">{code(s)}</b> {stateText(s,lang)} <strong>{filter(s)}</strong></span>)}</div>
  </div>
  <div className="tr-detail-grid">
    <ScoreGuide rubric={rubric} lang={lang}/>
    <div className="tr-result-list">
      {rubric.criteria.map(c=>{
        const f=findings.find(x=>x.criterion===c.id);
        return <Criterion finding={f} name={b(c.label,lang)} description={b(c.description,lang)} lang={lang} key={c.id}/>;
      })}
      <p className="tr-footnote">{lang==='ko'?'아래 평가는 학습용 진단입니다. +가 두 개라서 2점이라는 뜻이 아니며, 근거가 없다고 감점하지 않습니다.':'These are study diagnostics, not points. The number of pluses does not imply a score; missing evidence is not a deduction.'}</p>
    </div>
  </div>
 </section>;
}
function Criterion({name,description,finding,lang}:{name:string;description:string;finding?:Finding;lang:Lang}){
 const state=finding?.status??'pending';
 return <article className={'tr-criterion tr-border-'+state}>
   <header><h3>{name}</h3><StateBadge state={state} lang={lang}/></header>
   <p className="tr-definition">{description}</p>
   {finding&&<div className="tr-evidence">
     <p>{b(finding.note,lang)}</p>
     {finding.quote&&<blockquote><span>{lang==='ko'?'내 답안 근거':'Your answer'}</span>“{finding.quote}”</blockquote>}
     {finding.accepted&&<div className="tr-improved"><Check size={15}/><span>{lang==='ko'?'정답·교정':'Expected or corrected'}: <b>{finding.accepted}</b></span></div>}
     {finding.next&&<p className="tr-action"><ArrowRight size={15}/>{b(finding.next,lang)}</p>}
   </div>}
 </article>;
}

export function ToeflReviewMatrix({track,attempts,lang,lookup,onPractice}:{track:Track;attempts:AttemptRecord[];lang:Lang;lookup:(id:string)=>Item|undefined;onPractice?:(k:Track,task:string)=>void}){
 const list=TOEFL_RUBRICS.filter(r=>r.track===track);
 const [selected,setSelected]=useState<string>();
 const [mode,setMode]=useState<'exam'|'coach'|'retest'>('exam');
 const rubric=list.find(r=>r.task===selected)??list[0];
 const stats=useMemo(()=>summarizeTask(rubric?.task??'',attempts,lookup,mode),[rubric?.task,attempts,lookup,mode]);
 if(!rubric)return null;
 return <section className="tr-section" aria-label={lang==='ko'?'파트별 평가 기준':'Section rubric'}>
  <div className="tr-heading">
   <div><h2>{SECTIONS[track].label} <span className="tr-soft">{lang==='ko'?'평가 기준':'evaluation'}</span></h2><p>{lang==='ko'?'과제별 기준과 내 답안에서 반복 확인된 강점·보완점을 확인하세요.':'Inspect task-specific criteria and repeated evidence across your attempts.'}</p></div>
   <label className="tr-view-select">{lang==='ko'?'분석 범위':'Mode'}<select value={mode} onChange={e=>setMode(e.target.value as typeof mode)}><option value="exam">{lang==='ko'?'실전 기록':'Exam mode'}</option><option value="coach">{lang==='ko'?'코치 기록':'Coach mode'}</option><option value="retest">{lang==='ko'?'재시험 기록':'Retests'}</option></select></label>
  </div>
  <div className="tr-tabs" role="group" aria-label={lang==='ko'?'과제 선택':'Choose task'}>{list.map(r=><button key={r.task} type="button" aria-pressed={rubric.task===r.task} onClick={()=>setSelected(r.task)}>{r.task}</button>)}</div>
  <div className="tr-detail-grid">
   <ScoreGuide rubric={rubric} lang={lang}/>
   <div className="tr-matrix-card">
    <div className="tr-matrix-head"><span>{lang==='ko'?'평가 요소':'Criterion'}</span><span>{lang==='ko'?'내 답안에서 확인한 결과':'Evidence from your attempts'}</span></div>
    {rubric.criteria.map(c=>{
      const stat=stats.find(v=>v.criterion===c.id);const status=stat?.status??'pending';
      return <div className="tr-matrix-row" key={c.id}>
       <div><h3>{b(c.label,lang)}</h3><p>{b(c.description,lang)}</p></div>
       <div><StateBadge state={status} lang={lang}/>
        {stat?.n?<p className="tr-observation-count">{lang==='ko'?'근거':'Evidence'} {stat.n} · + {stat.positive} · − {stat.negative}</p>:<p className="tr-observation-count">{lang==='ko'?'관련 답안 근거 없음':'No matching evidence'}</p>}
        {stat?.example?.quote&&<span className="tr-example">“{stat.example.quote}”</span>}
        <details className="tr-criterion-help"><summary>{lang==='ko'?'잘한 예·보완 방법':'What to look for'}</summary>
          <p><Plus size={13}/>{b(c.strengthCue,lang)}</p><p><Minus size={13}/>{b(c.weaknessCue,lang)}</p><p><ArrowDownRight size={13}/>{b(c.coachingTip,lang)}</p></details>
       </div>
      </div>;
    })}
    <div className="tr-matrix-footer"><p><CircleHelp size={15}/>{lang==='ko'?'이 요약은 서로 다른 문항의 최초 답안 근거가 3개 이상일 때만 강점·약점을 판단합니다.':'A pattern needs evidence from at least three different first responses.'}</p>
     {onPractice&&<button className="tb-primary" onClick={()=>onPractice(track,rubric.task)}>{lang==='ko'?'이 과제 연습':'Practice this task'}<ArrowRight size={16}/></button>}</div>
   </div>
  </div>
 </section>;
}
