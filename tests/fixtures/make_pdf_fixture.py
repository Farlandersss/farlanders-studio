from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from pathlib import Path
import hashlib,json
root=Path(__file__).resolve().parents[2]; pdf=root/'tests/fixtures/clockwork-workshop.pdf'
c=canvas.Canvas(str(pdf),pagesize=(612,792),invariant=1)
c.setFont('Helvetica-Bold',24); c.drawString(72,720,'The Clockwork Workshop')
c.setFont('Helvetica',12)
for i,t in enumerate(['Original Farlanders test adventure.','Mira, a repairer, asks you to disable a runaway automaton.','The workshop contains six impassable workbenches.','Automaton: HP 9, AC 12, speed 30 ft. Attack +3, 1d4+1.','After the encounter, return to Mira.']):
 c.drawString(72,680-i*22,t)
c.showPage();c.setFont('Helvetica-Bold',20);c.drawString(72,650,'Workshop tactical plan | 10 x 8')
c.setFillColor(HexColor('#e2d4b5')); c.rect(72,192,480,384,fill=1,stroke=0)
for x in range(10):
 for y in range(8):
  c.setFillColor(HexColor('#bca981' if (x+y)%2 else '#ceb98e'));c.rect(72+x*48,192+(7-y)*48,48,48,fill=1,stroke=0)
walls=[dict(x=4,y=y) for y in (1,2,4,5,6,7)]
for p in walls:
 c.setFillColor(HexColor('#6e5841'));c.rect(72+p['x']*48+3,192+(7-p['y'])*48+3,42,42,fill=1,stroke=0)
c.setStrokeColor(HexColor('#8b7756'));c.setLineWidth(.4)
for x in range(11):c.line(72+x*48,192,72+x*48,576)
for y in range(9):c.line(72,192+y*48,552,192+y*48)
c.showPage();c.save()
source=lambda p,n:dict(document=pdf.name,page=p,note=n)
module=dict(format='farlanders-module',schema=3,id='clockwork-workshop',version='1.0.0',title='发条工坊',author='Farlanders Studio',description='原创 P8 战术模组验收案例。',world='齿轮城的维修工坊。',start='workshop',flags=[],quests=[],npcs=[dict(id='mira',name='米拉',description='维修师，请你帮助停下失控的木偶。')],scenes=[dict(id='workshop',title='发条工坊',location='齿轮城',text='米拉请求你关闭失控的木偶。',x=28,y=50,npcs=['mira'],choices=[dict(id='return',label='返回米拉处',to='gate',conditions=[],effects=[],result='你返回维修师身边。')]),dict(id='gate',title='维修师门口',location='齿轮城',text='米拉正在等待消息。',x=72,y=50,npcs=['mira'],choices=[])],cartography=dict(maps=[dict(id='workshop-map',sceneId='workshop',title='工坊平面图',width=10,height=8,feetPerCell=5,blocked=walls,heroSpawn=dict(x=1,y=3),enemies=[dict(templateId='automaton',cell=dict(x=7,y=3))],source=source(2,'人工标注障碍及出生点'))],enemies=[dict(id='automaton',name='失控木偶',hp=9,ac=12,initiative=0,speed=30,attack=dict(bonus=3,count=1,sides=4,damageBonus=1),source=source(1,'原创测试数值；先攻为验收配置'))]))
recipe=dict(sha256=hashlib.sha256(pdf.read_bytes()).hexdigest(),module=module,crops=[dict(mapId='workshop-map',page=2,crop=[72/612,216/792,552/612,600/792],note='人工核对 10×8 格地图裁切范围')])
(root/'examples/p8-workshop-recipe.json').write_text(json.dumps(recipe,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
