"""From project root, run python tests/guide.py with Playwright and Chromium installed."""
import os, shutil, threading
from pathlib import Path
out=Path(os.environ.get("TILO_SHOTS","/tmp/tilotalk-guide"))
out.mkdir(parents=True,exist_ok=True)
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
 for w,theme in [(390,'day'),(320,'day'),(430,'night')]:
  p=b.new_page(viewport={'width':w,'height':{390:844,320:568,430:932}[w]},service_workers='block',reduced_motion='reduce',permissions=[])
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  src=html.replace('const hot=window.claude','window.check=code=>eval(code);const hot=window.claude')
  p.route('**/*',lambda r:r.fulfill(body=src,content_type='text/html') if r.request.url==url else r.continue_() if r.request.url.startswith(url) else r.abort())
  p.set_default_timeout(6000)
  p.goto(url,wait_until='domcontentloaded',timeout=30000)
  def run(s):return p.evaluate('s=>window.check(s)',s)
  def shot(k):
   p.wait_for_timeout(360)
   p.screenshot(path=out/f'{w}-{k}.png')
  def click(q):p.locator(q).first.click()
  try:
   j=-1
   p.wait_for_selector('#obn')
   run("S.set.theme='"+theme+"';applySet();true")
   p.fill('#obn','Deniz');p.fill('#oby','24')
   click('[data-act=obav]');click('#obgo');click('[data-act=obam][data-v=seyahat]');click('#obam')
   click('[data-act=obsec][data-v=zero]')
   for k in 'gks':click(f'.izc[data-k={k}]')
   click('[data-v=izin]')
   p.wait_for_selector('#pm9, [data-v=misafir]')
   if p.locator('#pm9').count():click('[data-act=pmok]')
   click('[data-v=misafir]')
   p.wait_for_selector('.guidetabs')
   p.set_viewport_size({'width':w,'height':{390:840,320:565,430:930}[w]})
   p.set_viewport_size({'width':w,'height':{390:844,320:568,430:932}[w]})
   for j in range(3):
    click(f'.guidetabs [data-page="{j}"]')
    shot(j)
    assert run("document.querySelectorAll('.guideitem').length===6&&document.querySelector('.guidebody').scrollWidth<=innerWidth&&document.querySelector('[data-do=start]').getBoundingClientRect().bottom<=innerHeight")
   if w==320:click('.guidetabs [data-page="0"]')
   if w==430:click('[aria-label="Önceki bölüm"]')
   click('[data-do=start]')
   p.wait_for_selector('#topc')
   shot('ders')
   assert run("G.ids.length===5&&G.ids.every(i=>spEnt('backup',W[i][0]))")
   for j in range(5):
    click('#topc .showmeaning')
    assert run("G.rev")
    if not j:shot('anlam')
    click('[data-act=swr]');p.wait_for_timeout(390)
   p.wait_for_selector('.qz')
   shot('soru')
   total=run('G.qs.length')
   for j in range(total):
    p.wait_for_function(f"window.check('G.qi==={j}&&!G.q.done')")
    p.wait_for_timeout(380)
    kind=run('G.q.kind')
    if kind=='pair':
     for l,r in enumerate(run('G.q.L.map(i=>G.q.R.indexOf(i))')):
      click(f'.tile[data-s=L][data-k="{l}"]');click(f'.tile[data-s=R][data-k="{r}"]')
    elif kind=='yaz':
     p.fill('#spell',run("sentForm(G.q.i)"))
     click('[data-act=spell]')
    else:
     key=run("G.q.opts.indexOf(G.q.i)")
     click(f'.opt[data-j="{key}"]')
   p.wait_for_timeout(650)
   if p.locator('.fbx .btn').count():click('.fbx .btn')
   p.wait_for_selector('#qsg')
   p.wait_for_timeout(1200)
   shot('sonuc')
   assert run('S.st.les===1&&FL.r.ok===21')
   click('#qsg [data-k=nx]')
   p.wait_for_timeout(800)
   click('#qsg [data-v=home]')
   p.wait_for_timeout(900)
   print(w,theme,total,run('[CUR,S.st.les,S.ui.nu]'),flush=True)
   shot('sonra')
   p.wait_for_selector('#tur .tub')
   click('#tur .btn');p.wait_for_timeout(180);click('#tur .btn')
   assert run("!TUR&&S.ui.nu.s===3&&S.st.les===1")
   run("go('ayarlar');true")
   click('[data-act=guide]')
   click('.guidetabs [data-page="2"]')
   click('[data-do=start]')
   assert run("CUR==='ayarlar'&&!TUR&&S.st.les===1")
   click('[data-act=guide]')
   p.keyboard.press('Escape')
   assert run("!TUR&&CUR==='ayarlar'")
   assert not errors,errors
  except Exception:
   print(j,run("[G?.qi,G?.q?.kind,G?.q?.done]"),errors,p.locator('body').inner_text()[-360:],flush=True);shot('error');raise
  p.close()
