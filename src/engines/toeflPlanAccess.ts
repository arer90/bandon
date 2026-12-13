import type { AttemptRecord } from '../data/examBank';

export type FocusArea = 'reading' | 'listening' | 'writing' | 'speaking';
export type ReviewSchedule = {
  focus: FocusArea;
  minutes: 10 | 20 | 30;
  startDate: string;
  days: 1 | 7;
};
export type PlanProgress = { date:string; section:FocusArea; submissions:number; scored:number; correct:number };

export const FOCUS_AREAS: FocusArea[] = ['reading','listening','writing','speaking'];
export const MINUTES_OPTIONS = [10,20,30] as const;

export function localIsoDate(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-');
}

export function validIsoDate(value: unknown): value is string {
  if(typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value+'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10)===value;
}

export function shiftIsoDate(date: string, delta: number): string {
  if (!validIsoDate(date)) throw new Error('Invalid calendar date');
  const day = new Date(date+'T00:00:00Z');
  day.setUTCDate(day.getUTCDate()+delta);
  return day.toISOString().slice(0,10);
}

export function localUsageSummary(attempts: AttemptRecord[], days: 7 | 90, today = localIsoDate()): PlanProgress[] {
  const from = shiftIsoDate(today,1-days);
  const groups = new Map<string, PlanProgress>();
  for (const attempt of attempts) {
    if (attempt.exam!=='toefl2026' || !(FOCUS_AREAS as string[]).includes(attempt.section)) continue;
    if (/^[0-9]{4}-/.test(attempt.timestamp)===false) continue;
    const instant = new Date(attempt.timestamp);
    if (!Number.isFinite(instant.getTime())) continue;
    const date = localIsoDate(instant);
    if (date < from || date > today || ['skipped','media-error'].includes(attempt.toefl?.result??'')) continue;
    const section = attempt.section as FocusArea;
    const key = date+'|'+section;
    const result = groups.get(key)??{date, section, submissions:0,scored:0,correct:0};
    result.submissions++;
    if (attempt.toefl?.result==='scored') {
      result.scored++;
      if (attempt.correct) result.correct++;
    }
    groups.set(key,result);
  }
  return [...groups.values()].sort((a,b)=>b.date.localeCompare(a.date)||FOCUS_AREAS.indexOf(a.section)-FOCUS_AREAS.indexOf(b.section));
}

export function reviewPhases(focus:FocusArea, lang: 'ko'|'en') {
  const content: Record<FocusArea,{ko:string;en:string}[]> = {
    reading:[
      {ko:'지문 근거 문장 찾기',en:'Find the sentence that supports your answer'},
      {ko:'빈칸 어형과 철자 교정',en:'Correct word form and spelling'},
      {ko:'새 일상 지문에서 목적 추론',en:'Infer purpose in a new daily-life text'},
      {ko:'학술 지문에서 중심 주장 표시',en:'Mark the main claim in an academic text'},
      {ko:'오답 두 개의 함정 비교',en:'Compare the traps in two wrong answers'},
      {ko:'시간 제한을 두고 새 지문 풀기',en:'Complete an unseen passage under time'},
      {ko:'첫날 오답 유형을 새 지문으로 재시험',en:'Retest your day-one mistake type on new material'},
    ],
    listening:[
      {ko:'응답 유형에서 화자의 의도 찾기',en:'Identify the speaker’s intent'},
      {ko:'대화에서 문제와 해결책 메모',en:'Note a problem and solution in dialogue'},
      {ko:'공지의 시간·장소·행동 구분',en:'Separate time, location, and action in an announcement'},
      {ko:'강의 질문의 근거 구간 다시 듣기',en:'Replay the evidence behind a lecture question'},
      {ko:'발화를 뜻 단위로 나눠 복습',en:'Review in meaningful chunks'},
      {ko:'오디오 한 번만 듣고 새 문항 풀기',en:'Answer new items after one listen'},
      {ko:'처음 틀린 유형을 새 오디오로 재시험',en:'Retest your first weak skill on unseen audio'},
    ],
    writing:[
      {ko:'이메일에서 목적과 수신자 관계 확인',en:'Identify purpose and reader in an email'},
      {ko:'문장 배열과 자주 틀리는 문법 연습',en:'Practise word order and recurring grammar issues'},
      {ko:'요청·시간·대안을 구체화',en:'Make a request, a time, and an alternative explicit'},
      {ko:'학술 토론의 주장에 구체 사례 추가',en:'Add a specific example to a discussion claim'},
      {ko:'잘 쓴 문장과 교정 문장을 템플릿에 저장',en:'Save a strong line and a corrected line to templates'},
      {ko:'제한 시간 안에 새 답안 완성',en:'Complete an unseen response under time'},
      {ko:'저장한 답안을 보지 않고 새 문제로 재시험',en:'Retest without opening your templates'},
    ],
    speaking:[
      {ko:'반복 문장에서 빠진 작은 단어 확인',en:'Check omitted function words when repeating'},
      {ko:'발화 녹음에서 쉼과 문장 경계 확인',en:'Check pause placement and sentence boundaries'},
      {ko:'인터뷰 질문에 첫 문장으로 직접 답하기',en:'Answer the interview question in your first sentence'},
      {ko:'기존 답변에 구체적인 경험 하나 보태기',en:'Add a concrete example to a past response'},
      {ko:'고친 표현을 다른 주제로 바꿔 말하기',en:'Reuse a corrected phrase on a different topic'},
      {ko:'45초 안에 처음 보는 인터뷰 답하기',en:'Answer a new interview prompt in 45 seconds'},
      {ko:'템플릿 없이 발화하고 기록과 비교',en:'Speak unaided and compare performance'},
    ],
  };
  return content[focus].map(row=>row[lang]);
}

const calendarText=(value:string)=>value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/([,;])/g,'\\$1');

