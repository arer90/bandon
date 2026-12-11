import express from 'express';
import cors from 'cors';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  DEFAULT_GATEWAY_CONFIG,
  DEFAULT_POLICY,
  INITIAL_HERMES_MEMORY,
} from '../src/data/bandonData';
import {
  checkOpenContentLicense,
  maskPII,
  runProtectedJevCall,
} from '../src/engines/aiGateway';
import {
  runHermesCoachChat,
  runManagedWritingCoach,
} from '../src/engines/agentsApi';
import {
  callByokLlmJson,
  callCloudFreeLlmJson,
  callLocalOllamaWritingCoach,
  callLocalSpeakingCoach,
  callLocalWeaknessAnalyzer,
  callStatelessWritingLlm,
  getOllamaServerStatus,
  type ByokCredentials,
  type ByokProvider,
} from './llmClient';
import {
  callLocalSubscriptionCliJson,
  isLocalCliBridgeAllowed,
  parseRequestedLocalCli,
  type LocalCliProvider,
} from './localCliBridge';
import { evaluateLocalModelLicense } from '../src/engines/localLlm';
import { runJevSystemOne } from '../src/engines/jevSystemOne';
import type { GatewayConfig, JevRequest } from '../src/types/bandon';
import { checkRateLimit, getGatewayTelemetry, guardPublicLlmInput } from './gateway';
import { mountAgentApiRoutes } from './agentApi';
import { mountMcpExtensionRoutes } from './mcpExtension';

const execFileAsync = promisify(execFile);
const ttsAudioCache = new Map<string, { buf: Buffer; contentType: string }>();
const OLLAMA_HOST = process.env.OLLAMA_HOST ?? 'http://127.0.0.1:11434';

const DEFAULT_ALLOWED_ORIGINS = new Set([
  'https://bandon.onrender.com',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8787',
  'http://127.0.0.1:8787',
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ...(process.env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
]);

function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;
  if (DEFAULT_ALLOWED_ORIGINS.has(origin)) return true;
  if (/^https:\/\/bandon[a-z0-9-]*\.vercel\.app$/i.test(origin)) return true;
  return false;
}

const VALID_BYOK_PROVIDERS = new Set<string>(['openai', 'anthropic', 'gemini', 'groq']);

function extractRequestAiOverrides(req: express.Request): {
  localCli: LocalCliProvider | null;
  byok: ByokCredentials | null;
  cliBlockedOnCloud: boolean;
} {
  const requestedCli = parseRequestedLocalCli(req.headers['x-bandon-local-cli']);
  if (requestedCli && !isLocalCliBridgeAllowed()) {
    return { localCli: null, byok: null, cliBlockedOnCloud: true };
  }
  const rawProv = String(req.headers['x-bandon-user-provider'] ?? '').trim().toLowerCase();
  const rawKey = String(req.headers['x-bandon-user-api-key'] ?? '').trim();
  const byok: ByokCredentials | null =
    VALID_BYOK_PROVIDERS.has(rawProv) && rawKey.length >= 10
      ? { provider: rawProv as ByokProvider, apiKey: rawKey }
      : null;
  return { localCli: requestedCli, byok, cliBlockedOnCloud: false };
}

function mergeServerSafeGatewayConfig(clientCfg?: Partial<GatewayConfig>): GatewayConfig {
  return {
    ...gatewayConfig,
    ...(clientCfg ?? {}),
    // Server security invariants cannot be disabled by client payloads
    piiMaskingEnabled: true,
    promptInjectionShield: true,
    licenseWhitelistStrict: true,
  };
}

export function validateGeneratedMcq(
  candidate: unknown
): {
  title: string;
  passage: string;
  question: string;
  choices: { key: string; text: string }[];
  correctAnswer: string;
  evidenceSpan: string;
  explanationKo: string;
  explanationEn: string;
} | null {
  if (!candidate || typeof candidate !== 'object') return null;
  const obj = candidate as Record<string, unknown>;
  const title = String(obj.title ?? '').trim();
  const passage = String(obj.passage ?? '').trim();
  const question = String(obj.question ?? '').trim();
  if (title.length < 4 || passage.length < 40 || question.length < 10) return null;
  if (!Array.isArray(obj.choices) || obj.choices.length !== 4) return null;

  const choices: { key: string; text: string }[] = [];
  const seenKeys = new Set<string>();
  for (const rawChoice of obj.choices) {
    if (!rawChoice || typeof rawChoice !== 'object') return null;
    const c = rawChoice as Record<string, unknown>;
    const key = String(c.key ?? '').trim().toUpperCase();
    const text = String(c.text ?? '').trim();
    if (!/^[A-D]$/.test(key) || seenKeys.has(key) || text.length < 2) return null;
    seenKeys.add(key);
    choices.push({ key, text });
  }

  const rawAns = String(obj.correctAnswer ?? '').trim();
  const ansMatch = rawAns.match(/^(?:answer\s*[:\-]\s*)?\(?([A-D])\)?(?:[\.\)\s]|$)/i);
  const normalizedAns = ansMatch ? ansMatch[1].toUpperCase() : '';
  if (!normalizedAns || !seenKeys.has(normalizedAns)) return null;

  return {
    title,
    passage,
    question,
    choices,
    correctAnswer: normalizedAns,
    evidenceSpan: String(obj.evidenceSpan ?? '').trim(),
    explanationKo: String(obj.explanationKo ?? '').trim(),
    explanationEn: String(obj.explanationEn ?? '').trim(),
  };
}

