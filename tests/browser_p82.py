import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
URL=os.environ.get('P82_URL','http://127.0.0.1:8770/')
def wait(p,e):p.wait_for_function(e,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,n):p.get_by_role('button',name=n,exact=True).click();idle(p)
def ai(p,cmd):
 text=p.get_by_label('AI 地图提示词').input_value();req=json.loads(text.split('响应模板：')[-1]);req['command']=cmd
 p.get_by_label('AI 地图响应').fill(json.dumps(req));click(p,'校验并执行 AI 行动')
def save(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
with sync_playwright() as pw:
 for name,opts in [('iPhone 13',pw.devices['iPhone 13']),('iPad Mini',pw.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True)
  ctx.add_init_script("const original=crypto.getRandomValues.bind(crypto); crypto.getRandomValues=function(a){if(a instanceof Uint32Array&&a.length===1){a[0]=119;return a}return original(a)}")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(URL+'rule-library.html')
  p.locator('#rule-file').set_input_files(root/'examples/p82-original-rules.json');p.locator('#status').filter(has_text='导入成功').wait_for();p.reload();p.locator('#packs').filter(has_text='原创测试资源').wait_for()
  p.locator('#query').fill('Copper Cog Guard');p.locator('#kind').select_option('monster');p.locator('#exact').check();p.locator('#search').click();assert p.locator('#count').inner_text()=='1 项';p.get_by_role('button',name='查看来源').click();assert '"hp": 9' in p.locator('#entry-stats').inner_text()
  p.locator('#edition').select_option('2014');p.get_by_role('button',name='查看来源').click();assert '"hp": 17' in p.locator('#entry-stats').inner_text();assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  p.goto(URL);wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'模组工坊');click(p,'载入 P8 地图示例');click(p,'战术地图');p.get_by_label('规则库怪物名称').fill('铜齿守卫');click(p,'匹配本地规则库');assert '唯一名称匹配' in p.locator('#module-editor').inner_text();click(p,'替换当前模板（保留地图引用）');assert '人工审核' in p.locator('#notice').inner_text()
  p.get_by_label('确认 HP、AC、移动、先攻加值及所选单次近战；不执行特殊能力').check();click(p,'替换当前模板（保留地图引用）');assert '已审核来源' in p.locator('#module-editor').inner_text()
  click(p,'保存模组');click(p,'开始冒险');click(p,'角色队伍');click(p,'＋ 创建角色');p.locator('#hero-name').fill('试炼者');p.locator('#first').select_option('Fighter');click(p,'确认创建');wait(p,"document.querySelector('#results').textContent.includes('HP 上限')")
  race=p.get_by_label('Race',exact=True);race.select_option(race.locator('option').filter(has_text='Human').first.get_attribute('value'));idle(p)
  click(p,'战术地图');click(p,'开始模组遭遇：工坊平面图');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')");click(p,'格 4,3');click(p,'结束英雄回合');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：铜齿守卫')")
  snap=save(p);ref=snap['adventure']['definition']['cartography']['enemies'][0]['libraryRef'];assert ref['edition']=='2024';assert 'sourceHash' not in p.get_by_label('AI 地图提示词').input_value();enemy=next(t['id'] for t in snap['vtt']['tokens'] if t['side']=='enemy');hero=snap['characters'][0]['id']
  ai(p,{'type':'move','actor':enemy,'to':{'x':5,'y':3}});ai(p,{'type':'attack','actor':enemy,'target':hero});ai(p,{'type':'endTurn','actor':enemy})
  wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");click(p,'战术地图');click(p,'铜齿守卫 5,3');assert '胜利' in p.locator('#vtt-content').inner_text();result=save(p);assert result['vtt']['status']=='victory' and result['adventure']['definition']['cartography']['enemies'][0]['libraryRef']==ref
  p.locator('#import').set_input_files({'name':'roundtrip.json','mimeType':'application/json','buffer':json.dumps(result).encode()});idle(p);click(p,'战术地图');assert '胜利' in p.locator('#vtt-content').inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: private pack import/persistence, bilingual version filter, reviewed reference replacement, WASM, manual AI, offline victory, save roundtrip',flush=True);b.close()
