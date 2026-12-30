"""Optional real local packs test; never log private payload or names."""
import os,json,time
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(os.environ['P822_SHARDS']);manifest=json.loads((root/'manifest.json').read_text())
url=os.environ.get('P82_URL','http://127.0.0.1:8780/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
    ctx=b.new_context(**{k:v for k,v in pw.devices['iPhone 13'].items() if k!='default_browser_type'})
    page=ctx.new_page();page.goto(url)
    page.wait_for_function('navigator.serviceWorker.controller!==null',timeout=60000)
    page.goto(url+'rule-library.html');start=time.monotonic()
    for part in manifest['parts']:
        page.locator('#rule-file').set_input_files(root/part['file'])
        page.locator('#packs').get_by_text(f"{part['entries']} 项",exact=False).wait_for(timeout=60000)
    elapsed=time.monotonic()-start
    page.reload();page.locator('#packs button').last.wait_for(timeout=60000)
    assert page.locator('#packs button').count()==len(manifest['parts'])
    # Search one actual name per pack, not echoed in test output.
    for part in manifest['parts']:
        p=json.loads((root/part['file']).read_text());e=next(e for e in p['entries'] if e['kind']=='monster' and e['edition']=='2024') if any(e['kind']=='monster' and e['edition']=='2024' for e in p['entries']) else p['entries'][0]
        page.locator('#edition').select_option(e['edition']);page.locator('#kind').select_option(e['kind']);page.locator('#exact').check()
        page.locator('#query').fill(e['name']);page.locator('#search').click()
        assert page.locator('#results button').count()>0
    ctx.set_offline(True);page.reload();page.locator('#packs button').last.wait_for(timeout=60000)
    assert page.locator('#packs button').count()==len(manifest['parts'])
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    print(f"PASS: {len(manifest['parts'])} private shards, {manifest['entries']} candidates, sequential import {elapsed:.2f}s, reload, cross-pack search, offline persistence")
    b.close()
