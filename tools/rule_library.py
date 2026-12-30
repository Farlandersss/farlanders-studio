#!/usr/bin/env python3
"""Private local CHM / HTML -> candidate index. Original material is never bundled."""
import argparse,hashlib,json,re,subprocess,tempfile,shutil
from pathlib import Path
from lxml import html
MAX_FILE=8*1024**2
MAX_PACK=20*1024**2

def sha(b):return hashlib.sha256(b).hexdigest()
def norm(t):return ' '.join(t.split())
def split_name(title):
    title=norm(title).strip(' -：:')
    if '｜' in title or '|' in title:
        left,right=re.split(r'[｜|]',title,maxsplit=1)
        if left.strip() and right.strip():return left.strip(),[right.strip()[:160]]
    # bilingual heading: Chinese followed by Latin text, including no intervening space
    m=re.match(r'^(.+?[\u3400-\u9fff])\s*[(（]?\s*([A-Za-z][A-Za-z0-9’\' ,().&/\-–]{0,120})[)）]?$',title)
    if m:return m[1].strip(),[m[2].strip(' )）')]
    return title,[]

def source_family(path):
    parts=path.split('/')
    if any(re.search(r'第三方|third.party|homebrew|自制',p,re.I) for p in parts):return 'third-party'
    if any(re.search(r'UA|Unearthed.Arcana|测试版',p,re.I) for p in parts):return 'playtest'
    if any(re.fullmatch(r'(?:玩家手册|怪物图鉴|城主指南)(?:20(?:14|24|25))?|(?:PHB|DMG|MM)(?:14|24|25)',p,re.I) for p in parts):return 'core'
    return 'unknown'

def edition(path,default):
    # Explicit source directory wins. Unlabelled directories must be assigned by caller.
    parts=path.split('/')
    if source_family(path) in ('third-party','playtest'):return default
    if any(re.search(r'20(?:24|25)|(?:^|[^a-z])(?:PHB24|DMG24|MM25)(?:$|[^a-z])',p,re.I) for p in parts):return '2024'
    if any(re.search(r'2014|PHB14|DMG14|MM14',p,re.I) for p in parts):return '2014'
    return default

def kind(path):
    if re.search(r'怪物|monster|statblock',path,re.I):return 'monster'
    if re.search(r'法术详|法术速查|法术描述|施法者速查|spells?',path,re.I):return 'spell'
    if re.search(r'装备|奇物|魔法物品|equipment|items?',path,re.I):return 'equipment'
    if re.search(r'专长|feats?',path,re.I):return 'feat'
    if re.search(r'职业|classes?',path,re.I):return 'class'
    return 'rule'

def decode(data):
    # CHM exports use GBK/GB2312, other sources may use UTF-8. Prefer declared charset.
    head=data[:4096].decode('ascii','ignore')
    m=re.search(r'charset\s*=\s*["\']?([a-zA-Z0-9_-]+)',head,re.I)
    declared=m[1].lower() if m else ''
    encs=['gb18030','utf-8-sig'] if declared in ('gbk','gb2312','gb18030','cp936') else ['utf-8-sig','gb18030']
    if data.startswith(b'\xef\xbb\xbf'):encs=['utf-8-sig','gb18030']
    for enc in encs:
        try:return data.decode(enc),enc
        except UnicodeDecodeError:pass
    raise ValueError('unsupported encoding')

