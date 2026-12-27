/* Tilo's own voice for sentences that nobody has recorded: made here, on the phone (Supertonic 3 with ONNX Runtime Web). k1/ses1.json says which files there are; 'indir' only fetches them, 'ac' opens the voice, 'soy' says a sentence (h: how much longer than usual it takes, 1.2 = slower) */
const post=(m,t)=>postMessage(m,t||[]);let ort0=0,R=null,X=null,ready=null,q=Promise.resolve();const PIT=Math.pow(2,2.5/12),SR=44100;
const nap=ms=>new Promise(r=>setTimeout(r,ms));
async function get(u){for(let k=0;;k++)try{const r=await fetch(u);if(!r.ok)throw new Error(u+' '+r.status);return new Uint8Array(await r.arrayBuffer())}catch(e){if(k>2)throw e;await nap(1500*(k+1))}}
async function idx(){return X||(X=JSON.parse(new TextDecoder().decode(await get('ses1.json'))))}
/* fetched part by part, so that a break costs one part only; the service worker keeps them */
async function indir(){const x=await idx(),l=[['ort31.js',5e4],['ort31w.js',3e4],['ort31.bin',4e6],...Object.values(x.m).flatMap(m=>m.p)],t=l.reduce((a,m)=>a+m[1],0);let n=0;for(const[f,s]of l){await get(f);n+=s;post({t:'yuk',p:Math.round(n/t*100)})}}
async function model(m){const o=new Uint8Array(m.n);let k=0;for(const[f]of m.p){const b=await get(f);o.set(b,k);k+=b.length}if(k!==m.n)throw new Error('boy');return o}
async function ac(){const x=await idx();if(!ort0){importScripts('ort31.js');ort0=1}
 const e=ort.env.wasm;e.numThreads=1;e.proxy=false;e.wasmPaths={mjs:new URL('ort31w.js',location.href).href};e.wasmBinary=await new Response(new Blob([await get('ort31.bin')]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();ort.env.logLevel='error';
 const st=new Float32Array((await model(x.m.st)).buffer),op={executionProviders:['wasm'],graphOptimizationLevel:'all',enableCpuMemArena:false},r={ttl:new ort.Tensor('float32',st.subarray(0,12800),[1,50,256]),dps:new ort.Tensor('float32',st.subarray(12800),[1,8,16])};
 for(const k of['dp','te','ve','vo'])r[k]=await ort.InferenceSession.create(await model(x.m[k]),op);
 R=r;e.wasmBinary=undefined;const t0=Date.now();await soy('Hi there!',5);return Date.now()-t0}
const norm=t=>t.normalize('NFKD').replace(/[’‘´`]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,'-').replace(/…/g,'...').replace(/&/g,' and ').replace(/@/g,' at ').replace(/ı/g,'i').replace(/\s+([,.!?;:'])/g,'$1').replace(/\s+/g,' ').trim();
async function soy(t,adim,h=1){t=norm(t);if(!/[.!?;:,'")]$/.test(t))t+='.';const ids=[...`<en>${t}</en>`].map(c=>X.c[c]??-1).filter(k=>k>=0),T=ids.length,F=(d,s)=>new ort.Tensor('float32',d,s);
 const text_ids=new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,T]),text_mask=F(new Float32Array(T).fill(1),[1,1,T]);
 const sec=(await R.dp.run({text_ids,style_dp:R.dps,text_mask})).duration.data[0]/(.97/PIT)*h,text_emb=(await R.te.run({text_ids,style_ttl:R.ttl,text_mask})).text_emb;
 const N=Math.ceil(sec*SR/3072),z=new Float32Array(144*N);for(let i=0;i<z.length;i+=2){const a=Math.sqrt(-2*Math.log(1-Math.random())),b=2*Math.PI*Math.random();z[i]=a*Math.cos(b);if(i+1<z.length)z[i+1]=a*Math.sin(b)}
 let x=F(z,[1,144,N]);const latent_mask=F(new Float32Array(N).fill(1),[1,1,N]);
 for(let i=0;i<adim;i++)x=(await R.ve.run({noisy_latent:x,text_emb,style_ttl:R.ttl,latent_mask,text_mask,current_step:F(Float32Array.of(i),[1]),total_step:F(Float32Array.of(adim),[1])})).denoised_latent;
 const w=(await R.vo.run({latent:x})).wav_tts.data;return cila(w.slice(0,Math.min(w.length,Math.round(sec*SR))))}
/* the sound of the recordings: the same filters, the same loudness. Played a little faster it is as high as they are, hence its rate */
function cila(y){const sr=Math.round(SR*PIT),bq=(b0,b1,b2,a0,a1,a2)=>{let p=0,q=0,u=0,v=0;b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;for(let i=0;i<y.length;i++){const x=y[i],o=b0*x+b1*p+b2*q-a1*u-a2*v;q=p;p=x;v=u;u=o;y[i]=o}},w=f=>2*Math.PI*f/sr,
  eq=(f,g,Q)=>{const A=Math.pow(10,g/40),c=Math.cos(w(f)),a=Math.sin(w(f))/(2*Q);bq(1+a*A,-2*c,1-a*A,1+a/A,-2*c,1-a/A)};
 {const c=Math.cos(w(70)),a=Math.sin(w(70))/1.4142;bq((1+c)/2,-(1+c),(1+c)/2,1+a,-2*c,1-a)}eq(170,1.2,.9);eq(420,-1.5,1.1);eq(3400,1.8,.9);
 {const A=Math.pow(10,3/40),c=Math.cos(w(8000)),a=Math.sin(w(8000))/1.4142,k=2*Math.sqrt(A)*a;bq(A*(A+1+(A-1)*c+k),-2*A*(A-1+(A+1)*c),A*(A+1+(A-1)*c-k),A+1-(A-1)*c+k,2*(A-1-(A+1)*c),A+1-(A-1)*c-k)}
 let mx=1e-6;for(const v of y)mx=Math.max(mx,Math.abs(v));let e=0;const at=1-Math.exp(-1/(sr*.014)),re=1-Math.exp(-1/(sr*.16)),th=.08;for(let i=0;i<y.length;i++){const v=y[i]/mx*.9,a=v*v;e+=(a-e)*(a>e?at:re);const l=Math.sqrt(e);y[i]=l>th?v*Math.pow(l/th,1/2.2-1):v}
 /* quiet edges off, then as loud as the recordings */
 const H=Math.round(sr*.01),n=Math.floor(y.length/H),r=[];for(let i=0;i<n;i++){let s=0;for(let k=i*H;k<i*H+H;k++)s+=y[k]*y[k];r.push(Math.sqrt(s/H))}const top=[...r].sort((a,b)=>b-a)[Math.floor(n*.1)]||.1,on=r.map(v=>v>top*.04);let a=Math.max(0,on.indexOf(true)-3),b=Math.min(n,on.lastIndexOf(true)+9);if(b<=a){a=0;b=n}
 const ac=r.filter(v=>v>top*.12),g=.243/Math.max(1e-4,Math.sqrt(ac.reduce((s,v)=>s+v*v,0)/Math.max(1,ac.length))),o=y.slice(a*H,b*H);
 /* the gain goes down a moment before a peak and comes back slowly: nothing is cut or rounded */
 const L=Math.round(sr*.004),c=.95,G=new Float32Array(o.length),kr=1-Math.exp(-1/(sr*.06));for(let i=0;i<o.length;i++){o[i]*=g;G[i]=1}for(let i=0;i<o.length;i++){const m=Math.abs(o[i]);if(m>c){const q=c/m;for(let k=Math.max(0,i-L);k<=i;k++)if(G[k]>q)G[k]=q}}
 let v=1,sm=0;const M=Math.max(1,L>>1);for(let i=0;i<G.length;i++){v=G[i]<v?G[i]:v+(G[i]-v)*kr;G[i]=v}for(let i=0;i<M;i++)sm+=G[Math.min(i,G.length-1)];for(let i=0;i<o.length;i++){o[i]=Math.max(-.985,Math.min(.985,o[i]*sm/M));sm+=G[Math.min(G.length-1,i+M)]-G[i]}
 const f=Math.min(o.length>>1,Math.round(sr*.005));for(let i=0;i<f;i++){o[i]*=i/f;o[o.length-1-i]*=i/f}return{x:o,sr}}
onmessage=e=>{const m=e.data;if(m.t==='indir')indir().then(()=>post({t:'indi'}),x=>post({t:'kotu',w:'indir',m:String(x&&x.message||x)}));
 else if(m.t==='ac')(ready||(ready=ac())).then(ms=>post({t:'hazir',ms}),x=>{ready=null;post({t:'kotu',w:'ac',m:String(x&&x.message||x)})});
 else if(m.t==='soy')q=q.then(async()=>{const t0=Date.now();try{const r=await soy(m.s,m.a||5,m.h||1);post({t:'ses',k:m.k,x:r.x,sr:r.sr,ms:Date.now()-t0},[r.x.buffer])}catch(x){post({t:'ses',k:m.k,m:String(x&&x.message||x)})}})};