export const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=()');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noai');
  next();
});
app.use(
  cors({
    origin(origin, callback) {
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
  })
);
app.use(express.json({ limit: '256kb' }));

let gatewayConfig: GatewayConfig = { ...DEFAULT_GATEWAY_CONFIG };

app.get('/api/health', (_req, res) => {
  res.json({
    service: 'bandon-mvp-api',
    status: 'ok',
    stack: [
      'Jev System One (/api/v1/systemone)',
      'Managed Agents API (/api/v1/agents/sessions)',
      'AI Gateway (PII · Injection · ZDR · Failover)',
      'Hermes Personalized Agent Memory',
      'Flue Durable Execution Harness',
    ],
  });
});

// Jev System One Endpoint
app.post('/api/v1/systemone', (req, res) => {
  const payload = req.body as JevRequest;
  const result = runProtectedJevCall(payload, gatewayConfig);
  res.setHeader('X-BandOn-Gateway-Route', result.trace.route);
  res.setHeader('X-ZDR-Enforced', String(gatewayConfig.zeroDataRetention));
  res.status(result.ok ? 200 : 403).json(result);
});

// Local Open-Weight LLM Status (Ollama / vLLM — 0 cross-border transfer, $0/token)
app.get('/api/v1/local-llm/status', async (_req, res) => {
  const status = await getOllamaServerStatus();
  res.json(status);
});

// Real Human-Sounding Neural TTS Endpoint:
// Priority: 1) Kokoro-82M (:8790) -> 2) Neural edge-tts MP3 (en-US-Andrew/Ava, en-GB-Ryan/Sonia) -> 3) macOS say fallback
const EDGE_VOICE_MAP: Record<string, string> = {
  us_female: 'en-US-AvaMultilingualNeural',
  us_male: 'en-US-AndrewMultilingualNeural',
  uk_female: 'en-GB-SoniaNeural',
  uk_male: 'en-GB-RyanNeural',
};

const MAC_VOICE_MAP: Record<string, string> = {
  us_female: 'Samantha',
  us_male: 'Reed (영어(미국))',
  uk_female: 'Karen',
  uk_male: 'Daniel (영어(영국))',
};

app.post('/api/v1/tts/speak', async (req, res) => {
  const rl = checkRateLimit(req.ip || 'local');
  if (!rl.allowed) {
    res.status(429).json({ error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.` });
    return;
  }
  const rawText = String(req.body?.text ?? '').trim();
  const accent = String(req.body?.accent ?? 'us_female');
  const speed = Math.min(1.3, Math.max(0.75, Number(req.body?.speed ?? 1.0)));

  if (!rawText) {
    res.status(400).json({ error: 'text required' });
    return;
  }

  const cleanText = rawText
    .replace(/\[[^\]]*\]/g, '')
    .replace(/(?:Advisor|Professor|Examiner|Student|Interviewer|Receptionist):\s*/gi, '')
    .replace(/^["“]|["”]$/g, '')
    .replace(/^-+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1800);

  const cacheKey = crypto
    .createHash('sha1')
    .update(`neural|${accent}|${speed.toFixed(2)}|${cleanText}`)
    .digest('hex');

  const cached = ttsAudioCache.get(cacheKey);
  if (cached) {
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('X-TTS-Engine', 'neural-cache-hit');
    res.send(cached.buf);
    return;
  }

  // 1) Try local Kokoro-82M if running on :8790
  try {
    const kokoroVoice =
      accent === 'us_male'
        ? 'am_michael'
        : accent === 'uk_female'
          ? 'bf_emma'
          : accent === 'uk_male'
            ? 'bm_george'
            : 'af_heart';
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 500);
    const kRes = await fetch('http://127.0.0.1:8790/v1/audio/speech', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: cleanText, voice: kokoroVoice, speed }),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (kRes.ok) {
      const buf = Buffer.from(await kRes.arrayBuffer());
      ttsAudioCache.set(cacheKey, { buf, contentType: 'audio/wav' });
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('X-TTS-Engine', 'kokoro-82m');
      res.send(buf);
      return;
    }
  } catch {
    // proceed to Neural edge-tts
  }

  // 2) Neural Human Voice via edge-tts (MP3)
  const tmpMp3 = path.join(os.tmpdir(), `bandon_neural_${cacheKey}.mp3`);
  const edgeVoice = EDGE_VOICE_MAP[accent] ?? 'en-US-AndrewMultilingualNeural';
  const ratePct = Math.round((speed - 1) * 100);
  const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

  try {
    await execFileAsync('uv', [
      'run',
      '--offline',
      '--with',
      'edge-tts',
      'edge-tts',
      '--voice',
      edgeVoice,
      `--rate=${rateStr}`,
      '--text',
      cleanText,
      '--write-media',
      tmpMp3,
    ]);
    const mp3Buf = await fs.readFile(tmpMp3);
    await fs.unlink(tmpMp3).catch(() => {});
    if (ttsAudioCache.size > 120) {
      const firstKey = ttsAudioCache.keys().next().value;
      if (firstKey) ttsAudioCache.delete(firstKey);
    }
    ttsAudioCache.set(cacheKey, { buf: mp3Buf, contentType: 'audio/mpeg' });
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Engine', `neural:${edgeVoice}`);
    res.send(mp3Buf);
    return;
  } catch {
    // Fallback to macOS say WAV if completely offline
  }

  const tmpFile = path.join(os.tmpdir(), `bandon_tts_${cacheKey}.wav`);
  const voiceName = MAC_VOICE_MAP[accent] ?? 'Samantha';
  const wpm = Math.round(175 * speed);

  try {
    await execFileAsync('/usr/bin/say', [
      '-v',
      voiceName,
      '-r',
      String(wpm),
      '--file-format=WAVE',
      '--data-format=LEI16@22050',
      '-o',
      tmpFile,
      '--',
      cleanText,
    ]);
    const wavBuf = await fs.readFile(tmpFile);
    await fs.unlink(tmpFile).catch(() => {});
    res.setHeader('Content-Type', 'audio/wav');
    res.setHeader('X-TTS-Engine', `macos-say:${voiceName}`);
    res.send(wavBuf);
  } catch {
    res.status(500).json({ error: 'TTS generation failed' });
  }
});

// Local Open-Weight LLM Speaking Coach + Dynamic Examiner Follow-Up (Protected by Server AI Gateway)
app.post('/api/v1/local-llm/speaking-coach', async (req, res) => {
  const { exam, prompt, transcript, model, lang } = req.body ?? {};
  const overrides = extractRequestAiOverrides(req);
  if (overrides.cliBlockedOnCloud) {
    res.status(403).json({ ok: false, error: 'Local subscription CLI mode is strictly local-only and disabled on cloud deployments.' });
    return;
  }
  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/local-llm/speaking-coach',
    exam: String(exam ?? 'toefl2026'),
    rawInput: String(transcript ?? ''),
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }
  const chosenModel = model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const out = await callLocalSpeakingCoach({
    exam: String(exam ?? 'toefl2026'),
    prompt: String(prompt ?? ''),
    transcript: gw.sanitizedText,
    model: chosenModel,
    lang: lang === 'en' ? 'en' : 'ko',
    localCli: overrides.localCli,
    byok: overrides.byok,
  });
  res.status(out.ok ? 200 : 503).json(out);
});

// Local Open-Weight LLM Personal Keyword + Grammar Template Co-Creator (Protected by Server AI Gateway)
app.post('/api/v1/local-llm/build-template', async (req, res) => {
  const { exam, skill, keywords, grammarPattern, tipTitle, model, lang } = req.body ?? {};
  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/local-llm/build-template',
    exam: String(exam ?? 'toefl2026'),
    rawInput: `${String(keywords ?? '')} ${String(grammarPattern ?? '')}`,
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }
  const chosenModel = model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const kwText = maskPII(String(keywords ?? 'empirical data and urban sustainability').trim()).sanitizedText;
  const grText = maskPII(String(grammarPattern ?? 'Admittedly, ..., however, ...').trim()).sanitizedText;
  const started = Date.now();

  try {
    const prompt = [
      `You are an expert ${String(exam ?? 'toefl2026').toUpperCase()} ${String(skill ?? 'writing')} coach.`,
      `Create ONE reusable, natural high-scoring English template sentence tailored to the learner's favorite keywords and familiar grammar structure.`,
      `Keywords: ${kwText}`,
      `Familiar Grammar Frame: ${grText}`,
      tipTitle ? `Strategy Tip Applied: ${String(tipTitle)}` : '',
      `Keep it flexible with at most 1 short placeholder like [topic] so the learner can reuse it across different prompts.`,
      `Return ONLY valid JSON: {"templateSentence":"...","usageTip":"short ${lang === 'en' ? 'English' : 'Korean'} tip (1 sentence)"}`,
    ].join('\n');

    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: chosenModel,
        stream: false,
        think: chosenModel === 'gpt-oss:20b' ? 'low' : false,
        format: {
          type: 'object',
          properties: {
            templateSentence: { type: 'string' },
            usageTip: { type: 'string' },
          },
          required: ['templateSentence', 'usageTip'],
        },
        options: { temperature: 0.4, num_predict: chosenModel === 'gpt-oss:20b' ? 1200 : 400 },
        messages: [{ role: 'user', content: prompt }],
      }),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!r.ok) throw new Error(`Ollama HTTP ${r.status}`);
    const data = (await r.json()) as { message?: { content?: string } };
    const raw = data.message?.content ?? '';
    const parsed = JSON.parse(raw) as { templateSentence?: string; usageTip?: string };
    if (parsed.templateSentence) {
      res.json({
        ok: true,
        modelUsed: chosenModel,
        latencyMs: Date.now() - started,
        templateSentence: parsed.templateSentence.trim(),
        usageTip: (parsed.usageTip ?? '').trim(),
      });
      return;
    }
    throw new Error('Empty Ollama template output');
  } catch {
    // Fallback to free cloud LLM (`GROQ_API_KEY` / `GEMINI_API_KEY` / `HF_TOKEN`) when running online
    const cloud = await callCloudFreeLlmJson({
      modelAlias: chosenModel,
      systemPrompt: 'Return ONLY valid JSON with keys: templateSentence (English), usageTip (1 sentence).',
      userPrompt: `Create ONE reusable ${String(exam ?? 'toefl2026').toUpperCase()} ${String(skill ?? 'writing')} template sentence using keywords (${kwText}) and grammar (${grText}). Write usageTip in ${lang === 'en' ? 'English' : 'Korean'}.`,
      maxTokens: 450,
      temperature: 0.35,
    });
    const parsedCloud = cloud.parsed as { templateSentence?: string; usageTip?: string } | undefined;
    if (cloud.ok && parsedCloud?.templateSentence) {
      res.json({
        ok: true,
        modelUsed: cloud.modelId,
        latencyMs: Date.now() - started,
        templateSentence: parsedCloud.templateSentence.trim(),
        usageTip: (parsedCloud.usageTip ?? '').trim(),
      });
      return;
    }
  }

  const fallbackSentence = grText.includes('[your keyword]')
    ? grText.replace(/\[your keyword\]/g, kwText)
    : `Admittedly, [opposing view] raises valid short-term concerns; however, focusing on ${kwText} delivers far stronger measurable results.`;
  res.json({
    ok: true,
    modelUsed: 'rule-fallback',
    latencyMs: Date.now() - started,
    templateSentence: fallbackSentence,
    usageTip:
      lang === 'en'
        ? 'Swap [opposing view] with the prompt topic while keeping your familiar keywords.'
        : '선택한 키워드와 문법 뼈대를 유지한 채 [대괄호] 부분만 시험 주제어로 바꿔 바로 활용하세요.',
  });
});

