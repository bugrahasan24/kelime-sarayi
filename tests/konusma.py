"""Tilo'yu ara: what the learner wants, half answers, memory. From project root: python tests/konusma.py (Playwright and Chromium installed)."""
import shutil, threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Quiet)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
# what was said -> what it asks for ('' = an ordinary sentence)
WANT={'m':["I don't understand","Sorry I don't understand the question","What does it mean","Can you speak Turkish","Anlamadım","Türkçe söyle"],
 's':["Can you speak slowly please","Slow down please","You speak too fast","Please speak more slowly","Slower please","Yavaş konuş lütfen","Could you speak a little slower"],
 'r':["Sorry","Can you say that again","Repeat please","What did you say","Tekrar söyler misin"],
 'h':["How can I start","What can I say","What can we talk about","I don't know what to say","Help me","Ne konuşabiliriz","Nasıl başlayabilirim"],
 'k':["Can we change the topic","Let's talk about something else","Başka konu konuşalım"],
 'x':["Skip this question","Next question please","Geç"],
 'q':["Do you remember me","What do you know about me"],
 'u':["Forget that","Please forget everything about me"],
 'n':["Don't correct me please"],'c':["Please correct my mistakes"],'w':["What does appointment mean"],
 '':["I speak slowly in English","My brother does not understand me at all when I talk","I work slowly but I work well","I want to help my mother","I go to school and then I repeat my lessons","My name is Ahmet","I skip breakfast every day","I forget my keys every day","I like slow music"]}
