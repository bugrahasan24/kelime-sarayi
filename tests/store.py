"""From project root, run python tests/store.py with Playwright and Chromium installed."""
import json, shutil, threading
from pathlib import Path
html=Path("index.html").read_text()
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 for w,theme in [(320,"day"),(390,"night"),(430,"day")]:
  p=b.new_page(viewport={'width':w,'height':568 if w==320 else 844},service_workers='block')
  src=html.replace('const hot=window.claude','window.check=code=>eval(code);const hot=window.claude')
  p.route('**/*',lambda r:r.fulfill(body=src,content_type='text/html') if r.request.url==url else r.continue_() if r.request.url.startswith(url) else r.abort())
  src=src.replace('</head>','<style>.pm9{display:none!important}</style></head>',1) # the first-run permission page would cover the taps
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(7000);p.goto(url,timeout=30000,wait_until='domcontentloaded')
  p.wait_for_function("window.check && window.check('!!S && W.length>0')")
  def run(s):return p.evaluate('s=>window.check(s)',s)
  run("S.izn={v:IZV};S.onb=1;S.set.theme='"+theme+"';applySet();true")
  run("S.prof.am='seyahat';S.prof.name='Test';turOff();go('home');true")
  p.wait_for_function("!document.querySelector('#boot')")
  p.wait_for_timeout(550)
  p.screenshot(path=f'/tmp/home{w}.png')
  run("go('pro');true")
  p.wait_for_timeout(450)
  p.screenshot(path=f'/tmp/pro{w}.png')
  assert run("document.documentElement.scrollWidth<=innerWidth && document.querySelector('.pqgo').getBoundingClientRect().bottom<=document.querySelector('#dock').getBoundingClientRect().top")
  assert 'satın alma kapalıdır' in p.locator('#view').inner_text().lower()
  p.locator('#view .pqgo').click()
  assert 'Şu an ödeme alınamıyor' in p.locator('#sheet').inner_text()
  run("$('#sheet .prbtn').click();true")
  assert run("!isPro()&&!S.trl.t&&trFree()")
  assert run("$$('.pq3 button').map(x=>x.dataset.v).join()==='ay,alti,yil'&&prSel()==='ay'")
  run("S.trl={t:Date.now(),p:'ay',x:0,r:0};true")
  assert run("isPro()&&trOnly()&&!trFree()")
  assert run("S.trl.t-=TRMS+1000;trOver()&&!isPro()&&!trFree()")
  run("closeSheet();go('pro');true")
  run("""window.calls=[];window.store={al:async x=>{window.order=x;calls.push(x.id);return {r:'iptal'}},geriYukle:async()=>{throw Error()},durum:async()=>({pl:{},on:0}),oku:async x=>calls.push(x.text),sustur:async()=>{}};
  window.Capacitor={isNativePlatform:()=>true,getPlatform:()=>'ios',Plugins:{TiloPro:store}};
  stTake({pl:{},on:0});true""")
  assert '₺' not in p.locator('#view').inner_text()
  p.locator('#view .pqgo').click()
  assert run("calls.length===0")
  run("""stTake({cur:'TRY',pl:{ay:{n:199.99,tr:1,display:'₺199,99'},yil:{n:999.99,tr:0,display:'₺999,99'}},on:0});true""")
  assert run("trPl()==='ay'&&trFree()&&!trFor('yil')")
  assert run("prSel()==='ay'")
  p.locator('[data-act=prpl][data-v=yil]').click()
  assert 'ücretsiz dene' not in p.locator('#view .pqgo').inner_text()
  p.locator('[data-act=prpl][data-v=ay]').click()
  assert '7 gün' in p.locator('#view .pqgo').inner_text()
  p.locator('#view .pqgo').click()
  assert run("calls.join()==='ay'&&!isPro()")
  assert run("order.trial===true&&order.display==='₺199,99'")
  run("store.al=async()=>({r:'bekliyor'});stBuy('ay')")
  assert run("!isPro()&&!STW&&(TQ.join()+document.querySelector('#toasts').textContent).includes('onay bekliyor')")
  run("store.al=async()=>{throw Error()};stBuy('ay')")
  assert run("!isPro()&&!STW&&(TQ.join()+document.querySelector('#toasts').textContent).includes('doğrulanamadı')")
  run("""store.al=async()=>({r:'degisti',cur:'TRY',pl:{ay:{n:249.99,tr:0,display:'₺249,99'}},on:0});stBuy('ay')""")
  assert run("!isPro()&&!STW&&!trFree()&&prSub().includes('₺249,99')")
  run("store.al=async()=>({r:'ok',pl:STP.pl,on:1,id:'ay'});stBuy('ay')")
  assert run("isPro()&&!STW&&document.querySelector('#sheet').textContent.includes('Pro senin')")
  run("closeSheet();stTake({pl:STP.pl,on:0});true")
  assert run("!isPro()")
  run("stBack()")
  assert run("(TQ.join()+document.querySelector('#toasts').textContent).includes('Geri yükleme tamamlanamadı')")
  run("store.geriYukle=async()=>({pl:{},on:1,id:'ay'});stBack()")
  assert run('isPro()&&!STW')
  run("DEVOK=false;loadDL().then(()=>spIdx()).then(()=>true)")
  assert run("arSt({st:'me',mn:'no_mic'}).includes('bulunamadı')")
  run("nativeSpeak('Two tickets, please.',.9)")
  assert run("calls.at(-1)==='Two tickets, please.'&&!nativeReading")
  if w==390:
   run("S.prof.name='MiraTest';loadPH().then(()=>true)")
   assert run("SP.an.backup.size===280")
   assert run("!dlSource(343,dlLine(343)[1])")  # Native voice takes precedence.
   run("window.Capacitor=undefined;S.set.pro=1;DEVOK=false;true")
   coverage=run("""DL.flatMap((d,k)=>d.l.map((r,j)=>{
     const i=DLOFF[k]+j,src=dlSource(i,r[1]);
     return src?src[0]:r[1].toLowerCase().includes('miratest')?'name':'missing'
   }))""")
   assert coverage.count("name")==7 and coverage.count("backup")==275 and "missing" not in coverage,coverage.count("missing")
   assert run("""(async()=>{
    for(let k=0;k<DL.length;k++)for(let j=0;j<DL[k].l.length;j++){
     const src=dlSource(DLOFF[k]+j,DL[k].l[j][1]);
     if(!src)continue; // The seven personalized lines are checked above.
     const x=await spClip(...src);
     if(!x||src[0]==='backup'&&x.b.duration<x.off+x.dur-.024)return false;
     const sr=x.b.sampleRate,v=x.b.getChannelData(0).subarray(Math.round(x.off*sr),Math.round((x.off+x.dur)*sr));
     if(!v.length||!(v.reduce((s,q)=>s+q*q,0)/v.length>.0001))return false
    }
    return true
   })()""")
   print(len(coverage),"dialogue lines, all fixed clips decoded",flush=True)
  assert not errors,errors
  print(w,theme,'OK',flush=True)
  p.close()
