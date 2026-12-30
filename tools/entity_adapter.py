"""Local semantic entity adapters; data remains descriptive, never executable."""
import re
from pathlib import PurePosixPath
from hashlib import sha256
def entity_sections(d,path):
    from rule_library import norm,split_name
    parts=path.split('/');book=parts[0];stem=PurePosixPath(path).stem
    body=d.xpath('//body');body=body[0] if body else d
    # Word exports wrap the actual page in a single Section, preserve inner paragraphs.
    children=list(body)
    if len(children)==1 and children[0].tag=='div':children=list(children[0])
    def text(e):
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
    def record(el,title,content,kind,fields=None):
        anchor=(el.get('id') if el is not None else None) or kind+'-'+sha256(norm(title).encode()).hexdigest()[:20]
        return (norm(title)[:160],anchor[:160],content,kind,None,{k:str(v)[:500] for k,v in (fields or {}).items()})
    def group(starts,kind,fn=lambda e,t:{}):
        out=[]
        for i,(e,title) in enumerate(starts):
            start=children.index(e);end=children.index(starts[i+1][0]) if i+1<len(starts) else len(children)
            t='\n'.join(text(x) for x in children[start:end])
            out.append(record(e,title,t,kind,fn(e,t)))
        return out
    def named_heading(tags):
        # Must match the filename, not an overview or a generic subheading.
        for e in children:
            if e.tag in tags and split_name(norm(e.text_content()))[0]==stem:return e
    def labels(t,mapping):
        result={}
        # Labels may occur after strong text, but are bounded to one line.
        for label,key in mapping:
            m=re.search(r'(?:^|\n|\s)'+label+r'\s*[：:]\s*([^\n]{1,500})',t)
            if m:result[key]=m[1].strip()
        return result
    if book=='玩家手册2024' and len(parts)==4 and parts[1]=='角色起源' and parts[2] in ('背景','种族'):
        k='background' if parts[2]=='背景' else 'species';h=named_heading(('h2','h3'))
        if h is not None:
            t='\n'.join(text(e) for e in children)
            fields=labels(t,[('属性值','abilityScores'),('专长','feat'),('技能熟练','skillProficiencies'),('工具熟练','toolProficiency'),('装备','equipment')]) if k=='background' else labels(t,[('生物类型','creatureType'),('体型','size'),('速度','speed')])
            if k=='species':
                # Some pages prefix the label with the trait heading on the same line.
                if 'creatureType' not in fields:
                    m=re.search(r'生物类型[：:]\s*([^\n]{1,100})',t)
                    if m:fields['creatureType']=m[1].strip()
            return 'phb24-'+k,[record(h,norm(h.text_content()),t,k,fields)]
    if book=='玩家手册' and len(parts)==3 and parts[1] in ('个性与背景','种族') and stem not in ('第四章：个性与背景','种族'):
        k='background' if parts[1]=='个性与背景' else 'species';h=named_heading(('p','h2','h3'))
        if h is None:
            for e in body.xpath('./p|./div|./div/p|./div/div'):
                if len(norm(e.text_content()))<=160 and split_name(norm(e.text_content()))[0]==stem:
                    h=e;break
        if h is not None:
            t='\n'.join(text(e) for e in children)
            fields=labels(t,[('技能熟练项','skillProficiencies'),('工具熟练项','toolProficiency'),('语言','languages'),('装备','equipment')]) if k=='background' else {}
            return 'phb14-'+k,[record(h,norm(h.text_content()),t,k,fields)]
    if book=='玩家手册2024' and len(parts)==4 and parts[1]=='角色职业' and stem!=parts[2]:
        h=named_heading(('h2',))
        starts=[]
        for e in children:
            if e.tag!='p':continue
            b=e.xpath('./strong|./b')
            if b and re.match(r'^\d+级[：:]',norm(b[0].text_content())):starts.append((e,norm(b[0].text_content())))
        if h is not None and starts:
            title=norm(h.text_content())
            overview='\n'.join(text(e) for e in children[:children.index(starts[0][0])])
            rows=[record(h,title,overview,'subclass',{'parentClass':parts[2],'featureCount':len(starts)})]
            rows.extend(group(starts,'class-feature',lambda e,t:{'parentClass':parts[2],'subclass':split_name(title)[0],'level':re.match(r'^(\d+)级',norm(e.xpath('./strong|./b')[0].text_content()))[1]}))
            return 'phb24-subclass',rows
    if book=='玩家手册2024' and len(parts)==3 and parts[1]=='术语汇编' and stem!='术语速查':
        starts=[(e,norm(e.text_content())) for e in children if e.tag=='h3' and e.get('id')]
        if starts:
            ks={'状态':'condition','动作':'action','危害':'hazard','态度':'glossary','效应区域':'glossary','其他术语':'glossary'}
            rows=[]
            for i,(e,title) in enumerate(starts):
                k=ks.get(stem,'glossary') if '【' in title else 'glossary'
                end=children.index(starts[i+1][0]) if i+1<len(starts) else len(children)
                t='\n'.join(text(x) for x in children[children.index(e):end])
                rows.append(record(e,re.sub(r'【[^】]+】\s*$','',title),t,k,{'category':stem}))
            return 'phb24-glossary',rows
    if book=='玩家手册' and len(parts)==2 and stem=='附录A：状态':
        starts=[]
        for i,e in enumerate(children[:-1]):
            t=norm(e.text_content());name,aliases=split_name(t)
            if e.tag in ('p','h3') and len(t)<=80 and aliases and children[i+1].tag in ('ul','blockquote'):starts.append((e,t))
        if starts:return 'phb14-conditions',group(starts,'condition')
    return None
