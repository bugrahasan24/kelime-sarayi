# kalan kitap ve sahne cümleleri: ham kayıt (flac) + uzunluklar. python3 ham.py <iş>
import json,sys,os,subprocess,numpy as np
from multiprocessing import Pool
import kayit
L=[x for x in json.load(open('kayit/kalan.json')) if not (x[0]=='b' and x[1]<15)]
def bir(p):
    if not p:return np.zeros(0,np.int16)
    y,sr=kayit.ses().create(p,voice='am_liam',speed=.95,lang='en-us',is_phonemes=True);assert sr==24000
    return (np.clip(y,-1,1)*32767).astype(np.int16)
if __name__=='__main__':
    a,j,F=L[int(sys.argv[1])];os.makedirs('cikti',exist_ok=True)
    with Pool(4) as q:R=q.map(bir,F,chunksize=5)
    json.dump([len(r) for r in R],open(f'cikti/{a}_{j:03d}.json','w'))
    subprocess.run(['ffmpeg','-v','error','-y','-f','s16le','-ar','24000','-ac','1','-i','-','-c:a','flac',f'cikti/{a}_{j:03d}.flac'],input=np.concatenate(R).tobytes(),check=True);print(a,j,len(R))
