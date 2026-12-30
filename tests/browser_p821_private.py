"""Optional local-only real-source smoke test. Never logs source data."""
import json,os
from pathlib import Path
from playwright.sync_api import sync_playwright
path=Path(os.environ['P821_PRIVATE_PACK'])
pack=json.loads(path.read_text())
url=os.environ.get('P82_URL','http://127.0.0.1:8773/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
    ctx=b.new_context(**{k:v for k,v in pw.devices['iPhone 13'].items() if k!='default_browser_type'})
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'rule-library.html');page.locator('#rule-file').set_input_files(path);page.locator('#status').filter(has_text='导入成功').wait_for()
    page.reload();page.locator('#packs').filter(has_text=pack['label']).wait_for()
    for kind in ('monster','spell','equipment','class','feat'):
        e=next(e for e in pack['entries'] if e['kind']==kind and e['edition']=='2024' and e['aliases'])
        page.locator('#edition').select_option('2024');page.locator('#kind').select_option(kind);page.locator('#exact').check();page.locator('#query').fill(e['aliases'][0]);page.locator('#search').click()
        assert page.locator('#results').get_by_text(e['name'],exact=False).count()>0,kind
    page.locator('#query').fill(next(e['name'] for e in pack['entries'] if e['edition']=='2014' and e['kind']=='monster'));page.locator('#kind').select_option('monster');page.locator('#edition').select_option('2014');page.locator('#search').click();assert page.locator('#count').inner_text()=='1 项'
    page.get_by_role('button',name='查看来源').click();assert '2014' in page.locator('#entry-source').inner_text()
    page.goto(url);page.wait_for_function('navigator.serviceWorker.controller!==null',timeout=45000);ctx.set_offline(True);page.goto(url+'rule-library.html');page.locator('#packs').filter(has_text=pack['label']).wait_for()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors
    print('PASS: actual private pack, five categories bilingual search, edition separation, offline persistence, mobile layout')
    b.close()
