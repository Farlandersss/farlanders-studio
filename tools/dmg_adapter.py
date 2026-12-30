"""DMG reference entities and inert, deliberately partial mechanics candidates."""
import re
from pathlib import PurePosixPath
from hashlib import sha256
ABILITIES={'力量':'str','敏捷':'dex','体质':'con','智力':'int','感知':'wis','魅力':'cha'}
DAMAGE_TYPES={'强酸':'acid','钝击':'bludgeoning','寒冷':'cold','火焰':'fire','力场':'force','闪电':'lightning','黯蚀':'necrotic','穿刺':'piercing','毒素':'poison','心灵':'psychic','光耀':'radiant','挥砍':'slashing','雷鸣':'thunder'}
EFFECT_KINDS={'trap','poison','environment','hazard','disease','curse','magic-item','dm-procedure'}
def mechanics(text):
    """Extract only explicit local patterns, never map them to executable actions.
    Multiple DC/damage expressions may be alternatives, later rounds, or examples."""
    from rule_library import norm
    t=norm(text).replace('−','-').replace('＋','+')
    out={'mode':'reference-only','checks':[],'damage':[]}
    for key,label,stop in [('trigger','触发','持续时间|侦测与解除|效果'),('duration','持续时间','侦测与解除|效果|触发')]:
        m=re.search(label+r'\s*[：:]\s*(.{1,200}?)(?=(?:'+stop+r')\s*[：:]|[。；]|$)',t)
        if m:out[key]=m[1].strip()[:200]
    for m in re.finditer(r'DC\s*(\d{1,2})\s*(?:的\s*)?(力量|敏捷|体质|智力|感知|魅力)\s*(?:[（(]([^）)]{1,50})[）)])?\s*(豁免|检定)',t,re.I):
        dc=int(m[1])
        if not 1<=dc<=40:continue
        c={'dc':dc,'ability':ABILITIES[m[2]],'kind':'save' if m[4]=='豁免' else 'check'}
        if m[3]:c['skill']=m[3]
        if c not in out['checks']:out['checks'].append(c)
    # Only dice immediately associated with a damage type + damage word.
    types='|'.join(DAMAGE_TYPES)
    for m in re.finditer(r'(\d{1,3})\s*[dD]\s*(4|6|8|10|12|20|100)(?!\d)\s*(?:([+-])\s*(\d{1,3}))?\s*[）)]?\s*(?:点\s*)?('+types+r')伤害',t):
        n=int(m[1]);modifier=int(m[4] or 0)*(-1 if m[3]=='-' else 1)
        if 1<=n<=100 and -100<=modifier<=100:
            x={'count':n,'sides':int(m[2]),'modifier':modifier,'damageType':DAMAGE_TYPES[m[5]]}
            if x not in out['damage']:out['damage'].append(x)
    out['checks']=out['checks'][:20];out['damage']=out['damage'][:20]
    return out