// Copyright-Free Open-Content (CC BY 4.0 / Public Domain) New Question Generator
const OPEN_CONTENT_SEEDS: Record<
  string,
  {
    sourceName: string;
    sourceUrl: string;
    license: 'CC BY 4.0' | 'Public Domain';
    topic: string;
    fallback: {
      title: string;
      passage: string;
      question: string;
      choices: { key: string; text: string }[];
      correctAnswer: string;
      evidenceSpan: string;
      explanationKo: string;
      explanationEn: string;
    };
  }[]
> = {
  toefl2026: [
    {
      sourceName: 'PLOS ONE Open Access',
      sourceUrl: 'https://journals.plos.org/plosone',
      license: 'CC BY 4.0',
      topic: 'Mycorrhizal fungi nutrient exchange in boreal forest ecosystems',
      fallback: {
        title: 'Mycorrhizal Networks and Boreal Nutrient Allocation (BandOn Original · CC BY Topic)',
        passage:
          'In nitrogen-poor boreal forests, conifer roots rarely absorb sufficient mineral nutrients on their own. Instead, over 85 percent of tree species form mutualistic associations with ectomycorrhizal fungi whose fine hyphae penetrate soil pores far narrower than root hairs. In exchange for up to 20 percent of the tree’s photosynthetic carbohydrates, the fungal network supplies dissolved phosphorus and nitrogen. Recent isotopic tracing demonstrates that shaded saplings can even receive carbon routed through shared fungal filaments from taller canopy trees, though ecologists still debate whether this transfer reflects passive source-sink gradients rather than active parental nurturing.',
        question: 'According to the passage, why do ecologists remain cautious about calling carbon transfer between trees "active nurturing"?',
        choices: [
          { key: 'A', text: 'Fungal hyphae are too wide to enter microscopic soil pores.' },
          { key: 'B', text: 'The carbon movement may simply follow passive concentration gradients.' },
          { key: 'C', text: 'Conifer trees retain 100 percent of their photosynthetic carbohydrates.' },
          { key: 'D', text: 'Isotopic tracing failed to detect any carbon inside shaded saplings.' },
        ],
        correctAnswer: 'B',
        evidenceSpan: 'whether this transfer reflects passive source-sink gradients rather than active parental nurturing',
        explanationKo: '마지막 문장에서 생태학자들은 탄소 이동이 능동적 돌봄이 아니라 수동적 농도 구배(passive source-sink gradients) 때문일 수 있다고 신중하게 해석합니다.',
        explanationEn: 'The final sentence notes ecologists debate whether the transfer is merely a passive source-sink gradient rather than active nurturing.',
      },
    },
    {
      sourceName: 'NASA Earth Observatory',
      sourceUrl: 'https://earthobservatory.nasa.gov',
      license: 'Public Domain',
      topic: 'Urban albedo surfaces and heat-island cooling effects',
      fallback: {
        title: 'Surface Albedo and Urban Heat-Island Mitigation (BandOn Original · NASA Topic)',
        passage:
          'Dark asphalt streets and bitumen rooftops absorb roughly 80 to 95 percent of incoming solar radiation, re-emitting it as thermal infrared heat well past sunset. Satellite thermal imagery collected by NASA indicates that replacing conventional roofing with high-albedo reflective coatings can lower rooftop surface temperatures by 25 to 30 degrees Celsius during peak afternoon irradiance. However, urban climatologists caution that reflective pavements alone are insufficient in humid coastal cities unless paired with street-level tree canopies, because reflected shortwave radiation can increase radiant heat load on pedestrians walking directly above bright surfaces.',
        question: 'What limitation of high-albedo pavements in humid coastal cities does the passage identify?',
        choices: [
          { key: 'A', text: 'They absorb more solar radiation than dark asphalt rooftops.' },
          { key: 'B', text: 'They fail to reduce temperatures on building roofs during afternoons.' },
          { key: 'C', text: 'Reflected radiation can raise heat exposure for pedestrians without shade.' },
          { key: 'D', text: 'Satellite sensors cannot measure thermal infrared heat near coasts.' },
        ],
        correctAnswer: 'C',
        evidenceSpan: 'reflected shortwave radiation can increase radiant heat load on pedestrians walking directly above bright surfaces',
        explanationKo: '마지막 문장은 가로수 그늘 없이 반사 포장만 적용하면 반사된 단파 복사가 보행자의 복사열 부담을 높일 수 있다고 지적합니다.',
        explanationEn: 'The final sentence warns that without tree canopy shade, reflected shortwave radiation can raise pedestrians’ radiant heat load.',
      },
    },
  ],
  ielts: [
    {
      sourceName: 'Our World in Data',
      sourceUrl: 'https://ourworldindata.org/energy',
      license: 'CC BY 4.0',
      topic: 'Grid-scale battery storage cost declines and renewable curtailment',
      fallback: {
        title: 'Battery Storage Costs and Renewable Integration (BandOn Original · OWID Topic)',
        passage:
          'Between 2010 and 2024, utility-scale lithium-ion battery pack costs fell by more than 85 percent, largely driven by manufacturing scale and cathode chemistry improvements. While lower capital costs have enabled grid operators to store midday solar surpluses for evening peak demand, storage duration remains a structural bottleneck. Most commercial installations discharge at full capacity for only two to four hours, meaning multi-day winter wind lulls still require complementary clean firm power or long-distance transmission interconnects rather than batteries alone.',
        question: 'Do the following statements agree with the passage? "Current commercial battery installations are sufficient by themselves to cover multi-day winter wind shortages."',
        choices: [
          { key: 'A', text: 'TRUE — the passage confirms batteries fully resolve multi-day lulls.' },
          { key: 'B', text: 'FALSE — the passage states multi-day lulls still require other firm power or transmission.' },
          { key: 'C', text: 'NOT GIVEN — battery discharge duration is never mentioned.' },
          { key: 'D', text: 'TRUE — cathode improvements eliminated all duration bottlenecks.' },
        ],
        correctAnswer: 'B',
        evidenceSpan: 'multi-day winter wind lulls still require complementary clean firm power or long-distance transmission interconnects rather than batteries alone',
        explanationKo: '지문은 현재 상용 배터리가 2~4시간 방전에 그쳐 수일간 지속되는 겨울철 무풍기에는 배터리만으로 부족하다고 명시하므로 FALSE(B)입니다.',
        explanationEn: 'The passage explicitly contradicts the claim, noting commercial batteries discharge for 2–4 hours and multi-day lulls need complementary firm power or interconnects (FALSE).',
      },
    },
  ],
  gre: [
    {
      sourceName: 'Project Gutenberg Humanities',
      sourceUrl: 'https://www.gutenberg.org',
      license: 'Public Domain',
      topic: 'Epistemic humility and empirical falsifiability in scientific consensus',
      fallback: {
        title: 'Empirical Revision and Scientific Consensus (BandOn Original · Humanities Topic)',
        passage:
          'Historians of science frequently observe that durable scientific consensus rarely emerges from an absence of dissent; rather, it consolidates when rival hypotheses are subjected to rigorous empirical falsification. A theory that appears (i) _______ against anomalous observations is paradoxically fragile, because insulating core claims with ad hoc adjustments erodes its predictive power. Conversely, frameworks that specify clear conditions under which they would fail earn greater epistemic credibility precisely through their (ii) _______ to refutation.',
        question: 'Select the pair of words that best completes blanks (i) and (ii) in logical contrast.',
        choices: [
          { key: 'A', text: '(i) impervious ... (ii) vulnerability' },
          { key: 'B', text: '(i) susceptible ... (ii) immunity' },
          { key: 'C', text: '(i) transparent ... (ii) hostility' },
          { key: 'D', text: '(i) indifferent ... (ii) indifference' },
        ],
        correctAnswer: 'A',
        evidenceSpan: 'insulating core claims with ad hoc adjustments erodes its predictive power ... Conversely ... specify clear conditions under which they would fail',
        explanationKo: 'Conversely(반대로) 대조 구조입니다. 앞 빈칸(i)은 예외 관측에도 영향을 받지 않는 듯한(impervious) 이론, 뒤 빈칸(ii)은 반증 가능성에 열려 있음(vulnerability)이 논리적으로 정확합니다.',
        explanationEn: '“Conversely” signals contrast: (i) “impervious” matches “insulating core claims”, while (ii) “vulnerability” matches specifying clear conditions of failure.',
      },
    },
  ],
};

