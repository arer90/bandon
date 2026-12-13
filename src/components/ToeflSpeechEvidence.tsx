import { useEffect, useId, useRef, useState } from 'react';
import { AudioLines, Check, CloudUpload, Headphones, LockKeyhole, Mic, Timer } from 'lucide-react';
import type { ExamTrack, Lang } from '../types/bandon';
import { getAiRuntimePrefs } from '../engines/aiRuntimePrefs';
import {
  decodeSpeechSignal,
  MAX_TOEFL_TRANSCRIPTION_BYTES,
  requestSpeechTranscript,
  transcriptionProvider,
  type SpeechSignal,
} from '../engines/toeflSpeechEvidence';
import './toeflSpeechEvidence.css';

export type ToeflSpeechEvidenceProps = {
  lang: Lang;
  exam?: ExamTrack;
  recording?: Blob | null;
  /** Only same-tab blob URLs are accepted. Ordinary HTTP URLs are never loaded. */
  recordingUrl?: string | null;
  transcript?: string;
  onConfirmTranscript: (text: string) => void;
  allowTranscription?: boolean;
};

export function ToeflSpeechEvidence({
  lang, exam, recording, recordingUrl, transcript, onConfirmTranscript, allowTranscription=false,
}: ToeflSpeechEvidenceProps) {
  const T=(ko: string, en: string)=>lang==='ko'?ko:en;
  const unique=useId();
  const [url, setUrl]=useState('');
  const [audio, setAudio]=useState<Blob|null>(recording??null);
  const [signal,setSignal]=useState<SpeechSignal|null>(null);
  const [reading,setReading]=useState(false);
  const [playbackError,setPlaybackError]=useState(false);
  const [mediaDuration,setMediaDuration]=useState<number|null>(null);
  const [draft,setDraft]=useState(transcript??'');
  const [candidate,setCandidate]=useState('');
  const [confirmed,setConfirmed]=useState('');
  const [compared,setCompared]=useState(false);
  const [consented,setConsented]=useState(false);
  const [busy,setBusy]=useState(false);
  const [uploadError,setUploadError]=useState('');
  const pending=useRef<AbortController|null>(null);

  useEffect(()=>{
    let live=true;
    const abort=new AbortController();
    const owned=recording instanceof Blob && recording.size>0;
    const src=owned?URL.createObjectURL(recording):recordingUrl?.startsWith('blob:')?recordingUrl:'';
    setUrl(src);
    setAudio(owned?recording:null);
    setSignal(null);
    setMediaDuration(null);
    setPlaybackError(false);
    setConsented(false);
    setBusy(false);
    setCandidate('');
    setUploadError('');
    setReading(Boolean(src));
    if(src){
      void (async()=>{
        try{
          // A blob URL is data already held in this tab, not a server fetch.
          const blob=owned?recording:(await fetch(src,{signal:abort.signal})).blob();
          const local=await blob;
          if(!live)return;
          setAudio(local);
          const measured=await decodeSpeechSignal(local);
          if(live)setSignal(measured);
        }catch{
          // Playback may still work if the browser cannot decode the format
          // into raw frames. Do not turn missing measurements into zeroes.
        }finally{
          if(live)setReading(false);
        }
      })();
    }
    return ()=>{
      live=false;
      abort.abort();
      pending.current?.abort();
      pending.current=null;
      if(owned)URL.revokeObjectURL(src);
    };
  },[recording,recordingUrl]);

  useEffect(()=>{
    setDraft(transcript??'');
    setConfirmed(old=>old===transcript?.trim()?old:'');
    setCompared(false);
  },[transcript,recording,recordingUrl]);

  const duration=signal?.durationSec??mediaDuration;
  const metrics=signal?.kind==='measured'?signal:null;
  const canUseServer=allowTranscription && (globalThis.location?.protocol==='http:' || globalThis.location?.protocol==='https:');
  const large=Boolean(audio && audio.size>MAX_TOEFL_TRANSCRIPTION_BYTES);
  const prefs=getAiRuntimePrefs();
  const provider=transcriptionProvider(prefs.byokApiKey.trim()?prefs.byokProvider:'');
  const draftValue=draft.trim();

  async function transcribe(){
    if(!canUseServer||!audio||large||!consented||pending.current)return;
    const token=new AbortController();
    const timeout=window.setTimeout(()=>token.abort(),25000);
    pending.current=token;
    setConsented(false);
    setBusy(true);
    setUploadError('');
    setCandidate('');
    try{
      const current=getAiRuntimePrefs();
      const currentProvider=transcriptionProvider(current.byokApiKey.trim()?current.byokProvider:'');
      if(currentProvider!==provider) throw Error('provider_changed');
      const text=await requestSpeechTranscript({
        audio, consent:true, lang, exam, signal:token.signal,
        byok:{provider:current.byokProvider,apiKey:current.byokApiKey},
      });
      if(pending.current===token)setCandidate(text);
    }catch(e){
      if(pending.current!==token)return;
      const message=e instanceof Error?e.message:'';
      setUploadError(message==='provider_changed'
        ? T('전사 제공업체가 바뀌었습니다. 안내를 다시 확인해 주세요.','The transcription provider changed. Review the notice again.')
        : message==='audio_format'
          ? T('이 녹음 형식은 서버 전사에서 지원하지 않아요. 아래에 직접 입력해 주세요.','This recording format is not supported for server transcription. Enter it below.')
          : T('전사를 가져오지 못했습니다. 직접 입력하거나 다시 시도하세요.','No transcript returned. Enter it manually or retry.'));
    }finally{
      window.clearTimeout(timeout);
      if(pending.current===token){pending.current=null;setBusy(false);}
    }
  }

  return <section className="tb-se" aria-labelledby={unique+'-heading'}>
    <div className="tb-se-top">
      <span className="tb-se-icon"><Headphones size={19} aria-hidden="true"/></span>
      <div>
        <h3 id={unique+'-heading'}>{T('내 녹음과 전사','My recording and transcript')}</h3>
        <p>{T('녹음과 확인한 전사를 나눠서 복습해요. 결과에 반영되는 건 내가 확인한 텍스트뿐이에요.','Review the recording and transcript separately. Only confirmed text is used in your report.')}</p>
      </div>
    </div>
    {url ? <div className="tb-se-recording">
      {signal?.bins&&<div className="tb-se-wave" aria-hidden="true">
        {signal.bins.map((level,i)=><i key={i} style={{height:(6+Math.round(level*29))+'px'}}/>)}
      </div>}
      <audio controls preload="metadata" src={url}
        aria-label={T('내 녹음','Your recording')}
        onLoadedMetadata={e=>{const d=e.currentTarget.duration;if(Number.isFinite(d)&&d>0)setMediaDuration(d);}}
        onError={()=>setPlaybackError(true)}/>
      {playbackError&&<p role="status">{T('이 브라우저에서 이 녹음을 재생할 수 없어요. 전사는 직접 입력할 수 있습니다.','This browser could not play the clip. You can still enter a transcript.')}</p>}
      <div className="tb-se-metrics">
        <div><Timer size={15} aria-hidden="true"/><span>{T('녹음 길이','Recording length')}</span><strong>{duration===null?'—':duration.toFixed(1)+T('초','s')}</strong></div>
        <div><AudioLines size={15} aria-hidden="true"/><span>{T('소리 감지 구간','Audible signal')}</span><strong>{metrics?metrics.activeSignalSec.toFixed(1)+T('초','s'):'—'}</strong></div>
        <div title={T('녹음 내부 중간의 0.65초 이상 낮은 소리 구간','Internal low-level gaps lasting at least 0.65 seconds')}><Mic size={15} aria-hidden="true"/><span>{T('중간 저음량 구간','Internal quiet gaps')}</span><strong>{metrics?metrics.quietGaps.length+T('회',''):'—'}</strong></div>
      </div>
      <p className="tb-se-note" role="status">
        {reading?T('이 브라우저에서 소리 크기 변화를 확인 중이에요.','Measuring sound levels in this browser.'):
          signal?.kind==='quiet'?T('소리 수준이 너무 낮아 말한 구간을 확인할 수 없어요.','Levels were too low to locate voiced segments.'):
          !metrics?T('말소리와 주변 소리를 확실히 구분할 수 없어 구간을 표시하지 않아요.','No reliable contrast between sound and background was found.'):
          T('말소리 외의 주변 소리도 포함될 수 있어요. 처음과 끝의 정적은 중간 구간 수에서 제외됩니다.','Background sounds can count. Silence at the beginning or end is excluded from the gap count.')}
        {' '}{T('발음·명료도·유창성 점수가 아닙니다.','These are not pronunciation, intelligibility, or fluency scores.')}
      </p>
    </div>:<p className="tb-se-note">{T('재생할 녹음이 없어요. 실제로 말한 문장을 아래에 옮겨 적을 수 있어요.','No clip is available. You can type only the words you actually spoke.')}</p>}

    {url&&allowTranscription&&<details className="tb-se-cloud">
      <summary><CloudUpload size={16} aria-hidden="true"/>{T('외부 자동 전사 (선택)','External transcription (optional)')}</summary>
      {canUseServer?<>
        <p id={unique+'-cloud'}>{T(
          '동의한 요청 한 번에만 이 녹음이 BandOn 서버를 거쳐 '+provider+'로 전송돼요. 자동 전사는 틀릴 수 있고, 확인 전에는 결과에 반영되지 않아요.',
          'Only this consented request sends the recording via BandOn to '+provider+'. It can make mistakes and does not enter the report until you confirm it.'
        )}</p>
        {large&&<p role="status">{T('녹음이 3MB보다 커서 전송할 수 없어요. 직접 입력을 이용하세요.','This clip exceeds 3 MB. Enter the transcript manually.')}</p>}
        <label className="tb-se-check">
          <input type="checkbox" checked={consented} disabled={busy||!audio||large} aria-describedby={unique+'-cloud'}
            onChange={e=>setConsented(e.target.checked)}/>
          {T('이 녹음을 '+provider+'에 전송하는 데 동의합니다.','Send this recording to '+provider+' for transcription.')}
        </label>
        <button type="button" className="tb-outline" disabled={!consented||busy||!audio||large} onClick={()=>void transcribe()}>
          {busy?T('전사 중…','Transcribing…'):T('이 녹음만 전송해 전사하기','Send this recording only')}
        </button>
      </>:<p>{T('HTML 오프라인 작업본에서는 서버 전사를 사용할 수 없어요. 직접 입력은 가능해요.','Server transcription is unavailable in the offline HTML preview. You can enter your transcript manually.')}</p>}
      {uploadError&&<p role="alert">{uploadError}</p>}
      {candidate&&<div className="tb-se-candidate">
        <strong>{T('자동 전사 초안 · 미확인','Automatic draft · not confirmed')}</strong>
        <p>{candidate}</p>
        <button className="tb-outline" type="button" onClick={()=>{setDraft(candidate);setCompared(false);setConfirmed('');setCandidate('');}}>
          {T('초안을 아래 편집칸으로 가져오기','Use draft in the editor')}
        </button>
      </div>}
    </details>}

    <label className="tb-field" htmlFor={unique+'-text'}>{T('실제로 말한 문장','Words actually spoken')}</label>
    <textarea id={unique+'-text'} rows={4} spellCheck={false} maxLength={2000} value={draft}
      aria-describedby={unique+'-local'} onChange={e=>{setDraft(e.target.value);setCompared(false);setConfirmed('');}}
      placeholder={T('실수도 고치지 말고 실제로 말한 대로 적어 주세요.','Keep any mistakes; type the words you actually spoke.')}/>
    <p id={unique+'-local'} className="tb-se-note"><LockKeyhole size={13} aria-hidden="true"/> {T('여기서 전사를 확인하는 동작은 녹음을 전송하지 않아요.','Confirming a transcript here does not send the recording.')}</p>
    <label className="tb-se-check">
      <input type="checkbox" disabled={!draftValue} checked={compared} onChange={e=>setCompared(e.target.checked)}/>
      {T('이 내용이 실제로 말한 문장과 같음을 확인했어요.','I have verified that this matches what I actually said.')}
    </label>
    <div className="tb-se-confirm">
      <button type="button" className="tb-primary" disabled={!draftValue||!compared||confirmed===draftValue}
        onClick={()=>{onConfirmTranscript(draftValue);setConfirmed(draftValue);}}>
        <Check size={16} aria-hidden="true"/>{T('이 전사를 평가 근거에 반영','Use this transcript as evidence')}
      </button>
      {confirmed&&<small role="status">{T('확인한 전사를 평가 근거에 반영했어요.','Confirmed transcript added to the evidence.')}</small>}
    </div>
  </section>;
}
