"""Semantic, local-only adapters. No source book text or values bundled here."""
import re
from hashlib import sha256
from pathlib import Path

def semantic_sections(d,path,kind):
    from rule_library import norm,parse_stats,spell_fields
    def text(e):
        # Preserve block and line break boundaries, without modifying source DOM.
        out=[]
        def walk(n):
            if n.tag in ('p','div','li','tr','h1','h2','h3','h4','h5','h6','br'):out.append('\n')
            if n.text:out.append(n.text)
            for c in n:
                walk(c)
                if c.tail:out.append(c.tail)
            if n.tag in ('td','th'):out.append(' | ')
            if n.tag in ('p','div','li','tr','h1','h2','h3','h4','h5','h6'):out.append('\n')
        walk(e)
        return '\n'.join(norm(x) for x in ''.join(out).splitlines() if x.strip())
    body=d.xpath('//body')
    body=body[0] if body else d
    children=list(body)
    def anchor(e,title,prefix):
        return (e.get('id') or prefix+'-'+sha256(norm(title).encode()).hexdigest()[:20])[:160]
    def rec(e,title,content,k,fields=None,stats=None,prefix='section'):
        return (norm(title)[:160],anchor(e,title,prefix),content,k,stats,{k:str(v)[:500] for k,v in (fields or {}).items()})
    def group(starts,k,prefix,field_fn=lambda e,t:{}):
        rows=[]
        for i,(start,title) in enumerate(starts):
            pos=children.index(start);end=children.index(starts[i+1][0]) if i+1<len(starts) else len(children)
            t='\n'.join(text(x) for x in children[pos:end])
            rows.append(rec(start,title,t,k,field_fn(start,t),prefix=prefix))
        return rows
    # 2025 monster stat-block explicitly scoped to its own DOM.
    blocks=d.xpath('//div[contains(concat(" ",normalize-space(@class)," ")," stat-block ")]')
    if kind=='monster' and blocks:
        result=[]
        for b in blocks:
            h=b.xpath('.//h5|.//h4')
            if not h:continue
            title=norm(h[0].text_content())
            # Remove table separators here only; keep action paragraphs separate.
            s=parse_stats(norm(b.text_content()))
            if not s:
                result.append(rec(h[0],title,text(b),'rule',{'status':'stat-block-unparsed'},prefix='monster'));continue
            labels=dict(zip(('力量','敏捷','体质','智力','感知','魅力'),('str','dex','con','int','wis','cha')))
            saves={}
            for row in b.xpath('.//tr'):
                cells=[norm(c.text_content()).replace('−','-') for c in row.xpath('./td|./th')]
                for i,label in enumerate(cells):
                    if label not in labels or len(cells)<i+4:continue
                    if not all(re.fullmatch(r'[+-]?\d+',x) for x in cells[i+1:i+4]):continue
                    score,mod,save=map(int,cells[i+1:i+4])
                    if 0<=score<=30 and (score-10)//2==mod:
                        s['abilities'][labels[label]]=score;saves[labels[label]]=save
            if s['initiative'] is None and 'dex' in s['abilities']:
                s['initiative']=(s['abilities']['dex']-10)//2;s['initiativeBasis']='dex-base-only'
            s['attacks']=[]
            # Only ordinary action section; never reactions, traits, legendary actions or ranged attacks.
            section='';action_count=0
            for e in b.xpath('.//h6|.//p'):
                if e.tag=='h6':section=norm(e.text_content());continue
                if not re.match(r'^(动作|Actions)',section):continue
                t=re.sub(r'\s+','',e.text_content().replace('−','-'))
                action_count+=1
                m=re.search(r'近战攻击检定[：:]([+-]\d+)[，,]触及5尺[。.]命中[：:]\d+[（(](\d+)d(\d+)([+-]\d+)?[）)]',t,re.I)
                if m:
                    a=dict(bonus=int(m[1]),count=int(m[2]),sides=int(m[3]),damageBonus=int(m[4] or 0))
                    if -20<=a['bonus']<=40 and 1<=a['count']<=20 and a['sides'] in (4,6,8,10,12,20) and -20<=a['damageBonus']<=40 and a not in s['attacks']:s['attacks'].append(a)
            s['attacks']=s['attacks'][:12]
            result.append(rec(h[0],title,text(b),'monster',{'saveBonuses':'; '.join(f'{k}:{v:+d}' for k,v in saves.items()),'ordinaryActionParagraphs':action_count,'scope':'single melee hit candidate; full actions not executable'},s,prefix='monster'))
        if result:return 'mm25-stat-block',result
    if kind=='spell' and '法术详述' in path:
        starts=[(e,norm(e.text_content())) for e in children if e.tag=='h4']
        if starts:
            def spell(e,t):
                f=spell_fields(t);n=re.search(r'([0-9]+)环',Path(path).stem)
                if n:f['level']=n[1]
                return f
            return 'spell-h4',group(starts,'spell','spell',spell)
    if kind=='feat':
        starts=[]
        for e in children:
            if e.tag!='p':continue
            names=e.xpath('./b[1]|./strong[1]')
            cats=e.xpath('./i|./em')
            if names and cats and re.search(r'专长|feat',norm(cats[0].text_content()),re.I):
                starts.append((e,norm(names[0].text_content())))
        if starts:
            return 'feat-inline',group(starts,'feat','feat',lambda e,t:{'categoryAndPrerequisites':norm(e.xpath('./i|./em')[0].text_content())})
    if kind=='equipment':
        starts=[]
        for i,e in enumerate(children[:-1]):
            if e.tag!='p' or children[i+1].tag!='table':continue
            b=e.xpath('./b|./strong')
            if not b:continue
            t=norm(b[0].text_content())
            if re.search(r'[（(]\s*\d+(?:\.\d+)?\s*(?:GP|SP|CP|PP|金币|银币|铜币)\s*[)）]$',t,re.I):starts.append((e,re.sub(r'\s*[（(][^()（）]+[)）]$','',t)))
        if starts:
            def tool(e,t):
                fields={}
                m=re.search(r'[（(](\d+(?:\.\d+)?\s*(?:GP|SP|CP|PP|金币|银币|铜币))[)）]',norm(e.text_content()),re.I)
                if m:fields['cost']=m[1]
                table=children[children.index(e)+1]
                for cell in table.xpath('.//td|.//th'):
                    x=norm(cell.text_content())
                    for label,key in [('属性','ability'),('重量','weight'),('操作','utilize'),('制造','craft')]:
                        if x.startswith(label+'：') or x.startswith(label+':'):fields[key]=x[len(label)+1:].strip()
                return fields
            return 'equipment-tool-table',group(starts,'equipment','tool',tool)
        starts=[(e,norm(e.text_content())) for e in children if e.tag=='h6']
        if starts and '魔法物品' in path:return 'magic-item-h6',group(starts,'equipment','magic-item')
    if kind=='class' and '角色职业' in path:
        rows=[]
        headings=[e for e in children if e.tag=='h1']
        if headings:
            h=headings[0];title=norm(h.text_content())
            rows.append(rec(h,title,'\n'.join(text(e) for e in children[:next((i for i,e in enumerate(children) if e.tag=='h3'),len(children))]),'class',{'scope':'class overview'},prefix='class'))
            starts=[]
            for e in children:
                if e.tag!='p':continue
                b=e.xpath('./b|./strong')
                if b and re.match(r'^\d+级[：:]',''.join(b[0].text_content().split())):starts.append((e,norm(b[0].text_content())))
            def feat(e,t):
                m=re.match(r'^(\d+)级',norm(e.xpath('./b|./strong')[0].text_content()))
                return {'level':m[1] if m else '', 'class':title,'scope':'reference only'}
            rows.extend(group(starts,'class','class-feature',feat))
            for table in d.xpath('//table'):
                rr=table.xpath('.//tr');levels=[]
                for tr in rr:
                    cells=[norm(c.text_content()) for c in tr.xpath('./td|./th')]
                    if len(cells)>=3 and re.fullmatch(r'\d{1,2}',cells[0]) and re.fullmatch(r'\+\d+',cells[1]) and 1<=int(cells[0])<=20:
                        levels.append(cells)
                if len(levels)==20 and [int(x[0]) for x in levels]==list(range(1,21)):
                    for cells in levels:
                        # Use source column layout as reference, not a new spell-slot engine.
                        head=' | '.join(norm(c.text_content()) for c in rr[0].xpath('./td|./th'))
                        rows.append(rec(table,title+' '+cells[0]+'级',' | '.join(cells),'class',{'level':cells[0],'proficiencyBonus':cells[1],'features':cells[2],'sourceColumns':head,'scope':'level table reference'},prefix='class-level'))
            if len(rows)>1:return 'class-feature-table',rows
    return None
