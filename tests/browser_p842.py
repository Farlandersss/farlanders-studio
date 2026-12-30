import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P842_URL','http://127.0.0.1:8791/')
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
  click(p,'＋ 新建');p.locator('#campaign-name').fill('P842 Browser');click(p,'创建战役');click(p,'＋ 创建角色');p.locator('#hero-name').fill('试炼者');p.locator('#first').select_option('Cleric');click(p,'确认创建');wait(p,"document.querySelector('#results').textContent.includes('HP 上限')")
  race=p.get_by_label('Race',exact=True);race.select_option(race.locator('option').filter(has_text='Human').first.get_attribute('value'));idle(p)
  click(p,'准备：Shield of Faith · Cleric')
  click(p,'战术地图');click(p,'开始专注与反应训练遭遇');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')")
  click(p,'读取可施放法术');sel=p.get_by_label('施法选择');sel.select_option(sel.locator('option').filter(has_text='Shield of Faith').first.get_attribute('value'))
  click(p,'试炼者 1,3');click(p,'确认施法');r=save(p);hero=r['characters'][0]['id'];assert r['play']['combat']['bonus'] and not r['play']['combat']['action'];assert r['vtt']['tactics']['focus']['caster']==hero
  click(p,'结束英雄回合');enemy=r['vtt']['tokens'][1]['id'];ai(p,{'type':'move','actor':enemy,'to':{'x':4,'y':3}})
  assert p.get_by_role('button',name='发动借机攻击').is_visible();assert p.get_by_label('AI 地图提示词').count()==0
  pending=save(p);assert pending['vtt']['tactics']['pending']['mover']==enemy
  wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");click(p,'战术地图')
  assert save(p)['vtt']==pending['vtt'];p.evaluate('window.__dieValue=119');click(p,'发动借机攻击');r=save(p)
  assert 'pending' not in r['vtt']['tactics'];assert r['vtt']['tokens'][1]['cell']=={'x':4,'y':3};assert r['vtt']['tokens'][1]['hp']<24 and hero in r['play']['combat']['reactionUsed'];assert not r['play']['combat']['action']
  click(p,'主动解除专注');assert 'focus' not in save(p)['vtt']['tactics']
  p.locator('#import').set_input_files({'name':'pending.json','mimeType':'application/json','buffer':json.dumps(pending).encode()});idle(p);click(p,'战术地图');assert p.get_by_role('button',name='放弃借机攻击').is_visible();click(p,'放弃借机攻击');r=save(p);assert r['vtt']['tokens'][1]['hp']==24 and not r['play']['combat']['reactionUsed']
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: real WASM, bonus-action spell, concentration, AI JSON move interrupted, pending saved offline, reaction resume, focus dismissal, import and decline',flush=True);b.close()
