import os
from playwright.sync_api import sync_playwright
url=os.environ.get('P7_URL','http://127.0.0.1:8780/')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
 p=b.new_page()
 # Initialize test-only old release data before P7.1 starts.
 p.goto(url+'icon-192.png')
 p.evaluate("""async()=>{localStorage.setItem('farlanders-p0','old-release-sentinel');await new Promise((res,rej)=>{let q=indexedDB.open('farlanders-studio-p1',2);q.onupgradeneeded=()=>q.result.createObjectStore('campaigns',{keyPath:'id'});q.onsuccess=()=>{let d=q.result,t=d.transaction('campaigns','readwrite');t.objectStore('campaigns').put({id:'old-release-sentinel'});t.oncomplete=()=>{d.close();res()};t.onerror=rej};q.onerror=rej});let c=await caches.open('farlanders-studio-p5-v1');await c.put(new Request(location.origin+'/old-sentinel'),new Response('keep'));}""")
 p.goto(url)
 p.wait_for_function("document.querySelector('#status').textContent.includes('WASM Worker 就绪')")
 p.evaluate("async()=>await navigator.serviceWorker.ready")
 p.wait_for_function("navigator.serviceWorker.controller!==null")
 assert p.locator('#recover').is_hidden()
 p.get_by_role('button',name='＋ 新建',exact=True).click();p.locator('#campaign-name').fill('Lab only');p.get_by_role('button',name='创建战役',exact=True).click()
 p.wait_for_function("document.querySelector('#campaigns').textContent.includes('Lab only')")
 result=p.evaluate("""async()=>{const read=n=>new Promise((r,j)=>{const q=indexedDB.open(n,2);q.onsuccess=()=>{const d=q.result,x=d.transaction('campaigns').objectStore('campaigns').getAll();x.onsuccess=()=>{d.close();r(x.result)};x.onerror=j};q.onerror=j});return {old:await read('farlanders-studio-p1'),lab:await read('fs-lab-p71'),cache:await caches.keys(),p0:localStorage.getItem('farlanders-p0')}}""")
 assert result['old']==[{'id':'old-release-sentinel'}]
 assert len(result['lab'])==1 and result['lab'][0]['name']=='Lab only',result['lab']
 assert 'farlanders-studio-p5-v1' in result['cache'] and 'fs-lab-p71-v1' in result['cache']
 assert result['p0']=='old-release-sentinel'
 print('PASS: old release IndexedDB, legacy localStorage, and cache untouched; lab campaign isolated.')
 b.close()
