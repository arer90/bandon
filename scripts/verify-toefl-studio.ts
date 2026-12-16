import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { EXAM_AUDIO, FULL, RETEST, ORDER, SECTIONS, TASK } from '../src/data/toefl2026';
import { evaluateItem, isObjective, corrections, transfer, answerFrame, nextFresh, measure, objectiveHistory, practiceBank, repeatEvidence } from '../src/engines/toeflCoach';
import type { AttemptRecord } from '../src/data/examBank';
assert.equal(FULL.length,120);
assert.equal(new Set([...FULL,...RETEST].map(q=>q.id)).size,FULL.length+RETEST.length);
assert.equal(new Set(FULL.map(q=>q.task)).size,12);
for(const track of ORDER)assert.equal(FULL.filter(i=>i.track===track).length,SECTIONS[track].count);
assert.deepEqual(Object.values(TASK).map(k=>FULL.filter(i=>i.task===k).length),[30,10,10,16,10,9,12,10,1,1,7,4]);
for(const item of FULL){
 if(item.track==='listening'||item.track==='speaking')assert.ok(item.audio?.script);
 if(item.kind==='choice'){assert.equal(new Set(item.choices).size,4);assert.ok(item.choices?.includes(item.answer!))}
 if(isObjective(item))assert.ok(evaluateItem(item,item.answer!));
 else assert.equal(evaluateItem(item,'A lengthy but not assessed answer ' .repeat(12)),false);
}
for(const cue of EXAM_AUDIO)assert.ok(statSync('public/audio/toefl-fixed/'+cue.id+'.mp3').size>4000);
assert.deepEqual(repeatEvidence('Close the window please','Close window please'),{missing:['the'],replaced:[],inserted:[]});
assert.equal(repeatEvidence('Close the window please',''),null);
const sample=corrections('It saves me a lots of time. I need extension because I am sick.');
assert.deepEqual(sample.map(x=>x.after),['a lot of','need an extension']);
assert.equal(transfer('a-lot','I save a lot of time on my commute.'),'pass');
assert.equal(transfer('a-lot','I save a lots of time on my commute.'),'repeat');
assert.equal(transfer('a-lot','I buy lunch on campus.'),'not-observed');
assert.equal(transfer('article','I need an appointment next week.'),'pass');
assert.match(answerFrame(TASK.interview,sample[0]),/a lot of/);
assert.equal(answerFrame(TASK.repeat),'');
const rec=(itemId:string,correct:boolean,mode:'exam'|'coach'='exam',result:'scored'|'media-error'='scored'):AttemptRecord=>({
 id:Math.random().toString(),timestamp:new Date().toISOString(),source:'practice',exam:'toefl2026',section:'listening',itemId,
 patternTag:'요지',patternLabel:{ko:'요지',en:'Main idea'},correct,elapsedSec:32,paceLimitSec:44,userAnswer:'A',correctAnswer:'B',toefl:{mode,result}
});
const a=[rec('same',true),rec('same',false),rec('media',false,'exam','media-error'),rec('coached',true,'coach')];
assert.deepEqual(measure(objectiveHistory(a,'listening','exam')),{n:1,correct:0,sec:32,pct:0});
const retest=nextFresh(TASK.interview,[]);
assert.ok(retest);
assert.notEqual(nextFresh(TASK.interview,[rec(retest.id,true)])?.id,retest.id);
assert.equal(practiceBank('listening',TASK.notice,[],5).length,5);
console.log('PASS: 120 unique questions, 12 task types, provisioned audio cues, no word-count grades, recency and mode separation, targeted correction and transfer.');

for(const [task,n] of [[TASK.interview,38],[TASK.email,18],[TASK.discussion,18]] as const){
 const track=task===TASK.interview?'speaking':'writing';
 const pool=practiceBank(track,task,[],100);
 assert.equal(pool.length,n);
 assert.equal(new Set(pool.map(i=>i.id)).size,n);
 assert.equal(new Set(pool.map(i=>i.passage??i.question)).size,n);
 assert.ok(pool.every(i=>!RETEST.some(r=>r.id===i.id)));
 const attempted=pool.slice(1).map(i=>rec(i.id,true));
 assert.equal(practiceBank(track,task,attempted,1)[0].id,pool[0].id);
}
