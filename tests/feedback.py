"""From project root, run python tests/feedback.py with Playwright and Chromium installed."""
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
 for w,theme in [(320,'day'),(430,'night')]:
  p=b.new_page(viewport={'width':w,'height':800},service_workers='block')
  src=html.replace('const hot=window.claude','window.check=code=>eval(code);const hot=window.claude')
  p.route('**/*',lambda r:r.fulfill(body=src,content_type='text/html') if r.request.url==url else r.continue_() if r.request.url.startswith(url) else r.abort())
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(7000);p.goto(url,timeout=30000,wait_until='domcontentloaded')
  p.wait_for_function("window.check && window.check('!!S && W.length>0')")
  def run(s):return p.evaluate('s=>window.check(s)',s)
  run("S.izn={v:IZV};S.onb=1;S.set.theme='"+theme+"';applySet();true")
  answers=[l.split('|') for l in Path('tests/roles.txt').read_text().splitlines()]
  p.evaluate('x=>window.answers=x',answers)
  failures=run("""(()=>{
   const fail=[],newCall=ms=>({ms,mi:0,md:[],mt:0,n:0,l:[],xp:0,ws:0,sd:new Set(),st:'me'});
   let count=0;
   ARM.forEach((m,i)=>{
    const ms=msMk(m),o=newCall(ms);
    ms.s.forEach((s,k)=>{
     count++;
     const bad=newCall(ms);bad.mi=k;
     for(const wrong of ['Purple bananas dance quickly','Bananas danced around the moon']){
      bad.n++;msSay(bad,wrong);
      if(bad.mi!==k||bad.md[k])fail.push([ms.id,k,wrong])
     }
     const a=answers[i][k];
     o.mi=k;o.n++;msSay(o,a);if(!o.md[k])fail.push([ms.id,k,a])
    });
   });
   if(count!==100)fail.push(count);
   return fail
  })()""")
  assert not failures,failures
  assert run("""(()=>{
   const o={ms:msBy('is1'),mi:0,mt:0,md:[],l:[],ws:0,xp:0,sd:new Set(),n:0,st:'me',ai:2,rdy:{}};
   ARA=o;
   arSay('I like pizza',true);
   if(o.mi||o.xp||o.rdy)return false;
   arSay('My name is Ahmet',true);
   if(o.mi||o.xp||!o.q[0].includes('job'))return false;
   o.ai=0;arSay('I doctor',true);ARA=null;
   return o.mi===1&&o.md[0]&&o.xp>0&&o.l.at(-1)[3]==='I am a doctor.'&&arCor('Yesterday I go to school.').includes('went')
  })()""")
  assert run('OYZ.length')==48
  mismatch=run("""OYZ.flatMap((x,k)=>{
   const good=oyChk(k,x[3]),bad=oyChk(k,'Yesterday my purple bananas danced quickly around the blue moon. '.repeat(3));
   return good.complete&&!bad.complete?[]:[[k,good.goals.filter(g=>!g.done),good.n,good.min,bad.complete]]
  })""")
  assert not mismatch,mismatch
  run("S.prof.am='seyahat';S.set.pro=1;turOff();go('ozel/y2');true")
  def submit(t):
   p.locator('#oyt').fill(t)
   p.locator('[data-act=oychk]').click()
   return run('[!!oyDn()[2],OYV.r.goals.map(g=>g.done),S.lx]')
  old=run('S.lx')
  assert submit('Yesterday my purple bananas danced quickly around the blue moon.')==[False,[False]*3,old]
  assert submit('I would like some tea and a sandwich, please.')==[False,[True,True,False],old]
  answer='Could I have a lemonade and a muffin? How much does it cost?'
  for _ in range(2):
   assert submit(answer)==[True,[True]*3,old+6]
  assert run("document.documentElement.scrollWidth<=innerWidth")
  run("""S.sn.az=0;go('ara');arCall(msBy('is1'));clearTimeout(ART0);
   ARA.l=[[1,'What is your name?','Adın ne?']];ARA.st='me';ARA.mt=1;ARA.n=1;ARA.intro=1;refreshView();arPaint();true""")
  p.locator('.arc [data-act=arhp]').click();p.locator('[data-act=msskip]').click()
  assert run('ARA.mi===1&&!ARA.md[0]&&!ARA.intro&&!ARA.xp')
  assert not errors,errors
  print(w,theme,'OK')
  p.close()
