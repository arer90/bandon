import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
process.env.BANDON_NO_LISTEN = '1';
const { app } = await import('../server/index');
const srv=app.listen(0,'127.0.0.1');
await new Promise<void>(resolve=>srv.once('listening',resolve));
const api='http://127.0.0.1:'+(srv.address() as AddressInfo).port+'/api/v1/toefl/deep-review';
const realFetch=globalThis.fetch;
let responseFixture='match';
let providerCalls=0;
for(const n of ['GROQ_API_KEY','GEMINI_API_KEY','HF_TOKEN'])delete process.env[n];
globalThis.fetch=async(input,init)=>{
 const url=String(input);
 if(!url.endsWith('/api/chat'))return realFetch(input,init);
 providerCalls++;
 const request=JSON.parse(String(init?.body));
 const material=JSON.parse(request.messages[1].content);
 assert.equal(material.task,'Write an Email');
 assert.match(material.assignment,/studio coordinator/);
 const value=material.preferences?{
   quote:responseFixture==='match'?'I need an extension':'unrelated',
   why:'명확한 목적',frame:'I need an extension for [project].',drill:'Add a deadline.'
 }:{findings:[
    {criterionId:'register',status:'plus',quote:responseFixture==='match'?'I need an extension':'invented quote',analysis:'요청 표현이 있습니다.',revision:'',nextStep:'공손한 질문으로 한 번 더 표현해보세요.'},
    {criterionId:'delivery',status:'minus',quote:'I need an extension',analysis:'This acoustic claim must not pass.',revision:'x',nextStep:'x'}
 ]};

 return new Response(JSON.stringify({message:{content:JSON.stringify(value)}}),{status:200});
};
const ask=(o:Record<string,unknown>)=>realFetch(api,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});
const base={itemId:'wr-email-main',answer:'I need an extension because our group needs two days.',lang:'ko'};
try{
 assert.equal((await ask(base)).status,400);
 assert.equal((await ask({...base,consent:true,itemId:'nonexistent'})).status,400);
 assert.equal(providerCalls,0,'No text goes to a provider without consent or a valid item');
 const match=await ask({...base,consent:true});
 assert.equal(match.status,200);
 const body=await match.json();
 assert.equal(body.findings.length,1,'A text provider may not assert an audio-only finding');
 assert.equal(body.findings[0].quote,'I need an extension');
 assert.equal(body.findings[0].status,'plus');
 const draft={...base,mode:'template',preferences:'문법: 조건절'};
 assert.equal((await ask(draft)).status,400);
 const generated=await ask({...draft,consent:true});
 assert.equal(generated.status,200);
 assert.match((await generated.json()).frame,/\[project\]/);
 responseFixture='bad';
 assert.equal((await ask({...draft,consent:true})).status,503);
 const invalid=await ask({...base,consent:true});
 assert.equal(invalid.status,503);
 console.log('PASS: deep review consent; task-specific input; matched quote returned; fabricated quote blocked (mock provider).');
}finally{
 globalThis.fetch=realFetch;
 await new Promise<void>(resolve=>srv.close(()=>resolve()));
}
