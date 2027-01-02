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
  assert run("""(()=>{
    const make=(n,lv)=>({lv,t0:n,l:[]});
    for(let k=0;k<300;k++){
     const base=k%6,d=k%2?-1:1, next=L6[base+d];
     TANC={lv:L6[base],al:arLv()};
     for(let n=1;n<=3;n++){
      const o=make(n,tanLv());o.l.push([0,'Yes']);tanAl(o,next);
      for(let j=0;j<5;j++){
       const m=[0,'I would like to discuss '+['music','food','sports','films','travel'][j]];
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
  run("blSheet();true")
  p.select_option('#coachLevel','B1')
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
