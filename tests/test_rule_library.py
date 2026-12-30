import unittest,sys,tempfile,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/'tools'))
from rule_library import parse_document,make_pack,parse_stats,edition
class Rules(unittest.TestCase):
 def test_fixture(self):
  p,fail,n=make_pack(root/'tests/fixtures/rule-library','test','unknown');self.assertEqual(n,7);self.assertFalse(fail);self.assertEqual(set(e['kind'] for e in p['entries']),{'monster','class','feat','spell','equipment','rule'})
  m=next(e for e in p['entries'] if e['kind']=='monster' and e['edition']=='2024');self.assertEqual(m['stats']['hp'],9);self.assertEqual(m['stats']['attacks'][0]['sides'],4);self.assertEqual(len(m['stats']['abilities']),6);self.assertNotIn('throw new Error',m['text']);self.assertIn('Copper Cog Guard',m['aliases'])
  s=next(e for e in p['entries'] if e['kind']=='spell');self.assertEqual(s['fields']['duration'],'瞬间');gear=next(e for e in p['entries'] if e['name']=='维修工具');self.assertEqual(gear['fields']['cost'],'5 gp');self.assertEqual(gear['fields']['weight'],'2 磅')
 def test_editions(self):
  self.assertEqual(edition('玩家手册2024/foo.htm','2014'),'2024');self.assertEqual(edition('怪物图鉴/foo.htm','unknown'),'unknown');self.assertEqual(edition('MM25/x.htm','2014'),'2024')
 def test_initiative(self):
  s=parse_stats('护甲等级：10 生命值：3 敏捷14（+2） 速度：20尺');self.assertEqual(s['initiative'],2);self.assertEqual(s['initiativeBasis'],'dex-base-only')
  s=parse_stats('护甲等级：10 生命值：3 感知60 速度：20尺');self.assertIsNone(s['initiative']);self.assertNotIn('wis',s['abilities'])
 def test_no_cross_block(self):
  s=parse_stats('AC 11 HP 8 AC 17 HP 30 Speed 30 ft.');self.assertEqual(s['hp'],8);self.assertIsNone(s['speed'])
 def test_word_heading(self):
  data='<html><body><p style="mso-outline-level:3">原创专长 Original Feat</p><p>仅测试</p></body></html>'.encode()
  e=parse_document(data,'专长/test.htm','2014')[0];self.assertEqual(e['name'],'原创专长');self.assertEqual(e['aliases'],['Original Feat'])
 def test_source_hash(self):
  p=root/'tests/fixtures/rule-library/玩家手册2024/法术详述/0环.htm';a=parse_document(p.read_bytes(),'玩家手册2024/法术详述/0环.htm','unknown')[0];b=parse_document(p.read_bytes()+b' ','玩家手册2024/法术详述/0环.htm','unknown')[0];self.assertEqual(a['id'],b['id']);self.assertNotEqual(a['source']['sha256'],b['source']['sha256'])
if __name__=='__main__':unittest.main()
