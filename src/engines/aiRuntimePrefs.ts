/**
 * Ephemeral In-Memory AI Runtime Preferences
 * - Local Subscription CLI selection (`claude` | `codex` | `agy`) — ONLY honored when running locally!
 * - Optional BYOK (Bring Your Own Key) — kept strictly in RAM (NEVER written to localStorage or server DB!)
 */
export type LocalCliChoice = '' | 'claude' | 'codex' | 'agy';
export type ByokProviderChoice = '' | 'openai' | 'anthropic' | 'gemini' | 'deepseek' | 'groq';

export interface AiRuntimePrefs {
  localCli: LocalCliChoice;
  byokProvider: ByokProviderChoice;
  byokApiKey: string;
}

let currentPrefs: AiRuntimePrefs = {
  localCli: '',
  byokProvider: '',
  byokApiKey: '',
};

export function getAiRuntimePrefs(): AiRuntimePrefs {
  return currentPrefs;
}

export function setAiRuntimePrefs(patch: Partial<AiRuntimePrefs>): AiRuntimePrefs {
  currentPrefs = { ...currentPrefs, ...patch };
  return currentPrefs;
}

export function getBandOnAiRequestHeaders(): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (currentPrefs.localCli) {
    headers['X-BandOn-Local-Cli'] = currentPrefs.localCli;
  }
  if (currentPrefs.byokProvider && currentPrefs.byokApiKey.trim()) {
    headers['X-BandOn-User-Provider'] = currentPrefs.byokProvider;
    headers['X-BandOn-User-Api-Key'] = currentPrefs.byokApiKey.trim();
  }
  return headers;
}