def parse_stats(text):
    t=re.sub(r'\s+','',text.replace('−','-').replace('＋','+'))
    # Never merge stats across successive stat blocks.
    ac_spans=list(re.finditer(r'(?:护甲等级|ArmorClass|AC)[：:]?\d+',t,re.I))
    if len(ac_spans)>1:t=t[:ac_spans[1].start()]
    def num(pattern):
        m=re.search(pattern,t,re.I);return int(m[1]) if m else None
    hp=num(r'(?:生命值|HitPoints|HP)[：:]?(\d+)')
    ac=num(r'(?:护甲等级|ArmorClass|AC)[：:]?(\d+)')
    if hp is None or ac is None or not 1<=hp<=999999 or not 1<=ac<=100:return None
    speed=num(r'(?:速度|Speed)[：:]?(?:步行)?(\d+)(?:尺|ft\.?)')
    abilities={}
    for label,key in [('力量','str'),('敏捷','dex'),('体质','con'),('智力','int'),('感知','wis'),('魅力','cha')]:
        m=re.search(label+r'(\d+)[（(]([+\-]?\d+)[）)]',t)
        if m and 0<=int(m[1])<=30 and (int(m[1])-10)//2==int(m[2]):abilities[key]=int(m[1])
    initiative=num(r'(?:先攻|Initiative)[：:]?([+\-]?\d+)')
    ist='explicit' if initiative is not None else None
    if initiative is None and 'dex' in abilities: initiative=(abilities['dex']-10)//2;ist='dex-base-only'
    cr=re.search(r'(?:挑战等级|CR|Challenge)[：:]?(\d+(?:/\d+)?)',t,re.I)
    # Capture only a recognizable single melee hit with 5-ft reach, not a full action.
    # Always a candidate: traits, alternative damage, extra effects and immunities are not executed.
    attacks=[]
    for m in re.finditer(r'(?:近战武器攻击|近战攻击检定|近战攻击|MeleeAttackRoll|MeleeWeaponAttack)[：:]?(?:命中)?([+\-]\d+)(?:命中)?[，,](?:触及|Reach)5(?:尺|ft\.?),?.{0,110}?(?:伤害|Hit)[：:]?(?:\d+)?[（(](\d+)d(\d+)([+\-]\d+)?[）)]',t,re.I):
        a=dict(bonus=int(m[1]),count=int(m[2]),sides=int(m[3]),damageBonus=int(m[4] or 0))
        if a not in attacks:attacks.append(a)
    return dict(hp=hp,ac=ac,speed=speed,initiative=initiative,initiativeBasis=ist,abilities=abilities,cr=cr[1] if cr else None,attacks=attacks[:12])

def spell_fields(text):
    out={}
    for key,pattern in [('castingTime',r'(?:施法时间|Casting Time)[：:]\s*([^\n]{1,100})'),('range',r'(?:施法距离|射程|Range)[：:]\s*([^\n]{1,100})'),('components',r'(?:法术成分|成分|Components)[：:]\s*([^\n]{1,100})'),('duration',r'(?:持续时间|Duration)[：:]\s*([^\n]{1,100})')]:
        m=re.search(pattern,text,re.I)
        if m:out[key]=m[1].strip()
    return out

