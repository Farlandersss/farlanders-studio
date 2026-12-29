import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P1_URL','http://127.0.0.1:8767/')
def wait(page,expr):page.wait_for_function(expr,timeout=45000)
def add_campaign(page,name):
 page.locator('#new-campaign').click();page.locator('#campaign-name').fill(name);page.locator('#campaign-form button').click();wait(page,f"document.querySelector('#title').textContent==={json.dumps(name)} && !document.querySelector('.workspace').inert")
def add_hero(page,name,cls):
 page.locator('#new-hero').click();page.locator('#hero-name').fill(name);page.locator('#first').select_option(cls);page.locator('#build').click();wait(page,f"document.querySelector('#hero-title').textContent==={json.dumps(name)} && document.querySelector('#results').textContent.includes('HP 上限') && !document.querySelector('.workspace').inert")
with sync_playwright() as p:
 for label,opts in [('iPhone 13',p.devices['iPhone 13']),('iPad Mini',p.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=browser.new_context(**opts,accept_downloads=True);page=ctx.new_page();page.on('pageerror',lambda e: print('PAGE ERROR',e,flush=True));page.goto(URL)
  wait(page,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  add_campaign(page,'Mist Road');add_hero(page,'Aster','Paladin');assert '13' in page.locator('#results').inner_text()
  page.get_by_label('Race',exact=True).select_option(label='Human');wait(page,"!document.querySelector('.workspace').inert");assert page.get_by_label('Race',exact=True).locator('option:checked').inner_text()=='Human'
  page.locator('#next').select_option('Sorcerer');page.locator('#level').click();wait(page,"document.querySelector('#path').textContent.includes('Sorcerer') && !document.querySelector('.workspace').inert");assert '共享法术位' in page.locator('#results').inner_text();assert page.get_by_label('Race',exact=True).locator('option:checked').inner_text()=='Human'
  page.locator('#hp').fill('7');page.locator('#coins').fill('125');page.locator('#save-play').click();wait(page,"!document.querySelector('.workspace').inert")
  add_hero(page,'Bram','Fighter');assert 'Fighter' in page.locator('#path').inner_text()
  page.locator('[data-tab=journal]').click();page.locator('#journal-text').fill('The bridge is safe.');page.locator('#journal-form button').click();wait(page,"document.querySelector('#entries').textContent.includes('The bridge is safe.') && !document.querySelector('.workspace').inert")
  add_campaign(page,'Second Realm');add_hero(page,'Cora','Wizard');assert page.locator('#heroes button').count()==1
  page.get_by_role('button',name='Mist Road',exact=False).click();wait(page,"document.querySelector('#title').textContent==='Mist Road' && !document.querySelector('.workspace').inert");assert page.locator('#heroes button').count()==2
  page.get_by_role('button',name='Aster',exact=False).click();wait(page,"document.querySelector('#hero-title').textContent==='Aster' && !document.querySelector('.workspace').inert");assert page.locator('#hp').input_value()=='7';assert page.locator('#coins').input_value()=='125';assert page.get_by_label('Race',exact=True).locator('option:checked').inner_text()=='Human'
  # optimistic cross-window write conflict, real IndexedDB
  assert page.evaluate("""async()=>{let m=await import('./db.js'),d=await m.openDB(),x=(await m.listCampaigns(d)).find(c=>c.name==='Second Realm');let n=await m.saveCampaign(d,{...x,name:'Second Realm'},x.revision);try{await m.saveCampaign(d,x,x.revision);return false}catch(e){return e.message.includes('另一窗口')}finally{d.close()}}""")
  with page.expect_download() as dl:page.locator('#export').click()
  saved=json.load(open(dl.value.path()));assert len(saved['characters'])==2 and saved['journal'][0]['text']=='The bridge is safe.'
  page.locator('#import').set_input_files({'name':'roundtrip.json','mimeType':'application/json','buffer':json.dumps(saved).encode()});wait(page,"document.querySelector('#title').textContent.includes('导入') && !document.querySelector('.workspace').inert");assert page.locator('#heroes button').count()==2
  page.evaluate('navigator.serviceWorker.ready');wait(page,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);page.reload();wait(page,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && document.querySelector('#title').textContent.includes('导入') && !document.querySelector('.workspace').inert")
  assert page.locator('#heroes button').count()==2
  page.get_by_role('button',name='Aster',exact=False).click();wait(page,"document.querySelector('#hero-title').textContent==='Aster' && !document.querySelector('.workspace').inert");page.locator('#next').select_option('Paladin');page.locator('#level').click();wait(page,"document.querySelector('#path').textContent.endsWith('Paladin') && !document.querySelector('.workspace').inert")
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert page.get_by_label('Race',exact=True).locator('option:checked').inner_text()=='Human'
  if label=='iPhone 13':page.screenshot(path='logs/mobile.png',full_page=True)
  if os.environ.get('LEGACY_PRIVATE'):
   page.locator('#import').set_input_files(os.environ['LEGACY_PRIVATE']);wait(page,"document.querySelector('#title').textContent.includes('迁移战役') && !document.querySelector('.workspace').inert");with_dl=page.expect_download()
   with with_dl as dl:page.locator('#export').click()
   m=json.load(open(dl.value.path()));old=json.load(open(os.environ['LEGACY_PRIVATE']));assert m['legacy']==old;assert m['characters'][0]['currentHP']==13
  # Test limited TS route and explicit illegal point-buy rejection.
  add_campaign(page,'Fallback Test');page.locator('#new-hero').click();page.locator('#hero-name').fill('Backup');page.locator('#backend').select_option('ts');page.locator('#first').select_option('Fighter');page.locator('#method').select_option('pointbuy');page.locator('#a0').fill('20');page.locator('#build').click();wait(page,"document.querySelector('#notice').textContent.includes('购点') && !document.querySelector('.workspace').inert");assert page.locator('#heroes button').count()==0
  page.locator('#a0').fill('15');page.locator('#build').click();wait(page,"document.querySelector('#hero-title').textContent==='Backup' && !document.querySelector('.workspace').inert");assert 'TS 有限规则' in page.locator('#engine-label').inner_text()
  page.locator('#import').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"schema":99}'});wait(page,"document.querySelector('#notice').textContent.includes('不支持') && !document.querySelector('.workspace').inert");assert page.locator('#title').inner_text()=='Fallback Test'
  print(label,'PASS: worker/multi-campaign/multi-character/HP+coins/journal/conflict/schema3/offline/legacy',flush=True)
  browser.close()
 try:
  browser=p.webkit.launch();page=browser.new_page();page.goto(URL);wait(page,"document.querySelector('#status').textContent.includes('规则元素')");print('WebKit:',page.locator('#status').inner_text());browser.close()
 except Exception as e:print('WebKit unavailable:',str(e).splitlines()[0],flush=True)
