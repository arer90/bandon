import { mkdirSync, mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { EXAM_AUDIO } from '../src/data/toefl2026';
import { FORM_B_AUDIO, FORM_B_PRACTICE_AUDIO } from '../src/data/toeflFormB';
const audio=[...EXAM_AUDIO, ...FORM_B_AUDIO, ...FORM_B_PRACTICE_AUDIO];
const output='public/audio/toefl-fixed';
mkdirSync(output,{recursive:true});
const temp=mkdtempSync(join(tmpdir(),'bandon-audio-'));
try {
 for (const cue of audio) {
   const mp3=join(output,cue.id+'.mp3');
   if(existsSync(mp3))continue;
   const parts=(cue.dialogue??[cue.script]).map((s,n)=>{
      const input=join(temp,'segment.txt');
      const wav=join(temp,n+'.wav');
      writeFileSync(input,s.replace(/[’]/g,"'"));
      execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','flite=textfile='+input+':voice='+ (n%2===0?'slt':'rms'),'-af','apad=pad_dur=0.32',wav]);
      return wav;
   });
   const list=join(temp,'concat.txt');
   writeFileSync(list,parts.map(p=>"file '"+p+"'").join('\n')+'\n');
   execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',list,'-b:a','48k',mp3]);
 }
 console.log(audio.length+' audio cues');
}finally{rmSync(temp,{recursive:true,force:true});}
