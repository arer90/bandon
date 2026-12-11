import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Play, Square, Volume2 } from 'lucide-react';
import type { Lang } from '../types/bandon';
import {
  fetchServerTtsAudioUrl,
  stopNaturalSpeech,
  VOICE_PROFILES,
  type VoiceAccent,
} from '../engines/naturalSpeech';

interface AudioPlayerBarProps {
  lang: Lang;
  text: string;
  accent: VoiceAccent;
  speed: number;
  /** Pre-rendered static neural MP3 path (e.g. `/audio/toefl_vent_lecture.mp3`) for 0ms instant autoplay! */
  staticAudioUrl?: string;
  label?: string;
  autoPlay?: boolean;
  onEnded?: () => void;
  onAutoplayBlocked?: () => void;
}

/**
 * Instant Human-Voice Neural CBT Audio Player:
 * 1) Uses pre-rendered static neural MP3 (`staticAudioUrl`) when available -> 0ms load + instant autoplay!
 * 2) Otherwise fetches live human neural MP3 from `/api/v1/tts/speak` (Microsoft Neural Voices / Kokoro).
 * 3) Adjusts playbackRate natively without re-fetching audio.
 */
export const AudioPlayerBar: React.FC<AudioPlayerBarProps> = ({
  lang,
  text,
  accent,
  speed,
  staticAudioUrl,
  label,
  autoPlay = true,
  onEnded,
  onAutoplayBlocked,
}) => {
  const resolvedStaticUrl = staticAudioUrl
    ? staticAudioUrl.startsWith('/audio/')
      ? `.${staticAudioUrl}`
      : staticAudioUrl
    : undefined;

  const [audioUrl, setAudioUrl] = useState<string | null>(resolvedStaticUrl ?? null);
  const [engineLabel, setEngineLabel] = useState<string>(
    resolvedStaticUrl ? 'Neural MP3 · Preloaded (0ms)' : ''
  );
  const [loading, setLoading] = useState<boolean>(false);
  const [playing, setPlaying] = useState<boolean>(false);
  const [browserFallback, setBrowserFallback] = useState<boolean>(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speakWithBrowserVoice = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setErrorMsg(
        lang === 'ko'
          ? '이 브라우저는 음성 합성을 지원하지 않습니다.'
          : 'Speech synthesis is unavailable in this browser.'
      );
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text
      .replace(/\[[^\]]*\]/g, '')
      .replace(/(?:Advisor|Professor|Examiner|Student|Interviewer|Receptionist):\s*/gi, '')
      .trim();
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = VOICE_PROFILES[accent].browserLang;
    utter.rate = Math.min(1.25, Math.max(0.8, speed));
    utter.onstart = () => setPlaying(true);
    utter.onend = () => {
      setPlaying(false);
      onEnded?.();
    };
    utter.onerror = () => setPlaying(false);
    setPlaying(true);
    window.speechSynthesis.speak(utter);
  };

  useEffect(() => {
    setAutoplayBlocked(false);
    setErrorMsg(null);
    setBrowserFallback(false);
    if (resolvedStaticUrl) {
      setAudioUrl(resolvedStaticUrl);
      setEngineLabel('Neural MP3 · Preloaded');
      return;
    }

    let cancelled = false;
    setAudioUrl(null);
    setLoading(true);
    void fetchServerTtsAudioUrl(text, accent, 1.0).then((res) => {
      if (cancelled) return;
      setLoading(false);
      if (res) {
        setAudioUrl(res.url);
        setEngineLabel(res.engine);
      } else {
        setBrowserFallback(true);
        setEngineLabel(`Browser Voice · ${VOICE_PROFILES[accent].browserLang}`);
        if (autoPlay) speakWithBrowserVoice();
      }
    });

    return () => {
      cancelled = true;
      if (audioRef.current) audioRef.current.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [staticAudioUrl, text, accent, lang]);

  // Keep native playbackRate synced instantaneously
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = speed;
    }
  }, [speed, audioUrl]);

  // Immediate autoplay when audioUrl becomes ready
  useEffect(() => {
    if (!autoPlay || !audioUrl || !audioRef.current) return;
    stopNaturalSpeech();
    audioRef.current.playbackRate = speed;
    audioRef.current.currentTime = 0;
    audioRef.current
      .play()
      .then(() => {
        setPlaying(true);
        setAutoplayBlocked(false);
      })
      .catch(() => {
        setPlaying(false);
        setAutoplayBlocked(true);
        onAutoplayBlocked?.();
      });
  }, [audioUrl, autoPlay, speed]);

  const handlePlay = async () => {
    if (browserFallback) {
      speakWithBrowserVoice();
      return;
    }
    if (!audioRef.current) return;
    stopNaturalSpeech();
    audioRef.current.playbackRate = speed;
    audioRef.current.currentTime = 0;
    try {
      await audioRef.current.play();
      setPlaying(true);
      setAutoplayBlocked(false);
    } catch {
      setAutoplayBlocked(true);
    }
  };

  const handleStop = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlaying(false);
  };

  return (
    <div className="space-y-2 rounded border border-stone-300 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || (!audioUrl && !browserFallback)}
            onClick={() => void handlePlay()}
            className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : playing ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            {loading
              ? lang === 'ko'
                ? '자연 음성 준비 중...'
                : 'Preparing natural voice...'
              : playing
                ? lang === 'ko'
                  ? '처음부터 다시 듣기'
                  : 'Replay'
                : label ??
                  (lang === 'ko'
                    ? `음원 재생 (${speed.toFixed(2)}x)`
                    : `Play Audio (${speed.toFixed(2)}x)`)}
          </button>

          {playing && (
            <button
              type="button"
              onClick={handleStop}
              className="inline-flex items-center gap-1 rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700"
            >
              <Square className="h-3 w-3" />
              {lang === 'ko' ? '정지' : 'Stop'}
            </button>
          )}

          {autoplayBlocked && (
            <span className="text-[11px] font-semibold text-amber-700">
              {lang === 'ko'
                ? '브라우저 자동재생 제한 — 재생 버튼을 1회 눌러주세요'
                : 'Autoplay paused by browser — click Play once'}
            </span>
          )}
        </div>

        <span className="font-mono text-[10px] text-stone-500">
          {engineLabel || `${accent} · ${speed.toFixed(2)}x`}
        </span>
      </div>

      {audioUrl && (
        <audio
          ref={audioRef}
          controls
          preload="auto"
          src={audioUrl}
          onPlay={() => {
            setPlaying(true);
            setAutoplayBlocked(false);
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            onEnded?.();
          }}
          className="h-9 w-full"
        />
      )}

      {errorMsg && <p className="text-xs font-semibold text-rose-700">{errorMsg}</p>}
    </div>
  );
};
