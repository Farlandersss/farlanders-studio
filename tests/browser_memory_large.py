import os,json,time
from playwright.sync_api import sync_playwright
URL=os.environ.get('P5_URL','http://127.0.0.1:8776/')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
 opts=dict(pw.devices['iPhone 13']);opts.pop('default_browser_type',None);ctx=b.new_context(**opts);p=ctx.new_page();p.goto(URL)
 p.wait_for_function("document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert",timeout=45000)
 base=p.evaluate("async()=>{const {createCampaign}=await import('./model.js');return createCampaign('Long Lab')}")
 base['journal']=[{'id':f'event-{i}','at':'2026-01-01T00:00:00Z','text':f'第 {i} 条事件：守卫巡夜，商人采购，旅店员工准备食物。'*5} for i in range(10000)]
 base['journal'][17]['text']='玄鹿谷的荆棘印章保存在破损石盒中。'
 raw=json.dumps(base,ensure_ascii=False).encode();start=time.monotonic()
 p.locator('#import').set_input_files({'name':'long.json','mimeType':'application/json','buffer':raw})
 p.wait_for_function("document.querySelector('#title').textContent.includes('导入') && !document.querySelector('.workspace').inert",timeout=45000)
 import_ms=round((time.monotonic()-start)*1000)
 p.locator('[data-tab=journal]').click();assert p.locator('#entries article').count()==100
 p.locator('[data-tab=dm]').click();p.locator('#dm-intent').fill('寻找玄鹿谷荆棘印章');p.get_by_role('button',name='生成 DM 请求',exact=True).click();p.wait_for_function("!document.querySelector('.workspace').inert")
 p.locator('#dm-budget').select_option('8000')
 p.evaluate('navigator.serviceWorker.ready');p.wait_for_function('navigator.serviceWorker.controller!==null');ctx.set_offline(True)
 start=time.monotonic();p.get_by_role('button',name='生成公开上下文',exact=True).click();p.wait_for_function("!document.querySelector('.workspace').inert",timeout=45000)
 elapsed=round((time.monotonic()-start)*1000);text=p.locator('#dm-prompt').input_value();data=json.loads(text.split('公开上下文：\n',1)[1])
 assert len(text.encode())<=8000 and any(x['id']=='event-17' for x in data['memory'])
 print(f'iPhone 13 viewport PASS 10000 historic entries; {len(raw)} input bytes, import {import_ms}ms, offline prompt {elapsed}ms, {len(text.encode())} prompt bytes, old event-17 retrieved; journal renders latest 100',flush=True)
 b.close()
