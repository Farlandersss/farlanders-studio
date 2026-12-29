import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P5_URL','http://127.0.0.1:8775/')
def wait(p,expr):p.wait_for_function(expr,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,name):p.get_by_role('button',name=name,exact=True).click();idle(p)
def saved(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
def tab(p,name):p.locator('[data-tab='+name+']').click()
def card(p,kind,text,tags,pin=False):
 p.locator('#memory-kind').select_option(kind);p.locator('#memory-text').fill(text);p.locator('#memory-tags').fill(tags)
 if pin:p.locator('#memory-pin').check()
 click(p,'保存记忆卡')
def request(p,intent,budget):
 tab(p,'dm');p.locator('#dm-intent').fill(intent);click(p,'生成 DM 请求');p.locator('#dm-budget').select_option(str(budget));click(p,'生成公开上下文');return prompt(p,budget)
def prompt(p,budget):
 text=p.locator('#dm-prompt').input_value();assert text and len(text.encode())<=budget;assert '非模型实测' in p.locator('#dm-budget-stats').inner_text()
 return text,json.loads(text.split('公开上下文：\n',1)[1])
with sync_playwright() as pw:
 for name,opts in [('iPhone 13',pw.devices['iPhone 13']),('iPad Mini',pw.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL)
  wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'＋ 新建');p.locator('#campaign-name').fill('Memory Lab');p.locator('#campaign-form button').click();idle(p)
  tab(p,'memory');card(p,'public','霜鲸港的秘银钥匙在北塔下。','霜鲸港,秘银钥匙');card(p,'unknown','北塔是否有密道？','北塔,秘银钥匙');card(p,'public','请记住队伍答应互相保护。','誓言',True);card(p,'private','CANARY_SECRET_MEMORY','CANARY_PRIVATE_TAG')
  p.locator('#memory-query').fill('秘银钥匙');click(p,'搜索记忆');matches=p.locator('#memory-results').inner_text();assert '霜鲸港的秘银钥匙' in matches and '北塔是否有密道' in matches and 'CANARY' not in matches
  before=saved(p);assert len(before['memory']['cards'])==4
  text,data=request(p,'调查霜鲸港的秘银钥匙',8000);assert '霜鲸港的秘银钥匙在北塔下' in text and '请记住队伍答应互相保护' in text;assert 'CANARY_SECRET_MEMORY' not in text and 'CANARY_PRIVATE_TAG' not in text;assert any(x['kind']=='unknown' for x in data['memory'])
  assert any(x['id']==before['memory']['cards'][0]['id'] for x in data['memory'])
  p.evaluate('navigator.serviceWorker.ready');wait(p,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);p.reload();wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  tab(p,'dm');p.locator('#dm-budget').select_option('8000');click(p,'生成公开上下文');restored,again=prompt(p,8000);assert restored==text, (again,data)
  response={k:again[k] for k in ['protocol','campaignId','requestId','revision']};response.update(narration='队伍继续调查北塔。',action={'type':'narrate'},facts=[])
  p.locator('#dm-response').fill(json.dumps(response,ensure_ascii=False));click(p,'验证并预览');assert p.locator('#dm-commit').is_enabled();click(p,'确认提交')
  backup=saved(p);assert backup['memory']==before['memory'] and len(backup['dm']['turns'])==1
  p.locator('#import').set_input_files({'name':'p5.json','mimeType':'application/json','buffer':json.dumps(backup).encode()});wait(p,"document.querySelector('#title').textContent.includes('导入') && !document.querySelector('.workspace').inert")
  clone=saved(p);assert clone['id']!=backup['id'] and clone['memory']==backup['memory']
  tab(p,'memory');p.locator('#memory-query').fill('秘银钥匙');click(p,'搜索记忆');assert '北塔' in p.locator('#memory-results').inner_text()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS memory CRUD, CJK retrieval, tags, pin, private isolation, byte budget, offline worker, DM commit, import',flush=True);b.close()
