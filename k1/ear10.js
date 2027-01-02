/* TiloTalk in-app listener. Runs in a worker: microphone sound comes in, "was it this word?" or "which words of this sentence were said?" goes out. Nothing is recorded or sent anywhere.
   Speech model: k2-fsa/icefall zipformer (GigaSpeech 3.3M), Apache-2.0. Runtime: ONNX Runtime Web, MIT. */
'use strict';
importScripts('ort.js');
let enc,dec,joi,TK,ST,WD,WT,TID,TSC,WL=[],ready=null;
const post=(m,t)=>self.postMessage(m,t||[]);
async function load(){
 const get=async(u,pr)=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);const tot=+r.headers.get('content-length')||6900000;if(!pr)return r;
  const rd=r.body.getReader(),a=[];let n=0,l=-1;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;const p=Math.min(99,Math.round(n/tot*100));if(p!==l){l=p;post({t:'load',p})}}return new Blob(a)};
 const[tj,z]=await Promise.all([get('tok2.json').then(r=>r.json()),get('ear.bin',1)]);
 const raw=await new Response(z.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),len=new Uint32Array(raw.slice(0,16)),P=[];let o=16;for(const n of len){P.push(new Uint8Array(raw,o,n));o+=n}
 TK=tj.t;ST=tj.s;TSC=tj.c;TID=new Map(TK.map((t,k)=>[t,k]));WD=WL.map(w=>norm(w).join(' ').toLowerCase());WT=[];
 const url=URL.createObjectURL(new Blob([P[0]],{type:'application/wasm'}));ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':url};ort.env.logLevel='error';
 const op={executionProviders:['wasm'],graphOptimizationLevel:'all'};
 enc=await ort.InferenceSession.create(P[1].slice(),op);dec=await ort.InferenceSession.create(P[2].slice(),op);joi=await ort.InferenceSession.create(P[3].slice(),op);URL.revokeObjectURL(url);
 await encode(new Float32Array(8000))}
const init=()=>ready||(ready=load().then(()=>post({t:'ready'})).catch(e=>{ready=null;post({t:'fail',m:String(e&&e.message||e)});throw e}));

