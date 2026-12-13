import React, { useId, useState } from 'react';
import { ArrowRight, BookOpenCheck, CircleHelp, ExternalLink, Minus, Plus } from 'lucide-react';
import { OTHER_EXAM_CRITERIA, otherExamEvidence, type OtherExam, type OtherExamEvidence } from '../data/otherExamCriteria';
import type { AttemptRecord, ExamSection } from '../data/examBank';
import type { Lang } from '../types/bandon';

type Props = {
  exam: OtherExam;
  lang: Lang;
  attempts?: readonly AttemptRecord[];
  onPracticeSection?: (section: ExamSection) => void;
};

const positiveStyle = 'text-emerald-800 bg-emerald-50 border-emerald-200';
const improvementStyle = 'text-amber-900 bg-amber-50 border-amber-200';

function Status({positive,lang,title}:{positive:boolean;lang:Lang;title?:string}){
  const Icon=positive?Plus:Minus;
  const label=title??(lang==='ko'?(positive?'잘한 점':'보완할 점'):(positive?'Strength':'Improve'));
  return <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold ${positive?positiveStyle:improvementStyle}`}>
    <Icon size={14} aria-hidden="true"/>{label}
  </span>;
}

function EvidenceRow({record,lang}:{record:OtherExamEvidence;lang:Lang}){
  const {question,attempt,correct}=record;
  const T=(ko:string,en:string)=>lang==='ko'?ko:en;
  const choice=question.choices?.find(x=>x.key.trim().toUpperCase()===attempt.userAnswer.trim().toUpperCase());
  const key=question.choices?.find(x=>x.key.trim().toUpperCase()===question.correctAnswer.trim().toUpperCase());
  return <li className="space-y-2 border-b border-slate-100 py-3 last:border-b-0">
    <p className="text-sm font-semibold leading-snug text-slate-900">{question.patternLabel[lang]}</p>
    <details className="group rounded-lg bg-slate-50 px-3 py-2 text-sm">
      <summary className="cursor-pointer text-slate-800 underline decoration-slate-300 underline-offset-4">{T('내 답과 문항 근거','See my answer and the item evidence')}</summary>
      <p className="mt-2 text-slate-900">{question.question}</p>
      <p className="mt-2 leading-relaxed text-slate-800"><strong>{T('내 답','My answer')}: </strong>{(choice?.text??attempt.userAnswer).slice(0,240)}</p>
      <p className="leading-relaxed text-slate-800"><strong>{T('BandOn 정답 키','BandOn answer key')}: </strong>{key?.text??question.correctAnswer}</p>
      <blockquote className="mt-2 border-l-2 border-slate-300 pl-3 leading-relaxed text-slate-700">{question.evidenceSpan}</blockquote>
      <p className="mt-2 leading-relaxed text-slate-700">{correct?question.explanation[lang]:question.ruleSummary[lang]}</p>
    </details>
  </li>;
}

/** Official references are distinct from BandOn's own evidence. Never derives an IELTS/GRE score. */
export function ExamCriteriaGuide({exam,lang,attempts=[],onPracticeSection}:Props){
  const [selection,setSelection]=useState<Partial<Record<OtherExam,string>>>({});
  const titleId=useId();
  const parts=OTHER_EXAM_CRITERIA[exam];
  const selected=parts.find(x=>x.id===selection[exam])??parts[0];
  const evidence=otherExamEvidence(exam,selected.section,attempts);
  const T=(ko:string,en:string)=>lang==='ko'?ko:en;
  const name=exam==='ielts'?'IELTS Academic':'GRE General Test';
  return <section aria-labelledby={titleId} className="my-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm sm:p-6">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div className="space-y-1">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600"><BookOpenCheck size={16} aria-hidden="true"/>{name}</p>
        <h2 id={titleId} className="text-2xl font-bold tracking-tight text-slate-950">{T('시험별 채점 기준과 내 답안 근거','Assessment criteria and your evidence')}</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-600">{T('공식 채점은 어떻게 하는지, BandOn이 무엇을 실제로 확인할 수 있는지 나누어 보여 줍니다.','Official scoring and the things BandOn can actually check are shown separately.')}</p>
      </div>
      {onPracticeSection&&<button type="button" onClick={()=>onPracticeSection(selected.section)} className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-semibold text-white hover:bg-slate-800">
        {T('이 파트 연습','Practice this section')}<ArrowRight size={16} aria-hidden="true"/>
      </button>}
    </header>
    <nav aria-label={T('평가 파트 선택','Choose an assessment section')} className="flex flex-wrap gap-2">
      {parts.map(p=><button key={p.id} type="button" onClick={()=>setSelection(s=>({...s,[exam]:p.id}))} aria-pressed={p.id===selected.id}
        className={`rounded-full border px-3 py-2 text-sm font-semibold ${p.id===selected.id?'border-slate-900 bg-slate-900 text-white':'border-slate-200 bg-white text-slate-700 hover:border-slate-400'}`}>
        {p.label[lang]}
      </button>)}
    </nav>
    <article className="rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="font-bold text-slate-950">{T('공식 채점 방식','How the official test is scored')}</h3>
        <span className="text-xs font-semibold text-slate-600">{selected.measure[lang]}</span>
      </div>
      <p className="text-sm leading-relaxed text-slate-700">{selected.scoring[lang]}</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {selected.source.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-semibold text-sky-900 underline decoration-sky-300 underline-offset-4">
          {source.label}<ExternalLink size={12} aria-hidden="true"/>
        </a>)}
      </div>
    </article>
    {selected.kind==='keyed'?(
      <section className="space-y-3" aria-label={T('비교 가능한 내 풀이','Comparable practice results')}>
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-slate-950">{T('내 풀이 근거','My answer evidence')}</h3>
          <span className="text-xs font-medium text-slate-600">
            {evidence.attempted>0
              ? T(`비교 가능한 ${evidence.attempted}문항 중 ${evidence.correct}개 정답`,`${evidence.correct} of ${evidence.attempted} comparable items correct`)
              : T('비교 가능한 풀이 없음','No comparable results')}
          </span>
        </header>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-100 bg-white px-4 pb-2 pt-4">
            <Status positive lang={lang} title={T('맞힌 문항','Correct answers')}/>
            {evidence.positives.length>0
              ? <ul>{evidence.positives.map(result=><EvidenceRow key={result.question.id} record={result} lang={lang}/>)}</ul>
              : <p className="py-3 text-sm leading-relaxed text-slate-600">{T('이 파트에서 확인된 정답이 아직 없어요.','There are no verified correct answers for this section yet.')}</p>}
          </div>
          <div className="rounded-xl border border-amber-100 bg-white px-4 pb-2 pt-4">
            <Status positive={false} lang={lang} title={T('다시 볼 문항','Answers to revisit')}/>
            {evidence.improvements.length>0
              ? <ul>{evidence.improvements.map(result=><EvidenceRow key={result.question.id} record={result} lang={lang}/>)}</ul>
              : <p className="py-3 text-sm leading-relaxed text-slate-600">
                {evidence.attempted
                  ? T('확인된 응답에서 오답은 없었어요. 다른 문제에서도 유지되는지 확인해 보세요.','No incorrect answers in this sample. Check whether that holds on new questions.')
                  : T('아직 답안이 없어 약점을 판단할 수 없어요.','There are no answers from which to infer a weakness yet.')}
              </p>}
          </div>
        </div>
        <p className="text-xs leading-relaxed text-slate-600">{T(
          '정답 키가 확인되는 자체 문항의 최근 제출 답안만 문항당 한 번 집계합니다. 무응답·정답 키가 불명확한 기록은 제외하며, 아래 결과는 공식 밴드나 환산 점수가 아닙니다.',
          'The latest submitted answer to each BandOn item with a comparable key is counted once. Blank and unverified records are excluded. This is neither an official band nor a scaled score.',
        )}</p>
      </section>
    ):(
      <div className="flex gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-relaxed text-slate-800">
        <CircleHelp size={17} className="mt-0.5 shrink-0" aria-hidden="true"/>
        {selected.section==='speaking'
          ? T('개인 평가 보류. 기존 말하기 기록이나 전사 텍스트만으로는 발음과 유창성을 검증할 수 없어요. 다음 항목의 +/−는 내 결과가 아닌 자가 점검 기준입니다.','Personal rating withheld. Existing records and transcripts cannot substantiate pronunciation or fluency. The +/− below are self-review criteria, not personal results.')
          : T('개인 평가 보류. 답안 길이 또는 제출 여부만으로 기준별 강점과 약점을 판단하지 않아요. 아래는 실제 채점 기준을 바탕으로 만든 자가 점검 안내입니다.','Personal rating withheld. Length or completion alone does not establish criterion-level strengths or weaknesses. Below is guidance for reviewing an actual response.')}
      </div>
    )}
    <div className="space-y-2">
      <h3 className="font-semibold text-slate-950">{selected.kind==='keyed'
        ? T('무엇을 묻는지 · 자가 점검','What the questions measure · self-check')
        : T('채점 기준 · 자가 점검','Scoring criteria · self-check')}</h3>
      <p className="text-sm text-slate-600">{T('아래의 +와 −는 점검 예시이며, 위의 제출 답안 결과와 구분됩니다.','The + and − below are review prompts, separate from your results above.')}</p>
      <dl className="grid gap-3 sm:grid-cols-2">
        {selected.criteria.map(c=><div key={c.label.en} className="rounded-xl border border-slate-200 p-4">
          <dt className="font-semibold text-slate-950">{c.label[lang]}</dt>
          <dd className="mt-1 text-sm leading-relaxed text-slate-700">
            <p>{c.detail[lang]}</p>
            <p className="mt-3 flex items-start gap-2"><span className="mt-0.5 rounded bg-emerald-50 p-0.5 text-emerald-800"><Plus size={14} aria-label={T('잘한 점 예시','Example strength')}/></span>{c.positive[lang]}</p>
            <p className="mt-2 flex items-start gap-2"><span className="mt-0.5 rounded bg-amber-50 p-0.5 text-amber-900"><Minus size={14} aria-label={T('보완 방법','How to improve')}/></span>{c.improvement[lang]}</p>
          </dd>
        </div>)}
      </dl>
    </div>
  </section>;
}
