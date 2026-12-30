import os
from playwright.sync_api import sync_playwright
URL=os.environ.get('P7_HOST','http://127.0.0.1:8771/tests/obr_host.html')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
 ctx=b.new_context(accept_downloads=True,viewport={'width':1000,'height':980});ctx.add_init_script("const original=crypto.getRandomValues.bind(crypto); crypto.getRandomValues=function(a){if(a instanceof Uint32Array&&a.length===1){a[0]=119;return a}return original(a)}")
 page=ctx.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.on('dialog',lambda d:d.accept());page.goto(URL)
 page.wait_for_function('host.subscribed',timeout=45000);f=page.frame_locator('#app')
 def idle():f.locator('.workspace:not([inert])').wait_for()
 def click(name):f.get_by_role('button',name=name,exact=True).click();idle()
 f.locator('#status').filter(has_text='WASM Worker 就绪').wait_for()
 click('＋ 新建');f.locator('#campaign-name').fill('SDK-host Test');click('创建战役');click('＋ 创建角色');f.locator('#hero-name').fill('试炼者');f.locator('#first').select_option('Fighter');click('确认创建')
 race=f.get_by_label('Race',exact=True);race.select_option(race.locator('option').filter(has_text='Human').first.get_attribute('value'));idle();click('战术地图');click('开始原创训练遭遇');click('绑定当前枭熊场景')
 page.wait_for_function("host.items.length===9")
 hero=page.evaluate("host.items.find(i=>i.metadata?.['studio.farlanders.vtt']?.role==='token'&&i.name.startsWith('试炼者')).id")
 assert page.evaluate("(id)=>host.items.find(i=>i.id===id).shapeType",hero)=='CIRCLE'
 page.evaluate("id=>host.drag(id,{x:250,y:350})",hero);f.locator('.vtt-roster').filter(has_text='(2,3)').wait_for()
 assert '移动剩余 25 尺' in f.locator('#vtt-content').inner_text()
 page.evaluate("id=>host.drag(id,{x:450,y:250})",hero);page.wait_for_function("id=>host.items.find(i=>i.id===id).position.x===250",arg=hero);assert '移动剩余 25 尺' in f.locator('#vtt-content').inner_text()
 click('格 3,3');page.wait_for_function("id=>host.items.find(i=>i.id===id).position.x===350",arg=hero)
 assert page.evaluate("host.items.find(i=>i.id==='unrelated-map').name")=='User map'
 assert page.evaluate("host.requests.includes('OBR_SCENE_ITEMS_UPDATE_ITEMS') && host.requests.includes('OBR_SCENE_ITEMS_ADD_ITEMS')")
 assert not errs,errs
 print('PASS: actual bundled Owlbear SDK 3.1.0 over cross-origin iframe postMessage to contract simulator; bind, shape create, SDK drag → WASM state, invalid rollback, local move → SDK, unrelated map untouched')
 b.close()