app.post('/api/v1/open-content/generate-item', async (req, res) => {
  const exam = String(req.body?.exam ?? 'toefl2026');
  const section = String(req.body?.section ?? (exam === 'gre' ? 'verbal' : 'reading'));
  const model = req.body?.model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const lang = req.body?.lang === 'en' ? 'en' : 'ko';
  const targetPattern = maskPII(String(req.body?.targetPattern ?? '').trim()).sanitizedText;
  const missedTopic = maskPII(String(req.body?.missedTopic ?? '').trim()).sanitizedText;

  const overrides = extractRequestAiOverrides(req);
  if (overrides.cliBlockedOnCloud) {
    res.status(403).json({ ok: false, error: 'Local subscription CLI mode is disabled on cloud deployments.' });
    return;
  }

  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/open-content/generate-item',
    exam,
    rawInput: `${exam} ${section} ${targetPattern} ${missedTopic}`,
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }

  const pool = OPEN_CONTENT_SEEDS[exam] ?? OPEN_CONTENT_SEEDS.toefl2026;
  const seed = pool[Math.floor(Math.random() * pool.length)];

  // Enforce AI Gateway Open-Content Commercial License Whitelist Gate before generation!
  const licenseVerdict = checkOpenContentLicense(seed.sourceUrl, seed.license);
  if (!licenseVerdict.allowed) {
    res.status(403).json({ ok: false, error: licenseVerdict.reasonEn });
    return;
  }

  const sysPrompt = `You create original, copyright-free ${exam.toUpperCase()} ${section.toUpperCase()} multiple-choice practice questions inspired ONLY by public-domain/CC-BY-4.0 academic topics (never copy copyrighted articles).
Return ONLY valid JSON with keys:
- title (string, concise English title)
- passage (string, 100-140 words original academic English paragraph)
- question (string, clear exam-style question)
- choices (array of 4 objects: [{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}])
- correctAnswer ("A" | "B" | "C" | "D")
- evidenceSpan (exact short quote from passage proving the answer)
- explanationKo (concise Korean explanation, 1-2 sentences)
- explanationEn (concise English explanation, 1-2 sentences)`;

  const userPrompt = targetPattern
    ? `Create 1 brand-new original ${exam.toUpperCase()} ${section} practice item specifically targeting the learner's missed question pattern: "${targetPattern}"${missedTopic ? ` (different fresh topic from "${missedTopic}")` : ''}. Use an open CC BY 4.0 / Public Domain academic theme like "${seed.topic}". Ensure ONLY ONE choice is unequivocally correct.`
    : `Create 1 brand-new original ${exam.toUpperCase()} ${section} practice item on this CC BY 4.0 / Public Domain topic: "${seed.topic}". Ensure ONLY ONE choice is unequivocally correct.`;

  // Try Local CLI / BYOK / Ollama / Free Cloud Router, then verified original fallback
  let generated: ReturnType<typeof validateGeneratedMcq> = null;
  let modelUsed = 'open-content-verified';

  if (overrides.localCli) {
    const cli = await callLocalSubscriptionCliJson({
      provider: overrides.localCli,
      systemPrompt: sysPrompt,
      userPrompt,
    });
    if (cli.ok && cli.parsed) {
      const v = validateGeneratedMcq(cli.parsed);
      if (v) {
        generated = v;
        modelUsed = cli.modelId;
      }
    }
  }
  if (!generated && overrides.byok) {
    const byokRes = await callByokLlmJson({
      byok: overrides.byok,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 1400,
      temperature: 0.45,
    });
    if (byokRes.ok && byokRes.parsed) {
      const v = validateGeneratedMcq(byokRes.parsed);
      if (v) {
        generated = v;
        modelUsed = byokRes.modelId;
      }
    }
  }

  if (!generated) try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch(`${OLLAMA_HOST}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        think: model === 'gpt-oss:20b' ? 'low' : false,
        options: { temperature: 0.5, num_predict: 1100 },
        messages: [
          { role: 'system', content: sysPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (!r.ok) throw new Error(`Ollama HTTP ${r.status}`);
    const data = (await r.json()) as { message?: { content?: string } };
    const raw = data.message?.content ?? '';
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start >= 0 && end > start) {
      const validated = validateGeneratedMcq(JSON.parse(raw.slice(start, end + 1)));
      if (validated) {
        generated = validated;
        modelUsed = model;
      }
    }
    if (!generated) throw new Error('Invalid local generated MCQ');
  } catch {
    const cloud = await callCloudFreeLlmJson({
      modelAlias: model,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 1400,
      temperature: 0.45,
    });
    if (cloud.ok && cloud.parsed) {
      const validatedCloud = validateGeneratedMcq(cloud.parsed);
      if (validatedCloud) {
        generated = validatedCloud;
        modelUsed = cloud.modelId;
      }
    }
  }

  const item = generated ?? seed.fallback;
  res.json({
    ok: true,
    modelUsed,
    lang,
    sourceAttribution: {
      sourceName: seed.sourceName,
      sourceUrl: seed.sourceUrl,
      license: seed.license,
      verifiedByGateway: licenseVerdict.allowed,
    },
    questionItem: {
      id: `open_gen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      exam,
      section,
      format: 'mcq',
      paceSec: 75,
      patternTag: targetPattern ? `${exam}_mistake_variant` : `${exam}_open_generated`,
      patternLabel: targetPattern
        ? { ko: `오답 집중 변형 · ${targetPattern}`, en: `Mistake Variant · ${targetPattern}` }
        : { ko: `오픈 콘텐츠 AI 변형 (${seed.license})`, en: `Open-Content AI Item (${seed.license})` },
      subType: `BandOn Original · ${seed.sourceName} Topic (${seed.license})`,
      title: item.title,
      passage: item.passage,
      question: item.question,
      choices: item.choices,
      correctAnswer: item.correctAnswer,
      evidenceSpan: item.evidenceSpan,
      ruleTitle: { ko: '오픈 라이선스 원문 근거 대조', en: 'Open-Source Evidence Verification' },
      ruleSummary: {
        ko: `검증된 오픈 주제(${seed.sourceName}, ${seed.license}) 기반 오리지널 문항입니다. 본문 핵심 근거 구절과 정확히 일치하는 선택지만 고르세요.`,
        en: `Original item inspired by verified open topic (${seed.sourceName}, ${seed.license}). Match the exact evidence span in the passage.`,
      },
      explanation: {
        ko: item.explanationKo || seed.fallback.explanationKo,
        en: item.explanationEn || seed.fallback.explanationEn,
      },
    },
  });
});

