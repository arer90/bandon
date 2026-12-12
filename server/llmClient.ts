/**
 * Stateless Direct LLM Adapter — Priority Order:
 *   1) Local Open-Weight LLM via Ollama (`OLLAMA_HOST`, default http://127.0.0.1:11434)
 *      or OpenAI-compatible vLLM/llama.cpp (`LOCAL_VLLM_URL`) — $0/token & 0 cross-border transfer!
 *   2) Cloud Stateless LLM (`OPENAI_API_KEY` or `GEMINI_API_KEY`) — requires provider ZDR contract
 *   3) Local heuristic fallback (transparently marked `simulated`)
 */
import type { PersonalizationPolicy } from '../src/types/bandon';
import {
  evaluateLocalModelLicense,
  sanitizeWritingCoachOutput,
  WRITING_COACH_JSON_SCHEMA,
  type LocalLlmStatus,
} from '../src/engines/localLlm';
import {
  callLocalSubscriptionCliJson,
  detectInstalledLocalClis,
  isLocalCliBridgeAllowed,
  type LocalCliProvider,
} from './localCliBridge';

export type ByokProvider = 'openai' | 'anthropic' | 'gemini' | 'deepseek' | 'groq';
export interface ByokCredentials {
  provider: ByokProvider;
  apiKey: string;
}

export interface StatelessLlmCallResult {
  mode:
    | 'live_ollama'
    | 'live_local_cli'
    | 'live_byok'
    | 'live_groq'
    | 'live_gemini'
    | 'live_hf'
    | 'live_vllm'
    | 'live_openai'
    | 'simulated';
  model: string;
  content?: string;
  parsed?: unknown;
  ttftMs?: number;
  latencyMs: number;
  error?: string;
}

const OLLAMA_HOST = process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434';
const HF_API_BASE = process.env.HF_API_BASE ?? 'https://router.huggingface.co/v1';
const GROQ_API_BASE = process.env.GROQ_API_BASE ?? 'https://api.groq.com/openai/v1';

export function hasAnyCloudFreeKey(): boolean {
  return Boolean(
    process.env.GROQ_API_KEY?.trim() ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.HF_TOKEN?.trim()
  );
}

/**
 * Ephemeral BYOK (Bring Your Own Key) Pass-Through — NEVER logs, caches, or persists keys.
 */
export async function callByokLlmJson(params: {
  byok: ByokCredentials;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<{ ok: boolean; modelId: string; rawText: string; parsed?: unknown; error?: string }> {
  const { provider, apiKey } = params.byok;
  const key = apiKey.trim();
  if (!key) return { ok: false, modelId: `byok:${provider}`, rawText: '', error: 'Empty BYOK key' };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 30_000);
  try {
    if (provider === 'openai' || provider === 'groq' || provider === 'deepseek') {
      const endpoint =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : provider === 'deepseek'
            ? 'https://api.deepseek.com/chat/completions'
            : 'https://api.openai.com/openai/v1/chat/completions'.replace('/openai/v1', '/v1');
      const model =
        provider === 'groq'
          ? 'openai/gpt-oss-20b'
          : provider === 'deepseek'
            ? 'deepseek-chat'
            : 'gpt-4o-mini';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model,
          temperature: params.temperature ?? 0.2,
          max_tokens: params.maxTokens ?? 1400,
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return { ok: false, modelId: `byok:${model}`, rawText: '', error: `BYOK ${provider} HTTP ${res.status}` };
      const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
      const clean = extractFirstJsonObject(json.choices?.[0]?.message?.content ?? '');
      return { ok: true, modelId: `byok:${model}`, rawText: clean, parsed: JSON.parse(clean) };
    }

    if (provider === 'anthropic') {
      const model = 'claude-3-5-haiku-latest';
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: params.maxTokens ?? 1400,
          temperature: params.temperature ?? 0.2,
          system: params.systemPrompt,
          messages: [{ role: 'user', content: params.userPrompt }],
        }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return { ok: false, modelId: `byok:${model}`, rawText: '', error: `BYOK anthropic HTTP ${res.status}` };
      const json = (await res.json()) as { content?: { text?: string }[] };
      const clean = extractFirstJsonObject(json.content?.[0]?.text ?? '');
      return { ok: true, modelId: `byok:${model}`, rawText: clean, parsed: JSON.parse(clean) };
    }

    // gemini
    const model = 'gemini-2.5-flash';
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: params.systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
          generationConfig: {
            temperature: params.temperature ?? 0.2,
            maxOutputTokens: params.maxTokens ?? 1400,
            responseMimeType: 'application/json',
          },
        }),
        signal: ctrl.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return { ok: false, modelId: `byok:${model}`, rawText: '', error: `BYOK gemini HTTP ${res.status}` };
    const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    const clean = extractFirstJsonObject(json.candidates?.[0]?.content?.parts?.[0]?.text ?? '');
    return { ok: true, modelId: `byok:${model}`, rawText: clean, parsed: JSON.parse(clean) };
  } catch (err) {
    clearTimeout(timer);
    return { ok: false, modelId: `byok:${provider}`, rawText: '', error: `BYOK error: ${String(err).slice(0, 120)}` };
  }
}

