#!/usr/bin/env python3
"""Local, evidence-first PDF candidate extraction, never automatic gameplay."""
import argparse,base64,io,json,re,statistics,subprocess,tempfile
from pathlib import Path
from PIL import Image
import numpy as np
from pdf_ingest import inspect,page_png,run,write_json
MAX_REPORT=18*1024**2

def selected(spec,total):
    pages=set()
    for part in spec.split(','):
        if not re.fullmatch(r'\d+(?:-\d+)?',part): raise ValueError('Invalid page selection')
        a,*b=map(int,part.split('-')); z=b[0] if b else a
        if not 1<=a<=z<=total or z-a>=100: raise ValueError('Invalid page range')
        pages.update(range(a,z+1))
    if not 1<=len(pages)<=100: raise ValueError('Select 1–100 pages per batch')
    return sorted(pages)

def line_peaks(scores,span):
    # Group adjacent edge pixels into a single line, using the middle coordinate.
    mask=np.flatnonzero(scores>=max(span*.16,float(np.max(scores))*.52))
    groups=np.split(mask,np.flatnonzero(np.diff(mask)>3)+1)
    groups=[g for g in groups if len(g) and len(g)<=12]
    groups=sorted(groups,key=lambda g:float(np.max(scores[g])),reverse=True)[:120]
    return sorted(float(np.mean(g)+.5) for g in groups)

def sequences(peaks):
    candidates=[]
    for i,a in enumerate(peaks):
        for b in peaks[i+1:]:
            step=b-a
            if not 12<=step<=230: continue
            hits=[a,b]
            for k in range(2,41):
                expect=a+k*step
                near=[x for x in peaks if abs(x-expect)<=max(2,step*.035)]
                if not near: break
                hits.append(min(near,key=lambda x:abs(x-expect)))
            if len(hits)>=4:
                delta=(hits[-1]-hits[0])/(len(hits)-1)
                candidates.append((hits,delta))
    return sorted(candidates,key=lambda x:len(x[0]),reverse=True)[:40]

def detect_grid(image):
    # Bounded projection algorithm, square and axis-aligned only; abstain when ambiguous.
    im=image.convert('L'); im.thumbnail((1500,1500)); a=np.asarray(im,dtype=np.int16)
    h,w=a.shape
    dx=np.abs(np.diff(a,axis=1))>=12; dy=np.abs(np.diff(a,axis=0))>=12
    xs=sequences(line_peaks(dx.sum(axis=0),h)); ys=sequences(line_peaks(dy.sum(axis=1),w))
    best=None
    for x,sx in xs:
        for y,sy in ys:
            if abs(sx/sy-1)>.045: continue
            l,r=map(round,(x[0],x[-1])); t,b=map(round,(y[0],y[-1]))
            if r-l<100 or b-t<100: continue
            # Cross-check long strokes inside the same rectangle.
            vx=[float(np.max(dx[t:b,max(0,round(k)-2):min(w-1,round(k)+3)].mean(axis=0))) for k in x]
            vy=[float(np.max(dy[max(0,round(k)-2):min(h-1,round(k)+3),l:r].mean(axis=1))) for k in y]
            support=min(statistics.median(vx),statistics.median(vy))
            if support<.57: continue
            score=(len(x)-1)*(len(y)-1)*support
            if best is None or score>best[0]: best=(score,l,t,r,b,len(x)-1,len(y)-1,support)
    if not best:return None
    _,l,t,r,b,cols,rows,support=best
    # Relative dark cells, NOT inferred walls. A dark tile may be decoration or water.
    values=[]
    for j in range(rows):
        for i in range(cols):
            x0=round(l+(r-l)*(i+.22)/cols);x1=round(l+(r-l)*(i+.78)/cols)
            y0=round(t+(b-t)*(j+.22)/rows);y1=round(t+(b-t)*(j+.78)/rows)
            values.append((i,j,float(np.median(a[y0:y1,x0:x1]))))
    med=statistics.median(v for _,_,v in values)
    dark=[dict(x=i,y=j) for i,j,v in values if med-v>=max(35,med*.24)]
    return dict(crop=[round(l/w,6),round(t/h,6),round(r/w,6),round(b/h,6)],cols=cols,rows=rows,
                darkCells=dark,lineSupport=round(support,3),kind='axis-aligned square grid candidate')

