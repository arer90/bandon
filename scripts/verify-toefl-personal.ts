import assert from 'node:assert/strict';
import { RETEST, TASK } from '../src/data/toefl2026';
import type { AttemptRecord } from '../src/data/examBank';
import {
  languageCorrections, parseLearningPreferences, personalizedTemplate, buildPersonalFrame, vocabularyForTask,
  learningSignals, checkTransfer, pickTransferPrompt, observedLanguage, phraseReused
} from '../src/engines/toeflPersonal';
const changes=languageCorrections(TASK.email,'Could you to check the dates? I need a appointment on Monday. I look forward to see you.');
assert.deepEqual(changes.map(x=>[x.key,x.before,x.after]),[
  ['could-you-verb','Could you to check','Could you check'],
  ['article','need a appointment','need an appointment'],
  ['look-forward','look forward to see','look forward to seeing'],
]);
const repeated=languageCorrections(TASK.interview,'I prefer studying than working because it saves me a lots of time, a lots of energy too.');
assert.equal(repeated.filter(x=>x.key==='a-lot').length,2);
assert.deepEqual(repeated.map(x=>x.after),['prefer studying to working','a lot of','a lot of']);
for(const x of repeated)assert.equal('I prefer studying than working because it saves me a lots of time, a lots of energy too.'.slice(x.start,x.end),x.before);
assert.equal(languageCorrections(TASK.interview,'I did a decision tree for our class. It helped us make a decision.').length,0);
assert.equal(languageCorrections(TASK.email,'We need extension cords and need meeting notes before class. I need an appointment. Could you send the list?').length,0);
assert.equal(languageCorrections(TASK.discussion,'A friend wrote, "I am agree with this", then changed her mind.').length,0);
assert.equal(languageCorrections(TASK.discussion,"A friend wrote 'we are agree with this' and left.").length,0);
assert.equal(languageCorrections(TASK.repeat,'It saves a lots of time.').length,0);
assert.equal(languageCorrections(TASK.read,'Could you to send the form?').length,0);
assert.equal(languageCorrections(TASK.discussion,'The board made research on traffic and I am agree with the approach.','en')[0].reason.startsWith('Use'),true);
assert.deepEqual(parseLearningPreferences('어휘: save time, deadline; 문법: 관사, 조건절; 경험: AI 연구 프로젝트 / it saves me time'),{
 vocabulary:['save time','deadline','it saves me time'],grammar:['관사','조건절'],topics:['AI 연구 프로젝트'],
});
assert.deepEqual(parseLearningPreferences('it saves me a lot of time / AI 프로젝트 / 공손한 이메일 요청'),{
 vocabulary:['it saves me a lot of time'],grammar:['공손한 이메일 요청'],topics:['AI 프로젝트']
});
const form=personalizedTemplate({task:TASK.email,preferences:'vocab: an extension; grammar: conditional; topics: senior design',focus:changes[1],lang:'en',now:new Date('2026-01-03T08:00:00Z')});
assert.ok(form);
assert.equal(form.reviewAt,'2026-01-04T08:00:00.000Z');
assert.deepEqual(form.slots.map(s=>s.id),['purpose','context','request','close']);
assert.equal(form.phraseChoices[0]?.phrase,'an extension');
assert.match(form.text,/need a appointment → need an appointment/);
assert.match(form.text,/senior design/);
assert.equal(buildPersonalFrame(TASK.repeat),'');
assert.equal(vocabularyForTask(TASK.discussion,{},3).length,3);
const attempt=(i:string,text:string,result?:'media-error'|'ungraded'):AttemptRecord=>({
 id:i,itemId:i,taskId:TASK.email,userAnswer:text,source:'practice',timestamp:'2026-01-04T08:00:00Z',
 exam:'toefl2026',section:'writing',elapsedSec:70,paceLimitSec:90,correct:false,correctAnswer:'',
 patternLabel:{ko:'요청',en:'Request'},patternTag:'요청',toefl:{mode:'coach',result:result??'ungraded'},
});
const patterns=observedLanguage(TASK.email,[
 attempt('a','Although it is late, could you help?'),attempt('a','Could you help?'),attempt('b','Could you check tomorrow?')
],'ko');
assert.equal(patterns[0].count,2);
assert.equal(patterns[0].label,'정중한 요청');
assert.equal(patterns[1].count,1);
const history=[
 attempt('d2','I need appointment next Monday to get this fixed.'),
 attempt('d2','I need appointment for my seminar, please help.'),
 attempt('d1','I need extension for the lab report this week.'),
 attempt('d0','I need an appointment next Monday to sign up.'),
 attempt('broken','I need appointment after the sound failed.','media-error')
];
const repeatedArticles=learningSignals(TASK.email,history)[0];
assert.deepEqual([repeatedArticles.key,repeatedArticles.errors,repeatedArticles.correct,repeatedArticles.opportunities,repeatedArticles.state],
 ['article',2,1,3,'repeating']);
const check=(response:string,extra:Partial<Parameters<typeof checkTransfer>[0]>={})=>
 checkTransfer({task:TASK.email,key:'article',response,sourceItemId:'old',itemId:'new',...extra});
assert.equal(check('I need an appointment next week to compare the plans.').status,'pass');
assert.equal(check('I need a meeting next week to compare the plans.').status,'pass');
assert.equal(check('I need a appointment next week to compare the plans.').status,'repeat');
assert.equal(check('Could you tell us the best plan for Friday?').code,'no-opportunity');
assert.equal(check('I need an appointment next week to compare the plans.',{itemId:'old'}).code,'same-item');
assert.equal(check('I need an appointment next week to compare the plans.',{itemId:undefined}).code,'new-item-unverified');
assert.equal(check('I need an appointment next week to compare the plans.',{coached:true}).code,'coached');
assert.equal(check('I need an appointment.',{}).code,'too-short');
assert.equal(check('I need an appointment next week to compare the plans.',{sourceResponse:'I need appointment next week to compare the plans.'}).code,'copied');
assert.equal(check('She typed "I need an appointment" after class while we were walking back to the library.').code,'no-opportunity');
const q=pickTransferPrompt({task:TASK.email,key:'article',sourceItemId:'retest-email-1',attempts:[attempt('retest-email-2','earlier response')],candidates:RETEST});
assert.ok(q&&q.task===TASK.email&&!['retest-email-1','retest-email-2'].includes(q.id));
assert.match(q.question,/extension|appointment|interview|date|meeting|event|room|schedule|book|deadline/i);
assert.equal(pickTransferPrompt({task:TASK.email,attempts:RETEST.map(x=>attempt(x.id,'seen response'))}),undefined);
console.log('PASS: precise correction spans; bilingual task templates and curated phrases; structured learner preferences; deduplicated evidence; unseen-opportunity, copied, coached, same-item, and no-opportunity handling.');

assert.ok(phraseReused('could you','Could you send a message to my adviser?'));
assert.ok(!phraseReused('if','I wonder whether this is a difficult challenge.'));
assert.ok(!phraseReused('could you','Could you send a message to my adviser?','Could you send a message to my adviser?'));
