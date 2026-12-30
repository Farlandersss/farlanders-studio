import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from rule_library import parse_document
def parse(markup,path):
 return parse_document(('<html><body>'+markup+'</body></html>').encode(),path,'unknown','xingchen')
class Entities(unittest.TestCase):
 def test_background(self):
  r=parse('<h3 id="SkySmith">云匠 Sky Smith</h3><p><b>属性值：</b>敏捷<br><b>专长：</b>自创<br><b>技能熟练：</b>试验<br><b>工具熟练：</b>云锤<br><b>装备：</b>云锤</p>','玩家手册2024/角色起源/背景/云匠.htm')[0]
  self.assertEqual((r['kind'],r['name'],r['edition'],r['sourceBook']),('background','云匠','2024','玩家手册2024'));self.assertEqual(len(r['fields']),5)
 def test_species(self):
  r=parse('<h2>雾民 Mist Folk</h2><p><b>生物类型：</b>测试<br><b>体型：</b>中型<br><b>速度：</b>25尺</p>','玩家手册2024/角色起源/种族/雾民.htm')[0]
  self.assertEqual(r['kind'],'species');self.assertEqual(r['fields']['speed'],'25尺')
 def test_old_background_div(self):
  r=parse('<div><div>云匠Sky Smith</div><p>技能熟练项：试验</p><h4>特性</h4><p>原创</p></div>','玩家手册/个性与背景/云匠.html')[0]
  self.assertEqual((r['kind'],r['edition']),('background','2014'))
 def test_subclass_features_not_list(self):
  rows=parse('<h2>云斗者 Sky Duelist</h2><p>原创</p><p><strong>3级：云步 Cloud Step</strong>文本</p><p><strong>7级：云击 Cloud Strike</strong>文本</p>','玩家手册2024/角色职业/战士/云斗者.htm')
  self.assertEqual([x['kind'] for x in rows],['subclass','class-feature','class-feature']);self.assertEqual(rows[2]['fields']['level'],'7');self.assertEqual(rows[2]['fields']['parentClass'],'战士')
  rows=parse('<h2>战士法术列表 Fighter Spell List</h2><p>列表</p>','玩家手册2024/角色职业/战士/战士法术列表.htm')
  self.assertNotIn('subclass',[x['kind'] for x in rows]);self.assertEqual(rows[0]['sourceRole'],'index')
 def test_glossary(self):
  rows=parse('<h3 id="Cloud">云化 Clouding【状态】</h3><p>原创规则</p><h3 id="Mist">雾化 Misting【状态】</h3><p>原创规则</p>','玩家手册2024/术语汇编/状态.htm')
  self.assertEqual([x['kind'] for x in rows],['condition','condition']);self.assertEqual(rows[0]['aliases'],['Clouding','Cloud'])
 def test_index_and_supplement(self):
  r=parse('<p>测试</p>','速查/测试.htm')[0];self.assertEqual((r['sourceGroup'],r['sourceRole']),('index','index'))
  r=parse('<p>测试</p>','塔莎的万事坩埚/测试.htm')[0];self.assertEqual((r['sourceGroup'],r['edition']),('supplement','unknown'))
if __name__=='__main__':unittest.main()
