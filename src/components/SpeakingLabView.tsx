import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Clock,
  Edit3,
  Lightbulb,
  Loader2,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  GatewayConfig,
  GatewayTraceEvent,
  Lang,
  PersonalizationPolicy,
} from '../types/bandon';
import {
  VOICE_PROFILES,
  type VoiceAccent,
} from '../engines/naturalSpeech';
import {
  analyzeSpeakingFluency,
  type SpeakingFluencyMetrics,
} from '../engines/speakingVad';
import {
  isLiveSttSupported,
  startLiveEnglishStt,
  type LiveSttHandle,
} from '../engines/liveSpeechStt';
import { getBandOnAiRequestHeaders } from '../engines/aiRuntimePrefs';
import { extractRecurringHabits } from '../engines/recurringHabitExtractor';
import {
  extractPronunciationDrillsFromText,
  TEMPLATE_SLOTS,
  type PersonalTemplateItem,
  type TemplateSlotKind,
} from '../engines/personalCoachTools';
import {
  FAMILIAR_GRAMMAR_FRAMES,
  KEYWORD_DOMAINS,
  PART_STRATEGY_TIPS,
  PERSONAL_KEYWORD_CHIPS,
  type KeywordDomainId,
} from '../data/partTipsAndTemplates';
import { pick, speakEnglish } from '../i18n/translations';
import { AudioPlayerBar } from './AudioPlayerBar';
import { RoleBadge } from './RoleBadge';
import { WritingDiffView } from './WritingDiffView';
import {
  classifyGrammarCategory,
  type GrammarMistakeEntry,
} from '../engines/grammarMistakeLog';

interface SpeakingLabViewProps {
  lang: Lang;
  policy: PersonalizationPolicy;
  gatewayConfig: GatewayConfig;
  selectedModel?: 'qwen3:8b' | 'gpt-oss:20b';
  accent: VoiceAccent;
  onChangeAccent: (a: VoiceAccent) => void;
  personalTemplates: PersonalTemplateItem[];
  onSaveTemplate: (
    skill: 'writing' | 'speaking',
    slot: TemplateSlotKind,
    text: string
  ) => void;
  onDeleteTemplate: (id: string) => void;
  onSaveSpokenLog: (prompt: string, transcript: string) => void;
  onAddTraces: (traces: GatewayTraceEvent[]) => void;
  onLogGrammarMistake?: (entry: GrammarMistakeEntry) => void;
}

interface LiveSpeakingFeedback {
  estimatedBand: number;
  strengthNote: string;
  improvementNote: string;
  upgradedAnswer: string;
  followUpQuestion: string;
  modelUsed: string;
  latencyMs: number;
}

interface SpeakingPromptItem {
  id: string;
  tag: string;
  accent: VoiceAccent;
  prepSec: number;
  speakSec: number;
  audioUrl?: string;
  prompt: string;
}

const PROMPTS_BY_EXAM: Record<PersonalizationPolicy['exam'], SpeakingPromptItem[]> = {
  toefl2026: [
    {
      id: 'toefl_sp_1',
      tag: 'TOEFL 2026 · Take an Interview (45s · 0s Prep)',
      accent: 'us_female',
      prepSec: 0,
      speakSec: 45,
      audioUrl: '/audio/toefl_sp_interview_1.mp3',
      prompt:
        'Could you share one project from your university or work experience where data changed your original plan?',
    },
    {
      id: 'toefl_sp_2',
      tag: 'TOEFL 2026 · Listen and Repeat (Shadowing · 15s)',
      accent: 'us_male',
      prepSec: 0,
      speakSec: 15,
      audioUrl: '/audio/toefl_sp_repeat_1.mp3',
      prompt:
        'Please repeat after the speaker: The atmospheric optics seminar has been moved to Science Annex Room 204 at two o’clock.',
    },
  ],
  ielts: [
    {
      id: 'ielts_sp_1',
      tag: 'IELTS Speaking · Part 3 Discussion (45s Response)',
      accent: 'uk_male',
      prepSec: 0,
      speakSec: 45,
      audioUrl: '/audio/ielts_sp_part3_1.mp3',
      prompt:
        'Many cities are replacing car lanes with bike paths and solar bus shelters. Do you think residents willingly accept higher short-term taxes for greener infrastructure?',
    },
    {
      id: 'ielts_sp_2',
      tag: 'IELTS Speaking · Part 2 Cue Card (1m Prep → 2m Talk)',
      accent: 'uk_female',
      prepSec: 60,
      speakSec: 120,
      prompt:
        'Describe a piece of urban infrastructure or public space in your city that improved daily life. You should say what it is, when you first used it, and explain why it matters to residents.',
    },
  ],
  gre: [
    {
      id: 'gre_sp_1',
      tag: 'Oral Summary Drill (Academic Argument · 45s)',
      accent: 'us_male',
      prepSec: 15,
      speakSec: 45,
      prompt:
        'In 45 seconds, state one major benefit and one potential drawback of requiring interdisciplinary university courses.',
    },
  ],
};

/**
 * Real Official CBT Speaking Stage:
 * 1) Examiner prompt auto-plays in neural human voice.
 * 2) Countdown Timer AUTOMATICALLY starts when prompt finishes (or immediately on fallback).
 * 3) Live Voice Recognition (Web Speech API STT) + MediaRecorder AUTOMATICALLY listen and transcribe
 *    every word you speak directly on screen — ZERO manual re-typing needed!
 * 4) When countdown hits 00:00 (or Stop), automatically grades via local LLM + plays back your recording.
 */
