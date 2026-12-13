import assert from 'node:assert/strict';
import {
 MAX_TOEFL_TRANSCRIPTION_BYTES, TOEFL_TRANSCRIBE_PATH, requestSpeechTranscript, summarizeSpeechSignal,
 transcriptionProvider,
} from '../src/engines/toeflSpeechEvidence';

const rate=16000;
const samples=(s: number)=>new Float32Array(Math.round(s*rate));
const audible= samples(4);
for(let i=0;i<audible.length;i++){
 const t=i/rate;
 const amp=t>.25&&t<1.1 || t>1.95&&t<3.4 ? 0.12 : 0.001;
 audible[i]=amp*Math.sin(i*Math.PI*2*173/rate);
}
const e=summarizeSpeechSignal([audible], rate);
assert.equal(e?.kind,'measured');
if(e?.kind==='measured'){
 assert.equal(e.durationSec, 4);
 assert.ok(e.activeSignalSec>2.2&& e.activeSignalSec<2.4);
 assert.equal(e.quietGaps.length,1);
 assert.ok(e.quietGaps[0]>.76&&e.quietGaps[0]<.93);
 assert.equal(e.bins.length,46);
}
assert.equal(summarizeSpeechSignal([samples(3)],rate)?.kind,'quiet');
assert.equal(summarizeSpeechSignal([new Float32Array(rate).fill(.13)],rate)?.kind,'uncertain');
assert.equal(summarizeSpeechSignal([],rate),null);
assert.equal(summarizeSpeechSignal([samples(181)],rate),null);
assert.equal(transcriptionProvider('openai'),'OpenAI');
assert.equal(transcriptionProvider('anthropic'),'Groq');

let requests=0;
const request: typeof fetch=async(url,opts)=>{
 requests++;
 assert.equal(url,TOEFL_TRANSCRIBE_PATH);
 assert.equal(opts?.method,'POST');
 const headers=opts?.headers as Record<string,string>;
 assert.equal(headers['X-BandOn-User-Provider'],'groq');
 const body=JSON.parse(String(opts?.body));
 assert.deepEqual(Object.keys(body).sort(),['audioBase64','exam','lang','mimeType']);
 assert.equal(body.lang,'ko');
 assert.equal(body.mimeType,'audio/webm');
 assert.deepEqual(Array.from(Buffer.from(body.audioBase64,'base64')),[1,2,128,255]);
 return new Response(JSON.stringify({ok:true, transcript:'  I took the bus today.  ', metrics:{clarityPct:94}}));
};
const audio=new Blob([new Uint8Array([1,2,128,255])],{type:'audio/webm;codecs=opus'});
await assert.rejects(requestSpeechTranscript({audio,consent:false,lang:'ko',request}),/consent_required/);
await assert.rejects(requestSpeechTranscript({
 audio:new Blob([new Uint8Array(MAX_TOEFL_TRANSCRIPTION_BYTES+1)],{type:'audio/webm'}),consent:true,lang:'ko',request,
}),/audio_size/);
await assert.rejects(requestSpeechTranscript({
 audio:new Blob(['do not send this'],{type:'text/plain'}),consent:true,lang:'ko',request,
}),/audio_format/);
const aborted=new AbortController();
aborted.abort();
await assert.rejects(requestSpeechTranscript({audio,consent:true,lang:'ko',signal:aborted.signal,request}),/aborted/);
assert.equal(requests,0);
assert.equal(await requestSpeechTranscript({audio,consent:true,lang:'ko',request,byok:{provider:'groq',apiKey:'configured-test-key'}}),'I took the bus today.');
assert.equal(requests,1);

const noByok: typeof fetch=async(_url,opts)=>{
 const headers=opts?.headers as Record<string,string>;
 assert.equal(headers['X-BandOn-User-Api-Key'],undefined);
 return new Response(JSON.stringify({ok:false,error:'private provider detail'}));
};
await assert.rejects(requestSpeechTranscript({
 audio,consent:true,lang:'en',request:noByok,byok:{provider:'anthropic',apiKey:'key-for-a-different-provider'},
}),/transcription_unavailable/);
console.log('PASS TOEFL speech evidence: audible gap measurement; quiet/ambiguous suppression; bounded consent, accepted request, no unrelated key leak, no provider metrics.');
