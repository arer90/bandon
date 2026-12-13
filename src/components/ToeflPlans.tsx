import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChartNoAxesColumnIncreasing, Check, Download, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { PASS_PLANS, type AttemptRecord, type PassPlan } from '../data/examBank';
import type { Lang } from '../types/bandon';
import {
  getBandOnPlanGrant, getSavedProSchedule, saveProSchedule, type PlanGrant,
} from '../engines/supabaseSync';
import {
  buildProgressCsv,buildReviewCalendar,FOCUS_AREAS,localIsoDate,localUsageSummary,
  MINUTES_OPTIONS,reviewPhases,shiftIsoDate,validIsoDate,type FocusArea,type ReviewSchedule,
} from '../engines/toeflPlanAccess';
import './toeflPlans.css';

type Props = {lang:Lang;isSignedIn:boolean;onAccount:()=>void;attempts?:AttemptRecord[];compact?:boolean};
type Localized = {ko:string;en:string};
const row=(ko:string,en:string,freeKo:string,freeEn:string,proKo:string,proEn:string)=>
  ({title:{ko,en},free:{ko:freeKo,en:freeEn},pro:{ko:proKo,en:proEn}});
const FEATURES=[
  row('영역별 학습·공개 모의고사','Section practice and public mocks','포함','Included','포함','Included'),
  row('과제별 기준·강점/보완점','Task rubrics and strengths/gaps','포함','Included','포함','Included'),
  row('나만의 템플릿·새 문항 재시험','Personal templates and reassessment','포함','Included','포함','Included'),
  row('JSON 백업·계정 연결 후 동기화','JSON backup and optional account sync','포함','Included','포함','Included'),
  row('복습 캘린더','Review calendar','당일 일정 내려받기','One-day download','7일 일정 내려받기 + 계정 저장','Seven-day download + cloud saving'),
  row('학습 기록 요약 CSV','Progress summary CSV','최근 7일','Last 7 days','최근 90일','Last 90 days'),
] as const;
const SUBJECT:Record<FocusArea,Localized>={
  reading:{ko:'리딩',en:'Reading'},listening:{ko:'리스닝',en:'Listening'},
  writing:{ko:'라이팅',en:'Writing'},speaking:{ko:'스피킹',en:'Speaking'},
};

const PASS_FOCUS:Record<Exclude<PassPlan['id'],'free'>,Localized>={
  '5d':{ko:'시험 직전, 가장 많이 틀리는 유형 3개에 집중',en:'Focus on your three most frequent mistakes before test day'},
  '7d':{ko:'기준 점수에 못 미치는 1~2개 영역 집중 보완',en:'Focus on one or two sections below your target'},
  '2w':{ko:'전 영역 실전 연습 또는 IELTS Writing OSR 집중',en:'Practice across sections or focus on IELTS Writing OSR'},
  '1m':{ko:'한 시험에 집중해 기초 → 약점 보완 → 실전 연습',en:'Build fundamentals, close gaps, and practise for one exam'},
  '3m':{ko:'장기 준비 또는 어학 시험에서 GRE로 이어지는 학습',en:'Prepare over a longer period or go from an English exam to the GRE'},
};

