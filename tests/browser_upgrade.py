import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P2_URL','http://127.0.0.1:8771/')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
 ctx=b.new_context(accept_downloads=True);page=ctx.new_page();page.goto(URL+'icon-192.png')
 original=page.evaluate("""async()=>{const {createCampaign,appendJournal}=await import('./model.js');const c=appendJournal(createCampaign('P1 stored campaign'),'previous journal');const r=indexedDB.open('farlanders-studio-p1',1);const db=await new Promise((res,rej)=>{r.onupgradeneeded=()=>{r.result.createObjectStore('campaigns',{keyPath:'id'});r.result.createObjectStore('meta')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});await new Promise((res,rej)=>{const t=db.transaction(['campaigns','meta'],'readwrite');t.objectStore('campaigns').put(c);t.objectStore('meta').put(c.id,'active');t.oncomplete=res;t.onerror=rej});db.close();return c}""")
 page.goto(URL);page.wait_for_function("document.querySelector('#title').textContent==='P1 stored campaign' && !document.querySelector('.workspace').inert")
 assert page.evaluate("""async()=>{const {openDB,getCampaign}=await import('./db.js');const d=await openDB();const yes=d.version===2&&d.objectStoreNames.contains('modules');d.close();return yes}""")
 with page.expect_download() as dl:page.locator('#export').click()
 assert json.load(open(dl.value.path()))==original
 print('PASS actual IndexedDB v1 -> v2 upgrade with old campaign unchanged',flush=True)
 b.close()