/**
 * Unified Free-Tier Cloud LLM JSON Router (used automatically when local Ollama is offline, e.g. on Render Free):
 *   1) Groq API (`GROQ_API_KEY`) — no credit card required, ultra-fast open-weight models
 *   2) Google AI Studio (`GEMINI_API_KEY`) — no credit card required, gemini-2.5-flash JSON mode
 *   3) Hugging Face Inference Router (`HF_TOKEN`) — fallback if credits/PRO available
 */
export async function callCloudFreeLlmJson(params: {
  modelAlias: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<{
  ok: boolean;
  provider: 'live_groq' | 'live_gemini' | 'live_hf' | 'none';
  modelId: string;
  rawText: string;
  parsed?: unknown;
  error?: string;
}> {
  const errors: string[] = [];

  // 1) Groq Free Tier (OpenAI-compatible — Fast AI uses 20B, Deep AI uses 120B reasoning!)
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const customGroq = process.env.GROQ_MODEL?.trim();
    const isDeepMode = params.modelAlias === 'gpt-oss:20b';
    const groqCandidates = Array.from(
      new Set(
        [
          customGroq,
          ...(isDeepMode
            ? ['openai/gpt-oss-120b', 'openai/gpt-oss-20b']
            : ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']),
          'llama-3.1-8b-instant',
          'llama-3.3-70b-versatile',
        ].filter(Boolean) as string[]
      )
    );

    for (const modelId of groqCandidates) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 25000);
        const res = await fetch(`${GROQ_API_BASE}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${groqKey}`,
          },
          body: JSON.stringify({
            model: modelId,
            temperature: params.temperature ?? 0.2,
            max_tokens: Math.max(params.maxTokens ?? 1800, 1800),
            response_format: { type: 'json_object' },
            messages: [
              { role: 'system', content: params.systemPrompt },
              { role: 'user', content: params.userPrompt },
            ],
          }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!res.ok) {
          const errBody = await res.text().catch(() => '');
          errors.push(`Groq HTTP ${res.status} (${modelId}): ${errBody.slice(0, 140)}`);
          continue;
        }
        const json = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const rawText = json.choices?.[0]?.message?.content ?? '';
        const cleanJson = extractFirstJsonObject(rawText);
        const parsed = JSON.parse(cleanJson);
        return {
          ok: true,
          provider: 'live_groq',
          modelId: `groq:${modelId}`,
          rawText: cleanJson,
          parsed,
        };
      } catch (e) {
        errors.push(`Groq error (${modelId}): ${String(e).slice(0, 120)}`);
      }
    }
  }

  // 2) Google AI Studio Gemini Free Tier
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (geminiKey) {
    const customGemini = process.env.GEMINI_COACH_MODEL?.trim();
    const geminiCandidates = Array.from(
      new Set([customGemini, 'gemini-2.5-flash', 'gemini-2.0-flash'].filter(Boolean) as string[])
    );

    for (const modelId of geminiCandidates) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 25000);
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${encodeURIComponent(geminiKey)}`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: params.systemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: params.userPrompt }] }],
            generationConfig: {
              temperature: params.temperature ?? 0.2,
              maxOutputTokens: Math.max(params.maxTokens ?? 1400, 1200),
              responseMimeType: 'application/json',
            },
          }),
          signal: ctrl.signal,
        });
        clearTimeout(timer);
        if (!res.ok) {
          const errBody = await res.text().catch(() => '');
          errors.push(`Gemini HTTP ${res.status} (${modelId}): ${errBody.slice(0, 140)}`);
          continue;
        }
        const json = (await res.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const cleanJson = extractFirstJsonObject(rawText);
        const parsed = JSON.parse(cleanJson);
        return {
          ok: true,
          provider: 'live_gemini',
          modelId: `gemini:${modelId}`,
          rawText: cleanJson,
          parsed,
        };
      } catch (e) {
        errors.push(`Gemini error (${modelId}): ${String(e).slice(0, 120)}`);
      }
    }
  }

  // 3) Hugging Face Inference Router
  if (process.env.HF_TOKEN?.trim()) {
    const hf = await callHuggingFaceRouterJson(params);
    if (hf.ok && hf.parsed) {
      return {
        ok: true,
        provider: 'live_hf',
        modelId: hf.modelId,
        rawText: hf.rawText,
        parsed: hf.parsed,
      };
    }
    if (hf.error) errors.push(hf.error);
  }

  return {
    ok: false,
    provider: 'none',
    modelId: params.modelAlias,
    rawText: '',
    error: errors.join(' | ') || 'No cloud LLM key configured (set GROQ_API_KEY or GEMINI_API_KEY)',
  };
}

function resolveHfModelId(localAlias: string): string {
  if (localAlias.toLowerCase().startsWith('gpt-oss')) {
    return process.env.HF_MODEL_DEEP ?? 'openai/gpt-oss-20b';
  }
  return process.env.HF_MODEL_FAST ?? 'Qwen/Qwen3.5-9B';
}

function extractFirstJsonObject(raw: string): string {
  const stripped = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = stripped.indexOf('{');
  const end = stripped.lastIndexOf('}');
  if (start >= 0 && end > start) return stripped.slice(start, end + 1);
  return stripped;
}

/**
 * Calls Hugging Face Inference Router (OpenAI-compatible `/chat/completions`) using `HF_TOKEN`.
 * Automatically powers Qwen/Qwen3.5-9B, openai/gpt-oss-20b, and Qwen/Qwen3-14B when deployed to Render / cloud!
 */
export async function callHuggingFaceRouterJson(params: {
  modelAlias: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<{ ok: boolean; modelId: string; rawText: string; parsed?: unknown; error?: string }> {
  const token = process.env.HF_TOKEN?.trim();
  if (!token) return { ok: false, modelId: params.modelAlias, rawText: '', error: 'HF_TOKEN not set' };

  const primaryId = resolveHfModelId(params.modelAlias);
  const fastFallback = process.env.HF_MODEL_FAST ?? 'Qwen/Qwen3.5-9B';
  const deepFallback = process.env.HF_MODEL_DEEP ?? 'openai/gpt-oss-20b';
  const candidates = Array.from(
    new Set([primaryId, fastFallback, deepFallback, 'Qwen/Qwen3-14B'])
  );

  let lastError = 'HF Inference Router call failed';

  for (const modelId of candidates) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 35000);
      const res = await fetch(`${HF_API_BASE}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          model: modelId,
          temperature: params.temperature ?? 0.2,
          max_tokens: Math.max(params.maxTokens ?? 1400, 1400),
          messages: [
            { role: 'system', content: params.systemPrompt },
            { role: 'user', content: params.userPrompt },
          ],
        }),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        lastError = `HF HTTP ${res.status} (${modelId}): ${errBody.slice(0, 180)}`;
        continue;
      }

      const json = (await res.json()) as {
        choices?: { message?: { content?: string; reasoning_content?: string } }[];
      };
      const msg = json.choices?.[0]?.message;
      const rawText = (msg?.content ?? '').trim() || (msg?.reasoning_content ?? '').trim();
      const cleanJson = extractFirstJsonObject(rawText);
      const parsed = JSON.parse(cleanJson);
      return { ok: true, modelId: `hf:${modelId}`, rawText: cleanJson, parsed };
    } catch (e) {
      lastError = `HF error (${modelId}): ${String(e).slice(0, 180)}`;
    }
  }
  return { ok: false, modelId: primaryId, rawText: '', error: lastError };
}

