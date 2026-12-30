import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P7_URL','http://127.0.0.1:8770/')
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
  # Deterministic test-only roll injection; production still crypto RNG.
  ctx.add_init_script("const original=crypto.getRandomValues.bind(crypto); crypto.getRandomValues=function(a){if(a instanceof Uint32Array&&a.length===1){a[0]=119;return a}return original(a)}")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(URL)
  wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'模组工坊');click(p,'载入 P8 地图示例');click(p,'战术地图');assert p.locator('.cart-grid.raster-map').count()==1;click(p,'编辑格 0,0');click(p,'编辑格 0,0');click(p,'校验战术地图');assert '通过' in p.locator('#notice').inner_text();click(p,'保存模组');click(p,'开始冒险');click(p,'角色队伍');click(p,'＋ 创建角色');p.locator('#hero-name').fill('试炼者');p.locator('#first').select_option('Fighter');click(p,'确认创建');wait(p,"document.querySelector('#results').textContent.includes('HP 上限')")
  race=p.get_by_label('Race',exact=True);human=race.locator('option').filter(has_text='Human').first.get_attribute('value');race.select_option(human);idle(p)
  click(p,'战术地图');click(p,'开始模组遭遇：工坊平面图');assert p.locator('#vtt-content .vtt-grid.raster-map').count()==1,(p.locator('#notice').inner_text(),p.locator('#vtt-content').inner_text());wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')")
  click(p,'格 4,3');assert '移动剩余 15 尺' in p.locator('#vtt-content').inner_text()
  click(p,'格 9,7');assert '超过' in p.locator('#notice').inner_text();assert '移动剩余 15 尺' in p.locator('#vtt-content').inner_text()
  click(p,'结束英雄回合');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：失控木偶')")
  assert 'base64' not in p.get_by_label('AI 地图提示词').input_value();snap=save(p);assert snap['adventure']['definition']['schema']==3;enemy=next(t['id'] for t in snap['vtt']['tokens'] if t['side']=='enemy');hero=snap['characters'][0]['id'];ai(p,{'type':'move','actor':enemy,'to':{'x':5,'y':3}})
  ai(p,{'type':'attack','actor':enemy,'target':hero});assert save(p)['characters'][0]['currentHP']<snap['characters'][0]['currentHP']
  ai(p,{'type':'endTurn','actor':enemy});wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')")
  # Reload offline in the middle of an encounter.
  wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");click(p,'战术地图');click(p,'失控木偶 5,3');assert '胜利' in p.locator('#vtt-content').inner_text();assert p.locator('#vtt-content .vtt-grid.raster-map').count()==1
  result=save(p);assert result['vtt']['status']=='victory' and result['vtt']['tokens'][1]['hp']==0 and 'combat' not in result['play']
  p.locator('#import').set_input_files({'name':'roundtrip.json','mimeType':'application/json','buffer':json.dumps(result).encode()});idle(p);click(p,'战术地图');assert '胜利' in p.locator('#vtt-content').inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  p.screenshot(path='/tmp/fs-p8-'+name.replace(' ','-')+'.png');print(name,'PASS: reviewed PDF map, editor, WASM, manual JSON AI, offline reload, victory, import/export and viewport',flush=True);b.close()
