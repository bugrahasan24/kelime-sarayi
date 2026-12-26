# örnek cümleleri anlatıcı sesiyle kaydeder ve paketler: python3 kayit.py <iş 0-19> <iş sayısı>
import json,sys,os,subprocess,numpy as np
from multiprocessing import Pool
SR=24000;FR=576;SZ=90;TAIL=.15;TG=10**(-20/20);K=None
F=json.load(open('kayit/x.json'))
def clip(y,tail):
    y=y.astype(np.float32)/32768
    n=len(y)//120
    if n<4:return None
    e=np.sqrt((y[:n*120].reshape(n,120)**2).mean(1));t=max(e.max()*10**(-40/20),1e-4);k=np.where(e>t)[0]
    a=max(0,k[0]*120-480);z=min(len(y),(k[-1]+1)*120+960);y=y[a:z].copy()
    act=e[e>e.max()*.1];r=np.sqrt((act**2).mean());y*=TG/r
    m=np.abs(y).max()
    if m>.97:
        q=np.abs(y)>.8;y[q]=np.sign(y[q])*(.8+.17*np.tanh((np.abs(y[q])-.8)/.17))
    f=min(240,len(y)//4);y[:f]*=np.linspace(0,1,f);f=min(480,len(y)//4);y[-f:]*=np.linspace(1,0,f)
    N=len(y)+int(tail*SR);N=-(-N//FR)*FR
    return np.concatenate([y,np.zeros(N-len(y),np.float32)])
def enc(y,f):
    p=subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar','24000','-ac','1','-i','-','-c:a','libmp3lame','-b:a','24k','-compression_level','0','-write_xing','0','-id3v2_version','0','-write_id3v1','0',f],input=(np.clip(y,-1,1)*32767).astype(np.int16).tobytes());assert p.returncode==0
def ses():
    global K
    if K:return K
    import openvino as ov,onnxruntime as ort
    from kokoro_onnx import Kokoro
    K=Kokoro.from_session(ort.InferenceSession('kokoro.onnx',providers=['CPUExecutionProvider']),'voices.bin')
    ins=K.sess.get_inputs();m=ov.Core().compile_model('kokoro.onnx','CPU',{'INFERENCE_NUM_THREADS':1,'NUM_STREAMS':1})
    class S:
        get_inputs=lambda s:ins
        def run(s,o,f):
            r=m(f);return[r[x] for x in m.outputs]
    K.sess=S();return K
def paket(j):
    k=ses();c=[]
    for p in F[j*SZ:(j+1)*SZ]:
        if not p:c.append(None);continue
        y,sr=k.create(p,voice='am_liam',speed=.95,lang='en-us',is_phonemes=True);assert sr==SR
        c.append(clip((np.clip(y,-1,1)*32767).astype(np.int16),TAIL))
    l=[0 if x is None else len(x)//FR for x in c];c=[x for x in c if x is not None]
    enc(np.concatenate(c+[np.zeros(FR*4,np.float32)]),f'cikti/lx{j:02d}.mp3');json.dump(l,open(f'cikti/x{j}.json','w'));print(j,sum(l)*.024,flush=True)
if __name__=='__main__':
    n,N=int(sys.argv[1]),int(sys.argv[2]);os.makedirs('cikti',exist_ok=True);P=-(-len(F)//SZ)
    with Pool(3,maxtasksperchild=2) as q:
        for _ in q.imap_unordered(paket,range(n,P,N)):pass