def parse_document(data,path,default,profile='auto',diagnostics=None):
    s,enc=decode(data);d=html.fromstring(s)
    for el in d.xpath('//script|//style|//iframe|//object|//embed|//noscript'):
        el.drop_tree()
    doc_hash=sha(data);ed=edition(path,default);k=kind(path)
    family=source_family(path)
    if profile=='xingchen' and default=='unknown' and family=='core' and any(x in ('玩家手册','怪物图鉴','城主指南') for x in path.split('/')):ed='2014'
    from xingchen_adapter import semantic_sections
    metadata={}
    if profile=='xingchen':
        from source_catalog import source_metadata
        from entity_adapter import entity_sections
        from dmg_adapter import dmg_sections
        metadata=source_metadata(path)
        adapted=dmg_sections(d,path) or entity_sections(d,path)
    else:adapted=None
    if not adapted:adapted=semantic_sections(d,path,k)
    if adapted and metadata and metadata['sourceRole']=='reference':metadata['sourceRole']='definition'
    if diagnostics is not None:diagnostics.update(adapter=adapted[0] if adapted else 'generic',expected=len(adapted[1]) if adapted else None,kind=k,edition=ed,family=family)

    # Use headings, explicit stat-block headings and spell headings. HTML remains data only.
    # p.a1 is the observed Tianlin monster title; H4 id is observed Xingchen spell layout.
    nodes=d.xpath('//h1|//h2|//h3|//h4|//h5|//p[not(ancestor::p)]|//table[not(ancestor::table)]|//li[not(ancestor::li)]')
    sections=[];title=Path(path).stem;anchor='page';parts=[]
    def push():
        if parts:sections.append((title,anchor,'\n'.join(parts)))
    for i,e in enumerate(nodes):
        # Do not duplicate table/list contents when the parent node is already captured
        if e.tag!='table' and e.xpath('ancestor::table'):continue
        if e.tag!='li' and e.xpath('ancestor::li'):continue
        txt=norm(e.text_content())
        if not txt:continue
        cl=set((e.get('class') or '').split())
        if e.tag in ('h1','h2','h3','h4','h5') or ('a1' in cl and k=='monster') or ('a' in cl and k in ('spell','feat')) or (e.tag=='p' and k in ('feat','spell','class') and re.search(r'mso-outline-level\s*:\s*[1-4]',e.get('style') or '') and len(txt)<=160):
            push();title=txt[:160];anchor=(e.get('id') or f'heading-{i}')[:160];parts=[]
        else:
            # BR separates atomic field labels for spells; keep plain text.
            if e.xpath('.//br'):
                for br in e.xpath('.//br'):br.tail='\n'+(br.tail or '')
                txt='\n'.join(norm(x) for x in e.text_content().split('\n') if x.strip())
            parts.append(txt)
    push()
    # If no useful headings, index body fallback as a rule reference, not a verified stat record.
    if not sections:sections=[(Path(path).stem,'page',norm(d.text_content()))]
    records=[]; used_anchors=set()
    def add(title,anchor,text,record_kind,stats=None,fields=None):
        if not text.strip():return
        name,aliases=split_name(title)
        if re.fullmatch(r'[A-Za-z][A-Za-z0-9_ -]{0,120}',anchor) and not anchor.startswith(('heading-','table-')) and not re.fullmatch(r'[a-z-]+-[a-f0-9]{20}',anchor) and anchor!='page':
            a=anchor.replace('_',' ');
            if a not in aliases and a!=name:aliases.append(a)
        if not name or len(name)>160:return
        # CHM may contain repeated explicit IDs or same-title synthetic headings.
        # Keep original first anchor and disambiguate subsequent occurrences deterministically.
        original_anchor=anchor
        if anchor in used_anchors:
            if diagnostics is not None:diagnostics['anchor_collisions']=diagnostics.get('anchor_collisions',0)+1
            i=2
            while True:
                suffix=f'~occurrence-{i}'
                anchor=original_anchor[:160-len(suffix)]+suffix
                if anchor not in used_anchors:break
                i+=1
        used_anchors.add(anchor)
        ident='r-'+sha((ed+'\0'+path+'\0'+anchor).encode())[:32]
        fields=dict(fields or {})
        table=fields.pop('_tableCandidate',None)
        extra={}
        if table is not None:extra['tableCandidate']=table
        if profile=='xingchen':
            from dmg_adapter import EFFECT_KINDS,mechanics
            if record_kind in EFFECT_KINDS:
                extra['effectCandidates']=mechanics(text)
        records.append(dict(id=ident,edition=ed,sourceFamily=family,**metadata,**extra,kind=record_kind,name=name,aliases=aliases,source=dict(path=path,anchor=anchor,sha256=doc_hash,encoding=enc),text=text[:6000],stats=stats,fields=fields))
    if adapted:
        for title,anchor,content,actual,stats,fields in adapted[1]:
            add(title,anchor,content,actual,stats,fields)
        return records
    for title,anchor,content in sections:
        stats=parse_stats(content) if k=='monster' else None
        actual='monster' if stats else ('rule' if k=='monster' else k)
        fields=spell_fields(content) if actual=='spell' else {}
        add(title,anchor,content,actual,stats,fields)
    # Equipment rows with explicit cost/weight table header, not arbitrary table cells.
    if k=='equipment':
        for i,table in enumerate(d.xpath('//table[not(ancestor::table)]')):
            rows=table.xpath('.//tr')
            if not rows:continue
            headers=[norm(c.text_content()) for c in rows[0].xpath('./td|./th')]
            header=' | '.join(headers)
            if not re.search(r'价格|重量|费用|cost|weight',header,re.I):continue
            for j,row in enumerate(rows[1:]):
                cells=[norm(c.text_content()) for c in row.xpath('./td|./th')]
                if len(cells)<2 or not cells[0] or len(cells[0])>100:continue
                fields={'tableHeader':header[:300]}
                if len(headers)==len(cells):
                    for h,value in zip(headers,cells):
                        for field,pattern in [('cost',r'价格|费用|cost|price'),('weight',r'重量|weight'),('damage',r'伤害|damage'),('properties',r'属性|特性|properties'),('armorClass',r'护甲等级|AC')]:
                            if re.search(pattern,h,re.I) and value:fields[field]=value[:500]
                add(cells[0],f'table-{i}-{j}',' | '.join(cells),'equipment',fields=fields)
    return records

