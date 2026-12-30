import json,os
from playwright.sync_api import sync_playwright
URL=os.environ.get('P6_URL','http://127.0.0.1:8769/')
def wait(p,e):p.wait_for_function(e,timeout=30000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,n):p.get_by_role('button',name=n,exact=True).click();idle(p)
def scene(p,n):wait(p,"document.querySelector('#story-content h2')?.textContent==="+json.dumps(n)+" && !document.querySelector('.workspace').inert")
def save(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
with sync_playwright() as p:
 for name,opts in [('iPhone 13',p.devices['iPhone 13']),('iPad Mini',p.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(URL)
  wait(page,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(page,'模组工坊');click(page,'载入沙盒测试');click(page,'校验模组');assert '校验通过' in page.locator('#notice').inner_text()
  click(page,'保存模组');click(page,'关闭编辑器');page.locator('#module-list article').filter(has=page.get_by_role('heading',name='玻璃河谷',exact=True)).get_by_role('button',name='开始冒险').click();scene(page,'河谷市集')
  assert '00:00' in page.locator('#story-content').inner_text();assert '维护款被误记' not in page.locator('#story-content').inner_text()
  click(page,'领取：追查旧契约');click(page,'前往旧档案馆');scene(page,'旧档案馆');click(page,'查阅契约');assert '维护款被误记' in page.locator('#story-content').inner_text();click(page,'返回市集');scene(page,'河谷市集')
  for _ in range(3):click(page,'等待一小时')
  assert '河谷涨水' in page.locator('#story-content').inner_text();click(page,'领取：修复水渠');click(page,'前往水渠');scene(page,'山间水渠');assert page.get_by_role('button',name='修复水渠 尚未满足条件').is_disabled();assert page.get_by_role('button',name='绕行高地，修复水渠').is_enabled()
  wait(page,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);page.reload();scene(page,'山间水渠');click(page,'绕行高地，修复水渠');click(page,'返回市集');click(page,'领取：恢复信号');click(page,'前往信号台');click(page,'校准信号');click(page,'返回市集');click(page,'参加议事会');scene(page,'河谷议事会')
  out=save(page);assert out['adventure']['definition']['sandbox']['events'][0]['id']=='flood-arrives';page.locator('#import').set_input_files({'name':'roundtrip.json','mimeType':'application/json','buffer':json.dumps(out).encode()});scene(page,'河谷议事会');out2=save(page);assert out2['adventure']==out['adventure'] and out2['id']!=out['id']
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: authored fixture, timed branch, hidden clue, offline continuation, roundtrip, layout',flush=True);b.close()
