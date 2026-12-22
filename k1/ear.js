/* TiloTalk in-app listener. Runs in a worker: microphone sound comes in, "was it this word?" goes out. Nothing is recorded or sent anywhere.
   Speech model: k2-fsa/icefall zipformer (GigaSpeech 3.3M), Apache-2.0. Runtime: ONNX Runtime Web, MIT. */
'use strict';
importScripts('ort.js');
let enc,dec,joi,TK,ST,WD,WT,ready=null;
const post=(m,t)=>self.postMessage(m,t||[]);
async function load(){
 const get=async(u,pr)=>{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);const tot=+r.headers.get('content-length')||6900000;if(!pr)return r;
  const rd=r.body.getReader(),a=[];let n=0,l=-1;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);n+=value.length;const p=Math.min(99,Math.round(n/tot*100));if(p!==l){l=p;post({t:'load',p})}}return new Blob(a)};
 const[tj,z]=await Promise.all([get('tok.json').then(r=>r.json()),get('ear.bin',1)]);
 const raw=await new Response(z.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),len=new Uint32Array(raw.slice(0,16)),P=[];let o=16;for(const n of len){P.push(new Uint8Array(raw,o,n));o+=n}
 TK=tj.t;ST=tj.s;WT=tj.w.map(s=>s.split(' ').map(Number));WD=WT.map(t=>t.map(k=>TK[k]).join('').replace(/\u2581/g,' ').trim().toLowerCase());
 const url=URL.createObjectURL(new Blob([P[0]],{type:'application/wasm'}));ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;ort.env.wasm.wasmPaths={'ort-wasm-simd.wasm':url};ort.env.logLevel='error';
 const op={executionProviders:['wasm'],graphOptimizationLevel:'all'};
 enc=await ort.InferenceSession.create(P[1].slice(),op);dec=await ort.InferenceSession.create(P[2].slice(),op);joi=await ort.InferenceSession.create(P[3].slice(),op);URL.revokeObjectURL(url);
 await encode(new Float32Array(8000))}
const init=()=>ready||(ready=load().then(()=>post({t:'ready'})).catch(e=>{ready=null;post({t:'fail',m:String(e&&e.message||e)});throw e}));