const RUBRIC_SYSTEM_PREFIX = `You are a strict IELTS/TOEFL/GRE English writing rubric coach.
Return ONLY valid JSON matching the schema.
HARD RULES:
1. Check explicitly whether the essay includes a clear counterargument / concession (e.g., "However", "Although", "Admittedly"). If missing, state it clearly in rubricNotes.task and add a concession in topFixes[0].
2. EVERY "original", "upgraded", "from", and "to" value MUST be 100% ENGLISH ONLY. NEVER translate English sentences into Korean!
3. When feedback language is Korean, write ONLY "rubricNotes.*", "topFixes[].reason", and "wordUpgrades[].note" in natural Korean.
4. For wordUpgrades, ONLY upgrade weak/informal words (e.g., "very good" -> "beneficial", "helps reduce" -> "mitigates", "many people think" -> "proponents argue"). NEVER downgrade strong academic verbs like "prioritize" or "debating".
5. Do NOT guarantee score increases. Keep phrasing natural (+0.5 band step, no ornate over-editing).`;

// Topic-isolated 1-shot example (museums — intentionally unrelated to energy/tech/education prompts to prevent copy leakage)
const ONE_SHOT_KO_EXAMPLE = `Example valid JSON output format ONLY (NEVER copy text from this museum example; analyze ONLY the student's actual essay below):
{
  "estimatedBand": 6.0,
  "rubricNotes": {
    "task": "주장은 분명하나 반대 입장(반론) 검토가 빠져 있어 논리 깊이가 제한됩니다.",
    "coherence": "문단 전환은 무난하지만 결론이 다소 일반적입니다.",
    "lexical": "'very good', 'helps keep' 같은 기초 표현을 학술 어휘로 다듬으면 좋습니다.",
    "grammar": "단문 나열 대신 양보절·분사구문을 1~2회 활용하면 문법 폭이 넓어집니다."
  },
  "topFixes": [
    {
      "original": "Museums should be free, and it helps keep culture alive for young visitors.",
      "upgraded": "Although waiving admission fees strains municipal budgets, free museum access broadens cultural participation among young visitors.",
      "reason": "양보절(Although)로 누락된 반론을 보강하고 구어체 표현을 학술 표현으로 정밀화했습니다."
    }
  ],
  "wordUpgrades": [
    {
      "from": "very good",
      "to": "substantially beneficial",
      "note": "모호한 구어체 표현을 학술적 형용사로 한 단계 높였습니다."
    }
  ]
}`;

