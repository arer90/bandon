import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Clock,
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
import { ToeflSpeechEvidence } from './ToeflSpeechEvidence';
import type { GrammarMistakeEntry } from '../engines/grammarMistakeLog';
import './toeflStudio.css';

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

// Practice timer and optional local recording. Only a confirmed transcript may
// be sent for coaching, and only after the learner explicitly chooses to send it.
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
  const [micPending,setMicPending] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [micNotice, setMicNotice] = useState<string | null>(null);
  const [transcript, setTranscript] = useState('');
  const [recordedBlob,setRecordedBlob] = useState<Blob|null>(null);
  const [aiFeedback, setAiFeedback] = useState<LiveSpeakingFeedback | null>(null);
  const [reviewFailed,setReviewFailed] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [feedbackAudio,setFeedbackAudio] = useState<'example'|'followup'|null>(null);
  const [round,setRound] = useState(0);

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
  const vadIntervalRef = useRef<number | null>(null);
  const hasAutoStartedRef = useRef(false);
  const micEpochRef = useRef(0);
  const roundRef = useRef(0);
  const captureAtSpeakingStartRef = useRef(false);
  const reviewRequestRef = useRef<AbortController|null>(null);

  const spTips = useMemo(() => PART_STRATEGY_TIPS.filter((t) => t.part === 'sp'), []);
  const speakingTemplates = useMemo(
    () => personalTemplates.filter((t) => t.skill === 'speaking'),
    [personalTemplates]
  );
  const responsePronunciationDrills = useMemo(
    () => (transcript ? extractPronunciationDrillsFromText(transcript, 4) : []),
    [transcript]
  );

  const cleanupRecording = (discard=false) => {
    micEpochRef.current++;
    if(discard) roundRef.current++;
    if (vadIntervalRef.current !== null) {
      window.clearInterval(vadIntervalRef.current);
      vadIntervalRef.current = null;
    }
    const recorder=recorderRef.current;
    recorderRef.current=null;
    if (recorder && recorder.state !== 'inactive') {
      if(discard) recorder.onstop=null;
      try {recorder.stop();} catch { /* capture already ended */ }
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current) {
      void ctxRef.current.close().catch(() => undefined);
      ctxRef.current = null;
    }
    setMicPending(false);
    setRecording(false);
    setMicLevel(0);
  };

  const clearFeedback=()=>{
    reviewRequestRef.current?.abort();
    reviewRequestRef.current=null;
    setAiFeedback(null);
    setReviewFailed(false);
    setEvaluating(false);
    setFeedbackAudio(null);
  };

  useEffect(() => {
    cleanupRecording(true);
    clearFeedback();
    captureAtSpeakingStartRef.current = false;
    hasAutoStartedRef.current = false;
    setRound(roundRef.current);
    setTranscript('');
    setRecordedBlob(null);
    setMicNotice(null);
    setStageStatus('listening_prompt');
    setTimerPhase(currentPrompt.prepSec > 0 ? 'prep' : 'speak');
    setRemainSec(currentPrompt.prepSec > 0 ? currentPrompt.prepSec : currentPrompt.speakSec);
    setTimerRunning(false);
    // A slow or failed examiner-audio load falls back to the visible timer,
    // but never starts the microphone by itself.
    const safetyTimer = window.setTimeout(triggerAutoStartAfterPrompt, 6500);
    return () => {
      window.clearTimeout(safetyTimer);
      cleanupRecording(true);
      reviewRequestRef.current?.abort();
      reviewRequestRef.current=null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPrompt]);

  const beginLocalRecording = async () => {
    const epoch=++micEpochRef.current;
    const activeRound=roundRef.current;
    setMicNotice(null);
    setMicPending(true);
    setRecordedBlob(null);
    try {
      if(!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder==='undefined') throw Error('mic unavailable');
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if(micEpochRef.current!==epoch){stream.getTracks().forEach(t=>t.stop());return;}
      streamRef.current=stream;
      const chunks:Blob[]=[];
      const recorder=new MediaRecorder(stream);
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onstop=()=>{
        if(roundRef.current===activeRound&&chunks.length){
          setRecordedBlob(new Blob(chunks,{type:recorder.mimeType||'audio/webm'}));
        }
      };
      recorder.onerror=()=>{
        if(micEpochRef.current!==epoch)return;
        cleanupRecording();
        setMicNotice(lang==='ko'?'녹음 오류가 발생했습니다. 마이크 권한을 확인하거나 전사를 직접 입력해 주세요.':'Recording failed. Check mic permissions or type your transcript.');
      };
      recorder.start();
      recorderRef.current=recorder;
      setRecording(true);
      // Input-level indicator only; it is not a speech or intelligibility score.
      const AudioCtor=globalThis.AudioContext ??
        (globalThis as typeof globalThis & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
      if(AudioCtor)try{
        const ctx=new AudioCtor();
        ctxRef.current=ctx;
        const source=ctx.createMediaStreamSource(stream);
        const analyser=ctx.createAnalyser();
        analyser.fftSize=512;
        source.connect(analyser);
        const bins=new Uint8Array(analyser.fftSize);
        vadIntervalRef.current=window.setInterval(()=>{
          analyser.getByteTimeDomainData(bins);
          let sum=0;
          for(const sample of bins)sum+=((sample-128)/128)**2;
          setMicLevel(Math.min(100,Math.round(Math.sqrt(sum/bins.length)*350)));
        },120);
      }catch{/* local recording continues without a level indicator */}
    } catch {
      if(micEpochRef.current!==epoch)return;
      cleanupRecording(true);
      setMicNotice(lang==='ko'
        ? '마이크를 열 수 없어요. 마이크 권한을 확인하거나 실제로 말한 문장을 직접 입력하세요.'
        : 'Could not access the mic. Check permissions or type what you actually said.');
    } finally {
      if(micEpochRef.current===epoch)setMicPending(false);
    }
  };

  function triggerAutoStartAfterPrompt() {
    if (hasAutoStartedRef.current) return;
    hasAutoStartedRef.current = true;
    if (currentPrompt.prepSec > 0) {
      setTimerPhase('prep');
      setRemainSec(currentPrompt.prepSec);
      setStageStatus('prep');
    } else {
      setTimerPhase('speak');
      setRemainSec(currentPrompt.speakSec);
      setStageStatus('recording');
    }
    setTimerRunning(true);
  }

  useEffect(() => {
    if (!timerRunning || remainSec <= 0) return;
    const id = window.setTimeout(() => {
      if(remainSec>1){setRemainSec(remainSec-1);return;}
      if(timerPhase==='prep'){
        setTimerPhase('speak');
        setRemainSec(currentPrompt.speakSec);
        setStageStatus('recording');
        if(captureAtSpeakingStartRef.current){
          captureAtSpeakingStartRef.current=false;
          void beginLocalRecording();
        }
      }else{
        setRemainSec(0);
        setTimerRunning(false);
        setStageStatus('done');
        cleanupRecording();
      }
    },1000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timerRunning,timerPhase,remainSec,currentPrompt.speakSec]);

  const finishLocalResponse = () => {
    setTimerRunning(false);
    setStageStatus('done');
    captureAtSpeakingStartRef.current=false;
    cleanupRecording();
  };

  const resetAllAndRestart = (recordThisRound=false) => {
    cleanupRecording(true);
    clearFeedback();
    captureAtSpeakingStartRef.current = recordThisRound;
    hasAutoStartedRef.current = true;
    setRound(roundRef.current);
    setTranscript('');
    setRecordedBlob(null);
    setMicNotice(null);
    if (currentPrompt.prepSec > 0) {
      setTimerPhase('prep');
      setRemainSec(currentPrompt.prepSec);
      setStageStatus('prep');
    } else {
      setTimerPhase('speak');
      setRemainSec(currentPrompt.speakSec);
      setStageStatus('recording');
      if(recordThisRound){
        captureAtSpeakingStartRef.current=false;
        void beginLocalRecording();
      }
    }
    setTimerRunning(true);
  };

  const confirmTranscript=(text:string)=>{
    clearFeedback();
    setTranscript(text);
    onSaveSpokenLog(currentPrompt.prompt,text);
  };

  const runSpeakingEvaluation = async () => {
    if (transcript.trim().length < 6 || reviewRequestRef.current) return;
    const token=new AbortController();
    reviewRequestRef.current=token;
    setEvaluating(true);
    setReviewFailed(false);
    setAiFeedback(null);
    const timeout=window.setTimeout(()=>token.abort(),30000);
    try {
      const res = await fetch('/api/v1/local-llm/speaking-coach', {
        method: 'POST',
        signal:token.signal,
        headers: getBandOnAiRequestHeaders(),
        body: JSON.stringify({
          exam: policy.exam,
          prompt: currentPrompt.prompt,
          transcript,
          model: selectedModel,
          lang,
        }),
      });
      if(!res.ok) throw Error('unavailable');
      const json = await res.json() as {ok?: boolean; modelUsed?: string; latencyMs?: number; feedback?: Omit<LiveSpeakingFeedback,'modelUsed'|'latencyMs'>};
      if(!json.ok||!json.feedback)throw Error('unavailable');
      const {strengthNote,improvementNote,upgradedAnswer,followUpQuestion}=json.feedback;
      if(![strengthNote,improvementNote,upgradedAnswer,followUpQuestion].every(s=>typeof s==='string'&&s.trim()))throw Error('empty feedback');
      if(reviewRequestRef.current!==token)return;
      setAiFeedback({strengthNote,improvementNote,upgradedAnswer,followUpQuestion,
        modelUsed:json.modelUsed??'AI',latencyMs:Number.isFinite(json.latencyMs)?json.latencyMs!:0});
    } catch {
      if(reviewRequestRef.current===token)setReviewFailed(true);
    } finally {
      window.clearTimeout(timeout);
      if(reviewRequestRef.current===token){reviewRequestRef.current=null;setEvaluating(false);}
    }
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
      {/* Practice prompt, timer and local recording */}
      <div className="overflow-hidden rounded-md border border-stone-300 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#1B365D] px-5 py-2.5 text-white">
          <div className="flex items-center gap-3 text-xs">
            <span className="font-bold">{currentPrompt.tag}</span>
            <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px]">
              {lang === 'ko' ? '연습 타이머 · 로컬 녹음' : 'Practice timer · local recording'}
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
                  ? '① 면접관 질문 재생 · 완료 후 연습 타이머 시작'
                  : '1. Examiner prompt → practice timer starts'
                : stageStatus === 'prep'
                  ? lang === 'ko'
                    ? '② 준비 시간 · 0초에 말하기 시작'
                    : '2. Preparation time → speaking begins at 00:00'
                  : stageStatus === 'recording'
                    ? lang === 'ko'
                      ? '● 말하기 시간 · 필요하면 녹음 버튼을 누르세요'
                      : '● Speaking time · Start recording if you want'
                    : lang === 'ko'
                      ? '✓ 응답 완료'
                      : '✓ Response finished'}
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
                    onClick={() => resetAllAndRestart()}
                    className="inline-flex items-center gap-1.5 rounded border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    {lang === 'ko' ? '처음부터 다시 말하기' : 'Restart'}
                  </button>
                </div>
              </div>

              <div className="mt-1 flex flex-wrap items-center justify-center gap-3">
                {recording || micPending ? (
                  <button type="button" onClick={finishLocalResponse}
                    className="inline-flex items-center gap-2 rounded-full bg-stone-900 px-6 py-2.5 text-xs font-bold text-white shadow hover:bg-stone-800">
                    <MicOff className="h-4 w-4 text-rose-400" />
                    {lang === 'ko' ? '로컬 녹음 마치기' : 'Stop local recording'}
                  </button>
                ) : (
                  <button type="button"
                    onClick={()=>{if(stageStatus==='recording'&&timerRunning)void beginLocalRecording();else resetAllAndRestart(true);}}
                    className="inline-flex items-center gap-2 rounded-full bg-rose-700 px-6 py-2.5 text-xs font-bold text-white shadow hover:bg-rose-800">
                    <Mic className="h-4 w-4" />
                    {lang === 'ko' ? '로컬 녹음 시작' : 'Start local recording'}
                  </button>
                )}
              </div>

              <div className="w-full max-w-md space-y-1">
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-stone-200">
                  <div className="h-full rounded-full bg-[#1B365D] transition-all duration-100"
                    style={{ width: `${micLevel}%` }} />
                </div>
                <p className="text-left text-xs text-stone-600">
                  {micPending ? (lang==='ko'?'마이크 권한 확인 중':'Waiting for mic access') : recording
                    ? (lang==='ko'?'로컬 녹음 중 · 입력 소리 크기만 표시':'Recording locally · Input level only')
                    : (lang==='ko'?'녹음하지 않음 · 오디오나 전사를 자동으로 보내지 않아요.':'Not recording · No automatic audio or text uploads.')}
                </p>
              </div>
              {micNotice && <p role="status" className="text-xs font-medium text-amber-800">{micNotice}</p>}

              {!recording&&!micPending&&(
                <div className="tb w-full gap-2 text-left">
                  <ToeflSpeechEvidence key={round} lang={lang} exam={policy.exam} recording={recordedBlob}
                    transcript={transcript} onConfirmTranscript={confirmTranscript} allowTranscription />
                  {transcript.trim().length >= 6 && <div className="rounded border border-stone-200 bg-white p-3">
                    <p className="text-sm">{lang==='ko'
                      ?'버튼을 누르면 확인한 전사와 문항을 BandOn 서버로 보내며, 설정된 외부 AI로 처리될 수 있습니다. 녹음은 보내지 않아요.'
                      :'Clicking sends the confirmed transcript and prompt to BandOn for possible processing by the configured AI service. No recording is sent.'}</p>
                    <button type="button" className="tb-primary" disabled={evaluating} onClick={()=>void runSpeakingEvaluation()}>
                      {evaluating?<Loader2 className="h-4 w-4 animate-spin"/>:<Sparkles className="h-4 w-4"/>}
                      {evaluating?(lang==='ko'?'전사 분석 중…':'Reviewing transcript…'):
                        (lang==='ko'?'확인한 전사 전송 · 텍스트 리뷰':'Send confirmed transcript for text review')}
                    </button>
                    {reviewFailed&&<p role="alert" className="text-xs text-rose-800">{lang==='ko'
                      ?'점수 미산정 · AI 리뷰를 가져오지 못했습니다. 확인한 전사와 녹음은 그대로 볼 수 있어요.'
                      :'Score unavailable · Could not get an AI review. Your confirmed transcript and recording are still available.'}</p>}
                  </div>}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Text-only feedback, never an acoustic or official grade */}
      {aiFeedback && (
        <section className="space-y-4 rounded-md border border-stone-300 bg-white p-6 shadow-sm text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
            <div className="flex items-center gap-2">
              <h3 className="font-serif text-lg font-bold text-stone-900">
                {lang === 'ko' ? 'AI 텍스트 코칭과 꼬리질문' : 'AI Text Review & Follow-Up'}
              </h3>
              <RoleBadge role="ai" lang={lang} />
            </div>
            <span className="rounded bg-[#1B365D] px-3 py-1 font-mono text-xs font-bold text-white">
              {lang === 'ko' ? '점수 미산정 · 전사 기준' : 'No score · transcript only'} · {aiFeedback.modelUsed}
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
                      ? '확인한 전사와 AI 수정 제안 비교'
                      : 'Confirmed transcript versus AI suggested rewrite'}
                  </div>
                  <WritingDiffView
                    original={transcript}
                    upgraded={aiFeedback.upgradedAnswer}
                  />
                </div>
                {feedbackAudio==='example'?<AudioPlayerBar
                  lang={lang} text={aiFeedback.upgradedAnswer} accent={accent} speed={policy.playbackSpeed}
                  autoPlay={true} label={lang === 'ko' ? '수정 예시 음성 다시 듣기' : 'Replay spoken example'}
                />:<button type="button" className="rounded border border-stone-300 px-2 py-1" onClick={()=>setFeedbackAudio('example')}>
                  {lang==='ko'?'외부 음성 합성으로 예시 듣기':'Play example using external TTS'}
                </button>}
              </div>
            </div>

            <div className="space-y-3">
              {responsePronunciationDrills.length > 0 && (
                <div className="space-y-2 rounded border border-stone-300 bg-[#FAF9F6] p-3.5">
                  <div className="font-bold text-stone-900">
                    {lang === 'ko'
                      ? '전사에 나온 단어 · 발음 연습 예시 (실제 발음 평가는 아님)'
                      : 'Words from the transcript to practice (not a pronunciation assessment)'}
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
                    ? '면접관 꼬리질문'
                    : 'Examiner Follow-Up'}
                </div>
                <p className="exam-serif text-sm font-semibold text-stone-900">
                  “{aiFeedback.followUpQuestion}”
                </p>
                {feedbackAudio==='followup'?<AudioPlayerBar
                  lang={lang} text={aiFeedback.followUpQuestion} accent={accent} speed={policy.playbackSpeed}
                  autoPlay={true} label={lang === 'ko' ? '꼬리질문 다시 듣기' : 'Replay Follow-Up'}
                />:<button type="button" className="rounded border border-stone-300 px-2 py-1" onClick={()=>setFeedbackAudio('followup')}>
                  {lang==='ko'?'외부 음성 합성으로 꼬리질문 듣기':'Play follow-up using external TTS'}
                </button>}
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