// AI Exam-Style Mini Mock Set Generator (3 validated copyright-free items per fresh mock set)
app.post('/api/v1/open-content/generate-mock-set', async (req, res) => {
  const exam = String(req.body?.exam ?? 'toefl2026');
  const model = req.body?.model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const lang = req.body?.lang === 'en' ? 'en' : 'ko';

  const overrides = extractRequestAiOverrides(req);
  if (overrides.cliBlockedOnCloud) {
    res.status(403).json({ ok: false, error: 'Local subscription CLI mode is disabled on cloud deployments.' });
    return;
  }

  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/open-content/generate-mock-set',
    exam,
    rawInput: `${exam} mock_set`,
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }

  const section = exam === 'gre' ? 'verbal' : 'reading';
  const sysPrompt = `You create a fresh 3-question ${exam.toUpperCase()} exam-style original mini mock set (copyright-free academic passages; never copy ETS/Cambridge text).
Return ONLY valid JSON:
{"setTitle":"concise English mock set title","items":[{"title":"...","passage":"95-130 words original academic paragraph","question":"...","choices":[{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],"correctAnswer":"A","evidenceSpan":"exact quote from passage","explanationKo":"1-2 sentence Korean explanation","explanationEn":"1-2 sentence English explanation"}]}
Create exactly 3 distinct items covering: (1) Inference/Main Idea, (2) Contrast/TFNG or Exception, (3) Vocabulary-in-Context/Logic.`;
  const userPrompt = `Generate 3 brand-new original ${exam.toUpperCase()} exam-style questions across distinct academic domains (environmental science, history/archaeology, cognitive science/economics).`;

  let validItems: NonNullable<ReturnType<typeof validateGeneratedMcq>>[] = [];
  let setTitle = `${exam.toUpperCase()} AI Original Mock Set`;
  let modelUsed = 'open-mock-verified';

  const tryExtractSet = (parsed: unknown, usedModel: string) => {
    if (!parsed || typeof parsed !== 'object') return;
    const obj = parsed as { setTitle?: string; items?: unknown[] };
    if (Array.isArray(obj.items)) {
      const checked = obj.items
        .map((it) => validateGeneratedMcq(it))
        .filter((v): v is NonNullable<ReturnType<typeof validateGeneratedMcq>> => v !== null);
      if (checked.length >= 2) {
        validItems = checked.slice(0, 3);
        if (obj.setTitle) setTitle = String(obj.setTitle).trim();
        modelUsed = usedModel;
      }
    }
  };

  if (overrides.localCli) {
    const cli = await callLocalSubscriptionCliJson({
      provider: overrides.localCli,
      systemPrompt: sysPrompt,
      userPrompt,
    });
    if (cli.ok && cli.parsed) tryExtractSet(cli.parsed, cli.modelId);
  }
  if (validItems.length === 0 && overrides.byok) {
    const byokRes = await callByokLlmJson({
      byok: overrides.byok,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 2400,
      temperature: 0.5,
    });
    if (byokRes.ok && byokRes.parsed) tryExtractSet(byokRes.parsed, byokRes.modelId);
  }
  if (validItems.length === 0) {
    const cloud = await callCloudFreeLlmJson({
      modelAlias: model,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 2400,
      temperature: 0.5,
    });
    if (cloud.ok && cloud.parsed) tryExtractSet(cloud.parsed, cloud.modelId);
  }

  const seedPool = OPEN_CONTENT_SEEDS[exam] ?? OPEN_CONTENT_SEEDS.toefl2026;
  if (validItems.length === 0) {
    validItems = seedPool.map((s) => s.fallback);
  }

  const setId = `ai_mock_${Date.now()}`;
  const questions = validItems.map((it, i) => ({
    id: `${setId}_q${i + 1}`,
    taskId: setId,
    exam,
    section,
    format: 'mcq',
    paceSec: 75,
    patternTag: `${exam}_ai_mock_q${i + 1}`,
    patternLabel: {
      ko: `AI 기출형 모의 Q${i + 1}`,
      en: `AI Exam-Style Mock Q${i + 1}`,
    },
    subType: `AI Mock (${modelUsed})`,
    title: it.title,
    passage: it.passage,
    question: it.question,
    choices: it.choices,
    correctAnswer: it.correctAnswer,
    evidenceSpan: it.evidenceSpan,
    ruleTitle: { ko: '실전 근거 구절 대조', en: 'Exam Evidence Verification' },
    ruleSummary: {
      ko: 'AI가 최신 기출 출제 패턴에 맞춰 생성하고 검증한 오리지널 모의 문항입니다.',
      en: 'Original exam-style item generated and key-validated for timed mock practice.',
    },
    explanation: {
      ko: it.explanationKo || '본문 근거 구절과 정확히 일치하는 선지가 정답입니다.',
      en: it.explanationEn || 'Match the exact evidence span in the passage.',
    },
  }));

  res.json({
    ok: true,
    lang,
    modelUsed,
    setId,
    setTitle,
    questions,
  });
});