export async function getOllamaServerStatus(): Promise<LocalLlmStatus> {
  const localSubscriptionClis = await detectInstalledLocalClis();
  const isCloudDeployment = !isLocalCliBridgeAllowed();
  const fallback: LocalLlmStatus = {
    online: localSubscriptionClis.length > 0,
    endpoint:
      localSubscriptionClis.length > 0
        ? `Local Subscription CLI (${localSubscriptionClis.join(', ')})`
        : OLLAMA_HOST,
    installedModels: [],
    commercialReadyModels: [],
    recommendedFast: 'qwen3:8b',
    recommendedCoach: 'qwen3:8b',
    recommendedDeep: 'gpt-oss:20b',
    localSubscriptionClis,
    isCloudDeployment,
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    const res = await fetch(`${OLLAMA_HOST}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return fallback;

    const json = (await res.json()) as { models?: { name: string }[] };
    const installed = (json.models ?? []).map((m) => m.name);
    const top2 = installed.filter(
      (m) => m === 'qwen3:8b' || m === 'gpt-oss:20b'
    );

    return {
      online: true,
      endpoint: OLLAMA_HOST,
      installedModels: top2,
      commercialReadyModels: top2,
      recommendedFast: 'qwen3:8b',
      recommendedCoach: 'qwen3:8b',
      recommendedDeep: 'gpt-oss:20b',
      localSubscriptionClis,
      isCloudDeployment,
    };
  } catch {
    if (process.env.GROQ_API_KEY?.trim()) {
      return {
        online: true,
        endpoint: `Groq Free API (${process.env.GROQ_MODEL ?? 'llama-3.3-70b / gpt-oss-20b'})`,
        installedModels: ['qwen3:8b', 'gpt-oss:20b'],
        commercialReadyModels: ['qwen3:8b', 'gpt-oss:20b'],
        recommendedFast: 'qwen3:8b',
        recommendedCoach: 'qwen3:8b',
        recommendedDeep: 'gpt-oss:20b',
        localSubscriptionClis,
        isCloudDeployment,
      };
    }
    if (process.env.GEMINI_API_KEY?.trim()) {
      return {
        online: true,
        endpoint: `Google Gemini Free API (${process.env.GEMINI_COACH_MODEL ?? 'gemini-2.5-flash'})`,
        installedModels: ['qwen3:8b', 'gpt-oss:20b'],
        commercialReadyModels: ['qwen3:8b', 'gpt-oss:20b'],
        recommendedFast: 'qwen3:8b',
        recommendedCoach: 'qwen3:8b',
        recommendedDeep: 'gpt-oss:20b',
        localSubscriptionClis,
        isCloudDeployment,
      };
    }
    if (process.env.HF_TOKEN?.trim()) {
      return {
        online: true,
        endpoint: `Hugging Face Inference (${resolveHfModelId('qwen3:8b')})`,
        installedModels: ['qwen3:8b', 'gpt-oss:20b'],
        commercialReadyModels: ['qwen3:8b', 'gpt-oss:20b'],
        recommendedFast: 'qwen3:8b',
        recommendedCoach: 'qwen3:8b',
        recommendedDeep: 'gpt-oss:20b',
        localSubscriptionClis,
        isCloudDeployment,
      };
    }
    return fallback;
  }
}

export async function callLocalOllamaWritingCoach(params: {
  sanitizedEssay: string;
  model: string;
  policy: PersonalizationPolicy;
  lang: 'ko' | 'en';
  measureStreamTtft?: boolean;
  localCli?: LocalCliProvider | null;
  byok?: ByokCredentials | null;
}): Promise<StatelessLlmCallResult> {
  const t0 = performance.now();
  const maxFixes = params.policy.feedbackDepth === 'top2' ? 2 : 4;
  const outputLang =
    params.lang === 'ko'
      ? 'Korean (STRICTLY Korean for rubricNotes/reason/note; STRICTLY English for original/upgraded/from/to)'
      : 'English';

  const userPrompt = [
    params.lang === 'ko' ? ONE_SHOT_KO_EXAMPLE : '',
    `--- NOW EVALUATE THIS ESSAY ---`,
    `Exam: ${params.policy.exam}`,
    `Return at most ${maxFixes} topFixes.`,
    `Word upgrades: ${params.policy.wordUpgradeEnabled ? '2 items (weak informal words only!)' : 'empty array []'}`,
    `Feedback language: ${outputLang}`,
    `Essay:\n"""\n${params.sanitizedEssay}\n"""`,
  ]
    .filter(Boolean)
    .join('\n\n');

  // 0a) Personal Local Subscription CLI (strictly local-only!)
  if (params.localCli) {
    const cli = await callLocalSubscriptionCliJson({
      provider: params.localCli,
      systemPrompt: RUBRIC_SYSTEM_PREFIX,
      userPrompt,
    });
    if (cli.ok && cli.parsed) {
      return {
        mode: 'live_local_cli',
        model: cli.modelId,
        content: cli.rawText,
        parsed: sanitizeWritingCoachOutput(
          cli.parsed as Parameters<typeof sanitizeWritingCoachOutput>[0]
        ),
        latencyMs: Math.round(performance.now() - t0),
      };
    }
  }

  // 0b) Ephemeral BYOK Pass-Through (never logged or persisted)
  if (params.byok) {
    const byokRes = await callByokLlmJson({
      byok: params.byok,
      systemPrompt: RUBRIC_SYSTEM_PREFIX,
      userPrompt,
      maxTokens: 1300,
      temperature: 0.15,
    });
    if (byokRes.ok && byokRes.parsed) {
      return {
        mode: 'live_byok',
        model: byokRes.modelId,
        content: byokRes.rawText,
        parsed: sanitizeWritingCoachOutput(
          byokRes.parsed as Parameters<typeof sanitizeWritingCoachOutput>[0]
        ),
        latencyMs: Math.round(performance.now() - t0),
      };
    }
  }

  // Model-aware optimal Ollama parameters:
  // - gpt-oss:20b uses `think: 'low'` + `num_predict: 2048` so reasoning never truncates JSON!
  // - qwen3:* uses `think: false` for fast direct structured output
  // - non-reasoning models (qwen2.5, mistral, phi3.5) omit `think`
  const lowerModel = params.model.toLowerCase();
  const isGptOss = lowerModel.startsWith('gpt-oss');
  const isQwen3 = lowerModel.startsWith('qwen3');

  const requestBody: Record<string, unknown> = {
    model: params.model,
    stream: Boolean(params.measureStreamTtft),
    format: WRITING_COACH_JSON_SCHEMA,
    options: {
      temperature: 0.15,
      num_predict: isGptOss ? 2048 : 850,
    },
    messages: [
      { role: 'system', content: RUBRIC_SYSTEM_PREFIX },
      { role: 'user', content: userPrompt },
    ],
  };

  if (isGptOss) {
    requestBody.think = 'low';
  } else if (isQwen3) {
    requestBody.think = false;
  }

  try {
    const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    });

    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status}`);
    }

    let raw = '';
    let ttftMs: number | undefined;

    if (params.measureStreamTtft && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const chunk = JSON.parse(line) as { message?: { content?: string } };
            const tok = chunk.message?.content ?? '';
            if (tok.length > 0) {
              if (ttftMs === undefined) {
                ttftMs = Math.round(performance.now() - t0);
              }
              raw += tok;
            }
          } catch {
            // ignore partial line
          }
        }
      }
    } else {
      const json = (await res.json()) as { message?: { content?: string } };
      raw = json.message?.content ?? '';
    }

    const rawParsed = JSON.parse(raw);
    const parsed = sanitizeWritingCoachOutput(rawParsed);

    return {
      mode: 'live_ollama',
      model: params.model,
      content: raw,
      parsed,
      ttftMs,
      latencyMs: Math.round(performance.now() - t0),
    };
  } catch (err) {
    const cloud = await callCloudFreeLlmJson({
      modelAlias: params.model,
      systemPrompt: RUBRIC_SYSTEM_PREFIX,
      userPrompt,
      maxTokens: 1300,
      temperature: 0.15,
    });
    if (cloud.ok && cloud.parsed && cloud.provider !== 'none') {
      return {
        mode: cloud.provider,
        model: cloud.modelId,
        content: cloud.rawText,
        parsed: sanitizeWritingCoachOutput(
          cloud.parsed as Parameters<typeof sanitizeWritingCoachOutput>[0]
        ),
        latencyMs: Math.round(performance.now() - t0),
      };
    }
    return {
      mode: 'simulated',
      model: params.model,
      latencyMs: Math.round(performance.now() - t0),
      error: hasAnyCloudFreeKey() ? cloud.error : String(err),
    };
  }
}