function DurationPassPreview({lang}:{lang:Lang}) {
  const T=(ko:string,en:string)=>lang==='ko'?ko:en;
  return <section className="bdp-comparison bdp-pass-section" aria-label={T('기간별 집중 패스','Intensive passes by duration')}>
    <div className="bdp-pass-header">
      <div>
        <div className="bdp-overline">BANDON / INTENSIVE PASSES</div>
        <h2>{T('기간별 집중 패스','Intensive passes by duration')}</h2>
      </div>
      <span className="bdp-pill">{T('요금안 · 구매 불가','Proposed · not for sale')}</span>
    </div>
    <p>{T('기존 가격안을 기준으로 비교할 수 있어요. 패스별 기능과 이용 기간은 아직 적용되지 않으며, 결제와 자동 갱신도 지원하지 않습니다.',
      'Compare the proposed prices. Pass-specific features, access periods, checkout, and auto-renewal are not active.')}</p>
    <ul className="bdp-pass-list">
      {PASS_PLANS.flatMap(pass=>pass.id==='free'?[]:[<li key={pass.id} className="bdp-pass-option">
        <div>
          <h3>{pass.title[lang]}</h3>
          <p>{PASS_FOCUS[pass.id][lang]}</p>
        </div>
        <span className="bdp-pass-price" aria-label={T('가격안 ','Proposed price ')+pass.priceKrw}>{pass.priceKrw}</span>
      </li>])}
    </ul>
    <p className="bdp-muted">{T('위의 Free/Pro 기능표는 지금 쓸 수 있는 기능을 비교합니다. 아래 가격안과는 별개예요.',
      'The Free/Pro table above shows available features. It is separate from the proposed pass prices.')}</p>
  </section>;
}

function download(filename:string, contents:string, type:string) {
  const link = document.createElement('a');
  const url = URL.createObjectURL(new Blob([contents],{type}));
  link.href=url;link.download=filename;
  document.body.appendChild(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),0);
}

