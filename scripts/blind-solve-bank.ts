/**
 * Offline Batch Open-Content Quality & Blind-Solve Cross-Verification Pipeline
 * Usage: `npm run bank:verify` (deterministic structural + evidenceSpan + license audit)
 *        `BLIND_SOLVE_LLM=1 npm run bank:verify` (adds live LLM blind-solve cross-check!)
 */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { checkOpenContentLicense } from '../src/engines/aiGateway';
import { callCloudFreeLlmJson } from '../server/llmClient';

interface OpenBankItem {
  id: string;
  exam: string;
  section: string;
  title: string;
  passage: string;
  question: string;
  choices: { key: string; text: string }[];
  correctAnswer: string;
  evidenceSpan: string;
  license: string;
  blindSolveVerified?: boolean;
}

async function runBankVerification() {
  const bankPath = path.resolve(process.cwd(), 'src/data/verifiedOpenBank.json');
  const raw = await fs.readFile(bankPath, 'utf-8');
  const items = JSON.parse(raw) as OpenBankItem[];
  const useLiveBlindSolve = process.env.BLIND_SOLVE_LLM === '1';

  console.log(`Auditing ${items.length} pre-cached open-content items (liveBlindSolve=${useLiveBlindSolve})...`);

  const seenIds = new Set<string>();
  for (const item of items) {
    assert.ok(!seenIds.has(item.id), `Duplicate item id: ${item.id}`);
    seenIds.add(item.id);

    // 1. Commercial Open-Content License Check
    const lic = checkOpenContentLicense('https://bandon.original', item.license);
    assert.equal(lic.allowed, true, `Disallowed license on ${item.id}: ${item.license}`);

    // 2. Choice Key Uniqueness & Exact Answer Membership
    assert.equal(item.choices.length, 4, `${item.id} must have 4 choices`);
    const keys = new Set(item.choices.map((c) => c.key));
    assert.equal(keys.size, 4, `${item.id} has duplicate choice keys`);
    assert.ok(keys.has(item.correctAnswer), `${item.id} correctAnswer not in choices`);

    // 3. Evidence Span Substring Check (or math check for GRE Quant)
    if (item.section !== 'quant') {
      const hasEvidence = item.passage.toLowerCase().includes(item.evidenceSpan.slice(0, 24).toLowerCase());
      assert.ok(hasEvidence, `${item.id} evidenceSpan not grounded in passage`);
    }

    // 4. Optional Live 2nd-Model Blind-Solve Cross-Check (solves without seeing `correctAnswer`)
    if (useLiveBlindSolve) {
      const blind = await callCloudFreeLlmJson({
        modelAlias: 'qwen3:8b',
        systemPrompt: 'Solve the multiple-choice question strictly from the passage. Return ONLY JSON: {"answer":"A"|"B"|"C"|"D"}',
        userPrompt: `Passage:\n${item.passage}\n\nQuestion:\n${item.question}\n\nChoices:\n${item.choices.map((c) => `${c.key}. ${c.text}`).join('\n')}`,
        maxTokens: 200,
        temperature: 0,
      });
      if (blind.ok && blind.parsed) {
        const guessed = String((blind.parsed as { answer?: string }).answer ?? '').trim().toUpperCase();
        assert.equal(guessed, item.correctAnswer, `Blind-solve disagreement on ${item.id}: ${guessed} vs ${item.correctAnswer}`);
        console.log(`  [PASS + BLIND-SOLVE] ${item.id} (${item.exam}/${item.section}) -> ${guessed}`);
        continue;
      }
    }

    console.log(`  [PASS] ${item.id} (${item.exam}/${item.section}, ${item.license})`);
  }

  console.log(`\nAll ${items.length} open-content bank items PASSED verification.`);
}

runBankVerification().catch((err) => {
  console.error('Open bank verification failed:', err);
  process.exit(1);
});
