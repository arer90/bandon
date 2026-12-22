import fs from 'node:fs';
import path from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';
import { PRACTICE_A, RETEST, type AudioCue } from '../src/data/toefl2026';
import { FORM_B, FORM_B_PRACTICE } from '../src/data/toeflFormB';

const AUDIO_DIR = path.resolve(process.cwd(), 'public/audio/toefl-fixed');

const VOICES = [
  'en-US-AndrewMultilingualNeural',
  'en-US-AvaMultilingualNeural',
  'en-US-BrianMultilingualNeural',
  'en-US-EmmaMultilingualNeural',
  'en-GB-RyanNeural',
  'en-GB-SoniaNeural',
];

function hashIdx(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % VOICES.length;
}

async function synthChunk(voice: string, text: string, retries = 2): Promise<Buffer> {
  const clean = text.replace(/^[A-Za-z0-9\s]{1,22}:\s*/, '').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, ', ').trim();
  if (!clean) return Buffer.alloc(0);
  const fallbackVoices = [voice, 'en-US-AndrewMultilingualNeural', 'en-US-AvaMultilingualNeural'];
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const tts = new MsEdgeTTS();
      await tts.setMetadata(fallbackVoices[attempt] ?? 'en-US-AndrewMultilingualNeural', OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
      const { audioStream } = tts.toStream(clean);
      const chunks: Buffer[] = [];
      await new Promise<void>((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('timeout')), 15000);
        audioStream.on('data', (c: Buffer) => chunks.push(Buffer.from(c)));
        audioStream.on('end', () => {
          clearTimeout(t);
          resolve();
        });
        audioStream.on('error', (err: unknown) => {
          clearTimeout(t);
          reject(err);
        });
      });
      const buf = Buffer.concat(chunks);
      if (buf.length > 512) return buf;
    } catch (err) {
      if (attempt === retries) throw err;
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
    }
  }
  return Buffer.alloc(0);
}

async function generateCue(cue: AudioCue): Promise<boolean> {
  const outPath = path.join(AUDIO_DIR, `${cue.id}.mp3`);
  const baseIdx = hashIdx(cue.id);
  const v1 = VOICES[baseIdx];
  const v2 = VOICES[(baseIdx + 1) % VOICES.length];

  let finalBuf: Buffer;
  if (Array.isArray(cue.dialogue) && cue.dialogue.length >= 2) {
    const parts: Buffer[] = [];
    for (let i = 0; i < cue.dialogue.length; i++) {
      const voice = i % 2 === 0 ? v1 : v2;
      parts.push(await synthChunk(voice, cue.dialogue[i]));
    }
    finalBuf = Buffer.concat(parts);
  } else {
    finalBuf = await synthChunk(v1, cue.script);
  }

  if (finalBuf.length > 512) {
    fs.writeFileSync(outPath, finalBuf);
    return true;
  }
  return false;
}

async function main() {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
  const cueMap = new Map<string, AudioCue>();
  for (const item of [...PRACTICE_A, ...RETEST, ...FORM_B, ...FORM_B_PRACTICE]) {
    if (item.audio && !cueMap.has(item.audio.id)) {
      cueMap.set(item.audio.id, item.audio);
    }
  }
  const onlyArg = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
  const onlySet = onlyArg ? new Set(onlyArg.split(',').filter(Boolean)) : null;
  const cues = onlySet ? [...cueMap.values()].filter((c) => onlySet.has(c.id)) : [...cueMap.values()];
  console.log(`Upgrading ${cues.length} TOEFL audio files to 24kHz 96kbps Multilingual Neural human voices...`);

  let ok = 0;
  let fail = 0;
  const CONCURRENCY = onlySet ? 2 : 6;
  let cursor = 0;

  async function worker() {
    while (cursor < cues.length) {
      const cue = cues[cursor++];
      try {
        const res = await generateCue(cue);
        if (res) ok++;
        else fail++;
      } catch (err) {
        fail++;
        console.error(`Failed ${cue.id}:`, (err as Error).message);
      }
      if ((ok + fail) % 20 === 0 || ok + fail === cues.length) {
        console.log(`Progress: ${ok + fail}/${cues.length} (ok=${ok}, fail=${fail})`);
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  console.log(`NEURAL_TOEFL_AUDIO_COMPLETE: ok=${ok}, fail=${fail}`);
  if (fail > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
