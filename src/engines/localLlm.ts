import type {
  BilingualText,
  GatewayConfig,
  GatewayTraceEvent,
  PersonalizationPolicy,
  WritingRubricResult,
} from '../types/bandon';
import { executeThroughAIGateway } from './aiGateway';
import { getBandOnAiRequestHeaders } from './aiRuntimePrefs';
import { runDeterministicWritingChecks } from './agentsApi';

export type LocalModelTier = 'fast_router' | 'standard_coach' | 'deep_grader';

export interface LocalModelSpec {
  tag: string;
  family: string;
  params: string;
  license: 'Apache-2.0' | 'MIT' | 'Gemma-Terms' | 'Llama-Community' | 'Non-Commercial-Research';
  commercialSafe: boolean;
  recommendedTier: LocalModelTier;
  approxRamGb: number;
  note: BilingualText;
}

/**
 * Commercial License Registry — Strictly Top 2 Verified Local Models (Apple M4 Max Benchmark):
 *   1) qwen3:8b    (Apache-2.0) — Fast Real-Time Coach (Warm TTFT 299ms, 7.6s total)
 *   2) gpt-oss:20b (Apache-2.0) — Deep Grader (think:'low', strongest 1.0-band discrimination)
 */
export const LOCAL_MODEL_CATALOG: LocalModelSpec[] = [
  {
    tag: 'qwen3:8b',
    family: 'Qwen 3',
    params: '8B',
    license: 'Apache-2.0',
    commercialSafe: true,
    recommendedTier: 'standard_coach',
    approxRamGb: 5.5,
    note: {
      ko: '빠른 실전 첨삭 (TTFT 299ms · Apache 2.0)',
      en: 'Fast real-time coach (299ms TTFT · Apache 2.0)',
    },
  },
  {
    tag: 'gpt-oss:20b',
    family: 'OpenAI gpt-oss',
    params: '20B',
    license: 'Apache-2.0',
    commercialSafe: true,
    recommendedTier: 'deep_grader',
    approxRamGb: 13.5,
    note: {
      ko: '심층 논리·채점 (높은 변별력 · Apache 2.0)',
      en: 'Deep rubric & logic grader (high discrimination · Apache 2.0)',
    },
  },
];

export function evaluateLocalModelLicense(modelTag: string): {
  commercialSafe: boolean;
  license: string;
  spec?: LocalModelSpec;
  reason: BilingualText;
} {
  const lower = modelTag.toLowerCase();
  const matched = LOCAL_MODEL_CATALOG.find((m) => lower.startsWith(m.tag.split(':')[0]));

  if (lower.startsWith('exaone')) {
    return {
      commercialSafe: false,
      license: 'Non-Commercial-Research',
      spec: matched,
      reason: {
        ko: `⛔ ${modelTag}: 비상업 연구 전용 라이선스 — 유료 상업 서비스 자동 차단`,
        en: `⛔ ${modelTag}: Non-commercial research license — blocked for paid commercial use`,
      },
    };
  }

  if (matched) {
    return {
      commercialSafe: matched.commercialSafe,
      license: matched.license,
      spec: matched,
      reason: matched.commercialSafe
        ? {
            ko: `✅ ${modelTag}: ${matched.license} 상업적 서비스 배포 허용`,
            en: `✅ ${modelTag}: ${matched.license} approved for commercial deployment`,
          }
        : {
            ko: `⚠️ ${modelTag}: ${matched.license} 별도 약관 검토 필요`,
            en: `⚠️ ${modelTag}: ${matched.license} requires separate legal review`,
          },
    };
  }

  if (lower.startsWith('gemma')) {
    return {
      commercialSafe: true,
      license: 'Gemma-Terms',
      reason: {
        ko: `⚠️ ${modelTag}: Gemma 전용 약관(사용 제한 조항 확인 필요)`,
        en: `⚠️ ${modelTag}: Custom Gemma Terms (review prohibited-use clause)`,
      },
    };
  }

  return {
    commercialSafe: false,
    license: 'Unknown',
    reason: {
      ko: `⚠️ ${modelTag}: 미등록 로컬 모델 — 상업 배포 전 라이선스 수동 확인 필요`,
      en: `⚠️ ${modelTag}: Unlisted local model — verify license manually before commercial use`,
    },
  };
}

