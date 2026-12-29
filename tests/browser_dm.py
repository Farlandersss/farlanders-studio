import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P3_URL','http://127.0.0.1:8772/')
def wait(p,expr):p.wait_for_function(expr,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,name):p.get_by_role('button',name=name,exact=True).click();idle(p)
def dm(p):p.locator('[data-tab=dm]').click()
def generate(p,intent):
 p.locator('#dm-intent').fill(intent);click(p,'生成 DM 请求');click(p,'生成公开上下文')
 text=p.locator('#dm-prompt').input_value();return json.loads(text.split('公开上下文：\n',1)[1]),text
def response(ctx,action,facts=[]):return json.dumps({**{k:ctx[k] for k in ['protocol','campaignId','requestId','revision']},'narration':'我观察周围的环境并等待结果。','action':action,'facts':facts},ensure_ascii=False)
def submit(p,raw):
 p.locator('#dm-response').fill(raw);click(p,'验证并预览');assert p.locator('#dm-commit').is_enabled();click(p,'确认提交')
def download(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
with sync_playwright() as pw:
 for name,opts in [('iPhone 13',pw.devices['iPhone 13']),('iPad Mini',pw.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True);page=ctx.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.goto(URL);wait(page,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(page,'模组工坊');click(page,'载入原创示例');click(page,'保存模组');click(page,'关闭编辑器');click(page,'开始冒险')
  page.locator('[data-tab=party]').click();click(page,'＋ 创建角色');page.locator('#hero-name').fill('Aster');page.locator('#build').click();wait(page,"document.querySelector('#results').textContent.includes('HP 上限') && !document.querySelector('.workspace').inert")
  # Select actual WASM proficiency, verify generated check modifier later
  sk=page.get_by_label('Skill Proficiency (Paladin)',exact=True).first
  sk.select_option(label='Athletics');idle(page)
  dm(page)
  for kind,value in [('public','PUBLIC_LIGHTHOUSE'),('unknown','UNKNOWN_CLUE'),('private','SECRET_NEVER_SEND')]:
   page.locator('#dm-fact-kind').select_option(kind);page.locator('#dm-fact').fill(value);click(page,'保存记录')
  req,text=generate(page,'调查石阶');assert 'PUBLIC_LIGHTHOUSE' in text and 'UNKNOWN_CLUE' in text and 'SECRET_NEVER_SEND' not in text and '归航的光' not in text
  assert req['actor']['checkModifiers']['skill']['athletics']==4,req['actor']['checkModifiers']['skill']
  # invalid payload and stale token rejected
  a={'type':'check','actorId':req['actor']['id'],'kind':'skill','key':'athletics','dc':15,'mode':'advantage'}
  bad=json.loads(response(req,a));bad['action']['hp']=999;page.locator('#dm-response').fill(json.dumps(bad));click(page,'验证并预览');assert page.locator('#dm-commit').is_disabled()
  raw=response(req,a);page.locator('#dm-response').fill(raw);click(page,'验证并预览');assert page.locator('#dm-commit').is_enabled();before=download(page);assert len(before['dm']['turns'])==0
  # download rerenders? export doesn't save; review remains bound
  click(page,'确认提交');after=download(page);r=after['dm']['turns'][0]['roll'];assert len(r['dice'])==2 and r['selected']==max(r['dice']) and r['total']==r['selected']+4;assert after['characters'][0]['currentHP']==before['characters'][0]['currentHP']
  assert after['dm'].get('pending') is None
  # fresh request, then reload offline; same request id and prior roll in context
  req2,text2=generate(page,'接受委托');assert req2['recentTurns'][0]['roll']==r
  page.evaluate('navigator.serviceWorker.ready');wait(page,'navigator.serviceWorker.controller!==null');ctx.set_offline(True);page.reload();wait(page,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");dm(page);click(page,'生成公开上下文');restored=json.loads(page.locator('#dm-prompt').input_value().split('公开上下文：\n',1)[1]);assert restored['requestId']==req2['requestId']
  page.locator('#dm-response').fill(raw);click(page,'验证并预览');assert page.locator('#dm-commit').is_disabled()
  choose=response(restored,{'type':'choose','choiceId':'accept'},['已接受委托']);submit(page,choose)
  page.locator('[data-tab=story]').click();assert '旧钟修造铺' in page.locator('#story-content').inner_text() and '进行中' in page.locator('#story-content').inner_text()
  dm(page);saved=download(page);assert len(saved['dm']['turns'])==2 and len(saved['adventure']['history'])==1 and len(saved['journal'])==2
  # stale on other update: generating then adding private fact changes revision, must cancel.
  req3,_=generate(page,'继续调查');page.locator('#dm-fact-kind').select_option('private');page.locator('#dm-fact').fill('SECRET_SECOND');click(page,'保存记录');assert '旧响应' in page.locator('#dm-content').inner_text() or '原回复' in page.locator('#dm-content').inner_text();click(page,'取消旧请求')
  # Import copy retains previous roll but cancels any pending (pending test in unit)
  page.locator('#import').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(saved).encode()});wait(page,"document.querySelector('#title').textContent.includes('导入') && !document.querySelector('.workspace').inert");dm(page);out=download(page);assert out['dm']==saved['dm'] and out['adventure']==saved['adventure'] and out['id']!=saved['id']
  # independent free campaign and narrative with no actor, no module
  click(page,'＋ 新建');page.locator('#campaign-name').fill('自由故事');page.locator('#campaign-form button').click();idle(page);dm(page)
  req4,_=generate(page,'抵达陌生城镇');assert req4['actor'] is None and req4['scene'] is None and 'PUBLIC_LIGHTHOUSE' not in json.dumps(req4)
  submit(page,response(req4,{'type':'narrate'},['城镇有一座钟塔']));assert '城镇有一座钟塔' in page.locator('#dm-content').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errs,errs
  print(name,'PASS: WASM skill/advantage, validation, preview, local dice, secret isolation, stale response, offline recovery, module action, schema roundtrip, free narrative',flush=True)
  b.close()
 try:
  b=pw.webkit.launch();b.close();print('WebKit launch available (not full P3 suite)')
 except Exception as e:print('WebKit unavailable:',str(e).splitlines()[0],flush=True)