function foldCalendarLine(value:string):string {
  const encoder=new TextEncoder();
  let line='',out='',octets=0;
  for(const char of value) {
    const bytes=encoder.encode(char).byteLength;
    if (octets+bytes>75) {out+=line+'\r\n';line=' ';octets=1;}
    line+=char;
    octets+=bytes;
  }
  return out+line;
}

export function buildReviewCalendar(schedule: ReviewSchedule, lang:'ko'|'en', limit:1|7, now = new Date()): string {
  if (!FOCUS_AREAS.includes(schedule.focus) || !MINUTES_OPTIONS.includes(schedule.minutes) || !validIsoDate(schedule.startDate)) throw new Error('Invalid review plan');
  const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,'');
  const phases=reviewPhases(schedule.focus,lang).slice(0,Math.min(limit,schedule.days));
  const rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//BandOn//TOEFL review plan//EN','CALSCALE:GREGORIAN'];
  phases.forEach((phase,index)=>{
    const date=shiftIsoDate(schedule.startDate,index).replace(/-/g,'');
    const next=shiftIsoDate(schedule.startDate,index+1).replace(/-/g,'');
    rows.push('BEGIN:VEVENT',
      'UID:'+schedule.focus+'-'+date+'-'+schedule.minutes+'@bandon',
      'DTSTAMP:'+stamp,
      'DTSTART;VALUE=DATE:'+date,
      'DTEND;VALUE=DATE:'+next,
      'SUMMARY:'+calendarText('BandOn · '+phase),
      'DESCRIPTION:'+calendarText(schedule.minutes+(lang==='ko'?'분 연습':' minute practice')),
      'END:VEVENT');
  });
  return [...rows,'END:VCALENDAR',''].map(foldCalendarLine).join('\r\n');
}

export function buildProgressCsv(rows:PlanProgress[]): string {
  return '\uFEFFdate,section,submissions,scored,correct\r\n'+rows
    .map(row=>[row.date,row.section,row.submissions,row.scored,row.correct].join(',')).join('\r\n');
}