/* ---------- features: kaldi-style 80-bin log mel, 25 ms window, 10 ms step ---------- */
const N=512,WIN=new Float32Array(400).map((_,i)=>Math.pow(.5-.5*Math.cos(2*Math.PI*i/399),.85));
const MEL=(()=>{const m=f=>1127*Math.log(1+f/700),lo=m(20),hi=m(7600),d=(hi-lo)/81,B=[];for(let b=0;b<80;b++){const l=lo+b*d,c=l+d,r=c+d,w=[];let s=-1;for(let k=0;k<256;k++){const x=m(k*16000/N);if(x>l&&x<r){if(s<0)s=k;w.push(x<=c?(x-l)/(c-l):(r-x)/(r-c))}}B.push([s,Float32Array.from(w)])}return B})();
const COS=new Float64Array(N/2).map((_,i)=>Math.cos(2*Math.PI*i/N)),SIN=new Float64Array(N/2).map((_,i)=>-Math.sin(2*Math.PI*i/N));
const REV=new Uint16Array(N).map((_,i)=>{let r=0;for(let b=0;b<9;b++)r|=((i>>b)&1)<<(8-b);return r});
function fft(re,im){for(let i=0;i<N;i++){const j=REV[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
 for(let s=2;s<=N;s<<=1){const h=s>>1,q=N/s;for(let i=0;i<N;i+=s)for(let k=0;k<h;k++){const c=COS[k*q],d=SIN[k*q],a=i+k,b=a+h,x=re[b]*c-im[b]*d,y=re[b]*d+im[b]*c;re[b]=re[a]-x;im[b]=im[a]-y;re[a]+=x;im[a]+=y}}}
function fbank(x){const n=Math.floor((x.length+80)/160),F=new Float32Array(n*80),re=new Float64Array(N),im=new Float64Array(N),L=x.length;
 for(let f=0;f<n;f++){const s=f*160+80-200;let mean=0;re.fill(0);im.fill(0);
  for(let i=0;i<400;i++){let p=s+i;while(p<0||p>=L)p=p<0?-p-1:2*L-1-p;re[i]=x[p];mean+=x[p]}mean/=400;for(let i=0;i<400;i++)re[i]-=mean;
  for(let i=399;i>0;i--)re[i]-=.97*re[i-1];re[0]-=.97*re[0];for(let i=0;i<400;i++)re[i]*=WIN[i];fft(re,im);
  for(let b=0;b<80;b++){const[k0,w]=MEL[b];let e=0;for(let k=0;k<w.length;k++){const j=k0+k;e+=w[k]*(re[j]*re[j]+im[j]*im[j])}F[f*80+b]=Math.log(Math.max(e,1.1920929e-7))}}return{F,n}}

/* ---------- model ---------- */
const TN=(t,d,s)=>new ort.Tensor(t,d,s);
async function encode(x){const{F,n}=fbank(x);let st={};for(const[k,s,t]of ST){const z=s.reduce((a,b)=>a*b,1);st[k]=t==='i'?TN('int64',new BigInt64Array(z),s):TN('float32',new Float32Array(z),s)}
 const out=[];for(let p=0;p+45<=n;p+=32){const r=await enc.run({x:TN('float32',F.slice(p*80,(p+45)*80),[1,45,80]),...st});out.push(r.encoder_out.data.slice());st={};for(const[k]of ST)st[k]=r['new_'+k]}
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
 const JC=new Map(),l=await score(X,WT[i],JC)-b.s;if(l>=-(6+.6*n))return{ok:true,l,x:b.x,h:w};
 let bi=-1,bs=-1e9;for(const k of new Set([...near(b.x.replace(/ /g,''),6),...near(w,5)])){if(WD[k]===w)continue;const s=await score(X,WT[k],JC)-b.s;if(s>bs){bs=s;bi=k}}
 if(l>=-(13+.6*n)&&l>=bs)return{ok:true,l,x:b.x,h:w};
 return{ok:false,l,x:b.x,h:bs>-7&&bi>=0?WD[bi]:''}}

/* ---------- microphone side: finds where speech starts and ends ---------- */
let SR=48000,cur=-1,on=false,mute=false,busy=false,skip=0,buf=[],blen=0,sp=null,nf=-55,rest=new Float32Array(0),lvT=0,lvM=0;
function reset(ms){buf=[];blen=0;sp=null;skip=ms||0;rest=new Float32Array(0)}
/* any rate → 16 kHz with a windowed-sinc low-pass */
function to16(x,sr){if(sr===16000)return x;const r=sr/16000,n=Math.floor(x.length/r),o=new Float32Array(n),fc=Math.min(1,1/r)*.95,H=Math.ceil(12*Math.max(1,r));
 for(let i=0;i<n;i++){const c=i*r,a=Math.max(0,Math.ceil(c-H)),z=Math.min(x.length-1,Math.floor(c+H));let s=0,g=0;for(let k=a;k<=z;k++){const d=k-c,w=.5+.5*Math.cos(Math.PI*d/H),h=(d===0?1:Math.sin(Math.PI*fc*d)/(Math.PI*fc*d))*w;s+=x[k]*h;g+=h}o[i]=g?s/g:0}return o}
function prep(x,sr){x=to16(x,sr);let p=0,m=0;for(const v of x)m+=v;m/=x.length||1;for(const v of x)p=Math.max(p,Math.abs(v-m));const g=Math.min(30,.5/Math.max(1e-4,p)),o=new Float32Array(x.length+1600+8000);for(let i=0;i<x.length;i++)o[1600+i]=(x[i]-m)*g;return o}
function frame(f){let e=0,m=0;for(const v of f)m+=v;m/=f.length;for(const v of f)e+=(v-m)*(v-m);const db=10*Math.log10(e/f.length+1e-10);
 lvM=Math.max(lvM,db);if(++lvT>=8){post({t:'lv',v:on&&!mute&&!busy?Math.max(0,Math.min(1,(lvM-nf-4)/32)):0});lvT=0;lvM=-99}
 if(!on||mute||busy)return;if(skip>0){skip-=10;return}
 buf.push(f);blen++;
 if(!sp){nf=db<nf?nf*.8+db*.2:Math.min(nf+.06,nf*.97+db*.03);if(blen>45){buf.shift();blen--}
  const h=(frame.h=(frame.h||[]).slice(-7));h.push(db>Math.max(nf+9,-52));if(h.length>=8&&h.filter(Boolean).length>=6)sp={n:8,q:0,pk:db,v:6,lo:[db]};return}
 sp.n++;sp.lo.push(db);sp.pk=Math.max(sp.pk,db);const loud=db>Math.max(nf+6,sp.pk-28);if(loud){sp.q=0;sp.v++}else sp.q++;
 if(sp.q>=42||sp.n>=420){const s=sp;frame.h=[];if(s.n>=420){const a=s.lo.sort((x,y)=>x-y);nf=Math.max(nf,a[a.length>>2])}
  if(s.v<10){buf=buf.slice(-20);blen=buf.length;sp=null;return}
  const L=f.length,x=new Float32Array(buf.length*L);buf.forEach((b,k)=>x.set(b,k*L));busy=true;const w=cur;reset();post({t:'busy'});
  judge(prep(x,SR),w).then(r=>{busy=false;if(!on||cur!==w)return;if(r.none)return post({t:'none'});on=false;post({t:'res',i:w,...r})}).catch(e=>{busy=false;post({t:'none',m:String(e)})})}}
function pcm(x){const n=Math.round(SR/100);let a=x;if(rest.length){a=new Float32Array(rest.length+x.length);a.set(rest);a.set(x,rest.length)}let p=0;for(;p+n<=a.length;p+=n)frame(a.slice(p,p+n));rest=a.slice(p)}
self.onmessage=e=>{const m=e.data;
 if(m.t==='init')init().catch(()=>{});
 else if(m.t==='port'){SR=m.sr;nf=-55;m.port.onmessage=v=>pcm(v.data)}
 else if(m.t==='pcm')pcm(m.x);
 else if(m.t==='rate'){SR=m.sr;nf=-55}
 else if(m.t==='go'){cur=m.i;on=true;reset(m.skip||0)}
 else if(m.t==='stop'){on=false;cur=-1;reset()}
 else if(m.t==='mute'){mute=m.on;reset(m.on?0:180)}
 else if(m.t==='test')init().then(async()=>{const t=performance.now(),r=await judge(prep(m.x,m.sr),m.i);post({t:'test',k:m.k,ms:performance.now()-t,...r})}).catch(e=>post({t:'test',k:m.k,err:String(e)}))};
