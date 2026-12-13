import assert from 'node:assert/strict';
import { buildReviewCalendar, buildProgressCsv, localUsageSummary, shiftIsoDate, validIsoDate } from '../src/engines/toeflPlanAccess';
import { mergeBandOnStudyState } from '../src/engines/studyStateMerge';
import { DEFAULT_POLICY, INITIAL_HERMES_MEMORY } from '../src/data/bandonData';
import type { AttemptRecord } from '../src/data/examBank';
import type { BandOnCloudPayload } from '../src/engines/supabaseSync';

assert.equal(validIsoDate('2026-02-29'),false);
assert.equal(validIsoDate('2028-02-29'),true);
assert.equal(shiftIsoDate('2026-12-29',7),'2027-01-05');
const plan={focus:'writing' as const,minutes:20 as const,days:7 as const,startDate:'2026-12-29'};
const one = buildReviewCalendar(plan,'ko',1);
const seven = buildReviewCalendar(plan,'ko',7);
assert.equal(one.match(/BEGIN:VEVENT/g)?.length,1);
assert.equal(seven.match(/BEGIN:VEVENT/g)?.length,7);
assert.equal(seven.includes('DTEND;VALUE=DATE:20270105'),true);
assert.ok(seven.split('\r\n').every(line=>new TextEncoder().encode(line).byteLength<=75));
assert.throws(()=>buildReviewCalendar({...plan,startDate:'bad'},'ko',7));
console.log('PASS date rollover, UTF-8 line folding, actual one/7-day calendar outputs');

const sample=(id:string,date:string, overrides:Partial<AttemptRecord>={}):AttemptRecord=>({
  id,exam:'toefl2026',section:'writing',source:'practice',itemId:'writing-1',timestamp:date+'T12:00:00',
  patternTag:'writing',patternLabel:{ko:'쓰기',en:'Writing'},correct:true,elapsedSec:30,paceLimitSec:60,userAnswer:'Do not include me',correctAnswer:'',
  toefl:{mode:'coach',result:'scored'},
  ...overrides,
});
const raw=[sample('first','2026-12-23'),sample('older','2026-12-15'),
  sample('other-exam','2026-12-20',{exam:'gre'}),
  sample('future','2026-12-25'),sample('broken-audio','2026-12-24',{toefl:{mode:'exam',result:'media-error'}})];
const recent=localUsageSummary(raw,7,'2026-12-24');
assert.equal(recent.length,1);
assert.equal(recent[0].date,'2026-12-23');
const extended=localUsageSummary(raw,90,'2026-12-24');
assert.equal(extended.length,2);
const csv=buildProgressCsv(extended);
assert.match(csv,/date,section,submissions,scored,correct/);
assert.equal(csv.includes('Do not include me'),false);
console.log('PASS Free 7-day/Pro 90-day aggregate spans, no raw answers in CSV');

const memory={...INITIAL_HERMES_MEMORY};
const empty:BandOnCloudPayload={exam:'toefl2026',policy:DEFAULT_POLICY,focusSections:[],attempts:[],personalTemplates:[],spokenLogs:[],memory};
const item=memory.fsrsDeck[0];
assert.ok(item);
const local={...empty,attempts:[sample('shared','2026-12-18'),sample('local','2026-12-14')],memory:{...memory,fsrsDeck:[{...item,reps:1}]}};
const remote={...empty,attempts:[sample('shared','2026-12-21'),sample('cloud','2026-12-13')],memory:{...memory,fsrsDeck:[{...item,reps:3,word:item.word.toUpperCase()}]}};
const merged=mergeBandOnStudyState(remote,local);
assert.deepEqual(merged.attempts.map(a=>a.id),['shared','local','cloud']);
assert.equal(merged.attempts[0].timestamp,'2026-12-21T12:00:00');
assert.equal(merged.memory.fsrsDeck.length,1);
assert.equal(merged.memory.fsrsDeck[0].reps,3);
assert.equal(local.attempts.length,2);
assert.deepEqual(mergeBandOnStudyState(remote,merged),merged);
console.log('PASS non-destructive guest/cloud union, repeat-safe merge, most recent duplicate, vocabulary repetition retention');
