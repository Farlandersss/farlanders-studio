"""Private full library UI smoke; only aggregate outcomes are logged."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(os.environ['P824_SHARDS']);m=json.loads((root/'manifest.json').read_text())
url=os.environ.get('P82_URL','http://127.0.0.1:8784/')
entries=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
 ctx=b.new_context(**{k:v for k,v in pw.devices['iPhone 13'].items() if k!='default_browser_type'})
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url);p.wait_for_function('navigator.serviceWorker.controller!==null',timeout=60000);p.goto(url+'rule-library.html')
 for part in m['parts']:
  path=root/part['file'];entries.extend(json.loads(path.read_text())['entries']);p.locator('#rule-file').set_input_files(path);p.locator('#packs').get_by_text(f"{part['entries']} 项",exact=False).wait_for(timeout=60000)
 p.reload();p.locator('#packs button').last.wait_for(timeout=60000)
 assert p.locator('#packs button').count()==len(m['parts'])
 for k in ('trap','poison','environment','disease','curse','magic-item','encounter','treasure','dm-procedure','rule-table'):
  e=next(x for x in entries if x['kind']==k and x['edition']=='2024' and x.get('sourceBook')=='城主指南2024')
  p.locator('#edition').select_option('2024');p.locator('#kind').select_option(k);p.locator('#book').select_option(e['sourceBook']);p.locator('#exact').check();p.locator('#query').fill(e['name']);p.locator('#search').click();assert p.locator('#results button').count()>0,k
  p.locator('#results button').first.click();assert e['sourceBook'] in p.locator('#entry-source').inner_text()
  if k=='trap':assert p.locator('#entry-effect').is_visible()
  if k=='rule-table':assert p.locator('#table-content table tr').count()>0
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),k
 e=next(x for x in entries if x['kind']=='trap' and x['edition']=='2014')
 p.locator('#edition').select_option('2014');p.locator('#kind').select_option('trap');p.locator('#book').select_option(e['sourceBook']);p.locator('#query').fill(e['name']);p.locator('#search').click();assert p.locator('#results button').count()>0
 ctx.set_offline(True);p.reload();p.locator('#packs button').last.wait_for(timeout=60000)
 assert p.locator('#packs button').count()==len(m['parts']);assert not errors
 print('PASS: full private shards, ten categories, read-only mechanics and tables, edition separation, offline persistence, mobile layout')
 b.close()
