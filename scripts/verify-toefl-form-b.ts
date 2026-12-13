import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { EXAM_AUDIO, FULL, RETEST, ORDER, SECTIONS, TASK } from '../src/data/toefl2026';
import { FORM_B, FORM_B_AUDIO, FORM_B_PRACTICE, FORM_B_PRACTICE_AUDIO } from '../src/data/toeflFormB';
import { evaluateItem, isObjective } from '../src/engines/toeflCoach';

const old=[...FULL,...RETEST], oldItemIds=new Set(old.map(i=>i.id)),
 oldAudioIds=new Set(EXAM_AUDIO.map(i=>i.id)),
 oldStimuli=new Set(old.flatMap(i=>[i.passage,i.audio?.script].filter(Boolean)));
assert.equal(FORM_B.length,120);
assert.equal(new Set(FORM_B.map(i=>i.id)).size,FORM_B.length);
assert.equal(new Set(FORM_B.map(i=>i.task)).size,12);
assert.deepEqual(ORDER.map(t=>FORM_B.filter(i=>i.track===t).length),ORDER.map(t=>SECTIONS[t].count));
assert.deepEqual(Object.values(TASK).map(t=>FORM_B.filter(i=>i.task===t).length),[30,10,10,17,10,8,12,10,1,1,7,4]);

const byId=(i:{id:string;group:string})=>i.id.startsWith('form-b-')&&i.group.startsWith('form-b-');
assert.ok(FORM_B.every(byId),'B keeps a distinct item and grouping namespace');
for(const i of FORM_B){
 assert.ok(!oldItemIds.has(i.id));
 assert.ok(!i.passage||!oldStimuli.has(i.passage));
 assert.ok(!i.audio||!oldStimuli.has(i.audio.script));
 if(i.track==='listening'||i.track==='speaking') assert.ok(i.audio?.id);
 if(i.kind==='choice'){
  assert.equal(new Set(i.choices).size,4);
  assert.ok(i.evidence?.trim());
  assert.notEqual(i.answer,i.evidence,'The key is not its own evidence');
  assert.ok(i.choices?.includes(i.answer!),i.id);
 }
 if(isObjective(i)) assert.ok(evaluateItem(i,i.answer!),i.id);
 else assert.equal(evaluateItem(i,'An answer of arbitrary length should never be an automatic pass. '.repeat(5)),false);
}

const gapGroups=new Set(FORM_B.filter(i=>i.kind==='gap').map(i=>i.group));
assert.equal(gapGroups.size,3);
for(const g of gapGroups){
 const items=FORM_B.filter(i=>i.group===g);
 const source=items[0].passage!;
 assert.ok(items.every(i=>i.passage===source),'All ten items carry the same explicitly numbered stimulus');
 assert.deepEqual(Array.from(source.matchAll(/\[(\d+): ([a-z]+)(＿+)\]/gi),m=>Number(m[1])),[1,2,3,4,5,6,7,8,9,10]);
 assert.ok(items.every((i,n)=>source.includes('['+(n+1)+': '+i.question.split(': ')[1]+']')));
}
assert.equal(FORM_B_AUDIO.length,40);
assert.equal(FORM_B_PRACTICE.length,33);
assert.equal(new Set(FORM_B_PRACTICE.map(i=>i.task)).size,12);
assert.equal(FORM_B_PRACTICE_AUDIO.length,9);
const releaseIds=[...old,...FORM_B,...FORM_B_PRACTICE].map(i=>i.id);
assert.equal(releaseIds.length,new Set(releaseIds).size);
const mockStimuli=new Set([...old,...FORM_B].flatMap(i=>[i.passage,i.audio?.script].filter(Boolean)));
assert.ok(FORM_B_PRACTICE.every(i=>i.id.startsWith('form-b-practice-')&&!mockStimuli.has(i.passage)&&!mockStimuli.has(i.audio?.script)));
for(const i of FORM_B_PRACTICE){
 if(i.kind==='choice')assert.ok(i.choices?.length===4&&i.choices.includes(i.answer!),i.id);
 if(isObjective(i))assert.ok(evaluateItem(i,i.answer!),i.id);
}
for(const a of [...FORM_B_AUDIO,...FORM_B_PRACTICE_AUDIO]){
 assert.ok(a.id.startsWith('form-b-')&&!oldAudioIds.has(a.id));
 const file='public/audio/toefl-fixed/'+a.id+'.mp3';
 assert.ok(statSync(file).size>4000,file);
 if(process.argv.includes('--probe')){
  const duration=Number(execFileSync('ffprobe',['-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',file],{encoding:'utf8'}).trim());
  assert.ok(duration>.5&&duration<200,file+' duration '+duration);
 }
}
console.log('PASS Form B: 120 original items, 12 tasks, isolated IDs/stimuli, 30 numbered cloze blanks, and 40 mock MP3 assets; 33 separate practice items and 9 practice MP3s'+(process.argv.includes('--probe')?' including ffprobe duration checks':'')+'.');