# scene, step, [(said, how many tasks are done afterwards, what his question must contain)]
HALF=[('is1',0,[('My name is Ahmet',0,'job'),('I am a teacher',1,'start')]),('is1',0,[('I am a doctor',0,'name'),('Ahmet',1,'start')]),('is1',0,[('I am Zeynep and I am a nurse',1,'start')]),
 ('is1',0,[("I'm Can",0,'job'),('Engineer',1,'')]),('is1',0,[('Elif',0,'job'),("I don't work",1,'')]),
 ('is1',1,[('I start at nine',0,'finish'),('At five',1,'')]),('is1',1,[('I finish at six',0,'start'),('at 8',1,'')]),('is1',1,[('From nine to five',1,'')]),
 ('is2',1,[('Monday is good for me',0,'time'),('At ten',1,'')]),('is2',1,[('At three o’clock',0,'day'),('Friday',1,'')]),
 ('tu2',1,[('Your room is number twelve',0,'floor'),('On the second floor',1,'')]),('ya1',0,[('Hi I am Deniz',0,'from'),('Ankara',1,'')]),('ya1',0,[('I am from Ankara',0,'name'),('Deniz',1,'')]),
 ('ok1',0,[('My name is Ece',0,'class'),('six',1,'')]),('ok2',1,[('I will write the text',0,'I do'),('You can draw',1,'')]),('so2',1,[('At seven',0,'Where'),('At the station',1,'')])]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'))
 p=b.new_page(viewport={'width':320,'height':700},service_workers='block')
 html=Path('index.html').read_text().replace('const hot=window.claude','window.check=code=>eval(code);const hot=window.claude')
 p.route('**/*',lambda r:r.fulfill(body=html,content_type='text/html') if r.request.url==url else r.continue_() if r.request.url.startswith(url) else r.abort())
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url,wait_until='domcontentloaded');p.wait_for_function("window.check && window.check('!!S && W.length>0')")
 run=lambda s:p.evaluate('s=>window.check(s)',s)
 run("S.izn={v:IZV};S.onb=1;S.set.pro=1;turOff();true")
 p.evaluate('x=>window.tst=x',{'w':WANT,'h':HALF})
 bad=run("Object.entries(tst.w).flatMap(([k,l])=>l.map(t=>[k,t,(arInt(t)||[''])[0]]).filter(x=>x[0]!==x[2]))")
 assert not bad,bad
 run("window.mk=(id,mi=0)=>{const ms=id?msBy(id):null,o={ms,mi,mt:0,md:[],l:[],q:ms?[msQ({ms,mi,md:[]})[1],'',[],'']:ARG1[0],ak:new Set(),x:'',k:'',ws:0,xp:0,sd:new Set(),n:0,nx:9,st:'me',ai:0,lv:'A2',pl:'ev',us:1,cl:[],t0:Date.now(),tr:0};ARA=o;return o};window.sy=(o,t)=>{const l=o.l.length;o.st='me';let r=null;const a=arTilo;arTilo=(en,tr)=>{r=[en,tr]};const s=setTimeout;window.setTimeout=(f,ms)=>{if(String(f).includes('r.bye'))f();return 0};try{arSay(t,1)}finally{window.setTimeout=s;arTilo=a}if(r)o.l.push([1,r[0],r[1]]);return r};true")
 # every model answer is accepted by the task it belongs to
 bad=run("ARM.flatMap(m=>(MSE[m[0]]||[]).length!==m[7].length?[[m[0],'count']]:MSE[m[0]].map((e,k)=>[m[0],k,e.split('|')[0],e.split('|').length,msCheck(mk(m[0],k),e.split('|')[0]).ok]).filter(x=>!x[4]||x[3]!==2))")
 assert not bad,bad
 bad=run("""tst.h.flatMap(([id,mi,l],n)=>{const o=mk(id,mi);return l.flatMap(([t,d,q])=>{const r=sy(o,t),dn=o.md.filter(Boolean).length;return dn===d&&r&&r[0].toLowerCase().includes(q.toLowerCase())?[]:[[n,id,mi,t,dn,r]]})})""")
 assert not bad,bad
 # off the subject: back to it, then help, then the offer to skip; yes skips, no stays
 assert run("""(()=>{const o=mk('is1'),n='Purple bananas dance quickly';let r=sy(o,n);if(!/What is your name/.test(r[0])||o.hp&&0)return 1;r=sy(o,n);if(!/screen/.test(r[0])||!o.hq)return 2;r=sy(o,n);if(!/skip/.test(r[0])||!o.of)return 3;
  r=sy(o,'No');if(o.mi||o.of)return 4;sy(o,n);sy(o,n);sy(o,n);if(!o.of)return 5;r=sy(o,'Yes please');return o.mi===1&&!o.md[0]&&!o.xp?0:6})()""")==0
 # another topic: he offers to leave the role play, and then talks about it
 assert run("""(()=>{const o=mk('is1');let r=sy(o,"Let's talk about football");if(!/stop our role play/.test(r[0])||!o.of)return 1;r=sy(o,'Yes');return !o.ms&&r[0].includes('?')?0:[2,r]})()""")==0
 assert run("""(()=>{const o=mk('is1');sy(o,'What is your favourite food?');if(o.of)return 1;sy(o,'Where do you live?');if(!o.of)return 2;sy(o,'No, go on');return o.ms&&o.mi===0&&!o.of?0:3})()""")==0
 assert run('''(()=>{for(const [s,lv] of [['My level is B1','B1'],['Seviyem A2','A2'],['Please speak at C one level','C1']]){
   const o=mk('');sy(o,s);if(o.lv!==lv||o.xp||o.n||!o.l[0][8])return false
  }return !arInt('My brother is at B1')&&!arInt('My level is B1?')&&!arInt('My level is B1 but I need A2')})()''')
 # slowly stays slow, also in the free talk; a wish brings no points
 assert run("""(()=>{for(const id of['is1','']){const o=mk(id);o.sb=0;const r=sy(o,'Can you speak slowly please');if(!o.slow||!/slowly/.test(r[0])||o.xp||o.n)return 1;sy(o,'Normal speed please');if(o.slow)return 2;sy(o,"I don't understand");if(o.tr!==2||!o.mx||!o.hq)return 3}return 0})()""")==0
 # corrections: never during the call, whatever was set before; they wait for the dialogue at the end
 assert run("""(()=>{S.sn.coach_fix=S.sn.dzk=1;const o=mk('');sy(o,'Yesterday I go to school.');if(o.cx||!o.l[0][3]||coachOpt('fix')!==0)return 1;if(!arTalk(o.l).includes('ipu'))return 2;sy(o,"Don't correct me");if(S.sn.coach_fix!==0)return 3;sy(o,'Correct my mistakes please');if(S.sn.coach_fix!==0)return 4;return /Konuşurken/.test(coachControls())?5:0})()""")==0
 # memory: notes by rules, never the name to the server, nothing unless it is switched on, one or all can be deleted
 assert run("""(()=>{blWipe();blG().r=1;const o=mk('');for(const t of['My name is Ahmet','I am a teacher','I live in Ankara','I love playing chess','I have two cats',"I don't like rain",'I have an exam on Friday','Do you like tea','I am tired'])blAdd(o,t);
  const k=blL().map(x=>x.k).sort().join();if(k!=='ad,hay,is,plan,sev,sevme,yer')return [1,k,JSON.stringify(blL())];if(typeof blSrv!=='undefined'||blHi())return 2;blG().u=1;blL().forEach(x=>x.t-=864e5);if(!blHi())return 4;
  sy(o,'Forget everything about me');if(!blL().length)return 5;sy(o,'Yes');if(blL().length)return 6;blG().r=0;blAdd(o,'I live in Ankara');const n=blL().length;blG().r=1;blG().u=0;blS();return n?7:0})()""")==0
 # the summary judges only what it can know: no verdict offline or with too little speech, names are not judged
 assert run("""(()=>{if(evTx('It is 9:30, I am 25.')!=='It is nine thirty I am twenty five'||evTx('In 1999 I was born.'))return 1;
  const c={s:'I think the weather is very nice in Zonguldak today',sv:1,d:5},w=c.s.split(' ').map((x,k)=>[x==='weather'?-7:x==='Zonguldak'?-30:0,2,k*.3]),e={a:.3,z:4,pa:[],f0:Array.from({length:99},(_,k)=>[.5+k*.03,k%10]),w},m=[[c,e],[c,e],[c,e]];
  const l=m.map(()=>[0,c.s+'.',0,'','','',1,'']),r=evSum(m,l,'A2');if(r.p[0]!==3||r.p[3].join()!=='weather'||r.f[0]!==2||r.s!==0||r.t[0]!==3||r.g[0]!==3)return [2,r];
  const o=evSum(m.map(([c,e])=>[{...c,sv:0},e]),l.map(x=>{const y=[...x];y[6]=0;return y}),'A2');if(o.p[0]||o.g[0]||!o.f[0])return 3;const q=evSum([],[],'A2');return q.p[0]||q.f[0]||q.t[0]||q.g[0]?4:0})()""")==0
 # points, level and words of the talk; the web leaves out what was not measured
 assert run("""(()=>{const se=['Yesterday I visited my grandmother because she was ill','We cooked delicious soup and talked about her childhood','I think old stories are really interesting','My brother wants to become an engineer in Germany','He studies every evening although he is tired'].map(x=>[0,x,0,'','','',1,'']);
  if(evSum([],se,'A2',{sl:[1,2,2]}).lv)return 4;const r=evSum([],se,'A2',{sl:[1,2,2,2,1,2,2,1,2,2]});if(r.lv!=='B1'||r.lt||!r.k[0]||r.g[1]!==100||r.s)return [1,r];if(!evSum([],se,'A2',{}).lt||evSum([],[],'A2',{}).lv)return 2;
  const n=evNet({p:[2,60],f:[0,0],t:[0,0],g:[3,90],k:[2,70]});return (n.match(/<circle/g)||[]).length===3&&n.includes('–')&&!evNet({p:[2,60]})?0:3})()""")==0
 # sentences end at . ? ! only
 assert run("""(()=>{const E='Good morning. I am at a small cafe, near the park, and it smells like fresh bread. What did you have for breakfast today?';const a=arCum(E);
  if(a.length!==3||!a[1].includes(','))return [1,a];return arCum('Mr. Brown is 3.5 m tall. Really?!').length===2?0:3})()""")==0
 # hints: what to add, leave out or change; an answer to another question; praise names words that were said
 assert run("""(()=>{if(!/“is” eklemeliydin/.test(arWhy('my name Ali',arCor('my name Ali')))||!/“go” yerine “went” kullanmalıydın/.test(arWhy('Yesterday I go home','Yesterday I went home'))||!/“the” fazla, çıkarmalıydın/.test(arWhy('I like the football','I like football')))return 1;
  const o=mk('');S.prof.name='Ada';o.l=[[1,'Hi! What is your name?','']];if(arOffQ(o,'I am a teacher')!=='My name is Ada.'||arOffQ(o,'My name is Ali')||arOffQ(o,'What is your name'))return 2;
  if(!/I’d like to/.test(arIyi("I'd like to visit London"))||arIyi('My cat sleeps a lot'))return 3;const h=ipHTML('I am a teacher','My name is Ada.',AROFF,4,0);if(!h.includes('İpucu')||!h.includes('ipu'))return 4;
  o.ai=0;o.q=ARG1[0];const r=arNext(o,'banana table seven window');return ARODD.some(x=>r.en.startsWith(x.split('|')[0]))?0:[5,r.en]})()""")==0
 # the subtitle: all he has said, standing still below his chin; a tap turns it into Turkish and back; Tilo keeps his size
 run("ARA=null;S.sn.az=0;S.prof.age=30;go('ara');true");p.wait_for_timeout(1200);run("arCall();true");p.wait_for_timeout(500)
 run("window.bxT=()=>{const r=$('#tlv').getBoundingClientRect();return [r.top,r.height].map(Math.round).join()};window.sbOk=()=>{const t=$('#tlv').getBoundingClientRect(),e=$('#arsb');return $('#arst').getBoundingClientRect().top>=t.bottom-t.height*(TLC-.01)&&e.scrollHeight<=e.clientHeight+1};true")
 en9='Good morning. I am at a small cafe near the park and it smells like fresh bread. What did you have for breakfast today?';tr9='Günaydın. Parkın yanında bir kafedeyim ve taze ekmek kokuyor. Bugün kahvaltıda ne yedin?'
 run("clearTimeout(ART0);ARA.st='me';ARA.l.push([1,'"+en9+"','"+tr9+"']);refreshView();ARA.sb=0;ARA.st='me';arPaint();window.su0=$('#arst').hidden;ARA.su=1;ARA.st='t';ARV=1;ARF1=arLast()[1];ARF0=Date.now();arPaint();window.t0=bxT();window.sbn=0;new MutationObserver(()=>sbn++).observe($('#arsb'),{childList:true,subtree:true,characterData:true,attributes:true});true")
 assert run('su0'),'without the button there is no subtitle'
 b9=p.locator('#arsb .sbs');s9=lambda:p.locator('#arsb .sbs span').inner_text();assert s9()=='Good morning.' and run('sbOk()')
 # sentence after sentence, only forward: also when the voice comes in pieces or its clock begins again; after the last word all of it
 run("SP.cur=null;sbTick(ARA);window.sbl=[];new MutationObserver(()=>{const e=$('#arsb .sbs span');e&&sbl.push(e.textContent)}).observe($('#arsb'),{childList:true});true")
 for k in [0,4000,200,0,9500,0,300]:run("ARF0=Date.now()-"+str(k)+";true");p.wait_for_timeout(260)
 assert run('sbl')==['I am at a small cafe near the park and it smells like fresh bread.','What did you have for breakfast today?'],run('sbl')
 b9.click();assert s9()=='Bugün kahvaltıda ne yedin?' and run('sbOk()&&bxT()===t0');run("ARV=0;ARA.st='me';arPaint();true");assert s9()==tr9 and run('sbOk()')
 b9.click();assert s9()==en9
 # the list to revise as a topic: without leave the call stays on the phone; the first line already asks, and it goes on with the list
 run("window.ARO9=ARA;ARA=null;S.sn.az=0;S.gr.ps=40;arKon();true");assert '1 konu' in p.locator('[data-act=rvgo]').inner_text()
 p.click('[data-act=rvgo]');p.wait_for_function("window.check('!!(ARA&&ARA.rvc&&ARA.rd)')")
 r9=run("(()=>{const o=ARA,r=o.rd;if(!/practise some grammar/.test(r.en)||o.ai||o.ms)return [1,r.en];o.l=[[1,r.en,r.tr]];const i=arIde(o),x=GR.find(g=>g.id==='ps').x[0][0].split('*').join('');if(i.length!==2||!i[0].startsWith(x)||/^Yes/.test(i[1]))return [2,i];o.rv.w=[['journey','yolculuk']];o.n=1;const n=arNext(o,'I play football with my friends every day');return /journey/.test(n.en)?0:[3,n.en]})()");assert r9==0,r9
 run("clearTimeout(ART0);stopSpeak();S.gr.ps=undefined;ARA=ARO9;go('arama');true");p.wait_for_timeout(400);run("ARA.st='me';arPaint();true")
 # a very long line stays below the chin: the label moves to the edge, the rest can be scrolled to
 run("ARA.l.push([1,'"+en9+" "+en9+" "+en9+"','"+tr9+"']);arPaint();true");assert run("$('#arst').classList.contains('uz')&&$('#arsb').classList.contains('kay')&&$('#arsb').getBoundingClientRect().top>=$('#tlv').getBoundingClientRect().bottom-$('#tlv').getBoundingClientRect().height*(TLC-.01)&&parseFloat(getComputedStyle($('#arsb')).fontSize)>=13");run("ARA.l.pop();arPaint();true")
 # the X beside the bar, the bulb beside the button; help opens only by it; the XP fills the bar when it arrives
 assert p.locator('.art [data-act=arab]').count()==1 and p.locator('.ard [data-act=arab]').count()==0 and p.locator('.arfk').count()==0
 # the bulb: two whole answers above his head, nothing below; the learner's own name; corrections only after the call
 run("S.prof.name='Ada';ARA.l.push([1,'Nice! What’s your name?','Güzel! Adın ne?']);ARA.ms=null;ARA.of=null;ARA.st='me';ARA.rc=0;arPaint();true");p.locator('.arc [data-act=arhp]').click()
 assert p.locator('#arms .arfk b').all_inner_texts()==['My name is Ada.','I am Ada.'] and p.locator('#arhl,.ahp').count()==0
 run("ARA.l[ARA.l.length-1][1]='What is your favourite colour?';ARA.fk={'What is your favourite colour?':['I like blue.|Maviyi severim.','My favourite colour is red.|En sevdiğim renk kırmızı.']};ARA.ide=null;arPaint();true");assert p.locator('#arms .arfk b').first.inner_text()=='I like blue.'
 p.locator('.arc [data-act=arhp]').click();assert p.locator('.arfk').count()==0;run("ARA.l.pop();ARA.l.push([0,'I wake up 8.',2,'I wake up at 8.','','',3,'']);arPaint();true");assert 'wake' not in p.locator('#arms').inner_text();run("ARA.l.pop();true")
 # every prepared question has two different answers without a gap
 assert run('''(()=>{const o={ai:0,ms:null,l:[],lv:'A2',ak:new Set()},old=ARA,bad=[];ARA=o;try{for(const q of [...ART.flatMap(a=>a[5]),...Object.values(ARP).flatMap(x=>x.o.map(y=>y.slice(1))),...ARDQ.map(y=>y.slice(2)),...ARG1]){o.q=q;o.l=[[1,...arP(q[0])]];const a=arIde(o);if(a.length!==2||a[0]===a[1]||a.some(x=>/…|\\{/.test(x)||!arP(x)[1])||ARIQ.includes(a[1]))bad.push([q[0],a])}}finally{ARA=old}return bad})()''')==[],'ideas'
 # the list to revise: words, sentences and grammar without the server; to the server only with leave, never in a role play or to OpenAI
 assert run('''(()=>{const sv=[0,0,0,S.sn.tlr,ARA];
  const o=ARA={ai:0,ms:null,l:[[1,'Hi!','']],ak:new Set(),q:ARG1[0],n:3,lv:'A2',pl:'ev',rv:{w:[['journey','yolculuk']],s:[['Long time no see.','Görüşmeyeli uzun zaman oldu.']],d:[{t:'Geniş zaman',en:'Present Simple',x:['I *work* here.','Burada çalışıyorum.']}],ph:1}};
  try{const it=t=>(arInt(t)||[])[0];if(it('Can we practise my words')!=='rv'||it('Let’s talk about my grammar')!=='rv'||it('I work with words')||(arInt('kelimelerimi tekrar edelim',1)||[])[0]!=='rv')return 1;
   if(!/journey/.test(rvGo(o,'practise my words').en)||!/Long time/.test(rvGo(o,'my sentences').en)||!/I work here/.test(rvGo(o,'my grammar').en))return 2;
   if(!/^I often use “journey”/.test(arIde(Object.assign(o,{l:[[1,rvQ(Object.assign(o,{ak:new Set()}),'w')[0].split('|')[0],'']],q:rvQ(Object.assign(o,{ak:new Set()}),'w')}))[0]))return 3;
   S.sn.tlr=0;if(rvSend(o).tek)return 4;S.sn.tlr=1;const k=rvSend(o).tek;if(!k||k.k[0]!=='journey'||k.d[0]!=='Present Simple'||JSON.stringify(k).includes('yolculuk'))return 5;o.openai=1;if(rvSend(o).tek)return 6;o.openai=0;o.ms={};if(rvSend(o).tek)return 7;o.ms=null;o.ai=2;if(it('Can we practise my words'))return 8;
   Object.assign(o,{ai:0,rvk:0,n:5,ak:new Set()});for(let i=0;i<12;i++)if(/journey|Long time|I work here/.test(arQ(o)))return 9;rvGo(o,'practise my words');o.ak=new Set();if(!/journey/.test(arQ(o)))return 10;return 0
  }finally{S.sn.tlr=sv[3];ARA=sv[4]}})()''')==0
 # the learner's own sentences: on the phone always, to the server only with a leave of their own, never with the name, an address or a number
 r8=run('''(()=>{const tk=S.sn.tk,nm=S.prof.name;S.prof.name='Can Ada';S.sn.tk=['She has been waiting for ages.','Can is my name.','Write to me: me@example.com','Call me on 0555 123 45 67.','I can swim.'].map(e=>({e,t:'x',n:0,d:0}));S.sn.tlr=1;
  try{S.sn.tlc=0;if(!rvList({}).s.length||rvList({ai:2}).s.some(x=>x[2])||rvSend({rv:{w:[['a','']],s:[['I can swim.','x',1]],d:[],ph:1}}).tek.c.length)return 1;S.sn.tlc=1;const c=rvSend({ai:2}).tek.c,own=c.filter(x=>S.sn.tk.some(y=>y.e===x)).sort();if(own.join('|')!=='I can swim.|She has been waiting for ages.')return [2,c];
   delete S.sn.tlc;rvSheet(null);const a=$('#sheet').textContent;rvDo(0);if(!/Kendi cümlelerini de/.test(a)||S.sn.tlr!==1||S.sn.tlc!==0)return 3;S.sn.tlr=0;rvSheet(null);rvDo(1);return S.sn.tlr===1&&S.sn.tlc===1?0:4
  }finally{S.sn.tk=tk;S.prof.name=nm;delete S.sn.tlr;delete S.sn.tlc;closeSheet()}})()''');assert r8==0,r8
 assert run("""(()=>{const h=arTalk([[0,'my name Ali',2,'My name is Ali.','','',3,''],[0,"I'd like to visit London",2,'','','',1,'']]);return (h.match(/class="bb2"/g)||[]).length===2&&h.includes('arok ipu')?0:h})()""")==0
 # the button opens it, the next thing he says closes it
 assert run("(()=>{const q=window.ck9=[];ARA.st='me';arAgain();q.push(ARA.su);arTilo('Nice. Do you like tea?','Güzel. Çay sever misin?');q.push(ARA.su);return q.join()})()")=='1,0'
 # times of the day, the marks in both sentences, one rule; right sentences are left alone
 assert run("""(()=>{const c=t=>arCor(t)||'';if(c('I wake up 8.')!=='I wake up at 8 o’clock.'||c('I go to bed eleven and I read')!=='I go to bed at eleven o’clock and I read.'||c('I have breakfast 8:30.')!=='I have breakfast at 8:30.'||c('I get up in 7 am.')!=='I get up at 7 am.')return [1,c('I wake up 8.'),c('I have breakfast 8:30.'),c('I get up in 7 am.'),c('I go to bed eleven and I read')];
  for(const t of ['I wake up at 8.','I sleep 8 hours.','I go to work 5 days a week.','I wake up at eight o’clock.','I have lunch at 12:30.','I slept eight hours.','I have breakfast in 10 minutes.'])if(c(t))return [2,t,c(t)];
  const h=arTalk([[0,'I wake up 8.',2,'I wake up at 8 o’clock.',arWhy('I wake up 8.','I wake up at 8 o’clock.'),'',3,'']]);if(!h.includes('<mark>at</mark> 8 <mark>o’clock</mark>.')||!h.includes('<mark>at</mark> ve <mark>o’clock</mark> eklemeliydin.')||(h.match(/Saatleri söylerken/g)||[]).length!==1)return [3,h];
  const g=arTalk([[0,'I go to home.',2,'I go home.','“to” çıkar: Fazla.','',3,'']]);if(!g.includes('<s>to</s>')||!g.includes('<s>to</s> fazla, çıkarmalıydın.')||g.includes('çıkar:'))return [4,g];return 0})()""")==0
 # every call: hello first, then the question what to talk about; no evening in a bright picture; the living room only after dark
 assert run("""(()=>{const D=Date,at=h=>{window.Date=class extends D{constructor(...a){super(...(a.length?a:[2026,0,15,h,0]))}static now(){return new D(2026,0,15,h,0).getTime()}}};try{
  blG().u=1;S.sn.arz=0;for(const h of [9,14,21])for(let i=0;i<60;i++){at(h);const pl=arPlace(),x=arHi(),e=x.hi.en;if(ARPA.includes(pl)!==h>17)return [1,h,pl];if(!arIs1(x.q)||!/^(Hello|Hey|Hi)/.test(e)||!e.endsWith(arP(x.q[0])[0])||!tilU(e)&&SP.an)return [2,e];if(/morning|afternoon|evening/.test(e))return [3,pl,e]}
  at(21);S.sn.arp=['park'];S.sn.arz=Date.now()-6e5;if(arPlace()!=='park2'||arPlace()!=='park2')return [8];at(14);S.sn.arp=['park'];S.sn.arz=Date.now()-6e5;if(arPlace()!=='park')return [9];S.sn.arz=0;
  }finally{window.Date=D;blG().u=0}
  const o=mk('');o.pl='park';o.n=0;o.q=ARG1[0];if(!arOpen(o).en.startsWith('You can talk about your day'))return 4;o.q=ARG1[0];const r=arNext(o,"Hi Tilo, I'm fine, thank you");if(!r.en.includes(arP(ARG1[0][0])[0]))return [5,r.en];o.q=ARG1[0];const f=arNext(o,'I want to talk about films');if(/It’s so nice/.test(f.en))return [6,f.en];
  return arHere('what time is it','park').includes('afternoon')&&arHere('what time is it','ev').includes('evening')&&ARPK.every(k=>ARP[k].t&&ARPN9[k]&&ARTC[k]&&(!SP.an||[...'twdsaylchf'].every(q=>tilU(arP(ARP[k][q])[0]))))&&ARPA.every(k=>/evening/.test(arHere('what time is it',k))&&!/sunny|the sun |afternoon|birds/.test(JSON.stringify(ARP[k])))?0:7})()""")==0
 # the verdict on the talk is away until the owner wants it
 assert run("(()=>{const a=evCard(null,1);owSet(c=>{c.sh=['konusma']});const b=evCard(null,1);owSet(c=>{c.sh=[]});return a===''&&b.includes('Konuşman nasıldı?')&&evCard(null,1)===''})()")
 run("ARA=null;go('ara');true")
 p.locator('[data-act=blset]').click();p.wait_for_timeout(300)
 assert p.locator('[data-act=blsw]').count()==3 and p.locator('[data-coach]').count()==6
 run("blAdd({t0:1},'I live in Ankara');blSheet();true");p.locator('[data-act=bldel]').click();assert run('blL().length')==0
 assert run("document.documentElement.scrollWidth<=innerWidth")
 assert not errors,errors
 print('OK');b.close()
