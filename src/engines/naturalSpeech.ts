import type { BilingualText } from '../types/bandon';

export type VoiceAccent = 'us_female' | 'us_male' | 'uk_female' | 'uk_male';
export type SpeechEngineMode = 'server_wav' | 'kokoro_local' | 'browser_natural';

export interface VoiceProfile {
  id: VoiceAccent;
  kokoroVoice: string;
  browserLang: string;
  label: BilingualText;
  examHint: string;
}

export const VOICE_PROFILES: Record<VoiceAccent, VoiceProfile> = {
  us_female: {
    id: 'us_female',
    kokoroVoice: 'af_heart',
    browserLang: 'en-US',
    label: { ko: '미국 여성 (TOEFL)', en: 'US Female (TOEFL)' },
    examHint: 'TOEFL 2026',
  },
  us_male: {
    id: 'us_male',
    kokoroVoice: 'am_michael',
    browserLang: 'en-US',
    label: { ko: '미국 남성 (교수/강의)', en: 'US Male (Professor)' },
    examHint: 'TOEFL 2026',
  },
  uk_female: {
    id: 'uk_female',
    kokoroVoice: 'bf_emma',
    browserLang: 'en-GB',
    label: { ko: '영국/호주 여성 (IELTS)', en: 'UK/AU Female (IELTS)' },
    examHint: 'IELTS',
  },
  uk_male: {
    id: 'uk_male',
    kokoroVoice: 'bm_george',
    browserLang: 'en-GB',
    label: { ko: '영국 남성 (IELTS 면접관)', en: 'UK Male (Examiner)' },
    examHint: 'IELTS',
  },
};

export interface SpeechTurn {
  speaker: string;
  accent: VoiceAccent;
  text: string;
  pauseAfterMs: number;
}

export function buildNaturalSpeechTurns(
  rawText: string,
  defaultAccent: VoiceAccent
): SpeechTurn[] {
  const cleaned = rawText
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return [];

  const speakerBlocks = cleaned.split(/(?=(?:Advisor|Professor|Examiner|Student|Interviewer|Receptionist):)/i);
  const turns: SpeechTurn[] = [];

  for (const block of speakerBlocks) {
    const match = block.match(/^(Advisor|Professor|Examiner|Student|Interviewer|Receptionist):\s*(.*)$/i);
    const speaker = match ? match[1] : 'Speaker';
    const body = (match ? match[2] : block).replace(/^["“]|["”]$/g, '').trim();
    if (!body) continue;

    const accent: VoiceAccent = /student|receptionist/i.test(speaker)
      ? defaultAccent.startsWith('uk')
        ? 'uk_female'
        : 'us_female'
      : /advisor|professor|examiner|interviewer/i.test(speaker)
        ? defaultAccent.startsWith('uk')
          ? 'uk_male'
          : 'us_male'
        : defaultAccent;

    const sentences = body.split(/(?<=[.!?—])\s+/).filter(Boolean);
    for (const s of sentences) {
      const hasHesitation = /\b(actually|wait|well|however|oh|sorry)\b|—/i.test(s);
      turns.push({
        speaker,
        accent,
        text: s,
        pauseAfterMs: hasHesitation ? 240 : 120,
      });
    }
  }

  return turns;
}

const audioBlobCache = new Map<string, string>();
let activeAudioEl: HTMLAudioElement | null = null;
let stopRequested = false;

export function stopNaturalSpeech(): void {
  stopRequested = true;
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl.currentTime = 0;
    activeAudioEl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export async function probeKokoroServer(
  baseUrl = 'http://localhost:8790'
): Promise<{ online: boolean; model?: string }> {
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 500);
    const res = await fetch(`${baseUrl}/health`, { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return { online: false };
    const json = await res.json();
    return { online: true, model: json.model ?? 'kokoro-82m' };
  } catch {
    return { online: false };
  }
}

/**
 * Fetches guaranteed-audible real `audio/wav` Blob URL from BandOn Express TTS (`/api/v1/tts/speak`),
 * which automatically uses Kokoro-82M if online or macOS native `say` WAV synthesis (<150ms).
 */
export async function fetchServerTtsAudioUrl(
  text: string,
  accent: VoiceAccent,
  speed: number
): Promise<{ url: string; engine: string } | null> {
  const key = `${accent}|${speed.toFixed(2)}|${text}`;
  const cached = audioBlobCache.get(key);
  if (cached) return { url: cached, engine: 'cached-wav' };

  try {
    const res = await fetch('/api/v1/tts/speak', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, accent, speed }),
    });
    if (!res.ok) return null;
    const engine = res.headers.get('X-TTS-Engine') ?? 'server-wav';
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    audioBlobCache.set(key, url);
    return { url, engine };
  } catch {
    return null;
  }
}

function speakBrowserImmediate(text: string, accent: VoiceAccent, speed: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = VOICE_PROFILES[accent].browserLang;
    utter.rate = Math.min(1.25, Math.max(0.8, speed));
    utter.onend = () => resolve();
    utter.onerror = () => resolve();
    window.speechSynthesis.speak(utter);
  });
}

/**
 * Guaranteed-audible natural speech player:
 * Uses `/api/v1/tts/speak` real WAV audio directly (no 900ms dead timeout killing user gesture!).
 */
export async function playNaturalSpeech(params: {
  text: string;
  accent: VoiceAccent;
  speed: number;
  preferKokoro?: boolean;
  onChunkStart?: (turn: SpeechTurn, engine: SpeechEngineMode) => void;
  onAudioReady?: (url: string, engineLabel: string) => void;
}): Promise<SpeechEngineMode> {
  stopNaturalSpeech();
  stopRequested = false;

  const cleanText = params.text
    .replace(/\[[^\]]*\]/g, '')
    .replace(/(?:Advisor|Professor|Examiner|Student|Interviewer|Receptionist):\s*/gi, '')
    .replace(/^["“]|["”]$/g, '')
    .trim();

  if (!cleanText) return 'server_wav';

  const fetched = await fetchServerTtsAudioUrl(cleanText, params.accent, params.speed);
  if (fetched && !stopRequested) {
    const mode: SpeechEngineMode = fetched.engine.includes('kokoro')
      ? 'kokoro_local'
      : 'server_wav';
    params.onAudioReady?.(fetched.url, fetched.engine);
    params.onChunkStart?.(
      { speaker: 'Audio', accent: params.accent, text: cleanText, pauseAfterMs: 0 },
      mode
    );

    await new Promise<void>((resolve) => {
      const audio = new Audio(fetched.url);
      activeAudioEl = audio;
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
      audio.play().catch(() => resolve());
    });
    return mode;
  }

  // Fallback only if Express server is completely offline
  if (!stopRequested) {
    await speakBrowserImmediate(cleanText, params.accent, params.speed);
  }
  return 'browser_natural';
}
