import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from rule_library import parse_document
from dmg_adapter import mechanics
def parse(markup,path):
 return parse_document(('<html><body>'+markup+'</body></html>').encode(),path,'unknown','xingchen')
class DMG(unittest.TestCase):
 def test_modern_trap_mixed_markup(self):
  rows=parse('<p>目录</p><p><strong>雾铃 Mist Bell妨碍陷阱（1-4级）</strong><br><b>触发：</b>角色踏入区域<br><b>持续时间：</b>立即</p><p>DC 13的敏捷豁免，失败受到（2d6）火焰伤害。</p><p>云网 Cloud Net<strong>致命陷阱（等级5-10）</strong><br>触发：测试</p><p>DC 14的感知（察觉）检定。</p>','城主指南2024/3.地下城主工具箱/陷阱.htm')
  traps=[e for e in rows if e['kind']=='trap'];self.assertEqual(len(traps),2)
  a=traps[0]['effectCandidates'];self.assertEqual(a['mode'],'reference-only');self.assertEqual(a['checks'],[{'dc':13,'ability':'dex','kind':'save'}]);self.assertEqual(a['damage'][0]['count'],2);self.assertIn('立即',a['duration']);self.assertEqual(traps[1]['effectCandidates']['checks'][0]['skill'],'察觉')
 def test_damage_no_inference_and_legacy(self):
  m=mechanics('掷1d20决定事件。DC 12的体质豁免；（1d4+2）点毒素伤害。DC 99的敏捷豁免。')
  self.assertEqual(len(m['checks']),1);self.assertEqual(len(m['damage']),1);self.assertEqual(m['damage'][0],{'count':1,'sides':4,'modifier':2,'damageType':'poison'})
  self.assertEqual(mechanics('DC 11；随机掷2d6')['checks'],[])
 def test_poison_modes(self):
  r=parse('<p>原创梦露 Dream Dew（10GP） <em>服用型毒药</em>DC 12的体质豁免。</p>','城主指南2024/3.地下城主工具箱/毒药.htm')
  e=next(x for x in r if x['kind']=='poison');self.assertEqual(e['fields']['exposure'],'服用');self.assertEqual(e['fields']['priceGP'],'10')
 def test_magic_metadata(self):
  r=parse('<h6>云杖 Cloud Wand</h6><p><em>魔杖，非普通（需同调）</em>拥有3发充能。</p>','城主指南2024/7.宝藏/魔法物品详述/魔杖/非普通.htm')[0]
  self.assertEqual(r['kind'],'magic-item');self.assertEqual(r['fields']['rarity'],'非普通');self.assertEqual(r['fields']['attunement'],'required');self.assertEqual(r['fields']['chargeCountCandidate'],'3')
 def test_old_font_magic_item(self):
  r=parse('<font><strong>云权杖 Cloud Rod</strong></font><br><em>权杖，珍稀（需同调）</em><br>原创。','城主指南/宝藏/魔法物品/权杖/多种稀有度.htm')[0]
  self.assertEqual(r['kind'],'magic-item');self.assertEqual(r['edition'],'2014')
 def test_table_reference_preserves_spans(self):
  rows=parse('<p>原创表</p><table><tr><th colspan="2">测试</th></tr><tr><td>甲</td><td>乙</td></tr></table>','城主指南2024/7.宝藏/宝石.htm')
  t=next(e['tableCandidate'] for e in rows if e['kind']=='rule-table')
  self.assertEqual(t['mode'],'reference-only');self.assertEqual(t['rows'][0][0]['colSpan'],2);self.assertFalse(t['truncated'])
 def test_no_cross_book_promotion(self):
  r=parse('<p>原创梦露 Dream Dew（10GP） <em>服用型毒药</em>DC 12的体质豁免。</p>','第三方/毒药.htm')
  self.assertFalse(any(e['kind']=='poison' for e in r))
if __name__=='__main__':unittest.main()
