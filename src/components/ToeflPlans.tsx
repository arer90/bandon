import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChartNoAxesColumnIncreasing, Check, Download, LockKeyhole, ShieldCheck, Sparkles } from 'lucide-react';
import { type AttemptRecord } from '../data/examBank';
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

function CoachingPilot({lang}:{lang:Lang}) {
  const T=(ko:string,en:string)=>lang==='ko'?ko:en;
  return <section className="bdp-comparison bdp-pass-section" aria-label={T('14일 코칭 제안','14-day coaching proposal')}>
    <div className="bdp-pass-header">
      <h2>{T('14일 Writing · Speaking 집중 코칭','14-day Writing & Speaking coaching')}</h2>
      <span className="bdp-pill">{T('요금안 · 구매 불가','Proposed · not for sale')}</span>
    </div>
    <div className="bdp-pass-option">
      <div><h3>{T('제안 구성 · 심층 첨삭 10회 + 중간·최종 점검 2회','Proposed · 10 deep reviews + 2 progress checks')}</h3>
        <p>{T('답안에 맞춰 템플릿을 고치고, 새로운 문제에서 반복 오류가 줄었는지 점검한 뒤 시험 직전 연습 목록을 제공합니다.',
        'Refine your templates, check recurring errors on fresh prompts and get a final practice list.')}</p></div>
      <span className="bdp-pass-price">₩29,000</span>
    </div>
    <p className="bdp-muted">{T('1회 결제 기준 하루 약 2,071원 · 자동 갱신 없음. 기획 중인 상품으로 현재 Pro 권한에 포함되지 않습니다.',
      'About ₩2,071 per day, one payment without renewal. This proposal is separate from current Pro access.')}</p>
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
        <div className="bdp-overline">BANDON / TOEFL</div>
        <h1>{T('무료 · Pro 요금제','Free and Pro')}</h1>
        <p>{T('시험·진단은 무료로. 더 긴 복습 일정과 기록은 Pro에서 관리해요.','Take tests and get diagnostics for free. Use Pro for longer schedules and records.')}</p>
      </div>
      <span className="bdp-pill" role="status"><ShieldCheck size={14}/>{status}</span>
    </div>}
    <div className="bdp-cards">
      <section className="bdp-card">
        <div className="bdp-card-tag">FREE{grant?.state==='free'||!isSignedIn?' · '+T('사용 중','CURRENT'):''}</div>
        <h2>{T('₩0 · 문제 풀이부터 재시험까지','₩0 · Practice through retest')}</h2>
        <p>{T('로그인 없이 모의 A/B, 맞춤 템플릿, 무힌트 재시험을 이용하세요. 기록은 최근 7일까지 내보낼 수 있어요.','Two mocks, custom templates, hint-free retests and 7-day exports. No sign-in required.')}</p>
        {!compact&&<button type="button" className="bdp-button" onClick={onAccount}>
          {isSignedIn?T('내 계정','My account'):T('로그인 · 계정 연동','Sign in or link account')}
        </button>}
      </section>
      <section className="bdp-card bdp-pro">
        <div className="bdp-card-tag"><Sparkles size={15}/> PRO{paid?' · '+T('사용 중','CURRENT'):''}</div>
        <h2>{T('7일 일정과 90일 기록 · 테스트 전용','7-day planner & 90-day records · Test access')}</h2>
        <p>{T('한 주 복습을 묶고 90일 기록을 내보내세요. Pro 기능은 권한이 있는 계정에서 사용할 수 있어요.','Plan a week of review and export 90 days of activity. Pro tools require an account with verified access.')}</p>
        {paid?<div className="bdp-card-note">{T('권한 만료','Access expires')}: {new Date(grant.validUntil).toLocaleDateString(lang==='ko'?'ko-KR':'en-US')}</div>
          :!compact&&<button type="button" className="bdp-button" aria-expanded={preview} onClick={()=>setPreview(v=>!v)}>
            {preview?T('Pro 미리보기 닫기','Close Pro preview'):T('7일 일정 미리보기','Preview the 7-day plan')}
          </button>}
      </section>
    </div>
    <CoachingPilot lang={lang}/>
    <section className="bdp-comparison">
      <h2>{T('현재 이용 가능한 기능','Available today')}</h2>
      <table>
        <thead><tr><th scope="col">{T('기능','Feature')}</th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
        <tbody>{FEATURES.map((feature,index)=><tr key={feature.title.en} className={index>=4?'bdp-difference':undefined}>
          <th scope="row">{feature.title[lang]}</th><td>{index<4&&<Check size={13} aria-hidden="true"/>}{feature.free[lang]}</td>
          <td>{index<4&&<Check size={13} aria-hidden="true"/>}{feature.pro[lang]}</td>
        </tr>)}</tbody>
      </table>
      <p className="bdp-muted">{T('심층 AI는 이 요금제와 별개로, AI가 연결된 배포에서만 작동해요. 로컬 미리보기는 계정 권한을 바꾸지 않습니다.','Deep AI is independent of the plan here and requires a connected model. A local preview never changes your account access.')}</p>
    </section>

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
