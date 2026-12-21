import assert from 'node:assert/strict';
import { INITIAL_HERMES_MEMORY } from '../src/data/bandonData';
import { syncAttemptsIntoHermes, transferHermesStateToGRE } from '../src/engines/hermesAgent';
import { mergeBandOnStudyState } from '../src/engines/studyStateMerge';
import { buildSkillTechTree } from '../src/engines/skillTechTree';
import type { AttemptRecord } from '../src/data/examBank';
import type { GrammarMistakeEntry } from '../src/engines/grammarMistakeLog';

process.env.BANDON_NO_LISTEN = '1';

async function main() {
  // 1. Live Hermes Cognitive Loop: miss -> create weakness -> 2 consecutive hits -> auto-distilled skill
  const baseMem = structuredClone(INITIAL_HERMES_MEMORY);
  const missAttempt: AttemptRecord = {
    id: 'att_p_1',
    timestamp: '2026-12-21T10:00:00.000Z',
    exam: 'toefl2026',
    section: 'reading',
    source: 'practice',
    itemId: 'rc-1',
    patternTag: ' Rhetorical Purpose ',
    patternLabel: { ko: '수사적 목적', en: 'Rhetorical Purpose' },
    correct: false,
    elapsedSec: 95,
    paceLimitSec: 60,
    userAnswer: 'B',
    correctAnswer: 'A',
    toefl: { mode: 'exam', result: 'scored' },
  };

  let mem = syncAttemptsIntoHermes(baseMem, [missAttempt], 2);
  const createdWeakness = mem.weaknesses.find((w) => w.id.startsWith('w_auto_toefl2026_reading_'));
  assert.ok(createdWeakness, 'Missed attempt must register a live WeaknessNode in Hermes memory');
  assert.equal(createdWeakness.topCause, 'Time');

  const hit1: AttemptRecord = { ...missAttempt, id: 'att_p_2', correct: true, elapsedSec: 45 };
  const hit2: AttemptRecord = { ...missAttempt, id: 'att_p_3', correct: true, elapsedSec: 42 };
  const prevSkillsCount = mem.distilledSkills.length;
  mem = syncAttemptsIntoHermes(mem, [hit1, hit2], 2);
  const masteredNode = mem.weaknesses.find((w) => w.id === createdWeakness.id);
  assert.ok(masteredNode?.mastered, '2 consecutive correct drills must mark weakness as mastered');
  assert.equal(
    mem.distilledSkills.length,
    prevSkillsCount + 1,
    'Hermes must auto-distill a personal micro-skill upon mastery streak'
  );

  // 2. Cross-Exam Transfer (TOEFL/IELTS -> GRE)
  const greMem = transferHermesStateToGRE(mem);
  assert.equal(greMem.crossExamTransferred, true);
  assert.ok(
    greMem.distilledSkills.some((s) => s.id === 'skill_cross_exam_transfer'),
    'Switching to GRE must carry over FSRS vocabulary & personal examples'
  );

  // 3. Cross-Skill Grammar Mistake -> SkillTechTree DELAY Sync
  const mistakes: GrammarMistakeEntry[] = [
    {
      id: 'gm_1',
      exam: 'toefl2026',
      skill: 'writing',
      category: 'articles',
      original: 'need extension',
      corrected: 'need an extension',
      reason: 'Countable singular noun requires an article',
      createdAt: '2026-12-21T10:05:00.000Z',
    },
    {
      id: 'gm_2',
      exam: 'toefl2026',
      skill: 'speaking',
      category: 'articles',
      original: 'take bus',
      corrected: 'take the bus',
      reason: 'Idiomatic article required',
      createdAt: '2026-12-21T10:06:00.000Z',
    },
  ];
  const tree = buildSkillTechTree('toefl2026', [missAttempt], mistakes);
  const grammarBranch = tree.branches.find((b) => b.section === 'grammar');
  assert.ok(
    grammarBranch?.nodes.some((n) => n.status === 'delay'),
    'Cross-skill grammar mistakes from Writing/Speaking must flag Grammar Tech-Tree node as DELAY'
  );

  // 4. Zero-Loss Account & Local State Merge (including grammarMistakes & Hermes skills)
  const merged = mergeBandOnStudyState(
    {
      exam: 'toefl2026',
      policy: { exam: 'toefl2026' } as never,
      focusSections: [],
      attempts: [missAttempt],
      memory: baseMem,
      personalTemplates: [],
      spokenLogs: [],
      grammarMistakes: [mistakes[0]],
    },
    {
      exam: 'gre',
      policy: { exam: 'gre' } as never,
      focusSections: [],
      attempts: [hit1],
      memory: greMem,
      personalTemplates: [],
      spokenLogs: [],
      grammarMistakes: [mistakes[1]],
    }
  );
  assert.equal(merged.attempts.length, 2);
  assert.equal(merged.grammarMistakes?.length, 2, 'Cloud/local merge must preserve all grammarMistakes');
  assert.equal(merged.memory.crossExamTransferred, true);

  // 5. Agent Session Turn with Personalized learnerContext
  const { app } = await import('../server/index');
  const server = app.listen(0);
  try {
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const base = `http://127.0.0.1:${port}`;

    const cr = await fetch(`${base}/api/v1/sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: 'agent_study_planner', exam: 'toefl2026', daysUntilExam: 10 }),
    });
    assert.equal(cr.status, 201);
    const cj = (await cr.json()) as { ownerToken: string; session: { id: string } };

    const tr = await fetch(`${base}/api/v1/sessions/${cj.session.id}/turns`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-BandOn-Session-Token': cj.ownerToken,
      },
      body: JSON.stringify({
        message: '라이팅과 독해 중 어디부터 보완해야 할까?',
        learnerContext: {
          lang: 'ko',
          delayNodes: ['RC 수사적 목적 (33%)', '문법 관사·가산명사 (DELAY)'],
          passNodes: 3,
          stuckReasons: ['평균 95초 / 기준 60초 초과'],
          grammarMistakes: ['need extension -> need an extension'],
          weakVocab: ['mitigate', 'corroborate'],
          distilledSkills: ['[자동 습득] RC 수사적 목적 정복 전략'],
          crossExamTransferred: false,
          attemptCount: 6,
        },
      }),
    });
    assert.equal(tr.status, 200);
    const tj = (await tr.json()) as { ok: boolean; output: { reply: string; recommendedAction: string } };
    assert.equal(tj.ok, true);
    assert.ok(tj.output.reply.length >= 20, 'AI Tutor agent turn must return a personalized coaching reply');
  } finally {
    server.close();
  }

  console.log('PERSONALIZATION_LOOP_VERIFIED_OK');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