def dmg_sections(d,path):
    from rule_library import norm,split_name
    parts=path.split('/');book=parts[0];stem=PurePosixPath(path).stem
    if book not in ('城主指南','城主指南2024'):return None
    modern=book.endswith('2024');body=d.xpath('//body');body=body[0] if body else d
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
        walk(e);return '\n'.join(norm(x) for x in ''.join(out).splitlines() if x.strip())
    def rec(e,title,content,kind,fields=None,table=None,anchor=None):
        title=norm(title)[:160]
        a=anchor or (e.get('id') if e is not None else None) or kind+'-'+sha256(title.encode()).hexdigest()[:20]
        f={k:str(v)[:500] for k,v in (fields or {}).items()}
        if table is not None:f['_tableCandidate']=table
        return title,a[:160],content,kind,None,f
    def first_bold(e):
        x=e.xpath('./strong|./b')
        return norm(x[0].text_content()) if x else ''
    def group(starts,kind,fieldfn=lambda e,t:{}):
        out=[]
        for i,(e,title) in enumerate(starts):
            a=children.index(e);b=children.index(starts[i+1][0]) if i+1<len(starts) else len(children)
            t='\n'.join(text(x) for x in children[a:b])
            out.append(rec(e,title,t,kind,fieldfn(e,t)))
        return out
    def summary(title,kind):
        return rec(None,title,'\n'.join(text(e) for e in children),kind,{'scope':'page reference'},anchor='page')
    def tables(kind):
        out=[]
        for i,t in enumerate(d.xpath('//table[not(ancestor::table)]')):
            raw=t.xpath('.//tr[not(ancestor::table[ancestor::table])]')
            # Preserve physical cell order and span metadata; never flatten merged headers into roll semantics.
            cells=[];cut=len(raw)>100
            for tr in raw[:100]:
                row=[];cs=tr.xpath('./td|./th');cut|=len(cs)>20
                for c in cs[:20]:
                    value=norm(c.text_content());cut|=len(value)>500
                    def span(k):
                        v=c.get(k,'1');return min(100,max(1,int(v))) if v.isdigit() else 1
                    row.append({'text':value[:500],'colSpan':span('colspan'),'rowSpan':span('rowspan')})
                if row:cells.append(row)
            if not cells:continue
            title=stem+f' · 表 {i+1}'
            table={'mode':'reference-only','rows':cells,'truncated':bool(cut)}
            out.append(rec(t,title,text(t),kind,{'rowCount':len(raw),'tableIndex':i+1},table,anchor=f'dmg-table-{i}'))
        return out
    # Modern stat paragraphs: title is immediately before explicit severity+level marker.
    if modern and stem in ('陷阱','危害'):
        k='trap' if stem=='陷阱' else 'hazard';starts=[]
        for e in children:
            if e.tag!='p':continue
            t=norm(e.text_content())
            m=re.match(r'^(.{1,140}?)(妨碍|致命)\s*'+stem+r'\s*[（(](?:等级)?\s*\d+\s*[-–—~至]\s*\d+(?:级)?[）)]',t)
            if m and split_name(m[1].strip())[1]:starts.append((e,m[1].strip()))
        if starts:
            def f(e,t):
                m=re.search(r'(妨碍|致命)\s*'+stem+r'\s*[（(]([^）)]{1,50})[）)]',t)
                return {'severity':m[1],'levelRange':m[2]} if m else {}
            a=children.index(starts[0][0]);pre='\n'.join(text(e) for e in children[:a])
            return 'dmg24-'+k,[rec(None,stem,pre,'dm-procedure',anchor='page'),*group(starts,k,f),*tables('rule-table')]
    if stem=='毒药':
        starts=[]
        for e in children:
            if e.tag!='p':continue
            t=norm(e.text_content())
            if modern:
                m=re.match(r'^(.{1,140}?)[（(]\s*(\d+(?:,\d{3})*)\s*GP\s*[）)]\s*(接触|服用|吸入|损伤)型毒药',t,re.I)
            else:
                m=re.match(r'^(.{1,140}?)[（(](接触|服用|吸入|损伤)[）)][。.]?',t)
            if m and split_name(m[1].strip())[1]:starts.append((e,m[1].strip()))
        if starts:
            def f(e,t):
                if modern:
                    m=re.search(r'[（(](\d+(?:,\d{3})*)\s*GP[）)]\s*(接触|服用|吸入|损伤)型毒药',t,re.I)
                    return {'priceGP':m[1].replace(',',''),'exposure':m[2]} if m else {}
                m=re.search(r'[（(](接触|服用|吸入|损伤)[）)]',t)
                return {'exposure':m[1]} if m else {}
            a=children.index(starts[0][0]);return 'dmg-poison',[rec(None,stem,'\n'.join(text(e) for e in children[:a]),'dm-procedure',anchor='page'),*group(starts,'poison',f),*tables('rule-table')]
    if modern and stem=='环境影响':
        starts=[(e,first_bold(e)) for e in children[1:] if e.tag=='p' and first_bold(e) and split_name(first_bold(e))[1]]
        if starts:
            out=[]
            for i,(e,title) in enumerate(starts):
                a=children.index(e);b=children.index(starts[i+1][0]) if i+1<len(starts) else len(children)
                k='dm-procedure' if split_name(title)[0]=='位面效应' else 'environment'
                out.append(rec(e,title,'\n'.join(text(x) for x in children[a:b]),k))
            return 'dmg24-environment',[rec(None,stem,'\n'.join(text(e) for e in children[:children.index(starts[0][0])]),'dm-procedure',anchor='page'),*out]
    if modern and stem=='诅咒与魔法疫病':
        starts=[]
        for e in children:
            if e.tag!='p':continue
            t=norm(e.text_content());m=re.match(r'^(.{1,140}?)\s*魔法疫病',t)
            if m and e.xpath('./em[normalize-space(.)="魔法疫病"]') and split_name(m[1].strip())[1]:starts.append((e,m[1].strip()))
        if starts:return 'dmg24-contagion',[rec(None,'诅咒', '\n'.join(text(e) for e in children[:children.index(starts[0][0])]),'curse',{'scope':'general curse and contagion reference'},anchor='page'),*group(starts,'disease')]
    if not modern and stem in ('陷阱','疾病'):
        k='trap' if stem=='陷阱' else 'disease';starts=[]
        for e in children:
            if e.tag!='h4':continue
            t=norm(e.text_content())
            if k=='trap':
                m=re.match(r'^(.+?)\s*(机械陷阱|魔法陷阱)$',t)
                if m:starts.append((e,m[1]))
            elif split_name(t)[1]:starts.append((e,t))
        if starts:return 'dmg14-'+k,[rec(None,stem,'\n'.join(text(e) for e in children[:children.index(starts[0][0])]),'dm-procedure',anchor='page'),*group(starts,k),*tables('rule-table')]
    if not modern and stem=='野外求生':
        names={'严寒','炎热','强风','大雨','亵渎之地','冰水','流沙','刃藤','光滑冰面','薄冰'}
        starts=[]
        for e in children:
            if e.tag!='h4':continue
            raw=norm(e.text_content());title=re.sub(r'（[^）]+）(?=[A-Za-z])',' ',raw)
            if split_name(title)[0] in names:starts.append((e,title))
        if starts:
            # Last environmental section ends at the next heading, not later foraging rules.
            out=[]
            for e,title in starts:
                a=children.index(e);b=next((i for i in range(a+1,len(children)) if children[i].tag=='h4'),len(children))
                out.append(rec(e,title,'\n'.join(text(x) for x in children[a:b]),'environment',{'sourceHeading':norm(e.text_content())}))
            return 'dmg14-environment',[summary(stem,'dm-procedure'),*out,*tables('rule-table')]
    # Item metadata comes from explicit descriptor directly adjacent to title.
    is_items=(modern and '魔法物品详述' in parts and len(parts)>=5) or (not modern and '魔法物品' in parts and len(parts)>=5 and '随机魔法物品表' not in parts)
    if is_items:
        starts=[];descs={}
        for i,e in enumerate(children):
            if modern and e.tag=='h6':
                following=children[i+1] if i+1<len(children) else None
                em=following.xpath('./em|./i') if following is not None else []
                starts.append((e,norm(e.text_content())));descs[e]=norm(em[0].text_content()) if em else ''
            elif not modern and e.tag=='p' and first_bold(e):
                em=e.xpath('./em|./i')
                if em and re.search(r'普通|珍稀|稀有|传说|神器|罕见',norm(em[0].text_content())):
                    starts.append((e,first_bold(e)));descs[e]=norm(em[0].text_content())
            elif not modern and (e.tag=='strong' or (e.tag=='font' and e.xpath('./strong'))) and i+2<len(children) and children[i+1].tag=='br' and children[i+2].tag in ('em','i'):
                starts.append((e,norm(e.text_content())));descs[e]=norm(children[i+2].text_content())
        if starts:
            def f(e,t):
                desc=descs.get(e,'');r=list(dict.fromkeys(re.findall(r'多种稀有度|非普通|极珍稀|极稀有|非常稀有|珍稀|罕见|稀有|普通|传说|神器',desc)))
                out={'category':parts[3],'descriptor':desc,'rarity':' / '.join(r),'attunement':'required' if re.search(r'需[^）)]{0,30}同调',desc) else ('not-stated' if desc else 'unknown')}
                c=re.search(r'(?:具有|拥有|含有|有)\s*(\d+)\s*(?:发|次|点)?\s*充能',t)
                if c:out['chargeCountCandidate']=c[1]
                return out
            return 'dmg-magic-item',group(starts,'magic-item',f)
    # Encounter pages and treasure tables are reference-only; no automatic roll.
    if '遭遇' in stem and (modern and '4.创建冒险' in parts or not modern and '冒险' in parts):
        return 'dmg-encounter',[summary(stem,'encounter'),*tables('rule-table')]
    if modern and parts[1]=='7.宝藏' and ('随机魔法物品' in parts or stem in ('宝藏主题','第七章：宝藏','钱币','宝石','艺术品','贸易货品','贸易金属条')) or not modern and '宝藏' in parts and ('随机宝藏' in parts or '随机魔法物品表' in parts or stem in ('随机宝藏','宝藏类型','其他奖励')):
        return 'dmg-treasure',[summary(stem,'treasure'),*tables('rule-table')]
    if stem in ('追逐','恐惧与精神压力','疯狂','休息变体','经验值','被诅咒的物品','诅咒物品','同调','魔法物品的稀有度','魔法物品的类别','魔法物品类别','激活魔法物品','激活物品','稀有度','冒险奖励','角色升级','奖励魔法物品'):
        k='curse' if stem in ('被诅咒的物品','诅咒物品') else 'dm-procedure'
        return 'dmg-procedure',[summary(stem,k),*tables('rule-table')]
    return None
