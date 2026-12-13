export const MAX_TOEFL_TRANSCRIPTION_BYTES = 3 * 1024 * 1024;
export const TOEFL_TRANSCRIBE_PATH = '/api/v1/speaking/transcribe';

type Bins = readonly number[];
export type SpeechSignal =
  | { kind: 'quiet' | 'uncertain'; durationSec: number; bins: Bins }
  | {
      kind: 'measured';
      durationSec: number;
      activeSignalSec: number;
      quietGaps: number[];
      bins: Bins;
    };

const frameMs = 30;
const gapSec = 0.65;
const maxAudioScanSec = 180;
const binsN = 46;
function percentile(sorted: number[], q: number) {
  return sorted[Math.round((sorted.length - 1) * q)] ?? 0;
}

/**
 * Physical sound-level observations only: a noise source can't be distinguished
 * from speech by these statistics. Suppress estimates when no noise floor is
 * distinguishable or the overall signal is too faint.
 */
export function summarizeSpeechSignal(channels: readonly Float32Array[], sampleRate: number): SpeechSignal | null {
  if (!channels.length || !Number.isFinite(sampleRate) || sampleRate < 1) return null;
  const samples = channels.reduce((n, ch) => Math.min(n, ch.length), channels[0].length);
  if (samples < 1) return null;
  const seconds = samples / sampleRate;
  if (seconds > maxAudioScanSec) return null;
  const hop = Math.max(1, Math.round(sampleRate * frameMs / 1000));
  const frameLengths: number[] = [];
  const levels: number[] = [];
  for (let i = 0; i < samples; i += hop) {
    const end = Math.min(samples, i + hop);
    let total = 0;
    for (const ch of channels) {
      for (let j = i; j < end; j++) {
        const value = Number.isFinite(ch[j]) ? ch[j] : 0;
        total += value * value;
      }
    }
    levels.push(Math.sqrt(total / ((end - i) * channels.length)));
    frameLengths.push((end - i) / sampleRate);
  }
  const sorted = [...levels].sort((a, b) => a - b);
  const low = percentile(sorted, 0.2);
  const high = percentile(sorted, 0.9);
  const peak = sorted.at(-1) ?? 0;
  const bins = Array.from({length: binsN}, (_, i) => {
    const start = Math.min(levels.length - 1, Math.floor(i * levels.length / binsN));
    const end = Math.max(start + 1, Math.ceil((i + 1) * levels.length / binsN));
    return Math.min(1, Math.max(...levels.slice(start, end), 0) / Math.max(0.015, high));
  });
  if (peak < 0.004) return {kind:'quiet', durationSec:seconds, bins};
  if (seconds < 0.6 || high < 0.004 || high < Math.max(low * 2.5, low + 0.005)) {
    return {kind:'uncertain', durationSec:seconds, bins};
  }
  const threshold = Math.max(0.0025, low * 2.3, high * 0.16);
  const runs: { active: boolean; sec: number }[] = [];
  for (let i = 0; i < levels.length; i++) {
    const active = levels[i] >= threshold;
    const last = runs.at(-1);
    if (last?.active === active) last.sec += frameLengths[i];
    else runs.push({active, sec: frameLengths[i]});
  }
  // Ignore isolated spikes such as a mouse click and merge the now adjacent
  // low-level frames so a spike does not conceal a sustained quiet interval.
  const clean: typeof runs = [];
  for (const run of runs) {
    const active = run.active && run.sec >= 0.08;
    const last = clean.at(-1);
    if (last?.active === active) last.sec += run.sec;
    else clean.push({active, sec:run.sec});
  }
  const activeSignalSec = clean.reduce((s, r) => s + (r.active ? r.sec : 0), 0);
  if (activeSignalSec < 0.2) return {kind:'uncertain', durationSec:seconds, bins};
  return {
    kind:'measured', durationSec:seconds, activeSignalSec,
    quietGaps: clean.flatMap((r,i) =>
      !r.active && i > 0 && i < clean.length - 1 && r.sec + 1e-7 >= gapSec ? [r.sec] : []),
    bins,
  };
}

export async function decodeSpeechSignal(blob: Blob): Promise<SpeechSignal | null> {
  // Use a bounded input size even when analyzing locally.
  if (blob.size < 1 || blob.size > 20 * 1024 * 1024) return null;
  const AudioCtor = globalThis.AudioContext ??
    (globalThis as typeof globalThis & {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
  if (!AudioCtor) return null;
  let context: AudioContext | undefined;
  try {
    context = new AudioCtor();
    const buffer = await context.decodeAudioData(await blob.arrayBuffer());
    const channels = Array.from({length: buffer.numberOfChannels}, (_, i) => buffer.getChannelData(i));
    return summarizeSpeechSignal(channels, buffer.sampleRate);
  } catch {
    return null;
  } finally {
    if (context && context.state !== 'closed') await context.close().catch(() => undefined);
  }
}

export function transcriptionProvider(choice: string): 'OpenAI' | 'Groq' {
  return choice === 'openai' ? 'OpenAI' : 'Groq';
}

export async function requestSpeechTranscript(options: {
  audio: Blob;
  consent: boolean;
  lang: 'ko' | 'en';
  exam?: 'toefl2026' | 'ielts' | 'gre';
  signal?: AbortSignal;
  byok?: {provider: string; apiKey: string};
  request?: typeof fetch;
}): Promise<string> {
  if (options.consent !== true) throw Error('consent_required');
  if (!options.audio.size || options.audio.size > MAX_TOEFL_TRANSCRIPTION_BYTES) throw Error('audio_size');
  const mime = options.audio.type.split(';')[0]?.trim() || 'audio/webm';
  if (!/^(?:audio\/(?:webm|ogg|wav|x-wav|mp4)|video\/(?:webm|mp4))$/i.test(mime)) {
    throw Error('audio_format');
  }
  if (options.signal?.aborted) throw Error('aborted');
  const bytes = new Uint8Array(await options.audio.arrayBuffer());
  // Keep btoa input bounded per chunk to avoid a JS argument limits exception.
  const parts: string[] = [];
  for (let i=0; i<bytes.length; i+=8192) {
    parts.push(String.fromCharCode(...bytes.subarray(i,i+8192)));
  }
  const audioBase64 = btoa(parts.join(''));
  const headers: Record<string,string> = {'Content-Type':'application/json'};
  if ((options.byok?.provider === 'openai' || options.byok?.provider === 'groq') && options.byok.apiKey.trim()) {
    headers['X-BandOn-User-Provider'] = options.byok.provider;
    headers['X-BandOn-User-Api-Key'] = options.byok.apiKey.trim();
  }
  if (options.signal?.aborted) throw Error('aborted');
  const r = await (options.request ?? fetch)(TOEFL_TRANSCRIBE_PATH, {
    method:'POST', headers, cache:'no-store', signal:options.signal,
    body:JSON.stringify({audioBase64, mimeType:mime, exam:options.exam??'toefl2026', lang:options.lang}),
  });
  if (!r.ok) throw Error('transcription_unavailable');
  const payload = await r.json() as {ok?: boolean; transcript?: unknown};
  // Deliberately discard provider confidence, estimated speed, and "clarity".
  // Only a candidate string can enter our confirmation flow.
  const transcript = typeof payload.transcript === 'string' ? payload.transcript.trim() : '';
  if (payload.ok !== true || !transcript || !/[a-z]/i.test(transcript)) throw Error('transcription_unavailable');
  return transcript.slice(0, 2000);
}
