import sys,unittest,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'tools'))
from rule_library import parse_document
from audit_rule_library import audit
def parse(markup,path):
    return parse_document(('<html><body>'+markup+'</body></html>').encode(),path,'unknown','xingchen')
class Xingchen(unittest.TestCase):
    def test_spells_nested_and_bilingual(self):
        rows=parse('<h4 id="Clock_Ping">齿鸣｜Clock Ping</h4><p>施法时间：1 动作<br>施法距离：10尺<br>法术成分：V<br>持续时间：瞬间</p><h5>附属幻影</h5><p>测试幻影</p><h4 id="Copper_Hum">铜吟｜Copper Hum</h4><p>施法时间：1 动作</p>','玩家手册2024/法术详述/1环.htm')
        self.assertEqual(len(rows),2);self.assertEqual(rows[0]['name'],'齿鸣');self.assertIn('Clock Ping',rows[0]['aliases']);self.assertIn('测试幻影',rows[0]['text']);self.assertEqual(rows[0]['fields']['level'],'1')
    def test_stat_table_and_action_scope(self):
        markup='<div class="stat-block"><h5 id="Copper_Crawler">铜爬虫 Copper Crawler</h5><table><tr><td>AC 11</td><td>先攻 +1</td></tr><tr><td>HP 7</td></tr><tr><td>速度 25尺</td></tr></table><table><tr><td>力量</td><td>12</td><td>+1</td><td>+3</td><td>敏捷</td><td>12</td><td>+1</td><td>+1</td></tr><tr><td>体质</td><td>10</td><td>+0</td><td>+0</td><td>智力</td><td>8</td><td>-1</td><td>-1</td><td>感知</td><td>10</td><td>0</td><td>0</td><td>魅力</td><td>6</td><td>-2</td><td>-2</td></tr></table><h6>特质Traits</h6><p>近战攻击检定：+8，触及5尺。命中：6（1d6+2）</p><h6>动作Actions</h6><p>近战攻击检定：+3，触及5尺。命中：3（1d4+1）。</p><h6>传奇动作Legendary Actions</h6><p>近战攻击检定：+9，触及5尺。命中：9（1d8+4）。</p></div>'
        row=parse(markup,'怪物图鉴2025/原创.htm')[0];s=row['stats'];self.assertEqual(len(s['abilities']),6);self.assertEqual(s['initiative'],1);self.assertEqual(s['attacks'],[dict(bonus=3,count=1,sides=4,damageBonus=1)]);self.assertIn('str:+3',row['fields']['saveBonuses'])
    def test_feats(self):
        rows=parse('<h2>测试目录</h2><p><b>铜匠 Copper Artisan</b><i>起源专长</i></p><ul><li>原创效果</li></ul><p><b>复选Repeatable。</b>测试</p><p><strong>云匠 Cloud Artisan</strong><em>通用专长（先决：等级4+）</em>效果</p>','玩家手册2024/专长/测试.htm')
        self.assertEqual([r['name'] for r in rows],['铜匠','云匠']);self.assertIn('原创效果',rows[0]['text']);self.assertIn('等级4+',rows[1]['fields']['categoryAndPrerequisites'])
    def test_tools_and_magic_items(self):
        rows=parse('<p><b>铸云工具 Cloud Tools (12GP)</b></p><table><tr><td>属性：智力</td><td>重量：9磅</td></tr><tr><td>操作：试验</td></tr></table>','玩家手册2024/装备/工匠工具.htm')
        self.assertEqual(rows[0]['aliases'],['Cloud Tools']);self.assertEqual(rows[0]['fields']['cost'],'12GP');self.assertEqual(rows[0]['fields']['weight'],'9磅')
        rows=parse('<h6>云杖 Cloud Wand</h6><p>原创说明</p><h6>雾杖 Mist Wand</h6><p>原创说明2</p>','城主指南2024/魔法物品/杖.htm')
        self.assertEqual(len(rows),2)
    def test_class_levels(self):
        markup='<h1>测试职业 Test Class</h1><p>说明</p><h3>职业特性</h3><table><tr><th>等级</th><th>熟练</th><th>特性</th></tr>'+''.join(f'<tr><td>{i}</td><td>+2</td><td>原创特性</td></tr>' for i in range(1,21))+'</table><p><b>1级：齿轮</b>说明</p>'
        rows=parse(markup,'玩家手册2024/角色职业/测试.htm')
        self.assertEqual(len(rows),22);self.assertEqual(len(set(r['id'] for r in rows)),22);self.assertEqual(sum(r['fields'].get('scope')=='level table reference' for r in rows),20)
    def test_source_family_and_edition(self):
        for path,family,ed in [('怪物图鉴/测试.htm','core','2014'),('其他/新UA/2024/测试.htm','playtest','unknown'),('第三方/2024/测试.htm','third-party','unknown')]:
            r=parse('<p>测试</p>',path)[0];self.assertEqual((r['sourceFamily'],r['edition']),(family,ed))
    def test_audit_no_source_text(self):
        with tempfile.TemporaryDirectory() as t:
            p=Path(t)/'玩家手册2024/法术详述/1环.htm';p.parent.mkdir(parents=True);p.write_text('<h4>秘密名称</h4><p>秘密原文</p>')
            r=audit(Path(t),'xingchen','unknown');self.assertEqual(r['summary']['files'],1);self.assertEqual(r['issues']['spell-fields-incomplete'],1);self.assertNotIn('秘密原文',str(r))
if __name__=='__main__':unittest.main()
