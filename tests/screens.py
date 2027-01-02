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
  import os
  ax=os.getenv('AXE_PATH')
  if ax:p.add_script_tag(path=ax)
  run("Promise.all([needData(),loadDN(),loadSN(),loadGM(),loadBooks()]).then(()=>true)")
  paths=run("[...NVB,...MDT.yol,...MDT.ozel,'profil','dolap','rozetler','ayarlar',...Object.keys(STF).map(k=>'ayarlar/'+k),'pro','indir','seri','sinavlar','ozel/y0']")
  for route in paths:
   run("S.set.pro="+str(int(route not in ['home','pro']))+";go("+json.dumps(route)+");true")
   p.wait_for_timeout(380)
   bad=p.evaluate("""()=>[document.documentElement.scrollWidth>innerWidth+1,!document.querySelector('#view').innerText.trim()]""")
   if any(bad):print(w,route,'layout',bad,flush=True)
   if errors:print(w,route,errors,flush=True);errors.clear()
   if ax:
    violations=p.evaluate("""async()=> (await axe.run(document.querySelector('#view'),{runOnly:['button-name','link-name','label','aria-valid-attr-value','aria-required-attr','aria-allowed-attr','image-alt','scrollable-region-focusable','color-contrast']})).violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,3).map(n=>n.target.join(' '))])""")
    if violations:print(w,route,json.dumps(violations),flush=True)
  print(w,len(paths),'checked',flush=True)
  p.close()
