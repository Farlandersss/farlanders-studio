import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P83_URL','http://127.0.0.1:8788/')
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
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True)
  # Deterministic test-only roll injection; production still crypto RNG.
  ctx.add_init_script("const original=crypto.getRandomValues.bind(crypto); crypto.getRandomValues=function(a){if(a instanceof Uint32Array&&a.length===1){a[0]=window.__dieValue??0;return a}return original(a)}")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(URL)
  wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'＋ 新建');p.locator('#campaign-name').fill('P7 Browser');click(p,'创建战役');click(p,'＋ 创建角色');p.locator('#hero-name').fill('试炼者');p.locator('#first').select_option('Fighter');click(p,'确认创建');wait(p,"document.querySelector('#results').textContent.includes('HP 上限')")
  race=p.get_by_label('Race',exact=True);human=race.locator('option').filter(has_text='Human').first.get_attribute('value');race.select_option(human);idle(p)
  click(p,'战术地图');click(p,'开始规则训练遭遇');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')")
  snap=save(p);hero=snap['characters'][0]['id'];enemy=next(t['id'] for t in snap['vtt']['tokens'] if t['side']=='enemy')
  click(p,'格 5,3');result=save(p);assert result['vtt']['tokens'][0]['cell']=={'x':3,'y':3};assert result['characters'][0]['currentHP']==snap['characters'][0]['currentHP']-1;assert '束缚' in p.locator('#vtt-content').inner_text()
  click(p,'使用规则：训练专注');assert save(p)['play']['combat']['bonus']
  click(p,'结束英雄回合');assert '束缚（剩' not in p.locator('#vtt-content').inner_text()
  ai(p,{'type':'move','actor':enemy,'to':{'x':4,'y':3}});assert 'mist-sigil' not in p.get_by_label('AI 地图提示词').input_value()
  ai(p,{'type':'useRule','actor':enemy,'ruleId':'mist-pulse','target':hero});assert '中毒' in p.locator('#vtt-content').inner_text()
  ai(p,{'type':'endTurn','actor':enemy});wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')")
  wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'战术地图');assert '中毒' in p.locator('#vtt-content').inner_text()
  p.evaluate('window.__dieValue=119');click(p,'失控木偶 4,3');assert '胜利' in p.locator('#vtt-content').inner_text()
  result=save(p);assert result['vtt']['status']=='victory' and result['vtt']['tokens'][1]['hp']==0
  assert any(e['kind']=='expire' for e in result['vtt']['rules']['events'])
  p.locator('#import').set_input_files({'name':'roundtrip.json','mimeType':'application/json','buffer':json.dumps(result).encode()});idle(p);click(p,'战术地图');assert '胜利' in p.locator('#vtt-content').inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: WASM, trap interruption, cost, manual JSON enemy action, condition, offline reload, victory, import/export, viewport',flush=True);b.close()