export interface LocalLlmStatus {
  online: boolean;
  endpoint: string;
  installedModels: string[];
  commercialReadyModels: string[];
  recommendedFast: string;
  recommendedCoach: string;
  recommendedDeep: string;
  localSubscriptionClis?: ('claude' | 'codex' | 'agy')[];
  isCloudDeployment?: boolean;
}

export const WRITING_COACH_JSON_SCHEMA = {
  type: 'object',
  properties: {
    estimatedBand: {
      type: 'number',
      description: 'IELTS/TOEFL band estimate (e.g., 6.0, 6.5, 7.0).',
    },
    rubricNotes: {
      type: 'object',
      properties: {
        task: { type: 'string', description: 'Short critique of task response & counterargument.' },
        coherence: { type: 'string', description: 'Short critique of paragraphing & cohesion.' },
        lexical: { type: 'string', description: 'Short critique of academic vocabulary precision.' },
        grammar: { type: 'string', description: 'Short critique of sentence variety & accuracy.' },
      },
      required: ['task', 'coherence', 'lexical', 'grammar'],
    },
    topFixes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string', description: 'Exact English sentence copied from the essay.' },
          upgraded: {
            type: 'string',
            description: 'STRICTLY ENGLISH ONLY upgraded sentence (never translate into Korean).',
          },
          reason: {
            type: 'string',
            description: 'Concise explanation in the requested feedback language.',
          },
        },
        required: ['original', 'upgraded', 'reason'],
      },
    },
    wordUpgrades: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          from: { type: 'string', description: 'Weak/informal English phrase from the essay (e.g., very good, helps reduce).' },
          to: { type: 'string', description: 'Stronger academic English upgrade (e.g., beneficial, mitigates). NEVER downgrade academic words.' },
          note: { type: 'string', description: 'Brief explanation in the requested feedback language.' },
        },
        required: ['from', 'to', 'note'],
      },
    },
  },
  required: ['estimatedBand', 'rubricNotes', 'topFixes', 'wordUpgrades'],
} as const;

const ACADEMIC_WORDS_DO_NOT_DOWNGRADE = new Set([
  'prioritize',
  'debating',
  'mitigate',
  'mitigates',
  'infrastructure',
  'renewable',
  'emissions',
  'asynchronous',
  'interdisciplinary',
]);

/**
 * Deterministic post-LLM quality guardrail:
 * - Rejects Korean characters leaking into English `upgraded` sentences
 * - Strips accidental academic-to-informal vocabulary downgrades (e.g. prioritize -> focus on)
 */
export function sanitizeWritingCoachOutput(raw: {
  estimatedBand: number;
  rubricNotes: { task: string; coherence: string; lexical: string; grammar: string };
  topFixes: { original: string; upgraded: string; reason: string }[];
  wordUpgrades: { from: string; to: string; note: string }[];
}) {
  const hasHangul = (s: string) => /[가-힣]/.test(s);
  const cleanFixes = (raw.topFixes ?? []).filter(
    (f) => f && typeof f.upgraded === 'string' && f.upgraded.trim().length > 0 && !hasHangul(f.upgraded)
  );
  const cleanUpgrades = (raw.wordUpgrades ?? []).filter((w) => {
    if (!w || typeof w.from !== 'string' || typeof w.to !== 'string') return false;
    if (hasHangul(w.to)) return false;
    const fromLower = w.from.trim().toLowerCase();
    return !ACADEMIC_WORDS_DO_NOT_DOWNGRADE.has(fromLower);
  });

  return {
    ...raw,
    topFixes: cleanFixes,
    wordUpgrades: cleanUpgrades,
    droppedKoreanUpgradeCount: (raw.topFixes ?? []).length - cleanFixes.length,
    droppedDowngradeCount: (raw.wordUpgrades ?? []).length - cleanUpgrades.length,
  };
}

