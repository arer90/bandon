/**
 * Real-time Browser Speech-to-Text (Web Speech API) helper for Speaking Practice & Diagnostic.
 * Streams spoken English words directly into the transcript without manual typing.
 */

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: { transcript: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isLiveSttSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface LiveSttHandle {
  stop: () => void;
}

export function startLiveEnglishStt(options: {
  locale?: 'en-US' | 'en-GB';
  onUpdate: (finalText: string, interimText: string) => void;
  onError?: (reason: string) => void;
}): LiveSttHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = options.locale ?? 'en-US';
  rec.continuous = true;
  rec.interimResults = true;

  let active = true;
  let committed = '';

  rec.onresult = (ev) => {
    let interim = '';
    for (let i = ev.resultIndex; i < ev.results.length; i += 1) {
      const piece = ev.results[i][0]?.transcript ?? '';
      if (ev.results[i].isFinal) {
        committed = `${committed} ${piece}`.trim();
      } else {
        interim = `${interim} ${piece}`.trim();
      }
    }
    options.onUpdate(committed, interim);
  };

  rec.onerror = (ev) => {
    if (ev.error === 'no-speech' || ev.error === 'aborted') return;
    options.onError?.(ev.error);
  };

  rec.onend = () => {
    // Keep streaming continuously until explicitly stopped or timer expires
    if (active) {
      try {
        rec.start();
      } catch {
        // ignore double-start race
      }
    }
  };

  try {
    rec.start();
  } catch {
    return null;
  }

  return {
    stop: () => {
      active = false;
      try {
        rec.stop();
      } catch {
        // ignore
      }
    },
  };
}
