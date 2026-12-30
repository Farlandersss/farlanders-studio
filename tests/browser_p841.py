import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P841_URL','http://127.0.0.1:8790/')
def wait(p,e):p.wait_for_function(e,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,n):p.get_by_role('button',name=n,exact=True).click();idle(p)
def save(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
def ai(p,cmd):
 text=p.get_by_label('AI 地图提示词').input_value()
 req=json.loads(text.split('响应模板：')[-1]);req['command']=cmd
 p.get_by_label('AI 地图响应').fill(json.dumps(req));click(p,'校验并执行 AI 行动')
with sync_playwright() as pw:
 for name,opts in [('iPhone 13',pw.devices['iPhone 13']),('iPad Mini',pw.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True)
  ctx.add_init_script("const original=crypto.getRandomValues.bind(crypto); crypto.getRandomValues=function(a){if(a instanceof Uint32Array&&a.length===1){a[0]=window.__dieValue??0;return a}return original(a)}")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL)
  wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'＋ 新建');p.locator('#campaign-name').fill('P841 Browser');click(p,'创建战役');click(p,'＋ 创建角色');p.locator('#hero-name').fill('试炼者');p.locator('#first').select_option('Wizard');click(p,'确认创建');wait(p,"document.querySelector('#results').textContent.includes('HP 上限')")
  def choose(label,name):
   slot=p.get_by_label(label,exact=True).first
   value=slot.locator('option').filter(has_text=name).first.get_attribute('value')
   slot.select_option(value);idle(p)
  choose('Race','Human');choose('Cantrip (Wizard 1)','Fire Bolt');choose('Spellbook (Wizard 1)','Burning Hands')
  click(p,'准备：Burning Hands · Wizard')
  click(p,'战术地图');click(p,'开始法术训练遭遇');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')")
  click(p,'读取可施放法术');sel=p.get_by_label('施法选择');sel.select_option(sel.locator('option').filter(has_text='Burning Hands').first.get_attribute('value'))
  click(p,'普通晶像 3,3');assert p.locator('.spell-preview').count()>2
  click(p,'确认施法');result=save(p);hero=result['characters'][0]['id'];assert result['play']['heroes'][hero]['slots'][0]==1
  assert [t['hp'] for t in result['vtt']['tokens'][1:]]==[21,23,24],result['vtt']['tokens']
  wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'战术地图');assert save(p)['vtt']==result['vtt']
  click(p,'结束英雄回合')
  for t in result['vtt']['tokens'][1:]:ai(p,{'type':'endTurn','actor':t['id']})
  click(p,'读取可施放法术');sel=p.get_by_label('施法选择');sel.select_option(sel.locator('option').filter(has_text='Fire Bolt').first.get_attribute('value'))
  p.evaluate('window.__dieValue=119');click(p,'普通晶像 3,3');click(p,'确认施法');result=save(p);assert result['vtt']['tokens'][1]['hp']==1
  p.locator('#import').set_input_files({'name':'roundtrip.json','mimeType':'application/json','buffer':json.dumps(result).encode()});idle(p);click(p,'战术地图');assert save(p)['vtt']==result['vtt']
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: real WASM, spell preparation, AoE preview, slot/HP, offline, manual GPT protocol, critical, export/import, viewport',flush=True);b.close()