def evidence(page,line,quote,method):return dict(page=page,line=line,quote=quote[:1000],method=method)
def text_candidates(text,page,method):
    result=[]
    for i,line in enumerate(text.splitlines(),1):
        line=line.strip()
        if not line:continue
        # Only explicit labelled information. No fabricated stats or story edges.
        npc=re.match(r'^(?:NPC|角色|人物)\s*[:：]\s*([^:：—–|,，]{1,80})(?:[—–|:：,，]\s*(.*))?$',line,re.I)
        scene=re.match(r'^(?:Scene|Location|场景|地点)\s*[:：]\s*(.{1,160})$',line,re.I)
        for kind,m in [('npc',npc),('scene',scene)]:
            if m:result.append(dict(kind=kind,name=m[1].strip(),description=(m[2] or '').strip() if kind=='npc' else '',evidence=evidence(page,i,line,method)))
        # One explicit stat block entry: name + HP and AC; other fields optional.
        name=re.match(r'^([^:：]{1,100})[:：]\s*(.*)',line)
        if name:
            s=name[2]
            hp=re.search(r'(?:\bHP\b|生命值)\s*[:：]?\s*(\d+)',s,re.I)
            ac=re.search(r'(?:\bAC\b|护甲等级)\s*[:：]?\s*(\d+)',s,re.I)
            if hp and ac:
                speed=re.search(r'(?:\bspeed\b|速度)\s*[:：]?\s*(\d+)\s*(?:ft\b|feet\b|尺)',s,re.I)
                attack=re.search(r'(?:\battack\b|攻击)\s*[:：]?\s*([+-]\d+)\s*[,，;；]\s*(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?',s,re.I)
                stat=dict(hp=int(hp[1]),ac=int(ac[1]),speed=int(speed[1]) if speed else None,initiative=None,attack=dict(bonus=int(attack[1]),count=int(attack[2]),sides=int(attack[3]),damageBonus=int((attack[4] or '0').replace(' ',''))) if attack else None)
                result.append(dict(kind='monster',name=name[1].strip(),stats=stat,evidence=evidence(page,i,line,method)))
        if len(result)>=100:break
    # Explicit multi-line block heading only; never assume an arbitrary paragraph is a stat block.
    lines=text.splitlines()
    for i,line in enumerate(lines):
        header=re.match(r'^\s*(?:Monster|Creature|怪物|生物)\s*[:：]\s*(.{1,100})$',line,re.I)
        if not header:continue
        body=[]
        for nxt in lines[i+1:i+13]:
            if re.match(r'^\s*(?:Monster|Creature|NPC|Scene|Location|怪物|生物|人物|角色|场景|地点)\s*[:：]',nxt,re.I):break
            body.append(nxt)
        block='\n'.join(body)
        hp=re.search(r'^\s*(?:HP|Hit Points|生命值)\s*[:：]?\s*(\d+)',block,re.I|re.M)
        ac=re.search(r'^\s*(?:AC|Armor Class|护甲等级)\s*[:：]?\s*(\d+)',block,re.I|re.M)
        if not hp or not ac:continue
        speed=re.search(r'^\s*(?:Speed|速度)\s*[:：]?\s*(\d+)\s*(?:ft\b|feet\b|尺)',block,re.I|re.M)
        initiative=re.search(r'\bInitiative\s*[:：]?\s*([+-]\d+)',block,re.I)
        attack=re.search(r'^\s*(?:Attack|攻击)\s*[:：]?\s*([+-]\d+)\s*[,，;；]\s*(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?',block,re.I|re.M)
        stat=dict(hp=int(hp[1]),ac=int(ac[1]),speed=int(speed[1]) if speed else None,initiative=int(initiative[1]) if initiative else None,attack=dict(bonus=int(attack[1]),count=int(attack[2]),sides=int(attack[3]),damageBonus=int((attack[4] or '0').replace(' ',''))) if attack else None)
        result.append(dict(kind='monster',name=header[1].strip(),stats=stat,evidence=evidence(page,i+1,line+'\n'+block,method)))
        if len(result)>=100:break
    return result[:100]

def review(pdf,pages,out,ocr=False,lang='eng'):
    total,sha=inspect(pdf); records=[]
    if not re.fullmatch(r'[a-zA-Z0-9_]+(?:\+[a-zA-Z0-9_]+)*',lang):raise ValueError('Invalid OCR language')
    with tempfile.TemporaryDirectory() as temp:
        for p in selected(pages,total):
            text=run('pdftotext','-f',str(p),'-l',str(p),'-layout',str(pdf),'-').decode('utf-8','replace').strip()
            path=page_png(pdf,p,Path(temp)/'preview')
            method='pdf-text'; warnings=[]
            if len(re.sub(r'\s','',text))<15:
                if ocr:
                    try:
                        text=run('tesseract',str(path),'stdout','-l',lang,'--psm','6').decode('utf-8','replace').strip(); method='ocr';warnings.append('OCR 文本必须与原页核对')
                    except (OSError,subprocess.SubprocessError):method='ocr-failed';warnings.append('OCR 执行失败，请检查语言包')
                else:method='no-text';warnings.append('无可用文字层；请启用 --ocr')
            with Image.open(path) as im:
                grid=detect_grid(im)
                preview=im.convert('RGB');preview.thumbnail((900,900))
                buf=io.BytesIO();preview.save(buf,format='JPEG',quality=68,optimize=True)
            if len(text)>20000:warnings.append('文本预览截断到 20000 字符；请分段检查')
            records.append(dict(page=p,method=method,text=text[:20000],warnings=warnings,grid=grid,candidates=text_candidates(text[:20000],p,method),preview=base64.b64encode(buf.getvalue()).decode()))
    report=dict(format='farlanders-pdf-review',schema=1,document=pdf.name,sha256=sha,totalPages=total,pages=records)
    if len(json.dumps(report,ensure_ascii=False).encode())>MAX_REPORT:raise ValueError('Review exceeds 18 MiB; use smaller batches')
    write_json(out,report)

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('pdf',type=Path);p.add_argument('--pages',required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--ocr',action='store_true');p.add_argument('--lang',default='eng')
    a=p.parse_args();review(a.pdf,a.pages,a.out,a.ocr,a.lang)
