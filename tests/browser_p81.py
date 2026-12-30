import os,json,subprocess,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
URL=os.environ.get('P81_URL','http://127.0.0.1:8770/')
def wait(p,e):p.wait_for_function(e,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,n):p.get_by_role('button',name=n,exact=True).click();idle(p)
def ai(p,cmd):
 text=p.get_by_label('AI 地图提示词').input_value()
 req=json.loads(text.split('响应模板：')[-1]);req['command']=cmd
 p.get_by_label('AI 地图响应').fill(json.dumps(req));click(p,'校验并执行 AI 行动')
def save(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
with sync_playwright() as pw:
 for name,opts in [('iPhone 13',pw.devices['iPhone 13']),('iPad Mini',pw.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True)
  ctx.add_init_script("const original=crypto.getRandomValues.bind(crypto); crypto.getRandomValues=function(a){if(a instanceof Uint32Array&&a.length===1){a[0]=119;return a}return original(a)}")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(URL+'pdf-review.html')
  p.locator('#file').set_input_files(root/'examples/p81-review.json');p.locator('#editor').wait_for();assert p.locator('#cols').input_value()=='10';assert p.locator('#rows').input_value()=='8';p.locator('#dark').click();assert p.locator('#grid .wall').count()==6
  p.locator('input[value=hero]').check();p.locator('[data-cell="1,3"]').click();p.locator('input[value=enemy]').check();p.locator('[data-cell="7,3"]').click()
  p.locator('#monster-select').select_option('0');assert p.locator('#hp').input_value()=='9';assert p.locator('#initiative').input_value()==''
  for key,val in [('title','P8.1 发条工坊'),('scene','工坊'),('location','齿轮城'),('npc','米拉')]:p.locator('#'+key).fill(val)
  p.locator('#copy-text').click();p.locator('#approved').check();p.locator('#export').click();assert 'initiative' in p.locator('#export-status').inner_text()
  p.locator('#initiative').fill('0');p.locator('#approved').check()
  p.locator('#cols').fill('11');p.locator('#approved').check();p.locator('#export').click();assert '校准' in p.locator('#export-status').inner_text();p.locator('#cols').fill('10');p.locator('#approved').check()
  with p.expect_download() as d:p.locator('#export').click()
  with tempfile.TemporaryDirectory() as td:
   recipe=Path(td)/'recipe.json';d.value.save_as(recipe);r=json.loads(recipe.read_text());assert r['module']['cartography']['maps'][0]['blocked']==[dict(x=4,y=y) for y in (1,2,4,5,6,7)]
   module=Path(td)/'module.json';subprocess.run(['python',str(root/'tools/pdf_ingest.py'),'assemble',str(root/'tests/fixtures/clockwork-workshop.pdf'),str(recipe),'--out',str(module)],check=True)
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');p.locator('#grid').screenshot(path='/tmp/p81-review-'+name.replace(' ','-')+'.png')
   p.goto(URL);wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");click(p,'模组工坊');p.locator('#module-import').set_input_files(module);idle(p);click(p,'保存模组');click(p,'开始冒险');click(p,'角色队伍');click(p,'＋ 创建角色');p.locator('#hero-name').fill('试炼者');p.locator('#first').select_option('Fighter');click(p,'确认创建');wait(p,"document.querySelector('#results').textContent.includes('HP 上限')")
  race=p.get_by_label('Race',exact=True);race.select_option(race.locator('option').filter(has_text='Human').first.get_attribute('value'));idle(p)
  click(p,'战术地图');click(p,'开始模组遭遇：工坊地图');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')");click(p,'格 4,3');click(p,'结束英雄回合');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：Automaton')")
  snap=save(p);enemy=next(t['id'] for t in snap['vtt']['tokens'] if t['side']=='enemy');hero=snap['characters'][0]['id'];ai(p,{'type':'move','actor':enemy,'to':{'x':5,'y':3}});ai(p,{'type':'attack','actor':enemy,'target':hero});ai(p,{'type':'endTurn','actor':enemy})
  wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");click(p,'战术地图');click(p,'Automaton 5,3');assert '胜利' in p.locator('#vtt-content').inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: candidate report -> reviewed recipe -> actual PDF crop -> schema 3 import -> WASM battle -> offline victory',flush=True);b.close()
