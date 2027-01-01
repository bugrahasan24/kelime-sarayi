// node s.js out w h theme "0,u1,k1" [q]  -> gerçek ekran üstünde taslak
const {chromium}=require('playwright'),fs=require('fs');const T=__dirname+'/';const url='http://127.0.0.1:8123/';
const html=fs.readFileSync('index.html','utf8').replace('const hot=window.claude','window.check=code=>eval(code);const hot=window.claude');
(async()=>{const b=await chromium.launch();await Promise.all(process.argv.slice(2).map(async a=>{const[out,w,h,th,ks,q,pro]=a.split('/');
const p=await b.newPage({viewport:{width:+w,height:+h},deviceScaleFactor:2,serviceWorkers:'block'});
await p.route('**/*',r=>{const u=r.request().url();return u===url?r.fulfill({body:html,contentType:'text/html'}):u.startsWith(url)?r.continue():r.abort()});
if(pro){const fx=(re,f)=>p.route(re,r=>r.fulfill({body:fs.readFileSync(T+'pro/'+f),contentType:'image/png'}));await fx(/img\/ort-1\d\.webp/,'s'+pro+'b.png');await fx(/img\/tl-.*webp/,'s'+pro+'t.png')}p.on('pageerror',e=>console.log(out,'ERR',e.message));await p.goto(url);await p.waitForFunction("window.check && window.check('!!S && W.length>0')");
const run=s=>p.evaluate(s=>window.check(s),s);
await run("celebrate=()=>{};hiAll=typeof hiAll!='undefined'?hiAll:0;S.izn={v:IZV};S.onb=1;S.best=5;for(let i=0;i<5;i++)S.days[DAY()-i]=3;S.lx=640;S.set.theme='"+th+"';localStorage.setItem(PMK,'1');applySet();loadDN().then(()=>true)");
const V=ks.split(',');
await run("{const L=dqList().map(x=>x.id);dqVal=q=>[q.goal,Math.round(q.goal*.6),0][L.indexOf(q.id)]??0};true");
await p.addStyleTag({content:V.map(k=>k=='-'?'':fs.readFileSync(T+'d/'+k+'.css','utf8')).join('\n').replace('BGC',th==='night'?'%2321202a':'%23ffffff')+'#hi9,.hib9,.tsay{display:none!important}'});
await run("go('home');true");await p.waitForTimeout(700);await run("pmOff();closeSheet();true");
const gk=V.find(k=>/^g\d/.test(k));
if(gk)await p.evaluate(gk=>{document.querySelectorAll('.qpr9').forEach((r,n)=>{const p=parseInt(r.style.getPropertyValue('--p')),b=r.querySelector('b'),t=b.textContent,g=+(t.match(/\d+/)||[1])[0],say=`${Math.round(g*p/100)}/${g}`;r.insertAdjacentHTML('beforeend',`<img class="sk" src="img/sk/${p>=100?'a1':'y1'}.webp">`);
 if(gk==='g1')b.insertAdjacentHTML('beforeend',`<em>${say}</em>`);else{const d=document.createElement('span');d.className='gv';b.replaceWith(d);d.append(b);b.insertAdjacentHTML('beforeend',`<em>${say}</em>`);const N=Math.min(10,Math.max(5,g));d.insertAdjacentHTML('beforeend',`<span class="br">${gk==='g3'?Array.from({length:N},(_,i)=>`<s class="${i<Math.round(N*p/100)?'v':''}"></s>`).join(''):'<u></u>'}</span>`)}})},gk);
if(V.includes('k3'))await p.evaluate(()=>document.querySelectorAll('.pgs>.hero9').forEach(e=>e.insertAdjacentHTML('afterbegin','<div class="alt"></div>')));
await run("hbPut();true");if(q)await run("qPan(1);true");await p.waitForTimeout(700);await p.screenshot({path:T+'d/'+out+'.png'});await p.close()}));await b.close()})()
