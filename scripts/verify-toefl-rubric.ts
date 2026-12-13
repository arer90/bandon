import assert from 'node:assert/strict';
import { FULL, ORDER, RETEST, TASK } from '../src/data/toefl2026';
import { getToeflRubric, objectiveCriterionId, TOEFL_RUBRICS } from '../src/data/toeflRubric';

assert.equal(TOEFL_RUBRICS.length, 12);
assert.deepEqual(TOEFL_RUBRICS.map(r => r.task), Object.values(TASK));
assert.deepEqual(new Set(TOEFL_RUBRICS.map(r => r.track)), new Set(ORDER));
for (const rubric of TOEFL_RUBRICS) {
  assert.equal(getToeflRubric(rubric.task), rubric);
  assert.match(rubric.sourceUrl, /^https:\/\/www\.jp\.ets\.org\/pdfs\/toefl\/.+#page=\d+$/);
  assert.equal(rubric.criteria.length, new Set(rubric.criteria.map(c => c.id)).size);
  for (const field of [rubric.summary, rubric.officialScoring]) {
    assert.ok(field.ko.length && field.en.length);
  }
  for (const facet of rubric.criteria) {
    for (const field of [facet.label, facet.description, facet.strengthCue, facet.weaknessCue, facet.coachingTip]) {
      assert.ok(field.ko.length && field.en.length);
    }
  }
  if (rubric.kind === 'holistic') {
    assert.deepEqual(rubric.anchors?.map(a => a.score), [5, 4, 3, 2, 1, 0]);
    assert.ok(rubric.criteria.every(c => c.evidence !== 'objective'));
  } else {
    assert.equal(rubric.anchors, undefined);
    assert.ok(rubric.criteria.every(c => c.evidence === 'objective'));
  }
}
for (const item of [...FULL, ...RETEST]) {
  const rubric = getToeflRubric(item.task);
  assert.equal(rubric?.track, item.track, item.id);
  if (rubric.kind === 'keyed') {
    assert.ok(objectiveCriterionId(item.task, item.criterion), `${item.id}: ${item.criterion}`);
  }
}
for (const task of [TASK.interview, TASK.repeat]) {
  assert.equal(getToeflRubric(task)?.criteria.find(c => c.id === 'intelligibility')?.evidence, 'audio');
}
assert.equal(objectiveCriterionId(TASK.conversation, '목적'), 'speaker_intent');
assert.equal(objectiveCriterionId(TASK.reply, '응답 적절성'), 'response_fit');
assert.equal(objectiveCriterionId(TASK.read, '글의 기능'), 'text_structure');
assert.equal(objectiveCriterionId(TASK.read, 'made-up tag'), undefined);
assert.equal(objectiveCriterionId(TASK.email, '언어'), undefined);
assert.equal(getToeflRubric('unknown-toefl-task'), undefined);
console.log('12 task references; 24 holistic anchors; objective-tag mapping of original Form A; distinct audio evidence requirements: OK');
