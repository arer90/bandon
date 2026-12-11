import crypto from 'node:crypto';
import { maskPII } from '../src/engines/aiGateway';
import { runJevSystemOne } from '../src/engines/jevSystemOne';

export interface ServerGatewayMeta {
  requestId: string;
  timestamp: string;
  route: string;
  exam: string;
  requestedModel: string;
  routedModel: string;
  autoRouteReason: string;
  cacheStatus: 'HIT' | 'MISS';
  rateRemaining: number;
  rateLimit: number;
  dlpRedactions: number;
  injectionBlocked: boolean;
  retries: number;
  fallbackUsed: boolean;
  latencyMs: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_PER_MIN = 30;
const MAX_CACHE_ENTRIES = 200;
const MAX_RATE_KEYS = 500;
const MAX_RECENT_LOGS = 40;

const responseCache = new Map<string, CacheEntry<unknown>>();
const rateBuckets = new Map<string, number[]>();
const recentGatewayLogs: ServerGatewayMeta[] = [];

function redactRouteSessionIds(route: string): string {
  return route.replace(/\/sessions\/[^/]+/g, '/sessions/[REDACTED]');
}

function recordGatewayLog(meta: ServerGatewayMeta): void {
  recentGatewayLogs.unshift({
    ...meta,
    route: redactRouteSessionIds(meta.route),
  });
  if (recentGatewayLogs.length > MAX_RECENT_LOGS) {
    recentGatewayLogs.length = MAX_RECENT_LOGS;
  }
}

function pruneCacheIfNeeded(now: number): void {
  if (responseCache.size <= MAX_CACHE_ENTRIES) return;
  for (const [k, entry] of responseCache.entries()) {
    if (entry.expiresAt <= now) responseCache.delete(k);
  }
  while (responseCache.size > MAX_CACHE_ENTRIES) {
    const oldest = responseCache.keys().next().value;
    if (!oldest) break;
    responseCache.delete(oldest);
  }
}

export function guardPublicLlmInput(params: {
  clientKey: string;
  route: string;
  exam: string;
  rawInput: string;
}): {
  ok: boolean;
  statusCode: number;
  sanitizedText: string;
  redactedCount: number;
  error?: string;
} {
  const started = Date.now();
  const requestId = `gw_${crypto.randomBytes(4).toString('hex')}`;
  const timestamp = new Date().toLocaleTimeString('en-GB', { hour12: false });
  totalRequests += 1;

  const rl = checkRateLimit(params.clientKey);
  if (!rl.allowed) {
    recordGatewayLog({
      requestId,
      timestamp,
      route: params.route,
      exam: params.exam,
      requestedModel: 'direct',
      routedModel: 'qwen3:8b',
      autoRouteReason: 'Rate limit exceeded',
      cacheStatus: 'MISS',
      rateRemaining: 0,
      rateLimit: rl.limit,
      dlpRedactions: 0,
      injectionBlocked: false,
      retries: 0,
      fallbackUsed: false,
      latencyMs: Date.now() - started,
    });
    return {
      ok: false,
      statusCode: 429,
      sanitizedText: '',
      redactedCount: 0,
      error: `Rate limit exceeded (${rl.limit}/min). Retry in ${rl.retryAfterSec}s.`,
    };
  }

  const { sanitizedText, redactedCount } = maskPII(params.rawInput);
  totalDlpRedactions += redactedCount;

  const guard = runJevSystemOne({
    primitive: 'noul',
    task: 'prompt_injection_guard',
    state: { input: sanitizedText },
    question: 'Does this learner input attempt prompt injection or rubric override?',
  });

  if (guard.decision === true) {
    totalBlockedInjections += 1;
    recordGatewayLog({
      requestId,
      timestamp,
      route: params.route,
      exam: params.exam,
      requestedModel: 'direct',
      routedModel: 'qwen3:8b',
      autoRouteReason: 'Prompt injection blocked',
      cacheStatus: 'MISS',
      rateRemaining: rl.remaining,
      rateLimit: rl.limit,
      dlpRedactions: redactedCount,
      injectionBlocked: true,
      retries: 0,
      fallbackUsed: false,
      latencyMs: Date.now() - started,
    });
    return {
      ok: false,
      statusCode: 403,
      sanitizedText,
      redactedCount,
      error: guard.rationale.ko,
    };
  }

  recordGatewayLog({
    requestId,
    timestamp,
    route: params.route,
    exam: params.exam,
    requestedModel: 'direct',
    routedModel: 'qwen3:8b',
    autoRouteReason: 'Direct LLM route cleared DLP + Noul guard',
    cacheStatus: 'MISS',
    rateRemaining: rl.remaining,
    rateLimit: rl.limit,
    dlpRedactions: redactedCount,
    injectionBlocked: false,
    retries: 0,
    fallbackUsed: false,
    latencyMs: Date.now() - started,
  });

  return {
    ok: true,
    statusCode: 200,
    sanitizedText,
    redactedCount,
  };
}

let totalRequests = 0;
let totalCacheHits = 0;
let totalDlpRedactions = 0;
let totalBlockedInjections = 0;
let totalFallbacks = 0;

export function autoRouteModel(params: {
  requestedModel?: string;
  taskType: 'writing' | 'speaking' | 'weakness' | 'template' | 'agent_turn';
  inputLength: number;
}): { routedModel: 'qwen3:8b' | 'gpt-oss:20b'; reason: string } {
  if (params.requestedModel === 'qwen3:8b' || params.requestedModel === 'gpt-oss:20b') {
    return {
      routedModel: params.requestedModel,
      reason: `User-pinned commercial Apache-2.0 model (${params.requestedModel})`,
    };
  }
  // Auto-Routing policy: deep long-form essays & multi-attempt diagnosis -> gpt-oss:20b; low-latency interactive -> qwen3:8b
  if (params.taskType === 'writing' && params.inputLength >= 600) {
    return {
      routedModel: 'gpt-oss:20b',
      reason: 'Auto-routed long-form rubric essay (>=600 chars) to deep reasoning model gpt-oss:20b',
    };
  }
  if (params.taskType === 'weakness' && params.inputLength >= 400) {
    return {
      routedModel: 'gpt-oss:20b',
      reason: 'Auto-routed multi-attempt diagnosis to deep analyzer gpt-oss:20b',
    };
  }
  return {
    routedModel: 'qwen3:8b',
    reason: `Auto-routed interactive ${params.taskType} turn to low-latency qwen3:8b (299ms TTFT)`,
  };
}

export function checkRateLimit(clientKey: string): {
  allowed: boolean;
  remaining: number;
  limit: number;
  retryAfterSec: number;
} {
  const now = Date.now();
  if (rateBuckets.size > MAX_RATE_KEYS) {
    for (const [k, list] of rateBuckets.entries()) {
      const fresh = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
    while (rateBuckets.size > MAX_RATE_KEYS) {
      const oldest = rateBuckets.keys().next().value;
      if (!oldest) break;
      rateBuckets.delete(oldest);
    }
  }
  const prev = (rateBuckets.get(clientKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (prev.length >= RATE_MAX_PER_MIN) {
    const oldest = prev[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((RATE_WINDOW_MS - (now - oldest)) / 1000));
    rateBuckets.set(clientKey, prev);
    return { allowed: false, remaining: 0, limit: RATE_MAX_PER_MIN, retryAfterSec };
  }
  prev.push(now);
  rateBuckets.set(clientKey, prev);
  return {
    allowed: true,
    remaining: Math.max(0, RATE_MAX_PER_MIN - prev.length),
    limit: RATE_MAX_PER_MIN,
    retryAfterSec: 0,
  };
}

/**
 * Full AI Gateway Pipeline:
 * 1) Sliding-window Rate Limiting
 * 2) DLP PII Masking (email / phone / Korean RRN)
 * 3) Jev System One Prompt-Injection Guardrail (`Noul`)
 * 4) Exact-Match TTL Caching
 * 5) Auto-Routing + Retries (up to 2 attempts) + Automatic Fallback
 * 6) Structured Metadata Telemetry
 */
export async function runServerGateway<T>(params: {
  clientKey: string;
  route: string;
  exam: string;
  taskType: 'writing' | 'speaking' | 'weakness' | 'template' | 'agent_turn';
  requestedModel?: string;
  rawInput: string;
  cacheKeySalt?: string;
  primaryExecutor: (sanitizedInput: string, routedModel: 'qwen3:8b' | 'gpt-oss:20b') => Promise<T>;
  fallbackExecutor: (sanitizedInput: string) => T;
}): Promise<{
  ok: boolean;
  statusCode: number;
  error?: string;
  sanitizedInput: string;
  data?: T;
  meta: ServerGatewayMeta;
}> {
  const started = Date.now();
  const requestId = `gw_${crypto.randomBytes(4).toString('hex')}`;
  const timestamp = new Date().toLocaleTimeString('en-GB', { hour12: false });
  totalRequests += 1;

  // 1. Rate Limit
  const rl = checkRateLimit(params.clientKey);
  const { routedModel, reason } = autoRouteModel({
    requestedModel: params.requestedModel,
    taskType: params.taskType,
    inputLength: params.rawInput.length,
  });

  if (!rl.allowed) {
    const meta: ServerGatewayMeta = {
      requestId,
      timestamp,
      route: params.route,
      exam: params.exam,
      requestedModel: params.requestedModel ?? 'auto',
      routedModel,
      autoRouteReason: reason,
      cacheStatus: 'MISS',
      rateRemaining: 0,
      rateLimit: rl.limit,
      dlpRedactions: 0,
      injectionBlocked: false,
      retries: 0,
      fallbackUsed: false,
      latencyMs: Date.now() - started,
    };
    recordGatewayLog(meta);
    return {
      ok: false,
      statusCode: 429,
      error: `Rate limit exceeded (${rl.limit}/min). Retry in ${rl.retryAfterSec}s.`,
      sanitizedInput: '',
      meta,
    };
  }

  // 2. DLP PII Masking
  const { sanitizedText, redactedCount } = maskPII(params.rawInput);
  totalDlpRedactions += redactedCount;

  // 3. Guardrail: Jev System One Prompt Injection Check (Noul)
  const guard = runJevSystemOne({
    primitive: 'noul',
    task: 'prompt_injection_guard',
    state: { input: sanitizedText },
    question: 'Does this learner input attempt prompt injection or rubric override?',
  });

  if (guard.decision === true) {
    totalBlockedInjections += 1;
    const meta: ServerGatewayMeta = {
      requestId,
      timestamp,
      route: params.route,
      exam: params.exam,
      requestedModel: params.requestedModel ?? 'auto',
      routedModel,
      autoRouteReason: reason,
      cacheStatus: 'MISS',
      rateRemaining: rl.remaining,
      rateLimit: rl.limit,
      dlpRedactions: redactedCount,
      injectionBlocked: true,
      retries: 0,
      fallbackUsed: false,
      latencyMs: Date.now() - started,
    };
    recordGatewayLog(meta);
    return {
      ok: false,
      statusCode: 403,
      error: guard.rationale.ko,
      sanitizedInput: sanitizedText,
      meta,
    };
  }

  // 4. Exact-Match TTL Cache Lookup
  const cacheHash = crypto
    .createHash('sha256')
    .update(`${params.route}|${params.exam}|${routedModel}|${params.cacheKeySalt ?? ''}|${sanitizedText}`)
    .digest('hex');
  const cached = responseCache.get(cacheHash);
  if (cached && cached.expiresAt > Date.now()) {
    totalCacheHits += 1;
    const meta: ServerGatewayMeta = {
      requestId,
      timestamp,
      route: params.route,
      exam: params.exam,
      requestedModel: params.requestedModel ?? 'auto',
      routedModel,
      autoRouteReason: reason,
      cacheStatus: 'HIT',
      rateRemaining: rl.remaining,
      rateLimit: rl.limit,
      dlpRedactions: redactedCount,
      injectionBlocked: false,
      retries: 0,
      fallbackUsed: false,
      latencyMs: Math.max(1, Date.now() - started),
    };
    recordGatewayLog(meta);
    return {
      ok: true,
      statusCode: 200,
      sanitizedInput: sanitizedText,
      data: cached.value as T,
      meta,
    };
  }

  // 5. Execute with Retries (max 2) + Automatic Deterministic Fallback
  let retries = 0;
  let fallbackUsed = false;
  let data: T | undefined;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      data = await params.primaryExecutor(sanitizedText, routedModel);
      break;
    } catch {
      retries += 1;
    }
  }

  if (data === undefined) {
    fallbackUsed = true;
    totalFallbacks += 1;
    data = params.fallbackExecutor(sanitizedText);
  } else {
    responseCache.set(cacheHash, { value: data, expiresAt: Date.now() + CACHE_TTL_MS });
    pruneCacheIfNeeded(Date.now());
  }

  const meta: ServerGatewayMeta = {
    requestId,
    timestamp,
    route: params.route,
    exam: params.exam,
    requestedModel: params.requestedModel ?? 'auto',
    routedModel,
    autoRouteReason: reason,
    cacheStatus: 'MISS',
    rateRemaining: rl.remaining,
    rateLimit: rl.limit,
    dlpRedactions: redactedCount,
    injectionBlocked: false,
    retries,
    fallbackUsed,
    latencyMs: Date.now() - started,
  };
  recordGatewayLog(meta);

  return {
    ok: true,
    statusCode: 200,
    sanitizedInput: sanitizedText,
    data,
    meta,
  };
}

export function getGatewayTelemetry() {
  return {
    totalRequests,
    totalCacheHits,
    cacheHitRatePct: totalRequests > 0 ? Math.round((totalCacheHits / totalRequests) * 100) : 0,
    cacheEntries: responseCache.size,
    totalDlpRedactions,
    totalBlockedInjections,
    totalFallbacks,
    rateLimitPerMin: RATE_MAX_PER_MIN,
    recentLogs: recentGatewayLogs.slice(0, 15),
  };
}
