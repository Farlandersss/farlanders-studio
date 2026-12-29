import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P2_URL','http://127.0.0.1:8769/')
def wait(p,expr):p.wait_for_function(expr,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,name):p.get_by_role('button',name=name,exact=True).click();idle(p)
def scene(p,name):wait(p,"document.querySelector('#story-content h2')?.textContent==="+json.dumps(name)+" && !document.querySelector('.workspace').inert")
def download(p,selector):
 with p.expect_download() as d:p.locator(selector).click()
 return json.load(open(d.value.path()))
with sync_playwright() as p:
 for label,opts in [('iPhone 13',p.devices['iPhone 13']),('iPad Mini',p.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(URL)
  wait(page,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(page,'模组工坊');click(page,'载入原创示例');click(page,'校验模组');assert '校验通过' in page.locator('#notice').inner_text()
  click(page,'保存模组');wait(page,"document.querySelector('#module-list').textContent.includes('潮灯之约')")
  # export actual template and import independently
  with page.expect_download() as dl:click(page,'导出模组')
  module=json.load(open(dl.value.path()));assert module['id']=='lantern-tides' and len(module['scenes'])==6
  click(page,'关闭编辑器');page.locator('#module-import').set_input_files({'name':'module.json','mimeType':'application/json','buffer':json.dumps(module).encode()});idle(page)
  page.get_by_label('模组标题',exact=True).fill('潮灯重制');click(page,'保存模组');assert page.locator('#module-list article').count()==2
  # Instance from original module and from edited copy.
  click(page,'关闭编辑器');original=page.locator('#module-list article').filter(has=page.get_by_role('heading',name='潮灯之约',exact=True))
  original.get_by_role('button',name='开始冒险').click();scene(page,'雾港码头')
  first_id=page.evaluate("document.querySelector('#campaigns button.active').dataset.campaign")
  click(page,'接受委托，去修造铺调查');scene(page,'旧钟修造铺');assert '进行中' in page.locator('#story-content').inner_text()
  click(page,'记录线索，前往潮洞');scene(page,'回声潮洞')
  click(page,'模组工坊');original=page.locator('#module-list article').filter(has=page.get_by_role('heading',name='潮灯之约',exact=True))
  original.get_by_role('button',name='编辑').click();idle(page)
  # Change saved template after first campaign was created; first instance must remain frozen.
  page.get_by_label('版本',exact=True).fill('2.0.0');click(page,'保存模组');click(page,'关闭编辑器')
  # start second instance from updated version, alternate branch
  original=page.locator('#module-list article').filter(has=page.get_by_role('heading',name='潮灯之约',exact=True))
  original.get_by_role('button',name='开始冒险').click();scene(page,'雾港码头');assert 'v2.0.0' in page.locator('#story-content').inner_text()
  second_id=page.evaluate("document.querySelector('#campaigns button.active').dataset.campaign");assert first_id!=second_id
  click(page,'暂不接受，离开码头');scene(page,'未尽的旅程')
  page.locator(f'#campaigns button[data-campaign="{first_id}"]').click();scene(page,'回声潮洞');assert 'v1.0.0' in page.locator('#story-content').inner_text()
  page.evaluate('navigator.serviceWorker.ready');wait(page,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);page.reload();scene(page,'回声潮洞')
  click(page,'取回晶石，登上灯塔');scene(page,'沉默灯塔');click(page,'嵌入晶石，重燃潮灯');scene(page,'归航的光');assert '已完成' in page.locator('#story-content').inner_text()
  # Original instance has different status from second; campaign JSON contains frozen version and history.
  saved=download(page,'#export');assert saved['adventure']['definition']['version']=='1.0.0' and len(saved['adventure']['history'])==4 and len(saved['journal'])==4
  page.locator('#import').set_input_files({'name':'roundtrip.json','mimeType':'application/json','buffer':json.dumps(saved).encode()});scene(page,'归航的光')
  out=download(page,'#export');assert out['adventure']==saved['adventure'] and out['id']!=saved['id']
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  # exercise visual authoring from empty, first add NPC and new scene, save with valid references.
  click(page,'模组工坊');click(page,'＋ 新建模组');page.get_by_label('模组标题',exact=True).fill('独立原创测试')
  click(page,'任务');click(page,'＋ 任务');page.get_by_label('任务标题',exact=True).fill('测试任务');click(page,'标记');click(page,'＋ 标记');page.get_by_label('标记名称',exact=True).fill('完成线索');click(page,'NPC');click(page,'＋ NPC');page.get_by_label('NPC 名称',exact=True).fill('测试旅人')
  click(page,'场景与分支');click(page,'＋ 场景');page.get_by_label('场景标题',exact=True).fill('新地点');page.get_by_label('地点',exact=True).fill('测试街道')
  page.get_by_label('测试旅人',exact=True).check();click(page,'＋ 剧情选项');page.get_by_label('选项文字',exact=True).fill('回到开端')
  page.get_by_label('目标场景',exact=True).select_option('start')
  click(page,'＋ 触发条件');click(page,'＋ 执行效果')
  page.locator('.ops-editor').nth(1).get_by_label('类型',exact=True).select_option('quest')
  page.locator('.ops-editor').nth(1).get_by_label('值',exact=True).select_option('completed')
  click(page,'开端');click(page,'＋ 剧情选项');page.get_by_label('选项文字',exact=True).fill('寻找线索')
  page.get_by_label('目标场景',exact=True).select_option(label='新地点')
  click(page,'＋ 执行效果');click(page,'＋ 执行效果')
  page.locator('.ops-editor').nth(1).get_by_label('类型',exact=True).nth(1).select_option('quest')
  click(page,'保存模组');assert '已保存' in page.locator('#draft-status').inner_text();assert page.locator('#module-list article').count()==3
  click(page,'关闭编辑器');custom=page.locator('#module-list article').filter(has=page.get_by_role('heading',name='独立原创测试',exact=True));custom.get_by_role('button',name='开始冒险').click();scene(page,'开端')
  click(page,'寻找线索');scene(page,'新地点');assert '进行中' in page.locator('#story-content').inner_text()
  click(page,'回到开端');scene(page,'开端');assert '已完成' in page.locator('#story-content').inner_text()
  click(page,'模组工坊')
  # invalid imported module is rejected
  page.locator('#module-import').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"schema":1}'});idle(page);assert '无效' in page.locator('#notice').inner_text()
  assert not errors,errors
  print(label,'PASS: template library/editor/export/import, frozen version, independent branches, quests, offline reload, replay, roundtrip, invalid import',flush=True)
  b.close()
 try:
  b=p.webkit.launch();b.close();print('WebKit launch available (not full P2 suite)')
 except Exception as e:print('WebKit unavailable:',str(e).splitlines()[0],flush=True)