export function ToeflPlans({lang,isSignedIn,onAccount,attempts=[],compact=false}:Props) {
  const T=(ko:string,en:string)=>lang==='ko'?ko:en;
  const [grant,setGrant]=useState<PlanGrant|null>(null);
  const [preview,setPreview]=useState(false);
  const [schedule,setSchedule]=useState<ReviewSchedule>(()=>({focus:'writing',minutes:20,startDate:localIsoDate(),days:1}));
  const [savedSchedule,setSavedSchedule]=useState<ReviewSchedule|null>(null);
  const [saveState,setSaveState]=useState<'idle'|'saving'|'saved'|'failed'|'denied'>('idle');
  const paid=isSignedIn&&grant?.state==='pro'&&Date.parse(grant.validUntil)>Date.now();
  const exportSpan=paid?90:7;
  const summary=useMemo(()=>localUsageSummary(attempts,exportSpan),[attempts,exportSpan]);

  useEffect(()=>{
    let active=true;
    setGrant(null);
    setSavedSchedule(null);
    setSaveState('idle');
    if(!isSignedIn){setGrant({state:'signed-out'});return;}
    void getBandOnPlanGrant().then(async result=>{
      if(!active)return;
      setGrant(result);
      if(result.state!=='pro')return;
      const stored=await getSavedProSchedule();
      if(active)setSavedSchedule(stored);
    }).catch(()=>{if(active)setGrant({state:'unavailable'});});
    return()=>{active=false;};
  },[isSignedIn]);

  const status=paid?T('Pro · 계정 권한 확인됨','Pro · Account access verified'):
    !isSignedIn?T('Free · 게스트','Free · Guest'):
    grant===null?T('계정 플랜 확인 중','Checking account plan'):
    grant.state==='free'?T('Free · 로그인됨','Free · Signed in'):
    T('플랜 확인 불가 · Free 기능 사용 가능','Plan unavailable · Free tools available');
  const showDays=paid||preview?7:1;
  const startOk=validIsoDate(schedule.startDate);
  const dates=startOk?reviewPhases(schedule.focus,lang).slice(0,showDays).map((task,index)=>({date:shiftIsoDate(schedule.startDate,index),task})):[];
  const changeSchedule=(change:Partial<ReviewSchedule>)=>{
    setSaveState('idle');setSchedule(current=>({...current,...change}));
  };

  const saveSchedule=async()=>{
    if(!paid||!startOk||saveState==='saving')return;
    setSaveState('saving');
    try {
      const next:ReviewSchedule={...schedule,days:7};
      const result=await saveProSchedule(next);
      if(result==='saved'){setSavedSchedule(next);setSaveState('saved');}
      else {
        setSaveState(result==='not-entitled'?'denied':'failed');
        if(result==='not-entitled')setGrant(await getBandOnPlanGrant());
      }
    } catch { setSaveState('failed'); }
  };

  return <div className={'bdp'+(compact?' bdp-compact':'')}>
    {!compact&&<div className="bdp-intro">
      <div>
        <div className="bdp-overline">BANDON / TOEFL 2026</div>
        <h1>{T('무료 · Pro 요금제','Free and Pro')}</h1>
        <p>{T('시험·진단은 무료로. 더 긴 복습 일정과 기록은 Pro에서 관리해요.','Take tests and get diagnostics for free. Use Pro for longer schedules and records.')}</p>
      </div>
      <span className="bdp-pill" role="status"><ShieldCheck size={14}/>{status}</span>
    </div>}
    <div className="bdp-cards">
      <section className="bdp-card">
        <div className="bdp-card-tag">FREE{grant?.state==='free'||!isSignedIn?' · '+T('사용 중','CURRENT'):''}</div>
        <h2>{T('시험과 기본 코칭','Tests and core feedback')}</h2>
        <p>{T('채점 기준, 정답 근거, 강점과 보완점을 누구나 확인할 수 있어요. 결제나 로그인 없이도 시작하세요.','Anyone can see rubrics, evidence, strengths, and gaps. No payment or sign-in is required to start.')}</p>
        {!compact&&<button type="button" className="bdp-button" onClick={onAccount}>
          {isSignedIn?T('내 계정','My account'):T('로그인 · 계정 연동','Sign in or link account')}
        </button>}
      </section>
      <section className="bdp-card bdp-pro">
        <div className="bdp-card-tag"><Sparkles size={15}/> PRO{paid?' · '+T('사용 중','CURRENT'):''}</div>
        <h2>{T('반복 학습 관리','Plan repeat practice')}</h2>
        <p>{T('한 주 복습을 묶고 90일 기록을 내보내세요. Pro 기능은 권한이 있는 계정에서 사용할 수 있어요.','Plan a week of review and export 90 days of activity. Pro tools require an account with verified access.')}</p>
        {paid?<div className="bdp-card-note">{T('권한 만료','Access expires')}: {new Date(grant.validUntil).toLocaleDateString(lang==='ko'?'ko-KR':'en-US')}</div>
          :!compact&&<button type="button" className="bdp-button" aria-expanded={preview} onClick={()=>setPreview(v=>!v)}>
            {preview?T('Pro 미리보기 닫기','Close Pro preview'):T('7일 일정 미리보기','Preview the 7-day plan')}
          </button>}
      </section>
    </div>
    <section className="bdp-comparison">
      <h2>{T('기능별 차이','Compare features')}</h2>
      <table>
        <thead><tr><th scope="col">{T('기능','Feature')}</th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
        <tbody>{FEATURES.map((feature,index)=><tr key={feature.title.en} className={index>=4?'bdp-difference':undefined}>
          <th scope="row">{feature.title[lang]}</th><td>{index<4&&<Check size={13} aria-hidden="true"/>}{feature.free[lang]}</td>
          <td>{index<4&&<Check size={13} aria-hidden="true"/>}{feature.pro[lang]}</td>
        </tr>)}</tbody>
      </table>
      <p className="bdp-muted">{T('심층 AI는 이 요금제와 별개로, AI가 연결된 배포에서만 작동해요. 로컬 미리보기는 계정 권한을 바꾸지 않습니다.','Deep AI is independent of the plan here and requires a connected model. A local preview never changes your account access.')}</p>
    </section>
    <DurationPassPreview lang={lang}/>
    {!compact&&<div className="bdp-utilities">
      <section className="bdp-card bdp-tool">
        <h2><CalendarDays size={18}/>{T('맞춤 복습 일정','Review calendar')}</h2>
        {!paid&&preview&&<p className="bdp-note"><LockKeyhole size={15}/>{T('Pro 미리보기 · 내려받기는 1일만 가능하며 계정에는 저장되지 않아요.','Preview only: Free downloads one day; the schedule is not saved to your account.')}</p>}
        <div className="bdp-fields">
          <label>{T('집중 영역','Focus section')}
            <select value={schedule.focus} onChange={e=>changeSchedule({focus:e.target.value as FocusArea})}>
              {FOCUS_AREAS.map(area=><option key={area} value={area}>{SUBJECT[area][lang]}</option>)}
            </select>
          </label>
          <label>{T('하루 학습 시간','Minutes each day')}
            <select value={schedule.minutes} onChange={e=>changeSchedule({minutes:Number(e.target.value) as ReviewSchedule['minutes']})}>
              {MINUTES_OPTIONS.map(minutes=><option key={minutes} value={minutes}>{minutes}{T('분',' min')}</option>)}
            </select>
          </label>
          <label>{T('시작 날짜','Start date')}
            <input type="date" value={schedule.startDate} onChange={e=>changeSchedule({startDate:e.target.value})}/>
          </label>
        </div>
        {startOk?<ol className="bdp-calendar">{dates.map(({date,task},i)=>
          <li key={date}><span>{T(i+1+'일차','Day '+(i+1))}<time dateTime={date}>{date}</time></span><strong>{task}</strong></li>)}</ol>:
          <p className="bdp-muted" role="status">{T('올바른 날짜를 선택해 주세요.','Choose a valid date.')}</p>}
        <div className="bdp-actions">
          <button type="button" className="bdp-button" disabled={!startOk} onClick={()=>{
            const days=paid?7:1;
            download('BandOn-review-'+schedule.startDate+'.ics',buildReviewCalendar({...schedule,days},lang,days),'text/calendar;charset=utf-8');
          }}><Download size={15}/>{paid?T('7일 캘린더','7-day calendar'):T('1일 일정 .ics','One-day .ics')}</button>
          {paid&&<button type="button" className="bdp-button" disabled={!startOk||saveState==='saving'} onClick={()=>void saveSchedule()}>
            {saveState==='saving'?T('저장 중…','Saving…'):T('계정에 저장','Save to account')}
          </button>}
          {paid&&savedSchedule&&<button type="button" className="bdp-button secondary" onClick={()=>changeSchedule(savedSchedule)}>{T('저장 일정 불러오기','Load saved plan')}</button>}
        </div>
        {saveState==='saved'&&<p className="bdp-muted" role="status">{T('계정에 7일 일정을 저장했어요.','Saved the 7-day plan to your account.')}</p>}
        {saveState==='denied'&&<p className="bdp-muted" role="alert">{T('계정의 활성 Pro 권한이 필요해요.','An active Pro grant is required.')}</p>}
        {saveState==='failed'&&<p className="bdp-muted" role="alert">{T('계정에 저장하지 못했어요. 편집 중인 내용은 그대로입니다.','Could not save to your account. Your draft is unchanged.')}</p>}
      </section>
      <section className="bdp-card bdp-tool">
        <h2><ChartNoAxesColumnIncreasing size={18}/>{T('학습 기록 요약','Progress summary')}</h2>
        <p>{T('최근 '+exportSpan+'일 · 이 브라우저에 있는 기록','Last '+exportSpan+' days · records available in this browser')}</p>
        <p>{summary.length
          ?T('답안 '+summary.reduce((n,x)=>n+x.submissions,0)+'개를 날짜와 영역별로 내보낼 수 있어요. 원본 답안·녹음은 포함하지 않아요.',
              'Export activity by date and section. Original answers and recordings are not included.')
          :T('이 기간에 제출한 TOEFL 답안이 없어요. 연습한 뒤 다시 확인해 보세요.','No TOEFL submissions in this window. Practise and check back here.')}</p>
        <button className="bdp-button" type="button" disabled={summary.length===0} onClick={()=>download('BandOn-progress-'+exportSpan+'days.csv',buildProgressCsv(summary),'text/csv;charset=utf-8')}>
          <Download size={15}/>{T('요약 CSV 내려받기','Download CSV summary')}
        </button>
      </section>
    </div>}
  </div>;
}