/**
 * Probes local Ollama via Express proxy (`/api/v1/local-llm/status`) or direct `127.0.0.1:11434`.
 */
export async function probeLocalLlmStatus(): Promise<LocalLlmStatus> {
  const defaultStatus: LocalLlmStatus = {
    online: false,
    endpoint: 'http://127.0.0.1:11434',
    installedModels: [],
    commercialReadyModels: [],
    recommendedFast: 'qwen3:8b',
    recommendedCoach: 'qwen3:8b',
    recommendedDeep: 'gpt-oss:20b',
  };

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1400);
    const res = await fetch('/api/v1/local-llm/status', { signal: controller.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      return (await res.json()) as LocalLlmStatus;
    }
  } catch {
    // Fallback: try direct localhost Ollama (works when CORS is enabled via OLLAMA_ORIGINS=*)
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1100);
    const res = await fetch('http://127.0.0.1:11434/api/tags', {
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) return defaultStatus;
    const json = (await res.json()) as { models?: { name: string }[] };
    const installed = (json.models ?? []).map((m) => m.name);
    const commercial = installed.filter((m) => evaluateLocalModelLicense(m).commercialSafe);
    return {
      online: true,
      endpoint: 'http://127.0.0.1:11434',
      installedModels: installed,
      commercialReadyModels: commercial,
      recommendedFast:
        commercial.find((m) => m.startsWith('qwen3:1.7b') || m.startsWith('qwen2.5:3b')) ??
        commercial[0] ??
        'qwen3:1.7b',
      recommendedCoach:
        commercial.find((m) => m.startsWith('qwen3:8b') || m.startsWith('qwen2.5:7b')) ??
        commercial[0] ??
        'qwen3:8b',
      recommendedDeep:
        commercial.find((m) => m.startsWith('gpt-oss:20b')) ??
        commercial[0] ??
        'gpt-oss:20b',
    };
  } catch {
    return defaultStatus;
  }
}

/**
 * Calls the local open-weight LLM via Express backend (`/api/v1/local-llm/writing-coach`).
 * Zero cross-border PII transfer; 100% local Zero Data Retention.
 */
