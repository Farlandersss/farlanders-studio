#!/usr/bin/env python3
"""Build bounded private rule packs from a local CHM or HTML tree."""
import argparse,json,tempfile,subprocess
from pathlib import Path
from collections import Counter
from rule_library import make_pack,sha,MAX_PACK
MAX_ENTRIES=12000

def encode(v):return json.dumps(v,ensure_ascii=False,separators=(',',':')).encode()
def split_pack(pack,max_bytes=MAX_PACK,max_entries=MAX_ENTRIES):
    if max_bytes<1024 or max_entries<1:raise ValueError('invalid limits')
    # Bounds include exact UTF-8 bytes of all entry objects and commas, plus pack metadata.
    def base(i):
        return {**pack,'id':'pack-'+sha((pack['id']+'\0shard\0'+str(i)).encode())[:32],
                'label':pack['label'][:140]+f' / part {i:03d}','entries':[]}
    current=base(1);size=len(encode(current));shards=[]
    for e in pack['entries']:
        cost=len(encode(e))+(1 if current['entries'] else 0)
        if size+cost>max_bytes or len(current['entries'])>=max_entries:
            if not current['entries']:raise ValueError('single entry too large')
            shards.append(current);current=base(len(shards)+1);size=len(encode(current));cost=len(encode(e))
        if size+cost>max_bytes:raise ValueError('single entry too large')
        current['entries'].append(e);size+=cost
    if current['entries']:shards.append(current)
    if any(len(encode(x))>max_bytes or len(x['entries'])>max_entries for x in shards):raise AssertionError('pack bounds')
    return shards

def write_shards(pack,out):
    shards=split_pack(pack)
    if not shards:raise ValueError('no records')
    if out.exists() and any(out.iterdir()):raise ValueError('output directory must be empty')
    out.mkdir(parents=True,exist_ok=True)
    summary=[]
    for i,p in enumerate(shards,1):
        raw=encode(p);name=f'rules-part-{i:03d}.json';(out/name).write_bytes(raw)
        summary.append({'file':name,'id':p['id'],'entries':len(p['entries']),'bytes':len(raw),'sha256':sha(raw),'editions':dict(Counter(e['edition'] for e in p['entries']))})
    manifest={'format':'farlanders-private-rule-shards','schema':1,'sourcePackId':pack['id'],'entries':len(pack['entries']),'parts':summary}
    (out/'manifest.json').write_bytes(encode(manifest))
    return manifest

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('source',type=Path);p.add_argument('--out-dir',required=True,type=Path)
    p.add_argument('--label',required=True);p.add_argument('--origin',default='local')
    p.add_argument('--edition',default='unknown',choices=['2014','2024','unknown'])
    p.add_argument('--profile',default='auto',choices=['auto','xingchen']);p.add_argument('--sevenzip',default='7zz');a=p.parse_args()
    def read(root):return make_pack(root,a.label,a.edition,a.origin,a.profile)
    if a.source.is_dir():pack,fail,n=read(a.source)
    elif a.source.suffix.lower()=='.chm':
        if a.source.stat().st_size>128*1024**2:raise ValueError('CHM >128 MiB')
        with tempfile.TemporaryDirectory() as td:
            subprocess.run([a.sevenzip,'x','-y',f'-o{td}',str(a.source.resolve()),'*.htm','*.html','-r'],check=True,timeout=120,stdout=subprocess.DEVNULL)
            pack,fail,n=read(Path(td))
    else:raise ValueError('Use local CHM or HTML directory')
    if fail:print(json.dumps({'warning':'some files skipped','count':len(fail)}))
    report=write_shards(pack,a.out_dir)
    print(json.dumps({'files':n,'skipped':len(fail),**report},ensure_ascii=False))
if __name__=='__main__':main()
