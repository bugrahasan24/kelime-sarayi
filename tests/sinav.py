"""From project root, run python tests/sinav.py with Playwright and Chromium installed."""
import json, hashlib, shutil, threading
from collections import Counter
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

# A new level and its chest have a screen of their own before the result (FL, flEnd); the tests close it and look at the result.

html=Path('index.html').read_text()
for name in ['deneme.json','sinav.json']:
    tag=name+'?v='+hashlib.sha256(Path(name).read_bytes()).hexdigest()[:8]
    assert tag in html and tag in Path('sw.js').read_text()
bank=json.loads(Path('deneme.json').read_text())
short=json.loads(Path('sinav.json').read_text())
full=[q for k,l in bank['d'].items() if not k.startswith('lgs') for q in l]
assert len(full)==1570
for q in full+[q for q in short['q'] if q.get('e') in ('osym','ydt','fen','sag','sos')]:
    assert len(set(v.strip().casefold() for v in q['o']))==len(q['o'])==5 and q['y'].strip(),q
    if q.get('p'):
        p=(bank['p']|short['p'])[q['p']][1]
        if q['t']=='cloze':assert '['+str(q['g'])+']' in p
    if q['t']=='bozan':assert set(q['o'])=={'I','II','III','IV','V'}
tr=[q['o'] for q in full if q['t']=='ceviri']
print('translation longest',sum(len(o[0])>max(map(len,o[1:])) for o in tr),len(tr))
print('irrelevant',Counter(q['o'][0] for q in full if q['t']=='bozan'))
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
  p.goto(url)
  p.wait_for_function("window.check && window.check('!!S && W.length>0')")
  def run(s):return p.evaluate('s=>window.check(s)',s)
  run("S.izn={v:IZV};S.onb=1;S.set.theme='"+theme+"';applySet();loadDN().then(()=>true)")
  for k in ('ydt','yds','fen','sag','sos'):
   x=k if k in ['ydt','yds'] else 'yokdil'
   run(f"S.ui.hz='{x}';S.ui.snf='{k}';true")
   assert run("""Array.from({length:100},(_,i)=>exCycle(hzX(),i*12347)).every(forms=>{
    const all=forms.flat(),a=all.map(i=>SN.q[i]);
    return new Set(all).size===80&&forms.every(ids=>ids.length===20&&ids.every(i=>{
     const q=SN.q[i];
     return (!hzX().fl||!['kel','parag','cloze'].includes(q.t)||q.e===hzK())&&
      (!q.p||ids.filter(j=>SN.q[j].p===q.p).length===SN.q.filter(y=>y.p===q.p).length)
    }))&&hzX().t.every(t=>a.filter(q=>q.t===t).length===hzRaw(hzN('b0')).filter(y=>y[1].t===t).length)
   })"""),k
   assert run("""Array.from({length:100},(_,n)=>{
    const ids=exSampleIds(hzX(),n),prev=exSampleIds(hzX(),n+1),qs=ids.map(i=>SN.q[i]);
    const ps=qs.filter(q=>q.p),tr=qs.filter(q=>q.t==='ceviri');
    return ids.length===10&&new Set(ids).size===10&&!ids.some(i=>prev.includes(i))&&
     ps.every(q=>q.p===ps[0].p)&&ps.length===SN.q.filter(q=>q.p===ps[0].p).length&&
     (!hzX().fl||qs.every(q=>!['kel','parag'].includes(q.t)||q.e===hzK()))&&
     new Set(tr.map(q=>/[çğıöşüİÇĞÖŞÜ]/.test(q.s))).size===tr.length
   }).every(Boolean)"""),k
   run("go('sinavlar');true")
   run("exSample(hzX().id)")
   assert run("G.sample===1&&G.qs.length===10"),k
   run("snEnd();if(FL)flEnd();true")
   assert run("document.body.innerText.includes('Tanı testi')")
   for j in range(5):
    run(f"hzBig(hzN('b{j}'),null,true);true")
    assert run('G.qs.length===80&&G.qs.every(q=>{const [k,i]=q.qx.split(":");return q.o[q.a]===DN.d[k][i].o[0]&&(!q.ps||SN.p[q.ps])})')
    assert run('G.qs.every(q=>q.t==="bozan"?q.o.join()==="I,II,III,IV,V":q.o.every((v,i)=>i===q.a||snXr(q,i)===q.x[q.pm[i]-1]&&snXr(q,i).trim()))')
    assert run('document.documentElement.scrollWidth')<=w
    assert run('Math.round((G.m.end-Date.now())/60000)')==(120 if x=='ydt' else 180)
    if j==0:
     run('snPk(G.q.a);exFlag();snTo(3);clearInterval(G.tick);hzBig(hzN("b0"),hzSv());true')
     assert run('G.qi===3&&G.qs[0].flag&&G.qs[0].pick===G.qs[0].a&&G.m.strict')
    run("G.qs.forEach((q,i)=>q.pick=i<60?q.a:i<72?(q.a+1)%5:null);snEnd();if(FL)flEnd();true")
    assert run('[G.ok,G.bad,G.hzp,hzSv()]')==[60,12,True,None]
    assert run("document.body.innerText.includes('"+('57' if x=='ydt' else '75')+"')"),k
    assert run('document.documentElement.scrollWidth')<=w,(k,j)
   assert run("exStats(hzX()).mean")== (57 if x=='ydt' else 75)
   run("hzBig(hzN('b2'));G.qs.slice(0,40).forEach(q=>q.pick=(q.a+1)%5);snEnd();if(FL)flEnd();true")
   assert run('[G.ok,G.bad,G.hzp]')==[0,40,False]
   run("hzBig(hzN('b0'),null,true);clearInterval(G.tick);hzBig(hzN('b0'),{...hzSv(),deadline:Date.now()-100});true")
   assert run("G.phase==='res'&&G.ok===0")
   print(w,k,'OK')
   assert run("exDue().length===0&&exDue(hzK(),Date.now()+3*86400000).length>0")
   run("hzBig(hzN('b1'));clkHold(1,true);true")
   assert run("!!G.m.hid")
   run("clkHold(1,false);snEnd();if(FL)flEnd();true")
   run("hzBig(hzN('b1'),null,true);clkHold(1,true);true")
   assert run("!G.m.hid")
   run("clkHold(1,false);G.m.end=Date.now()-1;snPk(0);true")
   assert run("G.phase==='res'&&G.bad+G.ok===0")
  p.set_default_timeout(4500)
  run("S.set.pro=1;S.ui.hz='ydt';go('dnm');true")
  p.wait_for_timeout(400)
  run("exBrief('b0');true")
  p.locator('[data-mode=strict]').click()
  p.locator('[data-act=snpk]').first.click()
  p.locator('[data-act=exflag]').click()
  p.locator('[data-act=snnx]').click()
  assert run('G.qi===1&&G.qs[0].flag&&G.qs[0].pick===0')
  run('G.m.end=Date.now()-1;true')
  p.wait_for_function("window.check('G.phase===\"res\"')")
  run("(S.sn.revisit??={}).ydt={kel:{at:Date.now()-3*86400000,seen:[],round:0}};go('yalis');true")
  p.locator('[data-act=exdue]').click()
  r=run('G.q.qx')
  run('G.q.ok=true;G.ok=1;snDone();true')
  assert run('S.sn.revisit.ydt.kel.round===1&&exDue().length===0')
  run("S.sn.revisit.ydt.kel.at-=5*86400000;go('yalis');true")
  p.locator('[data-act=exdue]').click()
  assert run('G.q.qx')!=r
  run('G.q.ok=true;G.ok=1;snDone();true')
  assert run('S.sn.revisit.ydt.kel.done')
  print('UI OK',w,errors)
  assert not errors
  p.close()
 b.close()
server.shutdown()
