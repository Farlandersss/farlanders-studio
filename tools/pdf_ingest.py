#!/usr/bin/env python3
"""Local PDF extraction and reviewed recipe assembly. No network or AI."""
import argparse, base64, hashlib, json, re, subprocess, tempfile
from pathlib import Path
from PIL import Image

def run(*args):
    return subprocess.check_output(args, timeout=90)
def inspect(pdf):
    if pdf.stat().st_size > 128*1024**2: raise ValueError('PDF exceeds 128 MiB')
    pages=int(re.search(rb'^Pages:\s+(\d+)',run('pdfinfo',str(pdf)),re.M)[1])
    with pdf.open('rb') as f: sha=hashlib.file_digest(f,'sha256').hexdigest()
    return pages,sha
def page_png(pdf,page,dest):
    run('pdftoppm','-f',str(page),'-l',str(page),'-r','120','-png','-singlefile',str(pdf),str(dest))
    return dest.with_suffix('.png')
def write_json(path,data):
    path.parent.mkdir(parents=True,exist_ok=True)
    path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
def extract(pdf,pages,out):
    total,sha=inspect(pdf)
    wanted=set()
    for s in pages.split(','):
        bounds=[int(x) for x in s.split('-')]
        if len(bounds)>2 or min(bounds)<1 or max(bounds)>total or bounds[-1]<bounds[0]: raise ValueError('Invalid page selection')
        wanted.update(range(bounds[0],bounds[-1]+1))
    if not wanted or len(wanted)>100: raise ValueError('Select 1–100 pages per batch')
    out.mkdir(parents=True,exist_ok=True); records=[]
    for page in sorted(wanted):
        name=f'page-{page:04d}'
        text=run('pdftotext','-f',str(page),'-l',str(page),'-layout',str(pdf),'-').decode('utf-8',errors='replace')
        (out/(name+'.txt')).write_text(text,encoding='utf-8')
        page_png(pdf,page,out/name)
        records.append(dict(page=page,text=name+'.txt',preview=name+'.png',status='review_required' if text.strip() else 'ocr_needed'))
    write_json(out/'index.json',dict(document=pdf.name,sha256=sha,totalPages=total,pages=records))
def assemble(pdf,recipe,out):
    total,sha=inspect(pdf); data=json.loads(recipe.read_text(encoding='utf-8'))
    if data['sha256']!=sha: raise ValueError('Source PDF hash differs from reviewed recipe')
    module=data['module']; maps={m['id']:m for m in module['cartography']['maps']}
    if len({x['mapId'] for x in data['crops']})!=len(data['crops']): raise ValueError('Duplicate crop')
    with tempfile.TemporaryDirectory() as td:
        for c in data['crops']:
            page=c['page']; x0,y0,x1,y1=c['crop']
            if not 1<=page<=total or not (0<=x0<x1<=1 and 0<=y0<y1<=1): raise ValueError('Invalid crop')
            m=maps[c['mapId']]
            with Image.open(page_png(pdf,page,Path(td)/'page')) as im:
                im=im.crop(tuple(round(v*b) for v,b in zip((x0,y0,x1,y1),(im.width,im.height,im.width,im.height))))
                im.thumbnail((1600,1600)); from io import BytesIO
                buf=BytesIO(); im.convert('RGB').save(buf,format='PNG',optimize=True); raw=buf.getvalue()
                if len(raw)>750000:
                    buf=BytesIO(); im.convert('RGB').save(buf,format='JPEG',quality=80); raw=buf.getvalue(); mime='image/jpeg'
                else: mime='image/png'
                if len(raw)>750000: raise ValueError('Map exceeds 750 KB')
                m['image']=dict(mime=mime,base64=base64.b64encode(raw).decode(),pixelWidth=im.width,pixelHeight=im.height,source=dict(document=pdf.name,page=page,note=c['note']))
    if sum(len(m.get('image',{}).get('base64','')) for m in maps.values())>1400000: raise ValueError('Total image budget exceeded')
    write_json(out,module)
def main():
    p=argparse.ArgumentParser(description=__doc__); sub=p.add_subparsers(dest='cmd',required=True)
    e=sub.add_parser('extract'); e.add_argument('pdf',type=Path); e.add_argument('--pages',required=True); e.add_argument('--out',type=Path,required=True)
    a=sub.add_parser('assemble'); a.add_argument('pdf',type=Path); a.add_argument('recipe',type=Path); a.add_argument('--out',type=Path,required=True)
    args=p.parse_args()
    if args.cmd=='extract': extract(args.pdf,args.pages,args.out)
    else: assemble(args.pdf,args.recipe,args.out)
if __name__=='__main__': main()
