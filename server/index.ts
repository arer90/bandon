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
  runProtectedJevCall,
} from '../src/engines/aiGateway';
import {
  runHermesCoachChat,
  runManagedWritingCoach,
} from '../src/engines/agentsApi';
import {
  callHuggingFaceRouterJson,
  callLocalOllamaWritingCoach,
  callLocalSpeakingCoach,
  callLocalWeaknessAnalyzer,
  callStatelessWritingLlm,
  getOllamaServerStatus,
} from './llmClient';
import { evaluateLocalModelLicense } from '../src/engines/localLlm';
import { runJevSystemOne } from '../src/engines/jevSystemOne';
import type { GatewayConfig, JevRequest } from '../src/types/bandon';
import { getGatewayTelemetry } from './gateway';
import { mountAgentApiRoutes } from './agentApi';
import { mountMcpExtensionRoutes } from './mcpExtension';

const execFileAsync = promisify(execFile);
const ttsWavCache = new Map<string, Buffer>();

const app = express();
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
app.use(cors());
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

  const cached = ttsWavCache.get(cacheKey);
  if (cached) {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('X-TTS-Engine', 'neural-cache-hit');
    res.send(cached);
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
      ttsWavCache.set(cacheKey, buf);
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
    if (ttsWavCache.size > 120) {
      const firstKey = ttsWavCache.keys().next().value;
      if (firstKey) ttsWavCache.delete(firstKey);
    }
    ttsWavCache.set(cacheKey, mp3Buf);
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

// Local Open-Weight LLM Speaking Coach + Dynamic Examiner Follow-Up (qwen3:8b / gpt-oss:20b)
app.post('/api/v1/local-llm/speaking-coach', async (req, res) => {
  const { exam, prompt, transcript, model, lang } = req.body ?? {};
  const chosenModel = model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const out = await callLocalSpeakingCoach({
    exam: String(exam ?? 'toefl2026'),
    prompt: String(prompt ?? ''),
    transcript: String(transcript ?? ''),
    model: chosenModel,
    lang: lang === 'en' ? 'en' : 'ko',
  });
  res.status(out.ok ? 200 : 503).json(out);
});

// Local Open-Weight LLM Personal Keyword + Grammar Template Co-Creator
app.post('/api/v1/local-llm/build-template', async (req, res) => {
  const { exam, skill, keywords, grammarPattern, tipTitle, model, lang } = req.body ?? {};
  const chosenModel = model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const kwText = String(keywords ?? 'empirical data and urban sustainability').trim();
  const grText = String(grammarPattern ?? 'Admittedly, ..., however, ...').trim();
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

    const r = await fetch('http://127.0.0.1:11434/api/chat', {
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
    });
    if (r.ok) {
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
    }
  } catch {
    // Fallback to Hugging Face Inference Router (`HF_TOKEN`) when running online (e.g. HF Space)
    const hf = await callHuggingFaceRouterJson({
      modelAlias: chosenModel,
      systemPrompt: 'Return ONLY valid JSON with keys: templateSentence (English), usageTip (1 sentence).',
      userPrompt: `Create ONE reusable ${String(exam ?? 'toefl2026').toUpperCase()} ${String(skill ?? 'writing')} template sentence using keywords (${kwText}) and grammar (${grText}). Write usageTip in ${lang === 'en' ? 'English' : 'Korean'}.`,
      maxTokens: 350,
      temperature: 0.35,
    });
    const parsedHf = hf.parsed as { templateSentence?: string; usageTip?: string } | undefined;
    if (hf.ok && parsedHf?.templateSentence) {
      res.json({
        ok: true,
        modelUsed: hf.modelId,
        latencyMs: Date.now() - started,
        templateSentence: parsedHf.templateSentence.trim(),
        usageTip: (parsedHf.usageTip ?? '').trim(),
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

// Local Open-Weight LLM Cumulative Weakness Pattern Analyzer (qwen3:8b / gpt-oss:20b)
app.post('/api/v1/local-llm/weakness-analysis', async (req, res) => {
  const { exam, model, attempts, lang } = req.body ?? {};
  const chosenModel = model === 'gpt-oss:20b' ? 'gpt-oss:20b' : 'qwen3:8b';
  const out = await callLocalWeaknessAnalyzer({
    exam: String(exam ?? 'ielts'),
    model: chosenModel,
    attempts: Array.isArray(attempts) ? attempts : [],
    lang: lang === 'en' ? 'en' : 'ko',
  });
  res.status(out.ok ? 200 : 503).json(out);
});

// Local Open-Weight LLM Structured JSON Writing Coach
app.post('/api/v1/local-llm/writing-coach', async (req, res) => {
  const { essay, model, policy, lang } = req.body ?? {};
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

  const out = await callLocalOllamaWritingCoach({
    sanitizedEssay: String(essay ?? ''),
    model: chosenModel,
    policy: policy ?? DEFAULT_POLICY,
    lang: lang === 'en' ? 'en' : 'ko',
  });

  const isLive = out.mode === 'live_ollama' || out.mode === 'live_hf';
  res.status(isLive ? 200 : 503).json({
    ok: isLive,
    liveLocal: isLive,
    modelUsed: out.model,
    latencyMs: out.latencyMs,
    parsed: out.parsed,
    error: out.error,
  });
});

// Stateless Direct LLM Writing Coach (ZDR-contract compatible; falls back cleanly if no API key set)
app.post('/api/v1/llm/writing-coach', async (req, res) => {
  const { essay, policy, config } = req.body ?? {};
  const result = runManagedWritingCoach({
    essay: String(essay ?? ''),
    policy: policy ?? DEFAULT_POLICY,
    gatewayConfig: config ?? gatewayConfig,
  });
  if (!result.ok) {
    res.status(403).json(result);
    return;
  }
  const llm = await callStatelessWritingLlm({
    sanitizedEssay: String(essay ?? ''),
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

// Managed Agents API — Writing Rubric Coach (Legacy alias)
app.post('/api/v1/agents/sessions/writing-coach', (req, res) => {
  const { essay, policy, config } = req.body ?? {};
  const result = runManagedWritingCoach({
    essay: String(essay ?? ''),
    policy: policy ?? DEFAULT_POLICY,
    gatewayConfig: config ?? gatewayConfig,
  });
  res.setHeader('X-ZDR-Enforced', String((config ?? gatewayConfig).zeroDataRetention));
  res.status(result.ok ? 200 : 403).json(result);
});

// Managed Agents API + Hermes Memory — 1:1 Study Coach
app.post('/api/v1/agents/sessions/hermes-coach', (req, res) => {
  const { message, memory, policy, config } = req.body ?? {};
  const result = runHermesCoachChat({
    message: String(message ?? ''),
    memory: memory ?? INITIAL_HERMES_MEMORY,
    policy: policy ?? DEFAULT_POLICY,
    gatewayConfig: config ?? gatewayConfig,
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
app.listen(PORT, HOST, () => {
  console.log(`[BandOn API] Listening on http://${HOST}:${PORT}`);
});