export const SpeakingLabView: React.FC<SpeakingLabViewProps> = ({
  lang,
  policy,
  selectedModel = 'qwen3:8b',
  accent,
  onChangeAccent,
  personalTemplates,
  onSaveTemplate,
  onDeleteTemplate,
  onSaveSpokenLog,
  onLogGrammarMistake,
}) => {
  const basePrompts = PROMPTS_BY_EXAM[policy.exam] ?? PROMPTS_BY_EXAM.toefl2026;
  const [aiSpeakingPrompts, setAiSpeakingPrompts] = useState<typeof basePrompts>([]);
  const [generatingSpPrompt, setGeneratingSpPrompt] = useState(false);
  const spTemplateRef = useRef<HTMLElement | null>(null);
  const promptList = [...aiSpeakingPrompts, ...basePrompts];
  const [promptIdx, setPromptIdx] = useState(0);
  const currentPrompt = promptList[promptIdx % promptList.length];

  const [timerPhase, setTimerPhase] = useState<'prep' | 'speak'>(
    currentPrompt.prepSec > 0 ? 'prep' : 'speak'
  );
  const [remainSec, setRemainSec] = useState<number>(
    currentPrompt.prepSec > 0 ? currentPrompt.prepSec : currentPrompt.speakSec
  );
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [stageStatus, setStageStatus] = useState<'listening_prompt' | 'prep' | 'recording' | 'done'>(
    'listening_prompt'
  );

  const [recording, setRecording] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speakingSec, setSpeakingSec] = useState(0);
  const [longPauses, setLongPauses] = useState(0);
  const [micNotice, setMicNotice] = useState<string | null>(null);

  // Live Voice-to-Text Transcript (auto-filled by speaking, NEVER pre-filled with sample answers!)
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [showManualEdit, setShowManualEdit] = useState(false);
  const [recordedAudioUrl, setRecordedAudioUrl] = useState<string | null>(null);
  const [whisperBusy, setWhisperBusy] = useState(false);
  const [whisperMetrics, setWhisperMetrics] = useState<{
    engine: string;
    durationSec: number;
    wordCount: number;
    wpm: number;
    longPauses: number;
    fillerCount: number;
    fillerWords: string[];
    clarityPct: number;
  } | null>(null);

  const [vadMetrics, setVadMetrics] = useState<SpeakingFluencyMetrics | null>(null);
  const [aiFeedback, setAiFeedback] = useState<LiveSpeakingFeedback | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  // Personal Keyword + Grammar Template Co-Creator
  const [kwDomain, setKwDomain] = useState<'ALL' | KeywordDomainId>('edu_research');
  const [selectedKwIds, setSelectedKwIds] = useState<string[]>(['kw_team', 'kw_data']);
  const [customSpKeyword, setCustomSpKeyword] = useState<string>('');
  const [selectedGrammarId, setSelectedGrammarId] = useState<string>('gr_once_pivot');
  const [buildingTemplate, setBuildingTemplate] = useState(false);
  const [aiTemplatePreview, setAiTemplatePreview] = useState<{
    sentence: string;
    tip: string;
    slot: TemplateSlotKind;
  } | null>(null);
  const [saveSlot, setSaveSlot] = useState<TemplateSlotKind>('example');
  const [savedToast, setSavedToast] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const vadIntervalRef = useRef<number | null>(null);
  const sttRef = useRef<LiveSttHandle | null>(null);
  const silenceStreakRef = useRef<number>(0);
  const latestTranscriptRef = useRef<string>('');
  const hasAutoStartedRef = useRef<boolean>(false);

  const sttSupported = useMemo(() => isLiveSttSupported(), []);
  const spTips = useMemo(() => PART_STRATEGY_TIPS.filter((t) => t.part === 'sp'), []);
  const speakingTemplates = useMemo(
    () => personalTemplates.filter((t) => t.skill === 'speaking'),
    [personalTemplates]
  );
  const combinedLiveText = `${transcript} ${interimText}`.trim();
  const responsePronunciationDrills = useMemo(
    () => (combinedLiveText ? extractPronunciationDrillsFromText(combinedLiveText, 4) : []),
    [combinedLiveText]
  );

  useEffect(() => {
    latestTranscriptRef.current = combinedLiveText;
  }, [combinedLiveText]);

  const cleanupRecording = () => {
    if (sttRef.current) {
      sttRef.current.stop();
      sttRef.current = null;
    }
    if (vadIntervalRef.current) {
      window.clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close();
      ctxRef.current = null;
    }
    setRecording(false);
    setMicLevel(0);
  };

  // Reset cleanly on prompt change; auto-start timer even if audio doesn't autoplay
  useEffect(() => {
    cleanupRecording();
    hasAutoStartedRef.current = false;
    setTranscript('');
    setInterimText('');
    setRecordedAudioUrl(null);
    setWhisperMetrics(null);
    setWhisperBusy(false);
    setVadMetrics(null);
    setAiFeedback(null);
    setMicNotice(null);
    setStageStatus('listening_prompt');
    setTimerPhase(currentPrompt.prepSec > 0 ? 'prep' : 'speak');
    setRemainSec(currentPrompt.prepSec > 0 ? currentPrompt.prepSec : currentPrompt.speakSec);
    setTimerRunning(false);

    // If examiner has no static audio or takes too long, auto-start timer cleanly after 6s fallback
    const safetyTimer = window.setTimeout(() => {
      if (!hasAutoStartedRef.current) {
        triggerAutoStartAfterPrompt();
      }
    }, 6500);
    return () => {
      window.clearTimeout(safetyTimer);
      cleanupRecording();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPrompt]);

  const transcribeRecordedBlob = async (blob: Blob) => {
    if (blob.size < 400) return;
    setWhisperBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const s = String(reader.result ?? '');
          const comma = s.indexOf(',');
          resolve(comma >= 0 ? s.slice(comma + 1) : s);
        };
        reader.onerror = () => reject(new Error('read failed'));
        reader.readAsDataURL(blob);
      });
      const r = await fetch('/api/v1/speaking/transcribe', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          audioBase64: base64,
          mimeType: blob.type || 'audio/webm',
          exam: policy.exam,
          lang,
        }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          ok: boolean;
          engine?: string;
          transcript?: string;
          metrics?: {
            durationSec: number;
            wordCount: number;
            wpm: number;
            longPauses: number;
            fillerCount: number;
            fillerWords: string[];
            clarityPct: number;
          };
        };
        if (j.ok && j.transcript && j.transcript.trim().length >= 3) {
          const cleanWhisper = j.transcript.trim();
          setTranscript(cleanWhisper);
          setInterimText('');
          if (j.metrics) {
            setWhisperMetrics({ engine: j.engine || 'whisper-large-v3-turbo', ...j.metrics });
            void runSpeakingEvaluation(
              cleanWhisper,
              Math.max(5, j.metrics.durationSec),
              Math.max(4, j.metrics.durationSec),
              j.metrics.longPauses
            );
          } else {
            void runSpeakingEvaluation(
              cleanWhisper,
              Math.max(10, elapsedSec || currentPrompt.speakSec - remainSec),
              Math.max(8, speakingSec || 12),
              longPauses
            );
          }
        }
      }
    } catch {
      // Browser STT transcript remains intact as fallback
    } finally {
      setWhisperBusy(false);
    }
  };

  const beginLiveMicAndStt = async () => {
    setMicNotice(null);
    setElapsedSec(0);
    setSpeakingSec(0);
    setLongPauses(0);
    silenceStreakRef.current = 0;
    setStageStatus('recording');

    // 1. Start Real-Time Browser Speech-to-Text (instant live streaming English captions!)
    if (sttSupported) {
      const locale = policy.exam === 'ielts' ? 'en-GB' : 'en-US';
      sttRef.current = startLiveEnglishStt({
        locale,
        onUpdate: (finalTxt, interim) => {
          setTranscript(finalTxt);
          setInterimText(interim);
        },
        onError: (err) => {
          if (err === 'not-allowed') {
            setMicNotice(
              lang === 'ko'
                ? '브라우저 마이크 권한이 차단되어 있습니다. 주소창 마이크 권한을 허용하면 말한 영어가 자동 입력됩니다.'
                : 'Microphone permission blocked. Allow mic access in your browser to auto-transcribe speech.'
            );
          }
        },
      });
    } else {
      setMicNotice(
        lang === 'ko'
          ? '현재 브라우저는 실시간 Web Speech STT를 지원하지 않습니다. Chrome/Edge/Safari에서 실행하면 말한 내용이 즉시 자동 인식됩니다.'
          : 'Live Web Speech STT requires Chrome, Edge, or Safari.'
      );
    }

    // 2. Start Real Audio Capture (MediaRecorder + Live VAD waveform)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      chunksRef.current = [];
      try {
        const mr = new MediaRecorder(stream);
        mr.ondataavailable = (e) => {
          if (e.data.size > 0) chunksRef.current.push(e.data);
        };
        mr.onstop = () => {
          if (chunksRef.current.length > 0) {
            const mime = mr.mimeType || 'audio/webm';
            const blob = new Blob(chunksRef.current, { type: mime });
            setRecordedAudioUrl(URL.createObjectURL(blob));
            void transcribeRecordedBlob(blob);
          }
        };
        mr.start();
        recorderRef.current = mr;
      } catch {
        // MediaRecorder unsupported in some minimal webviews; VAD + STT still run
      }

      streamRef.current = stream;
      ctxRef.current = ctx;
      setRecording(true);

      const bins = new Uint8Array(analyser.frequencyBinCount);
      vadIntervalRef.current = window.setInterval(() => {
        analyser.getByteTimeDomainData(bins);
        let sumSq = 0;
        for (let i = 0; i < bins.length; i += 1) {
          const norm = (bins[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / bins.length);
        setMicLevel(Math.min(100, Math.round(rms * 350)));
        setElapsedSec((prev) => Number((prev + 0.2).toFixed(1)));
        if (rms > 0.025) {
          setSpeakingSec((prev) => Number((prev + 0.2).toFixed(1)));
          silenceStreakRef.current = 0;
        } else {
          silenceStreakRef.current += 0.2;
          if (Math.abs(silenceStreakRef.current - 2.0) < 0.11) {
            setLongPauses((p) => p + 1);
          }
        }
      }, 200);
    } catch {
      setMicNotice(
        lang === 'ko'
          ? '마이크 장치가 감지되지 않아 타이머만 자동 진행 중입니다. 마이크를 연결하면 말이 바로 자막으로 반영됩니다.'
          : 'No microphone detected; countdown is running automatically.'
      );
    }
  };

  const triggerAutoStartAfterPrompt = () => {
    if (hasAutoStartedRef.current) return;
    hasAutoStartedRef.current = true;
    if (currentPrompt.prepSec > 0) {
      setTimerPhase('prep');
      setRemainSec(currentPrompt.prepSec);
      setStageStatus('prep');
      setTimerRunning(true);
    } else {
      setTimerPhase('speak');
      setRemainSec(currentPrompt.speakSec);
      setTimerRunning(true);
      void beginLiveMicAndStt();
    }
  };

  // Official Countdown Tick (auto-transitions Prep → Auto Mic+STT Speak, and auto-evaluates at 00:00!)
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainSec((prev) => {
        if (prev > 1) return prev - 1;
        if (timerPhase === 'prep') {
          setTimerPhase('speak');
          void beginLiveMicAndStt();
          return currentPrompt.speakSec;
        }
        // Speaking time finished -> auto stop & evaluate!
        setTimerRunning(false);
        setStageStatus('done');
        cleanupRecording();
        const finalText = latestTranscriptRef.current;
        if (finalText.length >= 6) {
          void runSpeakingEvaluation(finalText, currentPrompt.speakSec, Math.max(10, speakingSec), longPauses);
        }
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning, timerPhase, currentPrompt.speakSec]);

  const stopMicAndEvaluate = () => {
    setTimerRunning(false);
    setStageStatus('done');
    cleanupRecording();
    const finalText = latestTranscriptRef.current;
    setTranscript(finalText);
    setInterimText('');
    if (finalText.length >= 6) {
      void runSpeakingEvaluation(
        finalText,
        Math.max(10, elapsedSec || currentPrompt.speakSec - remainSec),
        Math.max(8, speakingSec || 12),
        longPauses
      );
    }
  };

  const resetAllAndRestart = () => {
    cleanupRecording();
    hasAutoStartedRef.current = true;
    setTranscript('');
    setInterimText('');
    setRecordedAudioUrl(null);
    setWhisperMetrics(null);
    setWhisperBusy(false);
    setVadMetrics(null);
    setAiFeedback(null);
    if (currentPrompt.prepSec > 0) {
      setTimerPhase('prep');
      setRemainSec(currentPrompt.prepSec);
      setStageStatus('prep');
      setTimerRunning(true);
    } else {
      setTimerPhase('speak');
      setRemainSec(currentPrompt.speakSec);
      setTimerRunning(true);
      void beginLiveMicAndStt();
    }
  };

  const runSpeakingEvaluation = async (
    spokenText: string,
    dur: number,
    spk: number,
    pauses: number
  ) => {
    if (spokenText.trim().length < 6) return;
    setEvaluating(true);
    onSaveSpokenLog(currentPrompt.prompt, spokenText);

    const localVad = analyzeSpeakingFluency({
      transcript: spokenText,
      durationSec: dur,
      speakingSec: spk,
      longPauseCount: pauses,
    });
    setVadMetrics(localVad);

    try {
      const res = await fetch('/api/v1/local-llm/speaking-coach', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          exam: policy.exam,
          prompt: currentPrompt.prompt,
          transcript: spokenText,
          model: selectedModel,
          lang,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          ok: boolean;
          modelUsed: string;
          latencyMs: number;
          feedback?: Omit<LiveSpeakingFeedback, 'modelUsed' | 'latencyMs'>;
        };
        if (json.ok && json.feedback) {
          setAiFeedback({
            ...json.feedback,
            modelUsed: json.modelUsed,
            latencyMs: json.latencyMs,
          });
          if (onLogGrammarMistake && json.feedback.upgradedAnswer) {
            onLogGrammarMistake({
              id: `sp_err_${Date.now()}`,
              exam: policy.exam,
              skill: 'speaking',
              category: classifyGrammarCategory(
                `${json.feedback.improvementNote} ${spokenText} ${json.feedback.upgradedAnswer}`
              ),
              original: spokenText.slice(0, 260),
              corrected: json.feedback.upgradedAnswer.slice(0, 280),
              reason: json.feedback.improvementNote,
              createdAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
            });
          }
          return;
        }
      }
    } catch {
      // fallback
    } finally {
      setEvaluating(false);
    }

    setAiFeedback({
      estimatedBand: 6.5,
      strengthNote:
        lang === 'ko'
          ? '핵심 입장과 구체적 경험 사례가 명확하게 연결되어 있습니다.'
          : 'Clear stance supported by a concrete example.',
      improvementNote:
        lang === 'ko'
          ? '전환어(Consequently, Admittedly)를 강세와 함께 넣어 유창성 리듬을 살려 보세요.'
          : 'Add signposting transitions (Consequently, Admittedly) with stress.',
      upgradedAnswer:
        'Admittedly, initial constraints can feel challenging; however, once measurable data guides our adjustment, the results improve rapidly.',
      followUpQuestion: localVad.followUpQuestion.en,
      modelUsed: 'fallback',
      latencyMs: 0,
    });
  };

  const handleGenerateSpeakingTemplate = async () => {
    setBuildingTemplate(true);
    const chosenKws = PERSONAL_KEYWORD_CHIPS.filter((k) => selectedKwIds.includes(k.id)).map(
      (k) => k.englishSeed
    );
    if (customSpKeyword.trim()) chosenKws.push(customSpKeyword.trim());
    const grammar =
      FAMILIAR_GRAMMAR_FRAMES.find((g) => g.id === selectedGrammarId) ??
      FAMILIAR_GRAMMAR_FRAMES[2];

    try {
      const res = await fetch('/api/v1/local-llm/build-template', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          exam: policy.exam,
          skill: 'speaking',
          keywords: chosenKws.join(', '),
          grammarPattern: grammar.pattern,
          model: selectedModel,
          lang,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { templateSentence?: string; usageTip?: string };
        if (json.templateSentence) {
          setAiTemplatePreview({
            sentence: json.templateSentence,
            tip: json.usageTip ?? '',
            slot: grammar.slot,
          });
          return;
        }
      }
    } catch {
      // fallback
    } finally {
      setBuildingTemplate(false);
    }

    setAiTemplatePreview({
      sentence: grammar.pattern.replace(/\[your keyword\]/g, chosenKws[0] || 'empirical data'),
      tip: lang === 'ko' ? '입에 붙을 때까지 3회 소리 내어 읽어 템플릿으로 익히세요.' : 'Read aloud 3 times.',
      slot: grammar.slot,
    });
  };

  const handleGenerateNewSpeakingPrompt = async () => {
    setGeneratingSpPrompt(true);
    try {
      const r = await fetch('/api/v1/open-content/generate-prompt', {
        method: 'POST',
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({ exam: policy.exam, skill: 'speaking', model: selectedModel, lang }),
      });
      if (r.ok) {
        const j = (await r.json()) as {
          ok: boolean;
          modelUsed: string;
          item?: { title: string; prompt: string; prepSec: number; speakSec: number };
        };
        if (j.ok && j.item) {
          const newPromptItem = {
            id: `ai_sp_${Date.now()}`,
            tag: `✨ AI Generated (${j.modelUsed})`,
            accent,
            prepSec: j.item.prepSec || 15,
            speakSec: j.item.speakSec || 45,
            prompt: j.item.prompt,
            audioUrl: undefined as string | undefined,
          };
          setAiSpeakingPrompts((prev) => [newPromptItem, ...prev]);
          setPromptIdx(0);
          setTranscript('');
          setAiFeedback(null);
        }
      }
    } catch {
      // keep current prompt
    } finally {
      setGeneratingSpPrompt(false);
    }
  };

  const recurringSpHabits = useMemo(
    () => extractRecurringHabits([transcript, ...personalTemplates.map((t) => t.text)]),
    [transcript, personalTemplates]
  );

  const fmtTimer = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const isTimerDanger = timerPhase === 'speak' && remainSec <= 10;

  return (
    <div className="space-y-5">
      {/* 1. OFFICIAL CBT CENTER-STAGE SPEAKING EXAM SCREEN (AUTO TIMER + LIVE VOICE STT!) */}
      <div className="overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1B365D] px-5 py-2.5 text-white">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold">{currentPrompt.tag}</span>
            <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px]">
              Auto Timer · Whisper Acoustic STT
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              disabled={generatingSpPrompt}
              onClick={() => void handleGenerateNewSpeakingPrompt()}
              className="inline-flex items-center gap-1 rounded bg-[#6D28D9] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#5B21B6] disabled:opacity-50"
            >
              {generatingSpPrompt ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {lang === 'ko' ? '✨ AI 새 질문 생성' : '✨ AI New Prompt'}
            </button>
            <button
              type="button"
              onClick={() => spTemplateRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="rounded border border-white/30 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
            >
              {lang === 'ko' ? '🧩 반복 템플릿' : '🧩 Templates'}
            </button>
            <select
              value={accent}
              onChange={(e) => onChangeAccent(e.target.value as VoiceAccent)}
              className="rounded border border-white/25 bg-[#142947] px-2 py-1 text-[11px] text-white"
            >
              {(Object.keys(VOICE_PROFILES) as VoiceAccent[]).map((v) => (
                <option key={v} value={v}>
                  {pick(lang, VOICE_PROFILES[v].label)}
                </option>
              ))}
            </select>
            {promptList.length > 1 && (
              <button
                type="button"
                onClick={() => setPromptIdx((i) => (i + 1) % promptList.length)}
                className="rounded border border-white/25 px-2.5 py-1 text-[11px] font-semibold hover:bg-white/10"
              >
                {lang === 'ko' ? '다음 문항 →' : 'Next Prompt →'}
              </button>
            )}
          </div>
        </div>

        {/* BIG CENTERED CBT STAGE */}
        <div className="mx-auto max-w-4xl space-y-6 px-6 py-8">
          <div className="rounded-lg border-2 border-[#1B365D]/25 bg-[#FAF9F6] p-7 text-center shadow-inner">
            <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-[#1B365D] border border-stone-200">
              {stageStatus === 'listening_prompt'
                ? lang === 'ko'
                  ? '① 면접관 질문 재생 중 → 끝나면 타이머·녹음 자동 시작'
                  : '1. Playing Examiner Prompt → Timer & Mic Auto-Start'
                : stageStatus === 'prep'
                  ? lang === 'ko'
                    ? '② 준비 시간 진행 중 → 0초가 되면 자동 녹음 시작'
                    : '2. Prep Countdown Running → Auto-Records at 00:00'
                  : stageStatus === 'recording'
                    ? lang === 'ko'
                      ? '● 지금 바로 영어로 말하세요 — 음성이 실시간 자막으로 자동 인식 중'
                      : '● SPEAK NOW — Live English Voice Recognition Active'
                    : lang === 'ko'
                      ? '✓ 응답 완료'
                      : '✓ Response Captured'}
            </div>

            <p className="mx-auto mt-4 max-w-2xl exam-serif text-xl font-bold leading-relaxed text-stone-900">
              “{currentPrompt.prompt}”
            </p>

            <div className="mx-auto mt-5 max-w-lg">
              <AudioPlayerBar
                lang={lang}
                text={currentPrompt.prompt}
                staticAudioUrl={currentPrompt.audioUrl}
                accent={currentPrompt.accent}
                speed={policy.playbackSpeed}
                autoPlay={true}
                onEnded={triggerAutoStartAfterPrompt}
                onAutoplayBlocked={triggerAutoStartAfterPrompt}
                label={lang === 'ko' ? '면접관 질문 실제 음성 (자동 재생)' : 'Examiner Prompt (Auto-Playing)'}
              />
            </div>

            {/* Giant Centered Official Countdown Clock (AUTO-STARTED!) */}
            <div className="mt-7 flex flex-col items-center gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex items-center gap-3 rounded-xl border-2 px-7 py-3 font-mono shadow-sm ${
                    isTimerDanger
                      ? 'border-rose-600 bg-rose-50 text-rose-700'
                      : timerPhase === 'prep'
                        ? 'border-amber-500 bg-amber-50 text-amber-900'
                        : 'border-[#1B365D] bg-white text-[#1B365D]'
                  }`}
                >
                  <Clock className="h-6 w-6" />
                  <div className="text-left">
                    <div className="text-[10px] font-bold uppercase tracking-widest">
                      {timerPhase === 'prep' ? 'AUTO PREP TIMER' : 'AUTO SPEAK TIMER'}
                    </div>
                    <div className="text-4xl font-bold leading-none tracking-wider">
                      {fmtTimer(remainSec)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                  >
                    {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {timerRunning ? (lang === 'ko' ? '일시정지' : 'Pause') : lang === 'ko' ? '재개' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={resetAllAndRestart}
                    className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {lang === 'ko' ? '처음부터 다시 말하기' : 'Restart'}
                  </button>
                </div>
              </div>

              {/* Live Mic Waveform + Stop/Record Control */}
              <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
                {recording ? (
                  <button
                    type="button"
                    onClick={stopMicAndEvaluate}
                    className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-xs font-bold text-white shadow hover:bg-stone-800"
                  >
                    <MicOff className="h-4 w-4 text-rose-400" />
                    {lang === 'ko' ? '답변 완료 · 즉시 AI 채점' : 'Finish Speaking & Grade Now'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={resetAllAndRestart}
                    className="inline-flex items-center gap-2 rounded-full bg-rose-700 px-6 py-2.5 text-xs font-bold text-white shadow hover:bg-rose-800"
                  >
                    <Mic className="h-4 w-4" />
                    {lang === 'ko' ? '바로 말하기 시작 (음성 자동 인식)' : 'Speak Now (Auto Voice-to-Text)'}
                  </button>
                )}
              </div>

              <div className="w-full max-w-md space-y-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                  <div
                    className="h-full rounded-full bg-[#1B365D] transition-all duration-100"
                    style={{ width: `${micLevel}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono text-[11px] text-stone-500">
                  <span>
                    {recording
                      ? '● LISTENING LIVE (STT ON)'
                      : sttSupported
                        ? 'LIVE STT READY'
                        : 'MIC READY'}
                  </span>
                  <span>
                    Spoken {speakingSec.toFixed(1)}s · &gt;2s Pauses: {longPauses}
                  </span>
                </div>
              </div>

              {/* LIVE STREAMING VOICE TRANSCRIPT BOX (Auto-captured as you speak — ZERO typing needed!) */}
              <div className="mt-3 w-full rounded-md border border-stone-300 bg-white p-4 text-left">
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-[#1B365D]">
                    {lang === 'ko'
                      ? '실시간 음성 인식 자막 (말하면 자동으로 바로 반영됩니다)'
                      : 'Live Auto-Recognized Speech Transcript'}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-stone-500">
                      {combinedLiveText ? combinedLiveText.split(/\s+/).length : 0} words
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowManualEdit((v) => !v)}
                      className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-900"
                    >
                      <Edit3 className="h-3 w-3" />
                      {showManualEdit
                        ? lang === 'ko'
                          ? '수정 닫기'
                          : 'Done'
                        : lang === 'ko'
                          ? '오인식 수정(선택)'
                          : 'Edit (Optional)'}
                    </button>
                  </div>
                </div>

                {showManualEdit ? (
                  <textarea
                    rows={3}
                    value={transcript}
                    onChange={(e) => {
                      setTranscript(e.target.value);
                      setInterimText('');
                    }}
                    placeholder={
                      lang === 'ko'
                        ? '음성 인식 결과가 없거나 오인식된 단어만 필요할 때 수정하세요...'
                        : 'Optional: fix any misrecognized words...'
                    }
                    className="w-full rounded border border-stone-300 bg-white p-2.5 exam-serif text-sm text-stone-900 focus:border-[#1B365D] focus:outline-none"
                  />
                ) : (
                  <div className="min-h-[64px] exam-serif text-[15px] leading-relaxed text-stone-900">
                    {combinedLiveText ? (
                      <>
                        <span>{transcript}</span>{' '}
                        {interimText && (
                          <span className="text-stone-400 italic">{interimText}</span>
                        )}
                      </>
                    ) : (
                      <span className="text-xs font-sans text-stone-400">
                        {lang === 'ko'
                          ? '마이크에 대고 영어로 말하면 여기 실시간으로 바로 받아적힙니다 (직접 타이핑할 필요 없음).'
                          : 'Start speaking in English — your words will stream here automatically.'}
                      </span>
                    )}
                  </div>
                )}

                {/* Playback of your actual recorded voice + Whisper Acoustic Delivery Metrics! */}
                {recordedAudioUrl && (
                  <div className="mt-3 space-y-2.5 border-t border-stone-200 pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-stone-700">
                        {lang === 'ko' ? '방금 녹음한 내 실제 목소리 듣기' : 'Play Back Your Recorded Voice'}
                      </span>
                      {whisperBusy && (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-[#1B365D]">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {lang === 'ko'
                            ? 'Whisper 서버 정밀 전사 · 음향 유창성 분석 중...'
                            : 'Transcribing with Whisper Acoustic STT...'}
                        </span>
                      )}
                      {whisperMetrics && !whisperBusy && (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-800">
                          ✓ Whisper Acoustic Verified ({whisperMetrics.engine})
                        </span>
                      )}
                    </div>
                    <audio controls src={recordedAudioUrl} className="h-8 w-full" />

                    {whisperMetrics && (
                      <div className="grid grid-cols-2 gap-2 rounded-lg border border-stone-200 bg-[#FAF9F6] p-3 text-[11px] sm:grid-cols-4">
                        <div>
                          <div className="text-stone-500">{lang === 'ko' ? '말하기 속도' : 'Speech Rate'}</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-stone-900">
                            {whisperMetrics.wpm} WPM
                          </div>
                          <div className="text-[10px] text-stone-500">
                            {whisperMetrics.wpm >= 120 && whisperMetrics.wpm <= 165
                              ? lang === 'ko'
                                ? '적정 속도 (120–165)'
                                : 'Ideal zone'
                              : whisperMetrics.wpm < 120
                                ? lang === 'ko'
                                  ? '다소 느림'
                                  : 'Slightly slow'
                                : lang === 'ko'
                                  ? '다소 빠름'
                                  : 'Fast'}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-500">{lang === 'ko' ? '음향 명료도' : 'Acoustic Clarity'}</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-[#1B365D]">
                            {whisperMetrics.clarityPct}%
                          </div>
                          <div className="text-[10px] text-stone-500">
                            {whisperMetrics.durationSec}s · {whisperMetrics.wordCount}w
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-500">{lang === 'ko' ? '긴 침묵 (>1.2s)' : 'Long Pauses'}</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-stone-900">
                            {whisperMetrics.longPauses}{lang === 'ko' ? '회' : 'x'}
                          </div>
                          <div className="text-[10px] text-stone-500">
                            {whisperMetrics.longPauses <= 1
                              ? lang === 'ko'
                                ? '매끄러운 흐름'
                                : 'Smooth flow'
                              : lang === 'ko'
                                ? '연결어 활용 권장'
                                : 'Use connectors'}
                          </div>
                        </div>
                        <div>
                          <div className="text-stone-500">{lang === 'ko' ? '필러 (um/uh/like)' : 'Fillers'}</div>
                          <div className="mt-0.5 font-mono text-sm font-bold text-stone-900">
                            {whisperMetrics.fillerCount}{lang === 'ko' ? '회' : 'x'}
                          </div>
                          <div className="truncate text-[10px] text-stone-500">
                            {whisperMetrics.fillerWords.length > 0
                              ? whisperMetrics.fillerWords.slice(0, 3).join(', ')
                              : lang === 'ko'
                                ? '감지 없음'
                                : 'None'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {micNotice && (
                  <p className="mt-2 text-xs font-medium text-amber-800">{micNotice}</p>
                )}

                {!recording && combinedLiveText.length >= 6 && (
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      disabled={evaluating}
                      onClick={() =>
                        void runSpeakingEvaluation(
                          combinedLiveText,
                          Math.max(12, elapsedSec || currentPrompt.speakSec - remainSec),
                          Math.max(10, speakingSec || 12),
                          longPauses
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded bg-[#1B365D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142947] disabled:opacity-40"
                    >
                      {evaluating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {evaluating
                        ? lang === 'ko'
                          ? 'AI 채점 중...'
                          : 'Grading...'
                        : lang === 'ko'
                          ? '답변 AI 정밀 채점 + 꼬리질문'
                          : 'Grade Spoken Answer + Follow-Up'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Post-Submission AI Feedback + Response-Driven Pronunciation + Auto-Spoken Follow-Up */}
      {vadMetrics && aiFeedback && (
        <section className="space-y-4 rounded-md border border-stone-300 bg-white p-6 shadow-sm text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="font-serif text-lg font-bold text-stone-900">
                {lang === 'ko' ? 'AI Speaking 평가 및 실시간 꼬리질문' : 'AI Speaking Review & Follow-Up'}
              </h3>
              <RoleBadge role="ai" lang={lang} />
            </div>
            <span className="rounded bg-[#1B365D] px-3 py-1 font-mono text-xs font-bold text-white">
              Est. Band {aiFeedback.estimatedBand.toFixed(1)} · {aiFeedback.modelUsed} ({aiFeedback.latencyMs}ms)
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <div className="space-y-2 rounded border border-stone-200 bg-[#FAF9F6] p-3.5 leading-relaxed">
                <p>
                  <strong>{lang === 'ko' ? '잘한 점:' : 'Strength:'}</strong> {aiFeedback.strengthNote}
                </p>
                <p>
                  <strong>{lang === 'ko' ? '보완할 점:' : 'Improvement:'}</strong> {aiFeedback.improvementNote}
                </p>
              </div>

              <div className="space-y-2 rounded border border-stone-200 bg-white p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-stone-900">
                    {lang === 'ko' ? '모범 발화 제안' : 'Upgraded Spoken Frame'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={saveSlot}
                      onChange={(e) => setSaveSlot(e.target.value as TemplateSlotKind)}
                      className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px]"
                    >
                      {TEMPLATE_SLOTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {lang === 'ko' ? s.labelKo : s.labelEn}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        onSaveTemplate('speaking', saveSlot, aiFeedback.upgradedAnswer);
                        setSavedToast(true);
                        window.setTimeout(() => setSavedToast(false), 1600);
                      }}
                      className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2.5 py-1 text-[11px] font-semibold text-white"
                    >
                      <BookmarkPlus className="h-3.5 w-3.5" />
                      {savedToast ? '저장됨!' : lang === 'ko' ? '템플릿 저장' : 'Save'}
                    </button>
                  </div>
                </div>
                <div className="rounded border border-stone-200 bg-[#FAF9F6] p-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-stone-500">
                    {lang === 'ko'
                      ? '내 발화 vs AI 교정 인라인 문법 Diff (빨강 삭제 → 초록 교정 · 실수 노트 자동 저장)'
                      : 'Spoken Grammar Diff (Removed → Upgraded · Auto-Logged)'}
                  </div>
                  <WritingDiffView
                    original={combinedLiveText || transcript}
                    upgraded={aiFeedback.upgradedAnswer}
                  />
                </div>
                <AudioPlayerBar
                  lang={lang}
                  text={aiFeedback.upgradedAnswer}
                  accent={accent}
                  speed={policy.playbackSpeed}
                  autoPlay={false}
                  label={lang === 'ko' ? '모범 발화 음성 듣기' : 'Listen'}
                />
              </div>
            </div>

            <div className="space-y-3">
              {responsePronunciationDrills.length > 0 && (
                <div className="space-y-2 rounded border border-stone-300 bg-[#FAF9F6] p-3.5">
                  <div className="font-bold text-stone-900">
                    {lang === 'ko'
                      ? '방금 말한 단어 기반 발음·강세 피드백'
                      : 'Word-Stress Extracted From Your Answer'}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {responsePronunciationDrills.map((d) => (
                      <div key={d.word} className="rounded border border-stone-200 bg-white p-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-bold text-[#1B365D]">{d.stressPattern}</span>
                          <button
                            type="button"
                            onClick={() => speakEnglish(d.word, policy.playbackSpeed)}
                            className="inline-flex items-center gap-1 rounded border border-stone-200 px-1.5 py-0.5 text-[10px] font-semibold"
                          >
                            <Volume2 className="h-3 w-3" />
                            {lang === 'ko' ? '듣기' : 'Play'}
                          </button>
                        </div>
                        <div className="font-mono text-[10px] text-stone-500">{d.ipa}</div>
                        <p className="mt-1 text-[11px] text-stone-600">
                          {lang === 'ko' ? d.tipKo : d.tipEn}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 rounded border border-[#1B365D]/30 bg-[#EFF4FA] p-4">
                <div className="font-bold text-[#1B365D]">
                  {lang === 'ko'
                    ? '면접관 실시간 꼬리질문 (자동 음성 재생)'
                    : 'Examiner Follow-Up (Auto-Spoken)'}
                </div>
                <p className="exam-serif text-sm font-semibold text-stone-900">
                  “{aiFeedback.followUpQuestion}”
                </p>
                <AudioPlayerBar
                  lang={lang}
                  text={aiFeedback.followUpQuestion}
                  accent={accent}
                  speed={policy.playbackSpeed}
                  autoPlay={true}
                  label={lang === 'ko' ? '꼬리질문 다시 듣기' : 'Replay Follow-Up'}
                />
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 3. Speaking 비법 4선 + 내 키워드·문법 기반 AI Speaking 템플릿 빌더 */}
      <section
        ref={spTemplateRef}
        className="rounded-md border border-stone-300 bg-white p-5 shadow-sm"
      >
        {recurringSpHabits.topKeywords.length > 0 && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded border border-purple-200 bg-purple-50/70 px-3 py-2 text-[11px]">
            <span className="font-bold text-purple-950">
              {lang === 'ko'
                ? '내 발화·템플릿에서 반복 감지된 익숙한 키워드 (클릭해 적용):'
                : 'Auto-detected recurring spoken keywords (click to apply):'}
            </span>
            {recurringSpHabits.topKeywords.map((k) => (
              <button
                key={k.word}
                type="button"
                onClick={() => setCustomSpKeyword(k.word)}
                className="rounded border border-purple-300 bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-purple-900 hover:bg-purple-100"
              >
                {k.word} ({k.count})
              </button>
            ))}
          </div>
        )}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-2.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#6D28D9]">
            <Lightbulb className="h-3.5 w-3.5" />
            {lang === 'ko'
              ? 'Speaking 독학 실전 비법 4선 + 나만의 키워드·문법 템플릿 빌더'
              : '4 Speaking Strategy Tips + Personal Keyword Template Builder'}
          </div>
          <RoleBadge role="ai" lang={lang} />
        </div>

        <div className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-4">
          {spTips.map((tip) => (
            <div key={tip.id} className="rounded border border-stone-200 bg-[#FAF9F6] p-3 text-xs">
              <div className="font-mono text-[10px] font-bold text-[#6D28D9]">{tip.badge}</div>
              <div className="mt-1 font-bold text-stone-900">{pick(lang, tip.title)}</div>
              <div className="mt-1 rounded bg-white px-2 py-1 font-mono text-[10px] text-stone-700">
                {tip.formula}
              </div>
              <p className="mt-1.5 leading-snug text-stone-600">{pick(lang, tip.summary)}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 space-y-3 rounded border border-purple-200 bg-purple-50/30 p-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-stone-900">
              {lang === 'ko'
                ? `주제별 스피킹 키워드 · 연어 선택 (${PERSONAL_KEYWORD_CHIPS.length}종) + 문법 뼈대 (${FAMILIAR_GRAMMAR_FRAMES.length}종)`
                : `Speaking Keywords (${PERSONAL_KEYWORD_CHIPS.length}) + Grammar Frames (${FAMILIAR_GRAMMAR_FRAMES.length})`}
            </strong>
            <div className="flex flex-wrap gap-1">
              {KEYWORD_DOMAINS.map((dom) => (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => setKwDomain(dom.id)}
                  className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${
                    kwDomain === dom.id
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : 'border-stone-300 bg-white text-stone-700'
                  }`}
                >
                  {lang === 'ko' ? dom.labelKo : dom.labelEn}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {PERSONAL_KEYWORD_CHIPS.filter((kw) => kwDomain === 'ALL' || kw.domain === kwDomain).map(
              (kw) => {
                const chosen = selectedKwIds.includes(kw.id);
                return (
                  <button
                    key={kw.id}
                    type="button"
                    onClick={() =>
                      setSelectedKwIds((prev) =>
                        prev.includes(kw.id) ? prev.filter((x) => x !== kw.id) : [...prev, kw.id]
                      )
                    }
                    className={`rounded border p-2 text-left ${
                      chosen
                        ? 'border-[#1B365D] bg-[#EFF4FA] ring-1 ring-[#1B365D]'
                        : 'border-stone-300 bg-white'
                    }`}
                  >
                    <div className="font-bold text-stone-900">
                      {lang === 'ko' ? kw.labelKo : kw.labelEn}
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-stone-600">
                      {kw.collocations.slice(0, 2).join(' · ')}
                    </div>
                  </button>
                );
              }
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={customSpKeyword}
              onChange={(e) => setCustomSpKeyword(e.target.value)}
              placeholder={
                lang === 'ko'
                  ? '내 경험·전공 키워드 직접 추가...'
                  : 'Custom speaking keyword...'
              }
              className="min-w-[180px] flex-1 rounded border border-stone-300 bg-white px-2.5 py-1.5"
            />
            <select
              value={selectedGrammarId}
              onChange={(e) => setSelectedGrammarId(e.target.value)}
              className="rounded border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
            >
              {FAMILIAR_GRAMMAR_FRAMES.map((g) => (
                <option key={g.id} value={g.id}>
                  {lang === 'ko' ? g.labelKo : g.labelEn}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={buildingTemplate}
              onClick={() => void handleGenerateSpeakingTemplate()}
              className="inline-flex items-center gap-1.5 rounded bg-[#6D28D9] px-3.5 py-1.5 font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-50"
            >
              {buildingTemplate ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {lang === 'ko' ? 'AI Speaking 템플릿 생성' : 'Co-Create Speaking Frame'}
            </button>
          </div>

          {aiTemplatePreview && (
            <div className="mt-2 flex w-full flex-wrap items-center justify-between gap-2 rounded border border-purple-300 bg-white p-3">
              <span className="exam-serif text-sm text-stone-900">“{aiTemplatePreview.sentence}”</span>
              <button
                type="button"
                onClick={() =>
                  onSaveTemplate('speaking', aiTemplatePreview.slot, aiTemplatePreview.sentence)
                }
                className="inline-flex items-center gap-1 rounded bg-[#1B365D] px-2.5 py-1 text-[11px] font-semibold text-white"
              >
                <BookmarkPlus className="h-3.5 w-3.5" />
                {lang === 'ko' ? '내 슬롯 저장' : 'Save Slot'}
              </button>
            </div>
          )}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {TEMPLATE_SLOTS.map((slot) => {
            const items = speakingTemplates.filter((t) => t.slot === slot.id);
            return (
              <div key={slot.id} className="rounded border border-stone-200 bg-[#FAF9F6] p-3 text-xs">
                <div className="mb-2 flex items-center justify-between border-b border-stone-200 pb-1.5">
                  <strong className="text-[#1B365D]">
                    {lang === 'ko' ? slot.labelKo : slot.labelEn}
                  </strong>
                  <span className="font-mono text-[10px] text-stone-500">{items.length}</span>
                </div>
                {items.length === 0 ? (
                  <p className="py-2 text-[11px] text-stone-400">
                    {lang === 'ko' ? '저장된 발화 프레임 없음' : 'Empty slot'}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {items.map((it) => (
                      <div key={it.id} className="rounded border border-stone-200 bg-white p-2">
                        <p className="exam-serif text-[12px] leading-snug text-stone-800">
                          {it.text}
                        </p>
                        <div className="mt-1.5 flex items-center justify-between">
                          <button
                            type="button"
                            onClick={() => speakEnglish(it.text, policy.playbackSpeed)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B365D] hover:underline"
                          >
                            <Volume2 className="h-3 w-3" />
                            {lang === 'ko' ? '따라 말하기' : 'Shadow'}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTemplate(it.id)}
                            className="text-stone-400 hover:text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
