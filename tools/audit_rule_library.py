#!/usr/bin/env python3
"""Audit local HTML tree: aggregate only, no book text or stats in report."""
import argparse,json,re
from collections import Counter,defaultdict
from pathlib import Path
from rule_library import parse_document,sha,MAX_FILE,decode
from lxml import html

def audit(root,profile,default):
    summary=Counter();books=defaultdict(Counter);adapters=Counter();families=Counter();groups=Counter();roles=Counter();gaps=[];issues=Counter();all_ids=set();names=Counter()
    for p in sorted(root.rglob('*')):
        if not p.is_file() or p.is_symlink() or p.suffix.lower() not in ('.html','.htm') or any(x.endswith('.files') for x in p.relative_to(root).parts):continue
        path=p.relative_to(root).as_posix();book=path.split('/')[0] if '/' in path else '(root)'
        c=books[book];c['files']+=1;summary['files']+=1
        if p.stat().st_size>MAX_FILE or len(path)>300:
            c['skipped']+=1;summary['skipped']+=1;gaps.append({'path':path,'issue':'size-or-path-limit'});continue
        diag={}
        try:
            raw=p.read_bytes();entries=parse_document(raw,path,default,profile,diag)
            if diag.get('adapter')!='generic':
                d=html.fromstring(decode(raw)[0])
                a=diag['adapter']
                # Independently count H4/H6 or explicit stat blocks; others are heuristics.
                expected={'spell-h4':'//body/h4','magic-item-h6':'//body/h6','mm25-stat-block':'//div[contains(concat(" ",normalize-space(@class)," ")," stat-block ")]'}.get(a)
                if expected and len(d.xpath(expected))!=len(entries):
                    issues['structural-count-mismatch']+=1;gaps.append({'path':path,'issue':'structural-count-mismatch'})
            summary['parsed']+=1;c['parsed']+=1;adapters[diag['adapter']]+=1
            if diag.get('anchor_collisions'):
                issues['anchor-collisions-disambiguated']+=diag['anchor_collisions'];gaps.append({'path':path,'issue':'anchor-collisions-disambiguated'})
            if diag['adapter']=='generic':c['generic_files']+=1
            if not entries:
                issues['no-entries']+=1;gaps.append({'path':path,'issue':'no-entries'})
            if diag['adapter']=='generic' and diag['kind'] in ('monster','spell','class','feat','equipment'):
                issues['generic-specialized-category']+=1;gaps.append({'path':path,'issue':'generic-specialized-category'})
            for e in entries:
                if e['id'] in all_ids:issues['duplicate-id']+=1;gaps.append({'path':path,'issue':'duplicate-id'});continue
                all_ids.add(e['id']);summary['entries']+=1;c['entries']+=1;c[e['kind']]+=1;summary[e['kind']]+=1
                families[e['sourceFamily']+' / '+e['edition']]+=1
                groups[e.get('sourceGroup','legacy')]+=1;roles[e.get('sourceRole','legacy')]+=1
                if len(e['text'])>=6000:issues['text-at-limit']+=1
                for name in {re.sub(r'[\W_]+','',v.casefold()) for v in [e['name'],*e['aliases']]}:
                    key=(e['edition'],e['kind'],name)
                    if key[2]:names[key]+=1
                if e['kind']=='spell':
                    if all(k in e['fields'] for k in ('castingTime','range','components','duration')):summary['spell_four_fields']+=1;c['spell_four_fields']+=1
                    else:issues['spell-fields-incomplete']+=1
                if e.get('effectCandidates'):
                    m=e['effectCandidates'];summary['effect_candidate_records']+=1
                    for field in ('trigger','duration','checks','damage'):
                        if m.get(field):summary['effect_with_'+field]+=1;c['effect_with_'+field]+=1
                if e.get('tableCandidate'):
                    summary['reference_tables']+=1;c['reference_tables']+=1
                    if e['tableCandidate']['truncated']:issues['table-truncated']+=1
                if e['kind']=='magic-item':
                    if e['fields'].get('rarity'):summary['magic_item_rarity']+=1
                    if e['fields'].get('chargeCountCandidate'):summary['magic_item_charge_candidates']+=1
                if e['stats']:
                    st=e['stats'];summary['monster_hp_ac']+=1
                    if len(st['abilities'])==6:summary['monster_six_abilities']+=1;c['monster_six_abilities']+=1
                    if st['attacks']:summary['monster_single_melee_candidate']+=1;c['monster_single_melee_candidate']+=1
                    if st['initiativeBasis']=='explicit':summary['monster_explicit_initiative']+=1
                    if st['speed'] is not None:summary['monster_speed']+=1
        except (ValueError,UnicodeError,html.etree.ParserError, OSError) as e:
            summary['skipped']+=1;c['skipped']+=1;gaps.append({'path':path,'issue':type(e).__name__})
    return {'profile':profile,'defaultEdition':default,'scope':'local HTML files, not verification of rules accuracy or rights','summary':dict(summary),'books':{k:dict(v) for k,v in books.items()},'adapters':dict(adapters),'sourceFamilies':dict(families),'sourceGroups':dict(groups),'sourceRoles':dict(roles),'issues':dict(issues),'ambiguousNormalizedNameKeys':sum(n>1 for n in names.values()),'gaps':gaps}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('--profile',choices=['auto','xingchen'],default='auto');p.add_argument('--edition',choices=['2014','2024','unknown'],default='unknown');p.add_argument('--out',type=Path,required=True);a=p.parse_args()
    if not a.source.is_dir():p.error('source must be a local HTML directory')
    report=audit(a.source,a.profile,a.edition);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(report,ensure_ascii=False,indent=2));print(json.dumps({k:v for k,v in report.items() if k not in ('gaps','books')},ensure_ascii=False))
if __name__=='__main__':main()
