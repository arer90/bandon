/**
 * Optimized 6-Model Live Local Open-Weight Benchmark on Apple M4 Max (Ollama Metal GPU).
 * Tests all 6 commercial-safe general models installed on disk with:
 *   - Model-aware reasoning tuning (`gpt-oss:20b` think:'low' + num_predict:2048; `qwen3` think:false)
 *   - 1-shot bilingual schema prompt (English-only upgraded, Korean-only reason/notes)
 *   - True streaming TTFT measurement (`stream: true`)
 *   - Deterministic post-LLM guardrails (anti-Korean-leak, anti-vocab-downgrade)
 */
import { DEFAULT_GATEWAY_CONFIG, DEFAULT_POLICY, SAMPLE_ESSAYS } from '../src/data/bandonData';
import { executeThroughAIGateway } from '../src/engines/aiGateway';
import { callLocalOllamaWritingCoach, getOllamaServerStatus } from './llmClient';

interface BenchRow {
  model: string;
  warmTtftMs: number | null;
  warmTotalMs: number;
  coldTotalMs: number;
  schemaValid: string;
  ieltsBand: number | null;
  toeflBand: number | null;
  caughtCounterarg: boolean;
  upgradedEnglishOk: boolean;
  reasonKoreanOk: boolean;
  droppedKoreanLeaks: number;
  droppedDowngrades: number;
  sampleUpgraded?: string;
  sampleReason?: string;
  error?: string;
}

const HAS_HANGUL = /[가-힣]/;

async function main() {
  console.log('=== BandOn v3.0 OPTIMIZED 6-Model Live Local Benchmark (Streaming TTFT) ===\n');

  const status = await getOllamaServerStatus();
  if (!status.online) {
    console.error('Ollama offline at', status.endpoint);
    process.exit(1);
  }

  const piiRes = executeThroughAIGateway({
    endpoint: '/api/v1/local-llm/writing-coach',
    targetRoute: 'agents_api_system_two',
    rawInput: SAMPLE_ESSAYS.ielts,
    estimatedTokens: 0,
    config: DEFAULT_GATEWAY_CONFIG,
    handler: (s) => s,
  });
  const sanitizedIelts = piiRes.data ?? SAMPLE_ESSAYS.ielts;

  const candidates = [
    'qwen3:8b',
    'gpt-oss:20b',
    'qwen2.5:7b-instruct',
    'mistral:7b',
    'phi3.5:3.8b',
    'qwen2.5:3b',
  ].filter((m) => status.installedModels.includes(m));

  const rows: BenchRow[] = [];

  for (const model of candidates) {
    console.log(`\n--- [${model}] ---`);
    const run1 = await callLocalOllamaWritingCoach({
      sanitizedEssay: sanitizedIelts,
      model,
      policy: { ...DEFAULT_POLICY, exam: 'ielts', feedbackDepth: 'top2' },
      lang: 'ko',
      measureStreamTtft: true,
    });

    const run2 = await callLocalOllamaWritingCoach({
      sanitizedEssay: SAMPLE_ESSAYS.toefl2026,
      model,
      policy: { ...DEFAULT_POLICY, exam: 'toefl2026', feedbackDepth: 'top2' },
      lang: 'ko',
      measureStreamTtft: true,
    });

    type ParsedType = {
      estimatedBand?: number;
      rubricNotes?: { task?: string; coherence?: string };
      topFixes?: { original: string; upgraded: string; reason: string }[];
      droppedKoreanUpgradeCount?: number;
      droppedDowngradeCount?: number;
    };

    const p1 = run1.parsed as ParsedType | undefined;
    const p2 = run2.parsed as ParsedType | undefined;

    const valid1 = Boolean(p1 && typeof p1.estimatedBand === 'number' && (p1.topFixes?.length ?? 0) > 0);
    const valid2 = Boolean(p2 && typeof p2.estimatedBand === 'number' && (p2.topFixes?.length ?? 0) > 0);

    const p1Str = JSON.stringify(p1 ?? '').toLowerCase();
    const caughtCounterarg = /반론|반대|양보|균형|counterargument|concess|oppos|although/.test(p1Str);
    const firstFix = p1?.topFixes?.[0];
    const upgradedEnglishOk = Boolean(firstFix && !HAS_HANGUL.test(firstFix.upgraded));
    const reasonKoreanOk = Boolean(
      (firstFix && HAS_HANGUL.test(firstFix.reason)) ||
        (p1?.rubricNotes?.task && HAS_HANGUL.test(p1.rubricNotes.task))
    );

    const row: BenchRow = {
      model,
      warmTtftMs: run2.ttftMs ?? null,
      warmTotalMs: run2.latencyMs,
      coldTotalMs: run1.latencyMs,
      schemaValid: `${Number(valid1) + Number(valid2)}/2`,
      ieltsBand: p1?.estimatedBand ?? null,
      toeflBand: p2?.estimatedBand ?? null,
      caughtCounterarg,
      upgradedEnglishOk,
      reasonKoreanOk,
      droppedKoreanLeaks: p1?.droppedKoreanUpgradeCount ?? 0,
      droppedDowngrades: p1?.droppedDowngradeCount ?? 0,
      sampleUpgraded: firstFix?.upgraded,
      sampleReason: firstFix?.reason,
      error: run1.error || run2.error,
    };
    rows.push(row);

    console.log(
      `  Warm TTFT: ${row.warmTtftMs}ms | Warm Total: ${row.warmTotalMs}ms | Schema: ${row.schemaValid} | Band(I/T): ${row.ieltsBand}/${row.toeflBand} | Counterarg=${row.caughtCounterarg} | EN_Upgraded=${row.upgradedEnglishOk} | KO_Notes=${row.reasonKoreanOk}`
    );
    if (row.sampleUpgraded) console.log(`  Upgraded: "${row.sampleUpgraded}"`);
    if (row.sampleReason) console.log(`  Reason  : ${row.sampleReason}`);
    if (row.error) console.log(`  Error   : ${row.error}`);
  }

  console.log('\n=== OPTIMIZED SUMMARY JSON ===');
  console.log(JSON.stringify(rows, null, 2));
}

void main();
