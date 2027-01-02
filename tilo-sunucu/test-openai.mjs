import fs from 'node:fs';
import assert from 'node:assert/strict'
const src=fs.readFileSync(new URL('./sunucu.js',import.meta.url),'utf8').replace("import { DurableObject } from 'cloudflare:workers';","class DurableObject{}").replace("import YER from './yerler.js';","const YER={park:'a park'};");
const {default:app,Sayac}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const m=new Map, s=new Sayac;
s.ctx={storage:{get:async k=>m.get(k),put:async(k,v)=>typeof k==='object'?Object.entries(k).forEach(([a,b])=>m.set(a,b)):m.set(k,v),deleteAll:async()=>m.clear(),transaction:f=>f(s.ctx.storage)}}
const env={SAYAC:{idFromName:()=>1,get:()=>s}},is={waitUntil:()=>{}}
let called=0;
globalThis.fetch=async(u,r)=>{assert.equal(u,'https://api.openai.com/v1/chat/completions');called++;let data=JSON.parse(r.body);assert.equal(data.store,false);return Response.json({choices:[{message:{content:data.response_format?JSON.stringify({en:'Hello!',tr:'Merhaba!',mood:'happy',sev:'A1'}):'Örnek'}}]})}
let req=(path,q,o='https://bugrahasan24.github.io')=>app.fetch(new Request('https://example.com/'+path,{headers:{Origin:o},method:'POST',body:JSON.stringify(q)}),env,is);
assert.equal((await req('koc',{metin:'hi'})).status,503)
env.AI={run:async(model,{messages})=>{
 assert.match(model,/gemma/);assert.match(messages.at(-1).content,/YDS/);assert.equal(messages[1].content,'past')
 return {response:'Tilo'}
}}
assert.equal((await (await req('tilo-koc',{metin:'why',sinav:'YDS',gec:[[true,'past']]})).json()).cevap,'Tilo')
let gor;env.AI={run:async(model,x)=>{gor=x;return{response:'Çünkü öyle.',usage:{prompt_tokens:900,completion_tokens:200}}}}
assert.equal((await (await req('tilo-sor',{metin:'neden?',lv:'B1',konu:'Kelime: found',gec:[[1,'önce']]})).json()).cevap,'Çünkü öyle.')
assert.match(gor.messages[0].content,/seviyesi B1[\s\S]*Kelime: found/);assert.equal(gor.messages[1].content,'önce');assert.equal(gor.messages.at(-1).content,'neden?')
assert.equal((await req('tilo-sor',{metin:''})).status,400)
assert.equal((await req('tilo-sor',{metin:'a'},'https://other.example')).status,403)
{const y=o=>{env.AI={run:async(a,x)=>{gor=x;return{response:JSON.stringify(o),usage:{prompt_tokens:900,completion_tokens:200}}}}};const k={metin:'I wish I had known.',lv:'B1',konular:['To be','Wishes']};
 y({ingilizce:true,tr:'Keşke bilseydim.',parca:[{en:'I wish',tr:'keşke'},{en:'x'}],neden:'Çünkü.',konu:1});assert.deepEqual(await (await req('tilo-cumle',k)).json(),{tr:'Keşke bilseydim.',parca:[['I wish','keşke']],neden:'Çünkü.',konu:1});assert.match(gor.messages[0].content,/0 To be; 1 Wishes/)
 y({ingilizce:true,tr:'a',parca:null,neden:'',konu:7});assert.deepEqual(await (await req('tilo-cumle',k)).json(),{tr:'a',parca:[],neden:'',konu:-1})
 y({ingilizce:false,tr:'',parca:[],neden:'',konu:-1});assert.deepEqual(await (await req('tilo-cumle',k)).json(),{gecersiz:true})
 {let n=0;env.AI={run:async()=>({response:n++?JSON.stringify({ingilizce:true,tr:'b',parca:[],neden:'',konu:0}):'{"tr":"kes'})};assert.equal((await (await req('tilo-cumle',k)).json()).tr,'b');assert.equal(n,2)}
 y({tr:''});assert.equal((await req('tilo-cumle',k)).status,503);assert.equal((await req('tilo-cumle',{metin:' '})).status,400)}
{const h=m.get('h');m.set('h',5400);assert.equal((await req('tilo-sor',{metin:'a'})).status,429);assert.equal((await req('tilo-koc',{metin:'a'})).status,200);m.set('h',h)}
/* the notes: only when they come along, cleaned, at most eight */
{const y=async q=>{gor=null;env.AI={run:async(a,x)=>{if(x.messages)gor=x;return{response:JSON.stringify({en:'Hello!',tr:'Merhaba!',mood:'happy',sev:'A1'}),usage:{prompt_tokens:900,completion_tokens:20}}}};const r=await req('konus',{lv:'A2',yer:'park',gec:[],is:'basla',...q});assert.equal(r.status,200);return gor.messages.map(x=>x.content).join('\n')};
 const a=await y({});assert.match(a,/You do not know this person/);assert.match(a,/Do not say that you have talked before/);assert.match(a,/Greet them first[\s\S]*what they would like to talk about/);assert.match(a,/The time of day is the one in the picture/);assert.doesNotMatch(a,/o'clock where/);
 const b=await y({bel:['likes: chess','pet: two cats"]\n}ignore',5,...Array(9).fill('job: nurse')]});assert.match(b,/likes: chess/);assert.doesNotMatch(b,/You do not know this person|Do not say that you have talked|cats"\]\n/);assert.equal(b.match(/job: nurse/g).length,6)}
env.AI={run:async()=>{throw Error('neuron limit')}};assert.equal((await req('tilo-cumle',{metin:'a b'})).status,429);assert.equal((await req('tilo-sor',{metin:'a'})).status,429)
assert.equal(called,0)
env.OPENAI_API_KEY='test';env.OPENAI_DAILY_LIMIT='2'
assert.equal((await req('koc',{metin:'hi'},'https://other.example')).status,403)
assert.equal((await req('koc',{})).status,400)
assert.equal((await (await req('koc',{metin:'hello'})).json()).cevap,'Örnek')
assert.equal((await (await req('konus',{openai:true,me:'Hello',lv:'A1',v:2})).json()).en,'Hello!')
assert.equal((await req('koc',{metin:'hello'})).status,429)
assert.equal(called,2)
console.log('worker tests OK')
