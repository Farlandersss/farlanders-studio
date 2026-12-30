"""Directory-based source metadata; not an authority on publication or license."""
import re
from pathlib import PurePosixPath
CORE={'玩家手册','玩家手册2024','怪物图鉴','怪物图鉴2025','城主指南','城主指南2024'}
SUPPLEMENTS=set('万象无常书|剑湾冒险者指南|印记城与外域|启封奥秘|塔莎的万事坩埚|塞洛斯之神话奥德赛|多元宇宙的怪物|巨人之荣耀|布布的星界怪兽展|拉尼卡公会长指南|斯翠海文：混沌研习|星界冒险者指南|珊娜萨的万事指南|瓦罗怪物指南|艾伯伦寻路者指南|艾伯伦：从终末战争中崛起|艾伯伦：奇械锻炉|艾奎兹玄有限责任公司|范·里希腾的鸦阁魔域指南|费资本的巨龙宝库|魔邓肯的众敌卷册|龙枪：龙后之影'.split('|'))
def source_metadata(path):
    parts=path.split('/');book=parts[0] if len(parts)>1 else '(root)'
    if book in CORE:group='core'
    elif book in SUPPLEMENTS:group='supplement'
    elif book=='模组':group='adventure'
    elif book=='速查':group='index'
    elif book=='第三方':group='third-party'
    elif book in ('其他','被遗忘的国度','DNDBeyond','贤者谏言2025','莫提的位面游记','荒洲探险家指南','魔兽世界','鸦阁魔域：魔障深藏'):group='mixed'
    else:group='unknown'
    stem=PurePosixPath(path).stem
    role='index' if group=='index' or re.search(r'速查|法术列表|术语速查',stem) else ('adventure' if group=='adventure' else 'reference')
    return {'sourceBook':book,'sourceGroup':group,'sourceRole':role}
