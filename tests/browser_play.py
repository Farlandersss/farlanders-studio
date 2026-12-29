import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P4_URL','http://127.0.0.1:8774/')
def wait(p,expr):p.wait_for_function(expr,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,name):p.get_by_role('button',name=name,exact=True).click();idle(p)
def saved(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
def play(p):p.locator('[data-tab=play]').click()
with sync_playwright() as pw:
 for name,opts in [('iPhone 13',pw.devices['iPhone 13']),('iPad Mini',pw.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL)
  wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'＋ 新建');p.locator('#campaign-name').fill('Battle Lab');p.locator('#campaign-form button').click();idle(p)
  click(p,'＋ 创建角色');p.locator('#hero-name').fill('Aster');p.locator('#build').click();wait(p,"document.querySelector('#results').textContent.includes('HP 上限') && !document.querySelector('.workspace').inert")
  play(p);click(p,'查看资源');assert '1环 2/2' in p.locator('#play-content').inner_text()
  click(p,'消耗法术位');click(p,'消耗法术位');click(p,'消耗法术位');assert '不可用' in p.locator('#notice').inner_text()
  click(p,'调整物品');p.locator('#play-enemy-init').fill('-20');p.locator('#play-enemy-hp').fill('100');click(p,'开始战斗')
  assert '当前回合：Aster' in p.locator('#play-content').inner_text(),p.locator('#notice').inner_text()
  p.locator('#play-bonus').fill('40');click(p,'掷骰并结算攻击');one=saved(p);assert one['play']['combat']['action'] is True
  click(p,'掷骰并结算攻击');assert '已使用' in p.locator('#notice').inner_text();assert saved(p)['revision']==one['revision']
  p.locator('#play-amount').fill('3');p.locator('#play-actor').select_option(one['characters'][0]['id']);click(p,'承受伤害');two=saved(p);assert two['characters'][0]['currentHP']==one['characters'][0]['currentHP']-3
  p.evaluate('navigator.serviceWorker.ready');wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");play(p)
  assert saved(p)['play']==two['play'];assert '主要动作：已用' in p.locator('#play-content').inner_text()
  click(p,'下一回合');click(p,'下一回合');assert '第 2 轮' in p.locator('#play-content').inner_text()
  click(p,'结束战斗');click(p,'完成长休');click(p,'查看资源');assert '1环 2/2' in p.locator('#play-content').inner_text();out=saved(p);assert out['characters'][0]['currentHP']==one['characters'][0]['currentHP'];assert out['play']['heroes'][one['characters'][0]['id']]['items'][0]['quantity']==1
  p.locator('[data-tab=party]').click();assert int(p.locator('#hp').input_value())==out['characters'][0]['currentHP']
  p.locator('#import').set_input_files({'name':'p4.json','mimeType':'application/json','buffer':json.dumps(out).encode()});wait(p,"document.querySelector('#title').textContent.includes('导入') && !document.querySelector('.workspace').inert");copy=saved(p);assert copy['id']!=out['id'] and copy['play']==out['play']
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS actual WASM resource, overspend rejection, battle, action budget, offline reload, long rest, inventory, import',flush=True);b.close()