def make_pack(root,label,default,origin='local',profile='auto'):
    paths=sorted(p for p in root.rglob('*') if p.is_file() and not p.is_symlink() and p.suffix.lower() in ('.html','.htm') and not any(x.endswith('.files') for x in p.relative_to(root).parts))
    if len(paths)>12000:raise ValueError('Too many files; select a subdirectory')
    entries=[];failures=[];seen=set();total=0
    for p in paths:
        relative=p.relative_to(root).as_posix()
        if len(relative)>300 or p.stat().st_size>MAX_FILE:failures.append(relative);continue
        total+=p.stat().st_size
        if total>512*1024**2:raise ValueError('HTML input exceeds 512 MiB; split source directories')
        try:
            for r in parse_document(p.read_bytes(),relative,default,profile):
                if r['id'] not in seen:entries.append(r);seen.add(r['id'])
        except (ValueError,UnicodeError,html.etree.ParserError):failures.append(relative)
    # Pack identifier independent of local absolute path; source file hash remains version verification.
    pack_id='pack-'+sha(('\n'.join(sorted({r['source']['path']+':'+r['source']['sha256'] for r in entries}))+'\n'+default+'\n'+origin+'\n'+profile+'\nP8.2.4').encode())[:32]
    return dict(format='farlanders-rule-library',schema=1,id=pack_id,label=label[:160],origin=origin[:160],entries=entries),failures,len(paths)

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('source',type=Path);p.add_argument('--edition',required=True,choices=['2014','2024','unknown']);p.add_argument('--label',required=True);p.add_argument('--origin',default='local');p.add_argument('--out',required=True,type=Path);p.add_argument('--sevenzip',default='7zz');p.add_argument('--profile',choices=['auto','xingchen'],default='auto');a=p.parse_args()
    if a.source.is_dir():pack,fail,n=make_pack(a.source,a.label,a.edition,a.origin,a.profile)
    elif a.source.suffix.lower()=='.chm':
        if a.source.stat().st_size>128*1024**2:raise ValueError('CHM >128 MiB')
        with tempfile.TemporaryDirectory() as td:
            # 7zz full supports CHM (7za often does not). Extract HTML only to private temp.
            subprocess.run([a.sevenzip,'x','-y',f'-o{td}',str(a.source.resolve()),'*.htm','*.html','-r'],check=True,stdout=subprocess.DEVNULL,timeout=120)
            pack,fail,n=make_pack(Path(td),a.label,a.edition,a.origin,a.profile)
    else:raise ValueError('Use unpacked HTML directory or CHM')
    raw=json.dumps(pack,ensure_ascii=False,separators=(',',':')).encode()
    if len(raw)>MAX_PACK or len(pack['entries'])>12000:raise ValueError('Pack exceeds 20 MiB or 12000 records; split input by book')
    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_bytes(raw)
    from collections import Counter
    print(json.dumps(dict(files=n,skipped=len(fail),entries=len(pack['entries']),by_kind=dict(Counter(r['kind'] for r in pack['entries'])),editions=dict(Counter(r['edition'] for r in pack['entries'])),bytes=len(raw)),ensure_ascii=False))
if __name__=='__main__':main()
