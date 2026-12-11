/**
 * Strictly Local-Only Personal Subscription CLI Bridge (`claude` · `codex` · `agy`)
 *
 * Compliance & Security Invariant:
 * - ONLY active when running locally on the learner's own computer (`NODE_ENV !== 'production'`
 *   and NOT on Render / Vercel / Fly / Cloud hosts).
 * - Public cloud deployments ALWAYS reject `X-BandOn-Local-Cli` with HTTP 403.
 * - Uses `execFile` (no shell interpolation) with strict timeout.
 */
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export type LocalCliProvider = 'claude' | 'codex' | 'agy';

const ALLOWED_CLI_SET = new Set<string>(['claude', 'codex', 'agy']);

export function isLocalCliBridgeAllowed(): boolean {
  if (process.env.BANDON_DISABLE_LOCAL_CLI === '1') return false;
  if (process.env.RENDER || process.env.VERCEL || process.env.FLY_APP_NAME || process.env.RAILWAY_ENVIRONMENT) {
    return false;
  }
  if (process.env.NODE_ENV === 'production' && process.env.BANDON_ALLOW_LOCAL_CLI !== '1') {
    return false;
  }
  return true;
}

export function parseRequestedLocalCli(raw: unknown): LocalCliProvider | null {
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val) return null;
  return ALLOWED_CLI_SET.has(val) ? (val as LocalCliProvider) : null;
}

let cachedClis: { checkedAt: number; clis: LocalCliProvider[] } | null = null;

export async function detectInstalledLocalClis(): Promise<LocalCliProvider[]> {
  if (!isLocalCliBridgeAllowed()) return [];
  const now = Date.now();
  if (cachedClis && now - cachedClis.checkedAt < 60_000) {
    return cachedClis.clis;
  }

  const found: LocalCliProvider[] = [];
  for (const bin of ['claude', 'codex', 'agy'] as LocalCliProvider[]) {
    try {
      await execFileAsync('which', [bin], { timeout: 1500 });
      found.push(bin);
    } catch {
      // not installed
    }
  }
  cachedClis = { checkedAt: now, clis: found };
  return found;
}

function extractFirstJson(raw: string): string {
  const cleaned = raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?\s*/gi, '')
    .replace(/```/g, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) return cleaned.slice(start, end + 1);
  return cleaned;
}

export async function callLocalSubscriptionCliJson(params: {
  provider: LocalCliProvider;
  systemPrompt: string;
  userPrompt: string;
}): Promise<{ ok: boolean; modelId: string; rawText: string; parsed?: unknown; error?: string }> {
  if (!isLocalCliBridgeAllowed()) {
    return {
      ok: false,
      modelId: `cli:${params.provider}`,
      rawText: '',
      error: 'Local subscription CLI bridge is disabled on public cloud servers.',
    };
  }

  const combinedPrompt = [
    'SYSTEM INSTRUCTIONS (Return ONLY valid JSON, no prose outside the JSON object):',
    params.systemPrompt,
    '',
    'USER TASK:',
    params.userPrompt,
  ].join('\n');

  const argsByProvider: Record<LocalCliProvider, { bin: string; args: string[] }> = {
    claude: { bin: 'claude', args: ['-p', combinedPrompt] },
    codex: { bin: 'codex', args: ['exec', '--skip-git-repo-check', combinedPrompt] },
    agy: { bin: 'agy', args: ['--print', combinedPrompt] },
  };

  const spec = argsByProvider[params.provider];
  try {
    const { stdout } = await execFileAsync(spec.bin, spec.args, {
      timeout: 65_000,
      maxBuffer: 2 * 1024 * 1024,
    });
    const cleanJson = extractFirstJson(stdout);
    const parsed = JSON.parse(cleanJson);
    return {
      ok: true,
      modelId: `local-cli:${params.provider}`,
      rawText: cleanJson,
      parsed,
    };
  } catch (err) {
    return {
      ok: false,
      modelId: `local-cli:${params.provider}`,
      rawText: '',
      error: `Local CLI (${params.provider}) failed: ${String(err).slice(0, 180)}`,
    };
  }
}
