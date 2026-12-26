# kelimeler ve kısa kalıplar: cümle içinde söyletilir, kendi sınırlarından kesilir. python3 kisa.py <iş 0-19>
import sys,json,re,os,subprocess,numpy as np
from multiprocessing import Pool
M=None
SA='sˈA... ';NX='ðə nˈɛkst wˈɜɹd ˈɪz... ';PO=' ˌOkˈA.'
def hazir():
    global M,T,V
    if M:return
    import openvino as ov
    from kokoro_onnx.tokenizer import Tokenizer
    T=Tokenizer();V=np.load('voices.bin')['am_liam'];M=ov.Core().compile_model('sure.onnx','CPU',{'INFERENCE_NUM_THREADS':1,'NUM_STREAMS':1})
def syn(ph,sp):
    t=T.tokenize(ph);r=M({'tokens':np.array([[0,*t,0]],np.int64),'style':V[len(t)-1].astype(np.float32).reshape(1,256),'speed':np.array([sp],np.float32)});y=np.ravel(r[M.outputs[0]]);d=np.ravel(r[M.outputs[1]]);assert len(d)==len(t)+2;return y,d*len(y)/d.sum()/24000
def kes(p,sp):
    p=p.strip();u=re.search(r'[.!?…]+$',p);u=u.group() if u else '.';p=re.sub(r'[.!?…]+$','',p);c=p.lstrip('ˈˌ')[0];fr=c in 'sʃfθʧ';pre=SA if fr or c in 'zʒʤðv' else NX
    y,d=syn(pre+p+u+PO,sp);n0=len(T.tokenize(pre));n1=len(T.tokenize(p));C=np.concatenate([[0],np.cumsum(d)]);a,b,a0,b0=C[1+n0],C[1+n0+n1],C[n0],C[min(len(C)-1,2+n0+n1)];h=120;N=len(y)
    e=np.array([np.sqrt((y[i:i+h]**2).mean()) for i in range(0,N-h,h)]);e=np.convolve(e,np.ones(5)/5,'same');mn=lambda u,v:int(u/.005)+int(np.argmin(e[int(u/.005):max(int(u/.005)+1,min(int(v/.005),len(e)))]))
    s=None
    if fr:
        i0,i1=int((a-.2)/.005),int((a-.01)/.005);z=np.array([(np.diff(np.sign(y[max(0,i*h-h):i*h+2*h]))!=0).mean() for i in range(i0,i1)]);t=max(.12,(z.min()+z.max())*.42);on=[i for i in range(len(z)-4) if (z[i:i+5]>t).all()]
        if z.max()>.18 and on:s=i0+max(0,on[0]-2)
    if s is None:s=mn(a0-.1,a+.01)
    t=mn(b-.02,min(b0+.01,N/24000-.02));y=y[s*h:t*h].copy();f=min(96,len(y));y[:f]*=np.linspace(0,1,f);y[-f:]*=np.linspace(1,0,f);return (np.clip(y,-1,1)*32767).astype(np.int16)
def bir(x):
    hazir();return kes(x[2],x[3])
if __name__=='__main__':
    n=int(sys.argv[1]);J=json.load(open('kayit/kisa.json'))[n::20];os.makedirs('cikti',exist_ok=True)
    with Pool(4) as q:R=q.map(bir,J,chunksize=8)
    json.dump([[x[0],x[1],len(r)] for x,r in zip(J,R)],open(f'cikti/kisa_{n}.json','w'))
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar','24000','-ac','1','-i','-','-c:a','flac',f'cikti/kisa_{n}.flac'],input=np.concatenate(R).tobytes(),check=True);print(n,len(R))
