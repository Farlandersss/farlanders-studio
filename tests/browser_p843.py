import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P843_URL','http://127.0.0.1:8792/')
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
  click(p,'▶ 开始试玩：白潮灯塔');click(p,'接受委托');click(p,'前往灯塔')
  assert p.get_by_role('button',name='击败守卫后进入灯室',exact=False).is_disabled()
  click(p,'进入战术地图');click(p,'开始模组遭遇：灯塔底层 · 晶机守卫')
  r=save(p);assert r['vtt']['turn']==r['characters'][0]['id'];click(p,'格 4,2');click(p,'结束英雄回合');click(p,'自动执行敌方回合（本地）')
  r=save(p);assert r['vtt']['turn']==r['characters'][0]['id'];assert r['vtt']['tokens'][1]['actionState'][0]['used']==1;assert r['characters'][0]['currentHP']<r['vtt']['tokens'][0]['maxHP']
  wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");click(p,'战术地图')
  p.evaluate('window.__dieValue=119');click(p,'铜壳晶机 5,2');assert save(p)['vtt']['status']=='victory'
  click(p,'继续冒险剧情');click(p,'接回晶核，点亮灯塔');r=save(p);assert r['adventure']['history'][-2]['victoryMap']=='tower-map';assert r['adventure']['history'][-1]['choiceId']=='repair'
  assert p.get_by_text('此路线到达结局。').is_visible();assert p.get_by_text('点亮灯塔 · 已完成').is_visible()
  p.locator('#import').set_input_files({'name':'completed.json','mimeType':'application/json','buffer':json.dumps(r).encode()});idle(p);assert p.get_by_text('此路线到达结局。').is_visible()
  click(p,'▶ 开始试玩：白潮灯塔');click(p,'接受委托');click(p,'调查旧仓库');click(p,'记下维修口令，前往灯塔');click(p,'报出维修口令');click(p,'接回晶核，点亮灯塔');assert p.get_by_text('此路线到达结局。').is_visible()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: quickstart WASM, actual enemy action, local full turn, offline combat victory and quest, save/import and peaceful route',flush=True);b.close()
