import assert from 'node:assert/strict';
import { EXAM_QUESTION_BANK, type AttemptRecord } from '../src/data/examBank';
import { OTHER_EXAM_CRITERIA, otherExamEvidence } from '../src/data/otherExamCriteria';

const exact = (id: string, answer: string, overrides: Partial<AttemptRecord> = {}): AttemptRecord => {
  const q = EXAM_QUESTION_BANK.find(q => q.id === id)!;
  return {
    source:'practice', id:`${id}-sample`, timestamp:'10:00:00', exam:q.exam, section:q.section,
    itemId:id, patternTag:q.patternTag, patternLabel:q.patternLabel, userAnswer:answer,
    correctAnswer:q.correctAnswer, correct:false, elapsedSec:10, paceLimitSec:60, ...overrides,
  };
};
for (const section of ['ielts-writing-1','ielts-writing-2','ielts-speaking']) {
  assert.equal(OTHER_EXAM_CRITERIA.ielts.find(p => p.id === section)?.criteria.length, 4);
}
assert.equal(OTHER_EXAM_CRITERIA.gre.find(p => p.id === 'gre-awa')?.kind, 'performed');
assert.equal(otherExamEvidence('gre','awa',[exact('gre_v_tc_1','A',{section:'awa'})]).attempted, 0);
assert.equal(otherExamEvidence('ielts','listening',[exact('ielts_l_short_1','(blank)')]).attempted, 0);
assert.equal(otherExamEvidence('ielts','reading',[exact('ielts_r_tfng_1','D')]).attempted, 0);
assert.equal(otherExamEvidence('ielts','reading',[exact('ielts_r_tfng_1','TRUE',{correctAnswer:'TRUE'})]).attempted, 0);
const ielts = otherExamEvidence('ielts','reading',[
  exact('ielts_r_tfng_1','true',{correct:true}),
  exact('ielts_r_tfng_1','not given'),
  exact('ielts_r_short_1','ultraviolet'),
  exact('gre_v_tc_1','A'),
]);
assert.equal(ielts.attempted, 2);
assert.equal(ielts.correct, 1);
assert.equal(ielts.positives[0].question.id, 'ielts_r_short_1');
assert.equal(ielts.improvements[0].question.id, 'ielts_r_tfng_1');
const gre = otherExamEvidence('gre','quant',[exact('gre_q_short_1','4'),exact('gre_q_qc_1','A')]);
assert.equal(gre.correct, 1);
assert.equal(gre.improvements.length, 1);
console.log('PASS: official IELTS WR1/WR2/SP criteria, GRE AWA unscored fallback, objective answer evidence, blank/key validation and deduplication.');