export async function callLocalSpeakingCoach(params: {
  exam: string;
  prompt: string;
  transcript: string;
  model: string;
  lang: 'ko' | 'en';
  localCli?: LocalCliProvider | null;
  byok?: ByokCredentials | null;
}): Promise<{
  ok: boolean;
  modelUsed: string;
  latencyMs: number;
  feedback?: {
    estimatedBand: number;
    strengthNote: string;
    improvementNote: string;
    upgradedAnswer: string;
    followUpQuestion: string;
  };
  error?: string;
}> {
  const t0 = performance.now();
  const speakingSysPrompt = `You are an official ${params.exam.toUpperCase()} Speaking examiner. Return ONLY valid JSON with keys: estimatedBand (number), strengthNote (${params.lang === 'ko' ? 'Korean' : 'English'}), improvementNote (${params.lang === 'ko' ? 'Korean' : 'English'}), upgradedAnswer (ENGLISH ONLY), followUpQuestion (ENGLISH ONLY).`;
  const speakingUserPrompt = `Examiner Prompt: ${params.prompt}\nCandidate Spoken Answer: ${params.transcript}`;

  if (params.localCli) {
    const cli = await callLocalSubscriptionCliJson({
      provider: params.localCli,
      systemPrompt: speakingSysPrompt,
      userPrompt: speakingUserPrompt,
    });
    if (cli.ok && cli.parsed) {
      return {
        ok: true,
        modelUsed: cli.modelId,
        latencyMs: Math.round(performance.now() - t0),
        feedback: cli.parsed as {
          estimatedBand: number;
          strengthNote: string;
          improvementNote: string;
          upgradedAnswer: string;
          followUpQuestion: string;
        },
      };
    }
  }
  if (params.byok) {
    const byokRes = await callByokLlmJson({
      byok: params.byok,
      systemPrompt: speakingSysPrompt,
      userPrompt: speakingUserPrompt,
      maxTokens: 900,
      temperature: 0.25,
    });
    if (byokRes.ok && byokRes.parsed) {
      return {
        ok: true,
        modelUsed: byokRes.modelId,
        latencyMs: Math.round(performance.now() - t0),
        feedback: byokRes.parsed as {
          estimatedBand: number;
          strengthNote: string;
          improvementNote: string;
          upgradedAnswer: string;
          followUpQuestion: string;
        },
      };
    }
  }
  const schema = {
    type: 'object',
    properties: {
      estimatedBand: { type: 'number' },
      strengthNote: { type: 'string' },
      improvementNote: { type: 'string' },
      upgradedAnswer: {
        type: 'string',
        description: 'STRICTLY ENGLISH ONLY natural spoken upgrade (2-3 concise sentences).',
      },
      followUpQuestion: {
        type: 'string',
        description: 'STRICTLY ENGLISH ONLY natural examiner follow-up question (1 sentence).',
      },
    },
    required: [
      'estimatedBand',
      'strengthNote',
      'improvementNote',
      'upgradedAnswer',
      'followUpQuestion',
    ],
  };

  const lowerModel = params.model.toLowerCase();
  const isGptOss = lowerModel.startsWith('gpt-oss');
  const isQwen3 = lowerModel.startsWith('qwen3');

  const body: Record<string, unknown> = {
    model: params.model,
    stream: false,
    format: schema,
    options: { temperature: 0.25, num_predict: isGptOss ? 1400 : 600 },
    messages: [
      {
        role: 'system',
        content: `You are an official ${params.exam.toUpperCase()} Speaking examiner.
Return strict JSON.
Rules:
1. Write strengthNote and improvementNote in ${params.lang === 'ko' ? 'Korean' : 'English'}.
2. Write upgradedAnswer and followUpQuestion STRICTLY in natural spoken ENGLISH (never Korean).
3. followUpQuestion must directly reference the candidate's response and sound like a real human examiner.`,
      },
      {
        role: 'user',
        content: `Examiner Prompt: ${params.prompt}\nCandidate Spoken Answer: ${params.transcript}`,
      },
    ],
  };
  if (isGptOss) body.think = 'low';
  else if (isQwen3) body.think = false;

  try {
    const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status}`);
    }
    const json = (await res.json()) as { message?: { content?: string } };
    const parsed = JSON.parse(json.message?.content ?? '{}');
    return {
      ok: true,
      modelUsed: params.model,
      latencyMs: Math.round(performance.now() - t0),
      feedback: parsed,
    };
  } catch (err) {
    const cloud = await callCloudFreeLlmJson({
      modelAlias: params.model,
      systemPrompt: `You are an official ${params.exam.toUpperCase()} Speaking examiner. Return ONLY valid JSON with keys: estimatedBand (number), strengthNote (${params.lang === 'ko' ? 'Korean' : 'English'}), improvementNote (${params.lang === 'ko' ? 'Korean' : 'English'}), upgradedAnswer (ENGLISH ONLY), followUpQuestion (ENGLISH ONLY).`,
      userPrompt: `Examiner Prompt: ${params.prompt}\nCandidate Spoken Answer: ${params.transcript}`,
      maxTokens: 900,
      temperature: 0.25,
    });
    if (cloud.ok && cloud.parsed) {
      return {
        ok: true,
        modelUsed: cloud.modelId,
        latencyMs: Math.round(performance.now() - t0),
        feedback: cloud.parsed as {
          estimatedBand: number;
          strengthNote: string;
          improvementNote: string;
          upgradedAnswer: string;
          followUpQuestion: string;
        },
      };
    }
    return {
      ok: false,
      modelUsed: params.model,
      latencyMs: Math.round(performance.now() - t0),
      error: hasAnyCloudFreeKey() ? cloud.error : String(err),
    };
  }
}

export async function callLocalWeaknessAnalyzer(params: {
  exam: string;
  model: string;
  attempts: {
    section: string;
    patternTag: string;
    correct: boolean;
    elapsedSec: number;
    paceLimitSec: number;
  }[];
  lang: 'ko' | 'en';
  localCli?: LocalCliProvider | null;
  byok?: ByokCredentials | null;
}): Promise<{
  ok: boolean;
  modelUsed: string;
  latencyMs: number;
  diagnosis?: {
    summary: string;
    topWeakPatterns: { pattern: string; rootCause: string; actionRule: string }[];
    nextStudyOrder: string;
  };
  error?: string;
}> {
  const t0 = performance.now();
  const weakSysPrompt = `You are an exam diagnostic analyst for ${params.exam.toUpperCase()}. Output ONLY valid JSON in ${params.lang === 'ko' ? 'Korean' : 'English'} with keys: summary (string), topWeakPatterns ([{pattern, rootCause, actionRule}]), nextStudyOrder (string).`;
  const weakUserPrompt = `Accumulated learner attempts:\n${JSON.stringify(params.attempts, null, 2)}`;

  if (params.localCli) {
    const cli = await callLocalSubscriptionCliJson({
      provider: params.localCli,
      systemPrompt: weakSysPrompt,
      userPrompt: weakUserPrompt,
    });
    if (cli.ok && cli.parsed) {
      return {
        ok: true,
        modelUsed: cli.modelId,
        latencyMs: Math.round(performance.now() - t0),
        diagnosis: cli.parsed as {
          summary: string;
          topWeakPatterns: { pattern: string; rootCause: string; actionRule: string }[];
          nextStudyOrder: string;
        },
      };
    }
  }
  if (params.byok) {
    const byokRes = await callByokLlmJson({
      byok: params.byok,
      systemPrompt: weakSysPrompt,
      userPrompt: weakUserPrompt,
      maxTokens: 1000,
      temperature: 0.2,
    });
    if (byokRes.ok && byokRes.parsed) {
      return {
        ok: true,
        modelUsed: byokRes.modelId,
        latencyMs: Math.round(performance.now() - t0),
        diagnosis: byokRes.parsed as {
          summary: string;
          topWeakPatterns: { pattern: string; rootCause: string; actionRule: string }[];
          nextStudyOrder: string;
        },
      };
    }
  }
  const schema = {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      topWeakPatterns: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            pattern: { type: 'string' },
            rootCause: { type: 'string' },
            actionRule: { type: 'string' },
          },
          required: ['pattern', 'rootCause', 'actionRule'],
        },
      },
      nextStudyOrder: { type: 'string' },
    },
    required: ['summary', 'topWeakPatterns', 'nextStudyOrder'],
  };

  const lowerModel = params.model.toLowerCase();
  const isGptOss = lowerModel.startsWith('gpt-oss');
  const isQwen3 = lowerModel.startsWith('qwen3');

  const body: Record<string, unknown> = {
    model: params.model,
    stream: false,
    format: schema,
    options: { temperature: 0.2, num_predict: isGptOss ? 1600 : 700 },
    messages: [
      {
        role: 'system',
        content: `You are an exam diagnostic analyst for ${params.exam.toUpperCase()}. Analyze the learner's accumulated attempt log (accuracy + elapsedSec vs paceLimitSec) and output strict JSON in ${params.lang === 'ko' ? 'Korean' : 'English'}. Focus on concrete recurring error patterns and exact exam rules to practice next.`,
      },
      {
        role: 'user',
        content: `Accumulated learner attempts:\n${JSON.stringify(params.attempts, null, 2)}`,
      },
    ],
  };
  if (isGptOss) body.think = 'low';
  else if (isQwen3) body.think = false;

  try {
    const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status}`);
    }
    const json = (await res.json()) as { message?: { content?: string } };
    const parsed = JSON.parse(json.message?.content ?? '{}');
    return {
      ok: true,
      modelUsed: params.model,
      latencyMs: Math.round(performance.now() - t0),
      diagnosis: parsed,
    };
  } catch (err) {
    const cloud = await callCloudFreeLlmJson({
      modelAlias: params.model,
      systemPrompt: `You are an exam diagnostic analyst for ${params.exam.toUpperCase()}. Output ONLY valid JSON in ${params.lang === 'ko' ? 'Korean' : 'English'} with keys: summary (string), topWeakPatterns ([{pattern, rootCause, actionRule}]), nextStudyOrder (string).`,
      userPrompt: `Accumulated learner attempts:\n${JSON.stringify(params.attempts, null, 2)}`,
      maxTokens: 1000,
      temperature: 0.2,
    });
    if (cloud.ok && cloud.parsed) {
      return {
        ok: true,
        modelUsed: cloud.modelId,
        latencyMs: Math.round(performance.now() - t0),
        diagnosis: cloud.parsed as {
          summary: string;
          topWeakPatterns: { pattern: string; rootCause: string; actionRule: string }[];
          nextStudyOrder: string;
        },
      };
    }
    return {
      ok: false,
      modelUsed: params.model,
      latencyMs: Math.round(performance.now() - t0),
      error: hasAnyCloudFreeKey() ? cloud.error : String(err),
    };
  }
}

export async function callStatelessWritingLlm(params: {
  sanitizedEssay: string;
  policy: PersonalizationPolicy;
  preferredLocalModel?: string;
  lang?: 'ko' | 'en';
}): Promise<StatelessLlmCallResult> {
  const t0 = performance.now();

  // 1) Try Local Open-Weight Ollama first if running
  const localStatus = await getOllamaServerStatus();
  if (localStatus.online && localStatus.commercialReadyModels.length > 0) {
    const chosen = params.preferredLocalModel ?? localStatus.recommendedCoach;
    if (evaluateLocalModelLicense(chosen).commercialSafe) {
      const localRes = await callLocalOllamaWritingCoach({
        sanitizedEssay: params.sanitizedEssay,
        model: chosen,
        policy: params.policy,
        lang: params.lang ?? 'ko',
      });
      if (
        localRes.mode === 'live_ollama' ||
        localRes.mode === 'live_groq' ||
        localRes.mode === 'live_gemini' ||
        localRes.mode === 'live_hf'
      ) {
        return localRes;
      }
    }
  }

  // 2) Cloud stateless fallback when API keys exist
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  if (openaiKey) {
    try {
      const model = process.env.OPENAI_COACH_MODEL ?? 'gpt-4o-mini';
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: RUBRIC_SYSTEM_PREFIX },
            {
              role: 'user',
              content: JSON.stringify({
                exam: params.policy.exam,
                feedbackDepth: params.policy.feedbackDepth,
                wordUpgradeEnabled: params.policy.wordUpgradeEnabled,
                essay: params.sanitizedEssay,
              }),
            },
          ],
        }),
      });
      const json = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return {
        mode: 'live_openai',
        model,
        content: json.choices?.[0]?.message?.content,
        latencyMs: Math.round(performance.now() - t0),
      };
    } catch (err) {
      return {
        mode: 'simulated',
        model: 'fallback-local',
        latencyMs: Math.round(performance.now() - t0),
        error: String(err),
      };
    }
  }

  if (geminiKey) {
    try {
      const model = process.env.GEMINI_COACH_MODEL ?? 'gemini-2.5-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: `${RUBRIC_SYSTEM_PREFIX}\n\nExam: ${params.policy.exam}\nDepth: ${params.policy.feedbackDepth}\nEssay:\n${params.sanitizedEssay}`,
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      return {
        mode: 'live_gemini',
        model,
        content: json.candidates?.[0]?.content?.parts?.[0]?.text,
        latencyMs: Math.round(performance.now() - t0),
      };
    } catch (err) {
      return {
        mode: 'simulated',
        model: 'fallback-local',
        latencyMs: Math.round(performance.now() - t0),
        error: String(err),
      };
    }
  }

  return {
    mode: 'simulated',
    model: 'local-heuristic-preview',
    latencyMs: Math.round(performance.now() - t0),
  };
}
