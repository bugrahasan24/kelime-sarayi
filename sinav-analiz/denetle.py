"""Proje kökünden python sinav-analiz/denetle.py (wordfreq 3.1.1)."""
import csv
import json
import re
from pathlib import Path
from statistics import median
from collections import Counter
from wordfreq import zipf_frequency

root = Path(__file__).resolve().parent
data = json.loads((root.parent / 'deneme.json').read_text())
with (root / 'kaynaklar.csv').open(encoding='utf-8-sig') as file:
    sources = list(csv.reader(file, delimiter=';'))[1:]
layouts = {
    'ydt': dict(kel=5,dil=10,cloze=5,tamam=8,parag=15,diya=5,yakin=5,durum=5,ptam=5,ceviri=12,bozan=5),
    'yds': dict(kel=6,dil=10,cloze=10,tamam=10,ceviri=6,parag=20,diya=5,yakin=4,ptam=4,bozan=5),
    'alan': dict(kel=6,dil=14,cloze=10,tamam=11,ceviri=12,ptam=6,bozan=6,parag=15)
}
def words(line):
    if re.search('[ıçşöüğİÇŞÖÜĞ]',line):
        return []
    return re.findall("[a-z]+(?:['’-][a-z]+)*",line.lower())

def inspect(exam, number):
    full = exam in ('ydt','yds')
    layout = layouts[exam if full else 'alan']
    suffix = str(number) if number>1 else ''
    parts = [exam+str(number)] if full else ['kom'+suffix,exam+suffix]
    qs = [q for k in parts for q in data['d'][k]]
    assert Counter(q['t'] for q in qs)==layout and len(qs)==80
    passages, seen, tokens = set(), set(), []
    longest = shortest = 0
    for q in sorted(qs,key=lambda x:list(layout).index(x['t'])):
        opts = q['o']
        assert len(opts)==len(set(v.strip().lower() for v in opts))==5 and q['y'].strip()
        key = (q.get('p'),q.get('g'),q['s'])
        assert key not in seen, (exam,number,key)
        seen.add(key)
        if q.get('p'):
            name = q['p']
            text = data['p'][name][1]
            if q['t']=='cloze':
                assert text.count('['+str(q['g'])+']')==1
            if name not in passages:
                passages.add(name)
                tokens.extend(words(text))
        tokens.extend(words(re.sub(r'\([IV]+\)', '', q['s'])))
        if q['t']=='bozan':
            assert set(opts)=={'I','II','III','IV','V'}
            continue
        for option in opts:
            tokens.extend(words(option))
        size = [len(o.split()) for o in opts]
        longest += size[0]>max(size[1:])
        shortest += size[0]<min(size[1:])
    refs = [(int(n),float(f)) for e,_,n,f,_ in sources if e==exam and (not full or int(n)>5000)]
    rare = round(100*sum(0<zipf_frequency(w,'en')<4 for w in tokens)/len(tokens),1)
    benchmark = median(n for n,_ in refs) if full else None
    ratio = round(100*len(tokens)/benchmark,1) if full else ''
    return [exam,number,len(qs),len(tokens),benchmark or '',ratio,rare,round(median(f for _,f in refs),2),longest,shortest]

rows = [inspect(k,i) for k in ('ydt','yds','fen','sag','sos') for i in range(1,6)]
with (root / 'denetim-v177.csv').open('w', encoding='utf-8-sig', newline='') as f:
    writer = csv.writer(f,delimiter=';',lineterminator='\n')
    writer.writerow(['Sınav','Kitapçık','Soru','İngilizce sözcük','Tam referans medyanı','Okuma yükü %','Seyrek %','Referans seyrek %','Tek başına en uzun doğru','Tek başına en kısa doğru'])
    writer.writerows(rows)
