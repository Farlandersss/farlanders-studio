"""Optional real user-provided pack test: never print/store its text or the pack."""
import os,json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
 p=b.new_page();p.goto(os.environ.get('P82_URL','http://127.0.0.1:8770/')+'rule-library.html')
 p.locator('#rule-file').set_input_files(os.environ['PRIVATE_RULE_PACK']);p.locator('#status').filter(has_text='导入成功').wait_for(timeout=60000)
 n=len(json.load(open(os.environ['PRIVATE_RULE_PACK'],encoding='utf-8'))['entries']);p.reload();p.locator('#packs').filter(has_text=str(n)).wait_for(timeout=60000)
 p.locator('#edition').select_option('2014');p.locator('#kind').select_option('monster');p.locator('#exact').check();p.locator('#query').fill('Hobgoblin');p.locator('#search').click();assert p.locator('#count').inner_text()=='1 项';p.locator('#query').fill('大地精');p.locator('#search').click();assert p.locator('#count').inner_text()=='1 项'
 p.locator('#edition').select_option('2024');assert p.locator('#count').inner_text()=='0 项'
 print(f'PASS: actual {n}-record user-provided pack imported into IndexedDB, survived refresh, exact bilingual search and 2024 isolation');b.close()
