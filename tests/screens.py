"""From project root, run python tests/screens.py with Playwright and Chromium installed."""
import os, json, shutil, threading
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
 for w,theme in [(w,t) for w in (320,390,430) for t in ("day","night") if t in os.getenv("THEMES","day night")]:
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
  ax=os.getenv('AXE_PATH')
  if ax:p.add_script_tag(path=ax)
  run("Promise.all([needData(),loadDN(),loadSN(),loadGM(),loadBooks()]).then(()=>true)")
  paths=run("[...NVB,...MDT.yol,...MDT.ozel,'profil','dolap','rozetler','ayarlar',...Object.keys(STF).map(k=>'ayarlar/'+k),'pro','indir','seri','sinavlar','ozel/y0']")
  paths=list(dict.fromkeys(paths+['ozel/y47','ozel/y24']))
  for route in ['offer']+paths+['coach']:
   if route=='offer' and not p.locator('#sheet').is_visible():continue
   if route!='offer':run('closeSheet();true')
   if route=='coach':
    run('blSheet();true')
   elif route!='offer':
    run("S.set.pro="+str(int(route not in ['home','pro']))+";go("+json.dumps(route)+");true")
   p.wait_for_timeout(380)
   if route not in ('offer','coach'):run('closeSheet();true')
   bad=p.evaluate("""()=>[document.documentElement.scrollWidth>innerWidth+1,!document.querySelector(document.querySelector('#sheet').hidden?'#view':'#shBody').innerText.trim()]""")
   assert not any(bad),(route,bad)
   assert not errors,(route,errors)
   if ax:
    violations=p.evaluate("""async()=> (await axe.run(document.querySelector(document.querySelector('#sheet').hidden?'#view':'#shBody'),{runOnly:['button-name','link-name','label','aria-valid-attr-value','aria-required-attr','aria-allowed-attr','image-alt','scrollable-region-focusable','color-contrast']})).violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,3).map(n=>n.target.join(' '))])""")
    assert not violations,(w,route,violations)
  print(w,theme,len(paths)+1,'checked',flush=True)
  p.close()