// AI New Writing / Speaking Prompt Generator (Protected by Server AI Gateway)
app.post('/api/v1/open-content/generate-prompt', async (req, res) => {
  const exam = String(req.body?.exam ?? 'toefl2026');
  const skill = req.body?.skill === 'speaking' ? 'speaking' : 'writing';
  const model = req.body?.model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const lang = req.body?.lang === 'en' ? 'en' : 'ko';

  const overrides = extractRequestAiOverrides(req);
  if (overrides.cliBlockedOnCloud) {
    res.status(403).json({ ok: false, error: 'Local subscription CLI mode is disabled on cloud deployments.' });
    return;
  }

  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/open-content/generate-prompt',
    exam,
    rawInput: `${exam} ${skill} ${String(req.body?.topicHint ?? '')}`,
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }

  const topicHint = maskPII(String(req.body?.topicHint ?? '').trim()).sanitizedText;
  const sysPrompt =
    skill === 'writing'
      ? `You design realistic, original ${exam.toUpperCase()} Writing exam prompts (never copy copyrighted ETS/Cambridge prompts). Return ONLY valid JSON:
{"title":"concise English title","prompt":"realistic exam prompt paragraph (60-95 words)","targetWords":150,"tipKo":"1-sentence Korean strategy tip","tipEn":"1-sentence English strategy tip"}`
      : `You design realistic, original ${exam.toUpperCase()} Speaking exam prompts (TOEFL 2026 Virtual Interview or IELTS Part 2/3). Return ONLY valid JSON:
{"title":"concise English title","prompt":"natural examiner question in English (1-3 sentences)","prepSec":15,"speakSec":45,"tipKo":"1-sentence Korean speaking tip","tipEn":"1-sentence English speaking tip"}`;

  const userPrompt = `Create ONE brand-new realistic ${exam.toUpperCase()} ${skill} prompt${topicHint ? ` focusing on topic: "${topicHint}"` : ' on an academic, urban policy, technology, education, or sustainability topic'}. Return strict JSON only.`;

  let generated: Record<string, unknown> | null = null;
  let modelUsed = 'open-prompt-verified';

  if (overrides.localCli) {
    const cli = await callLocalSubscriptionCliJson({
      provider: overrides.localCli,
      systemPrompt: sysPrompt,
      userPrompt,
    });
    if (cli.ok && cli.parsed && typeof cli.parsed === 'object') {
      generated = cli.parsed as Record<string, unknown>;
      modelUsed = cli.modelId;
    }
  }
  if (!generated && overrides.byok) {
    const byokRes = await callByokLlmJson({
      byok: overrides.byok,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 700,
      temperature: 0.65,
    });
    if (byokRes.ok && byokRes.parsed && typeof byokRes.parsed === 'object') {
      generated = byokRes.parsed as Record<string, unknown>;
      modelUsed = byokRes.modelId;
    }
  }
  if (!generated) {
    const cloud = await callCloudFreeLlmJson({
      modelAlias: model,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 700,
      temperature: 0.65,
    });
    if (cloud.ok && cloud.parsed && typeof cloud.parsed === 'object') {
      generated = cloud.parsed as Record<string, unknown>;
      modelUsed = cloud.modelId;
    }
  }

  const fallbackPrompt =
    skill === 'writing'
      ? {
          title: `${exam.toUpperCase()} AI Original Writing Prompt`,
          prompt:
            'Many universities now allow students to use AI coding and writing assistants on coursework while requiring in-person oral defenses to verify mastery. Do you believe this hybrid evaluation model improves real learning outcomes, or does it weaken foundational analytical skills? Support your position with specific reasons and examples.',
          targetWords: exam === 'toefl2026' ? 120 : 250,
          tipKo: '입장 1문장 + 양보절(Although) 반론 1개 + 구체적 사례 1개 구조로 전개하세요.',
          tipEn: 'State a clear thesis, include one concession clause (Although...), and ground one concrete example.',
        }
      : {
          title: `${exam.toUpperCase()} AI Original Speaking Interview`,
          prompt:
            'Some cities are converting central car lanes into car-free pedestrian plazas to cut emissions, while small shop owners worry about reduced delivery access. Which priority should municipal planners put first, and why?',
          prepSec: exam === 'ielts' ? 30 : 15,
          speakSec: exam === 'ielts' ? 60 : 45,
          tipKo: '첫 문장에 입장을 밝히고, "Admittedly... however..."로 반론을 10초 안에 처리한 뒤 경험을 연결하세요.',
          tipEn: 'Open with a direct stance, address the counterpoint in 10s, and link a concrete urban example.',
        };

  const title = String(generated?.title ?? fallbackPrompt.title).trim() || fallbackPrompt.title;
  const promptText = String(generated?.prompt ?? fallbackPrompt.prompt).trim() || fallbackPrompt.prompt;

  res.json({
    ok: true,
    modelUsed,
    lang,
    item: {
      id: `ai_prompt_${Date.now()}`,
      skill,
      exam,
      title,
      prompt: promptText,
      targetWords: Number(generated?.targetWords ?? (fallbackPrompt as { targetWords?: number }).targetWords ?? 150),
      prepSec: Number(generated?.prepSec ?? (fallbackPrompt as { prepSec?: number }).prepSec ?? 15),
      speakSec: Number(generated?.speakSec ?? (fallbackPrompt as { speakSec?: number }).speakSec ?? 45),
      tipKo: String(generated?.tipKo ?? fallbackPrompt.tipKo),
      tipEn: String(generated?.tipEn ?? fallbackPrompt.tipEn),
    },
  });
});

