import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Play, Square, Volume2 } from 'lucide-react';
import type { Lang } from '../types/bandon';
import {
  fetchServerTtsAudioUrl,
  stopNaturalSpeech,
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
  const [autoplayBlocked, setAutoplayBlocked] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    setAutoplayBlocked(false);
    setErrorMsg(null);
    if (resolvedStaticUrl) {
      setAudioUrl(resolvedStaticUrl);
      setEngineLabel('Neural MP3 · 0ms Preloaded');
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
        setErrorMsg(
          lang === 'ko'
            ? '음성 생성 서버에 연결할 수 없습니다.'
            : 'Could not reach neural TTS server.'
        );
      }
    });

    return () => {
      cancelled = true;
      if (audioRef.current) audioRef.current.pause();
    };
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
    setPlaying(false);
  };

  return (
    <div className="space-y-2 rounded border border-stone-300 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={loading || !audioUrl}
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