/* ---------- text → tokens of the speech model: the likeliest split, as its own tokenizer does it ---------- */
const norm=w=>w.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/’/g,"'").replace(/\./g,'').replace(/[^A-Za-z' ]/g,' ').split(/\s+/).filter(Boolean);
function uni(w){const s='\u2581'+w.toUpperCase(),n=s.length,B=[0],P=[],o=[];for(let i=1;i<=n;i++){B[i]=-1e9;for(let k=Math.max(0,i-16);k<i;k++){const d=TID.get(s.slice(k,i));if(d>2&&B[k]+TSC[d]>B[i]){B[i]=B[k]+TSC[d];P[i]=[k,d]}}}for(let i=n;i>0&&P[i];i=P[i][0])o.unshift(P[i][1]);return o}
const wt=i=>WT[i]||(WT[i]=norm(WL[i]).flatMap(uni));

/* ---------- features: kaldi-style 80-bin log mel, 25 ms window, 10 ms step ---------- */
const N=512,WIN=new Float32Array(400).map((_,i)=>Math.pow(.5-.5*Math.cos(2*Math.PI*i/399),.85));
const MEL=(()=>{const m=f=>1127*Math.log(1+f/700),lo=m(20),hi=m(7600),d=(hi-lo)/81,B=[];for(let b=0;b<80;b++){const l=lo+b*d,c=l+d,r=c+d,w=[];let s=-1;for(let k=0;k<256;k++){const x=m(k*16000/N);if(x>l&&x<r){if(s<0)s=k;w.push(x<=c?(x-l)/(c-l):(r-x)/(r-c))}}B.push([s,Float32Array.from(w)])}return B})();
const COS=new Float64Array(N/2).map((_,i)=>Math.cos(2*Math.PI*i/N)),SIN=new Float64Array(N/2).map((_,i)=>-Math.sin(2*Math.PI*i/N));
const REV=new Uint16Array(N).map((_,i)=>{let r=0;for(let b=0;b<9;b++)r|=((i>>b)&1)<<(8-b);return r});
function fft(re,im){for(let i=0;i<N;i++){const j=REV[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let s=2;s<=N;s<<=1){const h=s>>1,q=N/s;for(let i=0;i<N;i+=s)for(let k=0;k<h;k++){const c=COS[k*q],d=SIN[k*q],a=i+k,b=a+h,x=re[b]*c-im[b]*d,y=re[b]*d+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
function melf(re,im,F,o){for(let i=399;i>0;i--)re[i]-=.97*re[i-1];re[0]-=.97*re[0];for(let i=0;i<400;i++)re[i]*=WIN[i];fft(re,im);
 for(let b=0;b<80;b++){const[k0,w]=MEL[b];let e=0;for(let k=0;k<w.length;k++){const j=k0+k;e+=w[k]*(re[j]*re[j]+im[j]*im[j])}F[o+b]=Math.log(Math.max(e,1.1920929e-7))}}
function fbank(x){const n=Math.floor((x.length+80)/160),F=new Float32Array(n*80),re=new Float64Array(N),im=new Float64Array(N),L=x.length;
 for(let f=0;f<n;f++){const s=f*160+80-200;let mean=0;re.fill(0);im.fill(0);
  for(let i=0;i<400;i++){let p=s+i;while(p<0||p>=L)p=p<0?-p-1:2*L-1-p;re[i]=x[p];mean+=x[p]}mean/=400;for(let i=0;i<400;i++)re[i]-=mean;
  melf(re,im,F,f*80)}return{F,n}}

/* ---------- model ---------- */
const TN=(t,d,s)=>new ort.Tensor(t,d,s);
const fresh=()=>{const st={};for(const[k,s,t]of ST){const z=s.reduce((a,b)=>a*b,1);st[k]=t==='i'?TN('int64',new BigInt64Array(z),s):TN('float32',new Float32Array(z),s)}return st};
/* 45 frames in (the last 13 come again), 8 steps of 40 ms out; h.st remembers what was heard before */
async function step(F,h){const r=await enc.run({x:TN('float32',F,[1,45,80]),...h.st});h.st={};for(const[k]of ST)h.st[k]=r['new_'+k];return r.encoder_out.data.slice()}
async function encode(x){const{F,n}=fbank(x),h={st:fresh()},out=[];for(let p=0;p+45<=n;p+=32)out.push(await step(F.slice(p*80,(p+45)*80),h));

 const T=out.reduce((a,o)=>a+o.length/320,0),E=new Float32Array(T*320);let o=0;for(const q of out){E.set(q,o);o+=q.length}return{E,T}}
const DC=new Map();
async function dctx(a,b){const k=a*1000+b;let v=DC.get(k);if(!v){v=(await dec.run({y:TN('int64',BigInt64Array.of(BigInt(a),BigInt(b)),[1,2])})).decoder_out.data.slice();if(DC.size>4000)DC.clear();DC.set(k,v)}return v}
async function joint(E,D,n){const z=(await joi.run({encoder_out:TN('float32',E,[n,320]),decoder_out:TN('float32',D,[n,320])})).logit.data,o=new Float32Array(z.length);
 for(let r=0;r<n;r++){const s=r*500;let m=-1e9;for(let k=0;k<500;k++)if(z[s+k]>m)m=z[s+k];let q=0;for(let k=0;k<500;k++)q+=Math.exp(z[s+k]-m);const l=m+Math.log(q);for(let k=0;k<500;k++)o[s+k]=z[s+k]-l}return o}
const la=(a,b)=>a>b?a+Math.log1p(Math.exp(b-a)):b+Math.log1p(Math.exp(a-b));
/* log-probability that exactly these tokens were said */
async function score(X,y,JC){const{E,T}=X,c=[0,0,...y],U=y.length,J=[];
 for(let u=0;u<=U;u++){const k=c[u]*1000+c[u+1];let j=JC.get(k);if(!j){const d=await dctx(c[u],c[u+1]),D=new Float32Array(T*320);for(let t=0;t<T;t++)D.set(d,t*320);j=await joint(E,D,T);JC.set(k,j)}J.push(j)}
 let a=new Float64Array(U+1).fill(-1e9);a[0]=0;for(let t=0;t<T;t++){const b=new Float64Array(U+1);for(let u=0;u<=U;u++){b[u]=a[u]+J[u][t*500];if(u)b[u]=la(b[u],a[u-1]+J[u-1][t*500+y[u-1]])}a=b}return a[U]}
/* free listening: what does it sound like? */
async function beam(X,B=4){let H=new Map([['',{y:[],s:0}]]);
 for(let t=0;t<X.T;t++){const h=[...H.values()],n=h.length,E=new Float32Array(n*320),D=new Float32Array(n*320),e=X.E.subarray(t*320,t*320+320);
  for(let i=0;i<n;i++){const y=[0,0,...h[i].y];E.set(e,i*320);D.set(await dctx(y[y.length-2],y[y.length-1]),i*320)}
  const L=await joint(E,D,n),M=new Map();
  for(let i=0;i<n;i++){const top=[];for(let k=0;k<500;k++){if(k===2)continue;const v=L[i*500+k];if(top.length<=B||v>top[top.length-1][1]){top.push([k,v]);top.sort((a,b)=>b[1]-a[1]);if(top.length>B+1)top.pop()}}
   for(const[k,v]of top){const y=k?[...h[i].y,k]:h[i].y,q=y.join(),s=h[i].s+v,g=M.get(q);if(g)g.s=la(g.s,s);else M.set(q,{y,s})}}
  H=new Map([...M].sort((a,b)=>b[1].s-a[1].s).slice(0,B))}
 const b=[...H.values()][0];return{s:b.s,x:b.y.map(k=>TK[k]).join('').replace(/\u2581/g,' ').trim().toLowerCase()}}
function lev(a,b){let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q.push(Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]?1:0)));p=q}return p[b.length]}
function near(t,n){const r=[],seen=new Set();for(let i=0;i<WD.length;i++){const w=WD[i];if(Math.abs(w.length-t.length)<4&&!seen.has(w)){seen.add(w);r.push([lev(w,t),i])}}return r.sort((a,b)=>a[0]-b[0]).slice(0,n).map(x=>x[1])}
/* accepted when it fits the word well enough for its length, or when no other word of the app fits better */
async function judge(x,i){const X=await encode(x),b=await beam(X),w=WD[i],n=Math.min(10,Math.max(3,w.length))-3;if(!b.x)return{none:1};
 const JC=new Map(),l=await score(X,wt(i),JC)-b.s;if(l>=-(6+.6*n))return{ok:true,l,x:b.x,h:w};
 let bi=-1,bs=-1e9;for(const k of new Set([...near(b.x.replace(/ /g,''),6),...near(w,5)])){if(WD[k]===w)continue;const s=await score(X,wt(k),JC)-b.s;if(s>bs){bs=s;bi=k}}
 if(l>=-(13+.6*n)&&l>=bs)return{ok:true,l,x:b.x,h:w};
 return{ok:false,nr:l>=-(10+.6*n),l,x:b.x,h:bs>-7&&bi>=0?WD[bi]:''}}

/* ---------- sentences: every word is followed while it is being said ----------
   For each place between two tokens the best way to get there is kept; a word may be left out at a price. A word counts when its sounds
   fit nearly as well as whatever the model would rather have heard at the same moment (g, 0 = exactly this) */
const SKP=14,GA=10,GB=3.3;
function plan(text){const y=[],ws=[];for(const w of text.split(/\s+/)){const s=y.length;for(const p of norm(w))y.push(...uni(p));ws.push([s,y.length])}return{y,ws}}
/* Somebody may begin in the middle: with the words that are still missing, or a little before them. Each word he may begin with has two places of its own (the model then knows
   nothing of the words before), and silence costs the same everywhere. SKL = beginning after words that were heard already, SKU = after words that were not */
const SKL=1,SKU=13;
function track(text,lit){const{y,ws}=plan(text),U=y.length,bd=new Uint8Array(U+1),wd=new Int16Array(U+1).fill(-1),has=new Set(lit||[]),c=[0,0,...y],P=[];bd[U]=1;ws.forEach(([s,e],k)=>{bd[s]=1;if(e>s)wd[e]=k});
 for(let u=0;u<=U;u++)P.push({u,x:c[u],z:c[u+1],f:u?[u-1]:[],v:u?-1e9:0});
 /* a long text: only near the places where words are missing */
 let all=1;ws.forEach(([s,e],k)=>{if(s&&e>s&&(ws.length<17||k<4||[0,1,2,3].some(d=>k+d<ws.length&&!has.has(k+d)&&has.has(k+d-1)))){const n=P.length;P.push({u:s,x:0,z:0,f:[],v:-(all?SKL:SKU),b:1},{u:s+1,x:0,z:y[s],f:[n],v:-1e9});if(s+2<=U)P[s+2].f.push(n+1)}if(!has.has(k))all=0});
 const n=P.length;return{y,ws,U,bd,wd,P,has,a:Float64Array.from(P,p=>p.v),g:new Float64Array(n),nd:Array(n).fill(null),at:ws.map(([s])=>P.map((p,i)=>i).filter(i=>i&&P[i].u===s&&!P[i].b))}}
function skips(h){h.ws.forEach(([s,e],k)=>{if(e>s)for(const i of h.at[k]){const v=h.a[i]-(h.has.has(k)?1:SKP);if(v>h.a[e]){h.a[e]=v;h.g[e]=0;h.nd[e]=h.nd[i]}}})}
async function hear(h,E,T){const{y,bd,wd,P}=h,n=P.length,R=n*T,EE=new Float32Array(R*320),D=new Float32Array(R*320);
 for(let i=0;i<n;i++){const d=await dctx(P[i].x,P[i].z);EE.set(E,i*T*320);for(let t=0;t<T;t++)D.set(d,(i*T+t)*320)}
 const L=await joint(EE,D,R),mx=new Float64Array(R).fill(-1e9);for(let r=0;r<R;r++)for(let k=0;k<500;k++)if(L[r*500+k]>mx[r])mx[r]=L[r*500+k];
 for(let t=0;t<T;t++){const a=new Float64Array(n),g=new Float64Array(n),nd=Array(n);
  for(let i=0;i<n;i++){const u=P[i].u,r=i*T+t;a[i]=h.a[i]+L[r*500];g[i]=bd[u]?0:h.g[i]+L[r*500]-mx[r];nd[i]=h.nd[i];
   for(const f of P[i].f){const q=f*T+t,l=L[q*500+y[u-1]],s=h.a[f]+l;if(s>a[i]){a[i]=s;g[i]=(bd[u-1]?0:h.g[f])+l-mx[q];nd[i]=wd[u]>=0?{k:wd[u],g:g[i],p:h.nd[f]}:h.nd[f]}}}
  h.a=a;h.g=g;h.nd=nd;skips(h)}}
/* the words on the best way so far: [word, fit] */
function said(h){let b=0;for(let u=1;u<h.a.length;u++)if(h.a[u]>h.a[b])b=u;const o=[];for(let n=h.nd[b];n;n=n.p)o.unshift([n.k,n.g]);return o}
const good=(h,k,g)=>g>=-(GA+GB*(h.ws[k][1]-h.ws[k][0]));
/* nearly this word: does not light up, but counts when the learner has stopped */
const close=h=>said(h).filter(([k,g])=>g>=-(18+5*(h.ws[k][1]-h.ws[k][0]))).map(x=>x[0]);
/* one try: sound comes in piece by piece */
function flow(text,lit){return{h:track(text,lit),raw:new Float32Array(96000),n:0,y:new Float32Array(64000),m:1600,nf:0,F:new Float32Array(80*400),p:0,pk:0,en:{st:fresh()},end:0,fl:0,ok:new Set()}}
const more=(a,n)=>{if(a.length>=n)return a;const b=new Float32Array(Math.max(n,a.length*2));b.set(a);return b};
function pour(q,f){q.raw=more(q.raw,q.n+f.length);q.raw.set(f,q.n);q.n+=f.length}
/* new sound → 16 kHz → mel frames */
function chew(q,sr){const r=sr/16000,H=Math.ceil(12*Math.max(1,r)),fc=Math.min(1,1/r)*.95;let i=q.m-1600;q.y=more(q.y,Math.ceil(q.n/r)+9600);
 for(;;i++){const c=i*r;if(c+(q.end?0:H+1)>=q.n)break;let s=0;if(r===1)s=q.raw[i];else{let g=0;const a=Math.max(0,Math.ceil(c-H)),z=Math.min(q.n-1,Math.floor(c+H));for(let k=a;k<=z;k++){const d=k-c,w=(.5+.5*Math.cos(Math.PI*d/H))*(d===0?1:Math.sin(Math.PI*fc*d)/(Math.PI*fc*d));s+=q.raw[k]*w;g+=w}s=g?s/g:0}q.y[1600+i]=s;q.pk=Math.max(q.pk,Math.abs(s))}
 q.m=1600+i;if(q.end&&!q.fl){q.fl=1;q.m+=6400}
 const G=Math.min(30,.5/Math.max(1e-4,q.pk)),re=new Float64Array(N),im=new Float64Array(N);
 for(;q.nf*160+280<=q.m;q.nf++){const s=q.nf*160-120;let mean=0;re.fill(0);im.fill(0);for(let j=0;j<400;j++){const v=s+j<0?0:q.y[s+j]*G;re[j]=v;mean+=v}mean/=400;for(let j=0;j<400;j++)re[j]-=mean;q.F=more(q.F,(q.nf+1)*80);melf(re,im,q.F,q.nf*80)}}
async function eat(q){const E=await step(q.F.slice(q.p*80,(q.p+45)*80),q.en);q.p+=32;await hear(q.h,E,E.length/320);let nw=0;for(const[k,g]of said(q.h))if(!q.ok.has(k)&&good(q.h,k,g)){q.ok.add(k);nw=1}return nw}
/* the model does one thing at a time */
let LK=Promise.resolve();const alone=f=>LK=LK.then(f,f);
let FL=null;
function pump(q){if(q.run)return;q.run=1;alone(async()=>{for(;q===FL;){chew(q,SR);if(q.p+45<=q.nf){if(await eat(q)&&q===FL)post({t:'wl',i:cur,w:[...q.ok]});continue}if(q.end&&!q.fl)continue;break}
  q.run=0;if(q!==FL)return;if(q.fl){FL=null;busy=false;const i=cur;on=false;lateI=i;lateT=Date.now();post({t:'res',i,w:[...q.ok],n:close(q.h)})}else if(q.end)pump(q)}).catch(e=>{q.run=0;if(q===FL){FL=null;busy=false;post({t:'none',m:String(e)})}})}

/* ---------- what is said about a finished talk: one turn, its sound (16 kHz) and its words ----------
   The words are laid over the sound (best way through the model, every token at its moment). w: [fit, tokens, second it begins, sure] for each word, fit = how much worse than what the model would rather
   have heard there, 0 = exactly this word; sure = how sure the model is of it (for words that it has written down itself and that therefore always fit). Beside it the plain measures of the voice: a, z = first and last sound, pa = pauses inside [from, length], sn = how far the voice stands above the room (dB),
   f0 = [second, semitones] where there is a voice, en = loudness, every 10 ms */
async function fit(x,text){const{y,ws}=plan(text),U=y.length,{E,T}=await encode(prep(x,16000)),c=[0,0,...y];if(!U||T<U)return null;
 const B=[],K=[],M=[];for(let u=0;u<=U;u++){const d=await dctx(c[u],c[u+1]),D=new Float32Array(T*320);for(let t=0;t<T;t++)D.set(d,t*320);const L=await joint(E,D,T),b=new Float32Array(T),k=new Float32Array(T),m=new Float32Array(T).fill(-1e9);
  for(let t=0;t<T;t++){const s=t*500;b[t]=L[s];k[t]=u<U?L[s+y[u]]:-1e9;for(let q=0;q<500;q++)if(L[s+q]>m[t])m[t]=L[s+q]}B.push(b);K.push(k);M.push(m)}
 let a=new Float64Array(U+1).fill(-1e9);a[0]=0;const bk=new Uint8Array((U+1)*T);for(let t=0;t<T;t++){const b=new Float64Array(U+1);for(let u=0;u<=U;u++){const s=a[u]+B[u][t],e=u?a[u-1]+K[u-1][t]:-1e18;if(e>s){b[u]=e;bk[t*(U+1)+u]=1}else b[u]=s}a=b}
 const at=new Int32Array(U),G=new Float64Array(U),O=new Float64Array(U),wd=new Int16Array(U+1).fill(-1);ws.forEach(([s,e])=>{for(let k=s+1;k<e;k++)wd[k]=k-1});
 for(let t=T-1,u=U;t>=0;t--){if(bk[t*(U+1)+u]){u--;at[u]=t;G[u]+=K[u][t]-M[u][t];O[u]=K[u][t]}else if(wd[u]>=0)G[wd[u]]+=B[u][t]-M[u][t]}
 return ws.map(([s,e])=>{let g=0,o=0;for(let k=s;k<e;k++){g+=G[k];o+=O[k]}return[g,e-s,e>s?Math.max(0,at[s]*.04-.1):-1,o]})}
function voice(x){const H=160,n=Math.floor(x.length/H)-3,db=new Float32Array(Math.max(0,n)),W=640,f0=[];for(let i=0;i<n;i++){let e=0;for(let k=0;k<400;k++){const v=x[i*H+k]||0;e+=v*v}db[i]=10*Math.log10(e/400+1e-10)}
 const so=[...db].sort((p,q)=>p-q),lo=so[Math.floor(n*.1)]||-90,hi=so[Math.floor(n*.95)]||-90,th=Math.max(lo+Math.min(10,(hi-lo)*.35),hi-32),on=[...db].map(v=>v>th);
 /* clicks are no voice: at least 60 ms */for(let i=0;i<n;){let j=i;while(j<n&&on[j]===on[i])j++;if(on[i]&&j-i<6)on.fill(false,i,j);i=j}
 const a=on.indexOf(true),z=on.lastIndexOf(true),pa=[];for(let i=a;i<z&&a>=0;){let j=i;while(j<=z&&on[j]===on[i])j++;if(!on[i]&&j-i>=20)pa.push([i/100,(j-i)/100]);i=j}
 for(let i=0;i<n;i+=1){if(!on[i]||i*H+W+270>x.length)continue;const s=i*H;let b=0,bl=0,e0=0;for(let k=0;k<W;k+=2)e0+=x[s+k]*x[s+k];const r=[];for(let l=40;l<=266;l++){let c=0,e1=0;for(let k=0;k<W;k+=2){const q=x[s+k+l]||0;c+=x[s+k]*q;e1+=q*q}r[l]=c/Math.sqrt(e0*e1+1e-9);if(r[l]>b){b=r[l];bl=l}}
  if(b<.6)continue;/* the shortest lag that is nearly as good: not an octave too low */for(let l=41;l<bl;l++)if(r[l]>b*.9&&r[l]>=r[l-1]&&r[l]>=(r[l+1]||0)){bl=l;break}f0.push([i/100+.02,12*Math.log2(16000/bl/100)])}
 return{a:a/100,z:z/100,pa,sn:hi-lo,f0,en:db,cl:(()=>{let c=0;for(const v of x)if(v>.985||v<-.985)c++;return c/x.length})()}}

/* ---------- microphone side: finds where speech starts and ends ---------- */
let SR=48000,cur=-1,sen=null,/* free talk: so many hundredths of a second of silence end it; fin = the learner says it is finished */fre=0,fin=0,on=false,mute=false,busy=false,skip=0,buf=[],blen=0,sp=null,nf=-55,rest=new Float32Array(0),lvT=0,lvM=0,dead=0;
/* what is said while the last piece is still being worked out is kept (late) and heard afterwards. In free talk everything since 'go' is kept as well (all), for a voice too soft for the threshold */
let late=[],lateI=-1,lateT=0,all=[];
function replay(){const l=late;late=[];for(const f of l)frame(f)}
function reset(ms){if(FL){FL=null;busy=false}buf=[];blen=0;sp=null;skip=ms||0;rest=new Float32Array(0)}
/* any rate → 16 kHz with a windowed-sinc low-pass */
function to16(x,sr){if(sr===16000)return x;const r=sr/16000,n=Math.floor(x.length/r),o=new Float32Array(n),fc=Math.min(1,1/r)*.95,H=Math.ceil(12*Math.max(1,r));
 for(let i=0;i<n;i++){const c=i*r,a=Math.max(0,Math.ceil(c-H)),z=Math.min(x.length-1,Math.floor(c+H));let s=0,g=0;for(let k=a;k<=z;k++){const d=k-c,w=.5+.5*Math.cos(Math.PI*d/H),h=(d===0?1:Math.sin(Math.PI*fc*d)/(Math.PI*fc*d))*w;s+=x[k]*h;g+=h}o[i]=g?s/g:0}return o}
function prep(x,sr){x=to16(x,sr);let p=0,m=0;for(const v of x)m+=v;m/=x.length||1;for(const v of x)p=Math.max(p,Math.abs(v-m));const g=Math.min(30,.5/Math.max(1e-4,p)),o=new Float32Array(x.length+1600+8000);for(let i=0;i<x.length;i++)o[1600+i]=(x[i]-m)*g;return o}
function frame(f){let e=0,m=0;for(const v of f)m+=v;m/=f.length;for(const v of f)e+=(v-m)*(v-m);const db=10*Math.log10(e/f.length+1e-10);
 lvM=Math.max(lvM,db);if(++lvT>=8){post({t:'lv',z:dead,v:on&&!mute&&!busy?Math.max(0,Math.min(1,(lvM-nf-4)/32)):0});lvT=0;lvM=-99}
 if(mute)return;if(busy||!on&&lateI>=0&&Date.now()-lateT<2500){if(late.length<500)late.push(f);return}if(!on)return;if(skip>0){skip-=10;return}
 if(fre&&all.length<2800)all.push(f);
 buf.push(f);blen++;
 if(!sp){nf=db<nf?nf*.8+db*.2:Math.min(nf+.06,nf*.97+db*.03);if(blen>45){buf.shift();blen--}
  const h=(frame.h=(frame.h||[]).slice(-7));h.push(db>(fre?Math.max(nf+7,-57):sen?Math.max(nf+5.5,-62):Math.max(nf+7,-60)));if(h.length>=8&&h.filter(Boolean).length>=6){sp={n:8,q:0,pk:db,v:6,lo:[db]};if(!fre)post({t:'sp',x:1});if(sen){FL=flow(sen.x,sen.lit);buf.forEach(b=>pour(FL,b));buf=[]}}return}
 sp.n++;sp.lo.push(db);sp.pk=Math.max(sp.pk,db);
 /* a noisy room: the quietest tenth of the last seconds is the noise, and only what stands out of it is the voice. Otherwise the end of a sentence is never noticed */
 if(!fre&&sp.n>=40&&sp.n%10===0){const a=sp.lo.slice(-250).sort((x,y)=>x-y);sp.fl=a[Math.floor(a.length/10)]}
 const loud=db>Math.max(nf+6,sp.pk-(fre?28:24),sp.fl==null?-99:sp.fl+6);
 /* nothing ever stood out: that was the room, not a voice */
 const hum=sp.fl!=null&&sp.pk-sp.fl<9;if(sp.fl!=null&&sp.q>=30)nf=Math.max(nf,Math.min(sp.fl,-25));if(loud){sp.q=0;sp.v++}else sp.q++;
 if(sen){const q=FL;pour(q,f);if(sp.q>=(sen.lg?120:62)||sp.n>=(sen.lg?3000:1200)){frame.h=[];if(sp.v<10||hum){reset();post({t:'sp',x:0});return}sp=null;busy=true;q.end=1;post({t:'busy'})}if(q.end||sp.n%8===0)pump(q);return}
 if(fre){/* a pause: {x: 1}; he goes on: {x: 0} */if(sp.q===50&&sp.v>=25){sp.z=1;post({t:'sus',x:1})}else if(sp.z&&loud){sp.z=0;post({t:'sus',x:0})}if(sp.q<fre&&sp.n<2800&&!(fin&&sp.v>=10))return;const s=sp;fin=0;frame.h=[];if(s.v<14){buf=buf.slice(-20);blen=buf.length;sp=null;return}
  return write(buf)}
 if(sp.q>=(WL[cur]&&/ /.test(WL[cur])?42:32)||sp.n>=420){const s=sp;frame.h=[];if(s.n>=420){const a=s.lo.sort((x,y)=>x-y);nf=Math.max(nf,a[a.length>>2])}
  if(s.v<10||hum){buf=buf.slice(-20);blen=buf.length;sp=null;post({t:'sp',x:0});return}
  const L=f.length,x=new Float32Array(buf.length*L);buf.forEach((b,k)=>x.set(b,k*L));busy=true;const w=cur;reset();post({t:'busy'});
  alone(()=>judge(prep(x,SR),w)).then(r=>{busy=false;if(!on||cur!==w)return;if(r.none){post({t:'none'});return replay()}late=[];on=false;post({t:'res',i:w,...r})}).catch(e=>{busy=false;post({t:'none',m:String(e)})})}}
/* free talk: this piece is written down */
function write(b){const L=b[0].length,x=new Float32Array(b.length*L);b.forEach((v,k)=>x.set(v,k*L));busy=true;all=[];const w=cur;reset();post({t:'busy'});
 alone(async()=>beam(await encode(prep(x,SR)))).then(r=>{busy=false;if(!on||cur!==w)return;if(!r.x){post({t:'none'});return replay()}on=false;lateI=w;lateT=Date.now();post({t:'res',i:w,h:r.x,ok:true})}).catch(e=>{busy=false;post({t:'none',m:String(e)})})}
/* "that was all", and nothing was loud enough to count as speech: if there was a soft voice at all, it is written down now */
function soft(){const d=all.map(f=>{let e=0,m=0;for(const v of f)m+=v;m/=f.length;for(const v of f)e+=(v-m)*(v-m);return 10*Math.log10(e/f.length+1e-10)}),s=d.slice().sort((a,b)=>a-b),lo=s[s.length>>3],v=d.filter(x=>x>Math.max(lo+5,-66)).length;if(v>=18)write(all.slice())}
/* a microphone that works is never perfectly still: only zeros = no sound comes at all */
/* Kendini dinle: the last 40 seconds since 'rec' */
let kp=null,kn=0;const keep=x=>{if(!kp)return;kp.push(x.slice());kn+=x.length;while(kn>SR*40&&kp.length>1)kn-=kp.shift().length};
function pcm(x){keep(x);let q=0;for(let k=0;k<x.length&&!q;k++)if(x[k]>1e-7||x[k]<-1e-7)q=1;dead=q?0:dead+x.length/SR*1000;const n=Math.round(SR/100);let a=x;if(rest.length){a=new Float32Array(rest.length+x.length);a.set(rest);a.set(x,rest.length)}let p=0;for(;p+n<=a.length;p+=n)frame(a.slice(p,p+n));rest=a.slice(p)}
self.onmessage=e=>{const m=e.data;
 if(m.t==='init'){if(m.w)WL=m.w;init().catch(()=>{})}
 else if(m.t==='port'){SR=m.sr;nf=-55;m.port.onmessage=v=>pcm(v.data)}
 else if(m.t==='pcm')pcm(m.x);
 else if(m.t==='rec'){kp=m.on?[]:null;kn=0}
 else if(m.t==='recend'){const l=kp||[],o=new Float32Array(kn);let p=0;for(const c of l){o.set(c,p);p+=c.length}kp=null;kn=0;post({t:'own',k:m.k,x:o,sr:SR})}
 else if(m.t==='recnow'){const l=kp||[],o=new Float32Array(kn);let p=0;for(const c of l){o.set(c,p);p+=c.length}post({t:'own',k:m.k,x:o,sr:SR})}
 else if(m.t==='rate'){SR=m.sr;nf=-55}
 else if(m.t==='go'){cur=m.i;sen=m.x?{x:m.x,lit:m.lit,lg:m.lg}:null;fre=m.fr||0;fin=0;const again=(sen||fre)&&lateI===m.i&&Date.now()-lateT<2500&&late.length;on=true;busy=false;all=[];reset(again?0:m.skip||0);lateI=-1;if(again)replay();else late=[]}
 else if(m.t==='ping')post({t:'pong',n:m.n});
 else if(m.t==='fin'){fin=1;if(on&&fre&&!busy&&(!sp||sp.v<14))soft()}
 else if(m.t==='stop'){on=false;cur=-1;late=[];all=[];lateI=-1;reset()}
 else if(m.t==='ev')init().then(()=>alone(async()=>post({t:'ev',k:m.k,w:await fit(m.x,m.s),b:m.b?(await beam(await encode(prep(m.x,16000)))).x:'',...voice(m.x)}))).catch(e=>post({t:'ev',k:m.k,err:String(e)}));
 else if(m.t==='mute'){mute=m.on;late=[];lateI=-1;reset(m.on?0:180)}
 else if(m.t==='test')init().then(async()=>{const t=performance.now(),r=m.s?await(async()=>{const q=flow(m.s,m.lit);pour(q,m.x);q.end=1;chew(q,m.sr);while(q.p+45<=q.nf)await eat(q);return{w:[...q.ok],n:close(q.h),g:said(q.h).map(([k,g])=>[k,g,q.h.ws[k][1]-q.h.ws[k][0]])}})():await judge(prep(m.x,m.sr),m.i);post({t:'test',k:m.k,ms:performance.now()-t,...r})}).catch(e=>post({t:'test',k:m.k,err:String(e)}))};
