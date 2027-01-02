"""From project root, run python tests/coach.py with Playwright and Chromium installed."""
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
  assert run("""(async()=>{
    const x=new Float32Array(48000);x[16000]=.000001;x[31999]=.02;
    const a=tnUploadSamples({sr:16000,x});
    if(a.x.length!==22400||a.x[3200]!==x[16000]||a.x[19199]!==x[31999]||x.length!==48000)return false;
    const row=[0,'How was your trip?'],o={l:[[1,'Good.','Önceki'],row,[1,'Good.','']]};
    tnRest(o,{en:'Good.',tr:'Yeni',replyAt:2,lm:row});
    if(o.l[0][2]!=='Önceki'||o.l[2][2]!=='Yeni')return false;
    const old=DICT,prev=ARA;let finish;
    try{
      DICT={recNow:()=>new Promise(ok=>finish=ok)};
      ARA=Object.assign(o,{st:'me',rc:2,ai:2,rg:1});
      tnPause(true);tnPause(false);
      finish({sr:16000,x});await Promise.resolve();
      return !o.pendingSample&&!o.sp
    }finally{DICT=old;ARA=prev}
  })()""")
  assert run("""(()=>{
    const make=(n,lv)=>({lv,t0:n,l:[]});
    for(let k=0;k<300;k++){
     const base=k%6,d=k%2?-1:1, next=L6[base+d];
     TANC={lv:L6[base],al:arLv()};
     for(let n=1;n<=3;n++){
      const o=make(n,tanLv());o.l.push([0,'Yes']);tanAl(o,next);
      for(let j=0;j<5;j++){
       const topic=['music','food','sports','films','travel','books','school','art','science','fashion'][(k+j)%10];
       const place=['at school','in London','at home','at work','with friends'][Math.floor(k/10)%5];
       const start=['I really enjoy talking about','Could you tell me more about','I have recently learned about','It would be helpful to explore','My friend and I discussed','I want to ask about'][Math.floor(k/50)];
       const m=[0,start+' '+topic+' '+place];
       o.l.push(m);tanAl(o,next,m);tanAl(o,next,m);
       if(j<4&&o.lv!==L6[base])return false
      }
      if(o.sl.length!==5||o.lv!==next)return false;
      tanFinish(o);tanFinish(o);
      if(tanLv()!==(n===3?next:L6[base]))return false
     }
    }
    return true
  })()""")
  assert run("""(()=>{const sr=16000, d=Float32Array.from({length:sr},(_,i)=>Math.sin(440*2*Math.PI*i/sr));
    return [.85,.93,1,1.08,1.15].every(r=>{
      const y=spStretch(d,r,sr),hz=y.slice(800,-800).reduce((n,x,i,a)=>n+(x>0&&a[i-1]<=0),0)*sr/(y.length-1600);
      return Math.abs(y.length/sr-1/r)<.02&&Math.abs(hz-440)<6
    })})()""")
  run("blSheet();true")
  p.wait_for_timeout(400)
  p.screenshot(path=f'/tmp/coach{w}.png')
  p.select_option('#coachLevel' ,'B1')
  assert run("tanLv()==='B1'")
  assert run("!blOn('r')&&!blOn('u')")
  p.select_option('[data-coach="speed"]','4')
  assert run("coachRate()===1.15")
  run("blTog('r');blAdd({t0:1},'I like chess');blSheet();true")
  p.locator('[data-act=bledit]').first.click()
  p.fill('#blval','tennis')
  p.click('#blsave')
  assert run("blL().some(x=>x.v==='tennis')")
  p.locator('[data-act=bldel]').first.click()
  assert run("!blL().length")
  assert not errors,errors
  print(w,theme,'OK',flush=True)
  p.close()
