import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P1_URL','http://127.0.0.1:8768/')
def wait(p,expr):p.wait_for_function(expr,timeout=45000)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
 ctx=b.new_context(accept_downloads=True);page=ctx.new_page();page.goto(URL);wait(page,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
 # Generate actual engine state with the same P0 binary, including a selection.
 raw=page.evaluate("""async()=>{let {loadWasm}=await import('./wasm.js');let call=await loadWasm();let build={abilities:[15,10,16,13,10,17],levels:['Paladin']};let r=call({op:'build',...build});let slot=r.snapshot.slots.find(s=>s.name==='Race');r=call({op:'select',state:r.state,key:slot.key,choice:{element:slot.options.find(o=>o.name==='Human').id}});return {schema:2,format:'farlanders-p0',character:{name:'P0 sample',build,currentHP:9,tempHP:1,coinsCP:23},engine:'wasm',engineState:r.state,campaign:{inventory:[{name:'Rope',qty:1}]}}}""")
 page.locator('#import').set_input_files({'name':'p0.json','mimeType':'application/json','buffer':json.dumps(raw).encode()})
 wait(page,"document.querySelector('#title').textContent.includes('迁移战役') && !document.querySelector('.workspace').inert")
 assert page.get_by_label('Race',exact=True).locator('option:checked').inner_text()=='Human';assert page.locator('#hp').input_value()=='9'
 with page.expect_download() as dl:page.locator('#export').click()
 out=json.load(open(dl.value.path()));assert out['legacy']==raw;assert out['characters'][0]['engineState']==raw['engineState']
 print('PASS actual P0 schema 2 WASM state / selection and original roundtrip',flush=True)
 ctx.close()
 # Force actual WASM response failure before service worker install; allow TS to operate.
 ctx=b.new_context(service_workers='block');page=ctx.new_page();page.route('**/farlanders_wasm_bg.wasm',lambda r:r.abort());page.goto(URL)
 wait(page,"document.querySelector('#status').textContent.includes('TS 有限模式') && !document.querySelector('.workspace').inert")
 page.locator('#new-campaign').click();page.locator('#campaign-name').fill('Degraded');page.locator('#campaign-form button').click();wait(page,"document.querySelector('#title').textContent==='Degraded' && !document.querySelector('.workspace').inert")
 page.locator('#new-hero').click();assert page.locator('#backend').input_value()=='ts';page.locator('#first').select_option('Paladin');page.locator('#build').click();wait(page,"document.querySelector('#results').textContent.includes('HP 上限') && !document.querySelector('.workspace').inert");assert '13' in page.locator('#results').inner_text()
 print('PASS forced WASM failure -> explicit TS limited mode, character persisted',flush=True)
 b.close()