// AI Top-10 Exam Grammar Question Generator (Protected by Server AI Gateway + Strict MCQ Validation)
app.post('/api/v1/open-content/generate-grammar', async (req, res) => {
  const category = String(req.body?.category ?? 'agreement');
  const categoryLabel = String(req.body?.categoryLabel ?? category);
  const model = req.body?.model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';

  const overrides = extractRequestAiOverrides(req);
  if (overrides.cliBlockedOnCloud) {
    res.status(403).json({ ok: false, error: 'Local subscription CLI mode is disabled on cloud deployments.' });
    return;
  }

  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/open-content/generate-grammar',
    exam: 'grammar',
    rawInput: `${category} ${categoryLabel}`,
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }

  const sysPrompt = `You create ONE original, high-precision TOEFL/IELTS/GRE academic grammar multiple-choice question testing ONLY the requested grammar rule.
Return ONLY valid JSON:
{"title":"Grammar Drill","passage":"Academic English sentence with a single blank _______ (at least 45 characters)","question":"Select the grammatically accurate option to complete the sentence.","choices":[{"key":"A","text":"..."},{"key":"B","text":"..."},{"key":"C","text":"..."},{"key":"D","text":"..."}],"correctAnswer":"A","evidenceSpan":"key grammar trigger phrase","explanationKo":"1-2 sentence Korean grammar rule explanation","explanationEn":"1-2 sentence English grammar explanation"}`;
  const userPrompt = `Create 1 brand-new academic exam grammar question testing: "${categoryLabel}" (${category}). Ensure exactly ONE choice is grammatically valid.`;

  let validItem: ReturnType<typeof validateGeneratedMcq> = null;
  let modelUsed = 'grammar-verified-fallback';

  if (overrides.localCli) {
    const cli = await callLocalSubscriptionCliJson({
      provider: overrides.localCli,
      systemPrompt: sysPrompt,
      userPrompt,
    });
    if (cli.ok && cli.parsed) {
      validItem = validateGeneratedMcq(cli.parsed);
      if (validItem) modelUsed = cli.modelId;
    }
  }
  if (!validItem && overrides.byok) {
    const byokRes = await callByokLlmJson({
      byok: overrides.byok,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 900,
      temperature: 0.45,
    });
    if (byokRes.ok && byokRes.parsed) {
      validItem = validateGeneratedMcq(byokRes.parsed);
      if (validItem) modelUsed = byokRes.modelId;
    }
  }
  if (!validItem) {
    const cloud = await callCloudFreeLlmJson({
      modelAlias: model,
      systemPrompt: sysPrompt,
      userPrompt,
      maxTokens: 900,
      temperature: 0.45,
    });
    if (cloud.ok && cloud.parsed) {
      validItem = validateGeneratedMcq(cloud.parsed);
      if (validItem) modelUsed = cloud.modelId;
    }
  }

  const fallback = {
    passage:
      'Had the municipal grid operators installed distributed storage earlier, the summer heatwave _______ far fewer voltage drops.',
    question: 'Select the grammatically accurate option to complete the sentence.',
    choices: [
      { key: 'A', text: 'will trigger' },
      { key: 'B', text: 'would have triggered' },
      { key: 'C', text: 'triggered yesterday' },
      { key: 'D', text: 'has been triggering' },
    ],
    correctAnswer: 'B',
    explanationKo: '"Had + S + p.p." 가정법 과거완료 도치 구문은 주절에 would have + p.p.가 호응합니다.',
    explanationEn: 'Inverted past counterfactual ("Had ... installed") pairs with "would have triggered".',
  };

  const finalItem = validItem ?? fallback;
  res.json({
    ok: true,
    modelUsed,
    questionItem: {
      id: `ai_gr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      category,
      examStyle: 'TOEFL/IELTS',
      sentence: finalItem.passage,
      question: finalItem.question,
      choices: finalItem.choices,
      correctAnswer: finalItem.correctAnswer,
      explanation: {
        ko: finalItem.explanationKo || fallback.explanationKo,
        en: finalItem.explanationEn || fallback.explanationEn,
      },
      aiGenerated: Boolean(validItem),
    },
  });
});

// Local Open-Weight LLM Cumulative Weakness Pattern Analyzer (Protected by Server AI Gateway)
app.post('/api/v1/local-llm/weakness-analysis', async (req, res) => {
  const { exam, model, attempts, lang } = req.body ?? {};
  const overrides = extractRequestAiOverrides(req);
  if (overrides.cliBlockedOnCloud) {
    res.status(403).json({ ok: false, error: 'Local subscription CLI mode is strictly local-only and disabled on cloud deployments.' });
    return;
  }
  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/local-llm/weakness-analysis',
    exam: String(exam ?? 'ielts'),
    rawInput: JSON.stringify(Array.isArray(attempts) ? attempts.slice(0, 40) : []),
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }
  const chosenModel = model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const out = await callLocalWeaknessAnalyzer({
    exam: String(exam ?? 'ielts'),
    model: chosenModel,
    attempts: Array.isArray(attempts) ? attempts : [],
    lang: lang === 'en' ? 'en' : 'ko',
    localCli: overrides.localCli,
    byok: overrides.byok,
  });
  res.status(out.ok ? 200 : 503).json(out);
});

// Local Open-Weight LLM Structured JSON Writing Coach (Protected by Server AI Gateway: Rate Limit + DLP + Noul Injection Guard)
app.post('/api/v1/local-llm/writing-coach', async (req, res) => {
  const { essay, model, policy, lang } = req.body ?? {};
  const overrides = extractRequestAiOverrides(req);
  if (overrides.cliBlockedOnCloud) {
    res.status(403).json({
      ok: false,
      liveLocal: false,
      error: 'Local subscription CLI mode is strictly local-only and disabled on cloud deployments.',
    });
    return;
  }
  const chosenModel = String(model ?? 'qwen3:8b');
  const lic = evaluateLocalModelLicense(chosenModel);

  if (gatewayConfig.licenseWhitelistStrict && !lic.commercialSafe) {
    res.status(403).json({
      ok: false,
      liveLocal: false,
      modelUsed: chosenModel,
      blockedReason: lic.reason,
    });
    return;
  }

  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/local-llm/writing-coach',
    exam: String(policy?.exam ?? 'ielts'),
    rawInput: String(essay ?? ''),
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({
      ok: false,
      liveLocal: false,
      modelUsed: chosenModel,
      error: gw.error,
    });
    return;
  }

  const out = await callLocalOllamaWritingCoach({
    sanitizedEssay: gw.sanitizedText,
    model: chosenModel,
    policy: policy ?? DEFAULT_POLICY,
    lang: lang === 'en' ? 'en' : 'ko',
    localCli: overrides.localCli,
    byok: overrides.byok,
  });

  const isLive =
    out.mode === 'live_ollama' ||
    out.mode === 'live_local_cli' ||
    out.mode === 'live_byok' ||
    out.mode === 'live_groq' ||
    out.mode === 'live_gemini' ||
    out.mode === 'live_hf';
  res.status(isLive ? 200 : 503).json({
    ok: isLive,
    liveLocal: isLive,
    modelUsed: out.model,
    latencyMs: out.latencyMs,
    dlpRedactions: gw.redactedCount,
    parsed: out.parsed,
    error: out.error,
  });
});

// Stateless Direct LLM Writing Coach (Server-enforced DLP + Injection Guard; client config cannot disable guards)
app.post('/api/v1/llm/writing-coach', async (req, res) => {
  const { essay, policy, config } = req.body ?? {};
  const safeCfg = mergeServerSafeGatewayConfig(config);
  const gw = guardPublicLlmInput({
    clientKey: req.ip || 'local',
    route: '/api/v1/llm/writing-coach',
    exam: String(policy?.exam ?? 'ielts'),
    rawInput: String(essay ?? ''),
  });
  if (!gw.ok) {
    res.status(gw.statusCode).json({ ok: false, error: gw.error });
    return;
  }
  const result = runManagedWritingCoach({
    essay: gw.sanitizedText,
    policy: policy ?? DEFAULT_POLICY,
    gatewayConfig: safeCfg,
  });
  if (!result.ok) {
    res.status(403).json(result);
    return;
  }
  const llm = await callStatelessWritingLlm({
    sanitizedEssay: gw.sanitizedText,
    policy: policy ?? DEFAULT_POLICY,
  });
  res.status(200).json({ ...result, llmMode: llm.mode, llmModel: llm.model, liveJson: llm.content });
});

// Deterministic 0ms / ₩0 TOEFL 2026 Build a Sentence Grader (Zero LLM required)
app.post('/api/v1/rules/build-sentence', (req, res) => {
  const { submittedOrder, expectedOrder } = req.body ?? {};
  const sub = Array.isArray(submittedOrder) ? submittedOrder.map(String) : [];
  const exp = Array.isArray(expectedOrder) ? expectedOrder.map(String) : [];
  const exact = sub.length === exp.length && sub.every((tok, i) => tok === exp[i]);
  res.json({ correct: exact, costUsd: 0, llmUsed: false });
});

// Managed Agents API — Writing Rubric Coach (Legacy alias — server-enforced guards)
app.post('/api/v1/agents/sessions/writing-coach', (req, res) => {
  const { essay, policy, config } = req.body ?? {};
  const safeCfg = mergeServerSafeGatewayConfig(config);
  const result = runManagedWritingCoach({
    essay: String(essay ?? ''),
    policy: policy ?? DEFAULT_POLICY,
    gatewayConfig: safeCfg,
  });
  res.setHeader('X-ZDR-Enforced', String(safeCfg.zeroDataRetention));
  res.status(result.ok ? 200 : 403).json(result);
});

// Managed Agents API + Hermes Memory — 1:1 Study Coach (server-enforced guards)
app.post('/api/v1/agents/sessions/hermes-coach', (req, res) => {
  const { message, memory, policy, config } = req.body ?? {};
  const safeCfg = mergeServerSafeGatewayConfig(config);
  const result = runHermesCoachChat({
    message: String(message ?? ''),
    memory: memory ?? INITIAL_HERMES_MEMORY,
    policy: policy ?? DEFAULT_POLICY,
    gatewayConfig: safeCfg,
  });
  res.status(result.ok ? 200 : 403).json(result);
});

// AI Gateway Live Telemetry (Metadata, Caching, Rate-Limit, DLP, Retries, Auto-Routing)
app.get('/api/v1/gateway/telemetry', (_req, res) => {
  res.json({ ok: true, telemetry: getGatewayTelemetry() });
});

// Unified Jev 5-Primitive Endpoint (noul, choice, score, semantic_find, json_content)
app.post('/api/v1/jev/evaluate', (req, res) => {
  const { primitive, task, state, question, options } = req.body ?? {};
  const validPrims = new Set(['noul', 'choice', 'score', 'semantic_find', 'json_content']);
  const prim = validPrims.has(String(primitive))
    ? (String(primitive) as 'noul' | 'choice' | 'score' | 'semantic_find' | 'json_content')
    : 'semantic_find';
  const out = runJevSystemOne({
    primitive: prim,
    task: String(task ?? 'api_eval'),
    state: typeof state === 'object' && state !== null ? state : {},
    question: String(question ?? ''),
    options: Array.isArray(options) ? options.map(String) : undefined,
  });
  res.json({ ok: true, result: out });
});

// Mount AX School Agent API (Agents, Sessions, SSE Events, Steering, Cancelling, Files, Calendar, Web Search)
mountAgentApiRoutes(app);

// Mount ChatGPT App Extension / MCP Streamable HTTP JSON-RPC 2.0 Global Entry Point (/mcp)
mountMcpExtensionRoutes(app);

// Open-Content Commercial License Whitelist Gate
app.post('/api/gateway/license-check', (req, res) => {
  const { sourceUrl, license } = req.body ?? {};
  const verdict = checkOpenContentLicense(String(sourceUrl ?? ''), String(license ?? ''));
  res.status(verdict.allowed ? 200 : 403).json(verdict);
});

// Serve compiled Vite frontend (`dist/`) when deployed as unified server (e.g. Hugging Face Docker Space on :7860)
const DIST_DIR = path.resolve(process.cwd(), 'dist');
app.use(express.static(DIST_DIR));
app.get(/^\/(?!api\/|mcp).*/, async (_req, res, next) => {
  try {
    const indexPath = path.join(DIST_DIR, 'index.html');
    await fs.access(indexPath);
    res.sendFile(indexPath);
  } catch {
    next();
  }
});

const PORT = Number(process.env.PORT ?? 8787);
const HOST = process.env.HOST ?? '0.0.0.0';
if (process.env.BANDON_NO_LISTEN !== '1' && !process.env.VERCEL) {
  app.listen(PORT, HOST, () => {
    console.log(`[BandOn API] Listening on http://${HOST}:${PORT}`);
  });
}

export default app;