export async function runLiveLocalWritingCoach(params: {
  essay: string;
  model: string;
  policy: PersonalizationPolicy;
  gatewayConfig: GatewayConfig;
  lang: 'ko' | 'en';
}): Promise<{
  ok: boolean;
  liveLocal: boolean;
  modelUsed: string;
  blockedReason?: BilingualText;
  data?: WritingRubricResult;
  trace?: GatewayTraceEvent;
}> {
  // Enforce commercial model license gate first!
  if (params.gatewayConfig.licenseWhitelistStrict) {
    const lic = evaluateLocalModelLicense(params.model);
    if (!lic.commercialSafe) {
      return {
        ok: false,
        liveLocal: false,
        modelUsed: params.model,
        blockedReason: lic.reason,
      };
    }
  }

  // Run local PII masking & injection guard before sending anywhere
  const preGate = executeThroughAIGateway({
    endpoint: `/api/v1/local-llm/writing-coach (${params.model})`,
    targetRoute: 'agents_api_system_two',
    rawInput: params.essay,
    estimatedTokens: 0, // Local self-hosted = $0 API token spend
    config: params.gatewayConfig,
    handler: (sanitized) => sanitized,
  });

  if (!preGate.ok || !preGate.data) {
    return {
      ok: false,
      liveLocal: false,
      modelUsed: params.model,
      blockedReason: preGate.blockedReason,
      trace: preGate.trace,
    };
  }

  const sanitizedEssay = preGate.data;
  const started = performance.now();

  try {
    const res = await fetch('/api/v1/local-llm/writing-coach', {
      method: 'POST',
      headers: getBandOnAiRequestHeaders(),
      body: JSON.stringify({
        essay: sanitizedEssay,
        model: params.model,
        policy: params.policy,
        lang: params.lang,
      }),
    });

    if (!res.ok) {
      return { ok: false, liveLocal: false, modelUsed: params.model };
    }

    const payload = (await res.json()) as {
      ok: boolean;
      liveLocal: boolean;
      modelUsed: string;
      parsed?: {
        estimatedBand: number;
        rubricNotes: { task: string; coherence: string; lexical: string; grammar: string };
        topFixes: { original: string; upgraded: string; reason: string }[];
        wordUpgrades: { from: string; to: string; note: string }[];
      };
    };

    if (!payload.ok || !payload.liveLocal || !payload.parsed) {
      return { ok: false, liveLocal: false, modelUsed: params.model };
    }

    const deterministic = runDeterministicWritingChecks(sanitizedEssay, params.policy.exam);
    const p = payload.parsed;
    const band = Math.min(9, Math.max(4, Number(p.estimatedBand) || 6.0));
    const maxFixes = params.policy.feedbackDepth === 'top2' ? 2 : 4;

    const result: WritingRubricResult = {
      deterministic,
      jevBandScore: band,
      jevMemorizedRisk: 0.1,
      jevOverEditRisk: params.policy.feedbackDepth === 'top2' ? 0.04 : 0.12,
      rubricBreakdown: [
        {
          criterion: { ko: '과제 수행 · 논리 (Task / Issue)', en: 'Task Response / Issue Depth' },
          band: band.toFixed(1),
          note: { ko: p.rubricNotes.task, en: p.rubricNotes.task },
        },
        {
          criterion: { ko: '응집성 · 전개 (Coherence)', en: 'Coherence & Cohesion' },
          band: band.toFixed(1),
          note: { ko: p.rubricNotes.coherence, en: p.rubricNotes.coherence },
        },
        {
          criterion: { ko: '어휘 · 자연스러움 (Lexical)', en: 'Lexical Resource' },
          band: band.toFixed(1),
          note: { ko: p.rubricNotes.lexical, en: p.rubricNotes.lexical },
        },
        {
          criterion: { ko: '문법 정확성 (Grammar)', en: 'Grammatical Range & Accuracy' },
          band: band.toFixed(1),
          note: { ko: p.rubricNotes.grammar, en: p.rubricNotes.grammar },
        },
      ],
      topFixes: (p.topFixes ?? []).slice(0, maxFixes).map((f) => ({
        original: f.original,
        upgraded: f.upgraded,
        reason: { ko: f.reason, en: f.reason },
      })),
      wordUpgrades: params.policy.wordUpgradeEnabled
        ? (p.wordUpgrades ?? []).slice(0, 3).map((w) => ({
            from: w.from,
            to: w.to,
            note: { ko: w.note, en: w.note },
          }))
        : [],
      fallbackUsed: false,
    };

    const latencyMs = Math.round(performance.now() - started);
    return {
      ok: true,
      liveLocal: true,
      modelUsed: payload.modelUsed,
      data: result,
      trace: {
        ...preGate.trace,
        latencyMs,
        tokensUsed: 0,
        summary: {
          ko: `🖥️ 로컬 오픈 모델(${payload.modelUsed}) 실추론 완료 (${latencyMs}ms · 국외이전 0건 · API 비용 $0)`,
          en: `🖥️ Live Local Open Model (${payload.modelUsed}) completed (${latencyMs}ms · 0 cross-border transfer · $0 API cost)`,
        },
      },
    };
  } catch {
    return { ok: false, liveLocal: false, modelUsed: params.model };
  }
}
