import os,json
from playwright.sync_api import sync_playwright
URL=os.environ.get('P84_URL','http://127.0.0.1:8789/')
def wait(p,e):p.wait_for_function(e,timeout=45000)
def idle(p):wait(p,"!document.querySelector('.workspace').inert")
def click(p,n):p.get_by_role('button',name=n,exact=True).click();idle(p)
def save(p):
 with p.expect_download() as d:p.locator('#export').click()
 return json.load(open(d.value.path()))
with sync_playwright() as pw:
 for name,opts in [('iPhone 13',pw.devices['iPhone 13']),('iPad Mini',pw.devices['iPad Mini']),('Desktop',{'viewport':{'width':1280,'height':900}})]:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--no-zygote'])
  opts=dict(opts);opts.pop('default_browser_type',None);ctx=b.new_context(**opts,accept_downloads=True)
  ctx.add_init_script("const original=crypto.getRandomValues.bind(crypto); crypto.getRandomValues=function(a){if(a instanceof Uint32Array&&a.length===1){a[0]=0;return a}return original(a)}")
  p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(URL)
  wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert");wait(p,'navigator.serviceWorker.controller!==null')
  p.goto(URL+'rule-library.html');p.locator('#compiler-demo').click();p.locator('#packs').get_by_text('P8.4 原创编译测试',exact=False).wait_for()
  p.locator('#query').fill('原创晶尘警戒格');p.locator('#search').click();p.get_by_role('button',name='查看来源').click()
  for label,value in [('触发','enterCell'),('触发阵营','hero'),('目标','actor'),('重复次数','once'),('检定候选','0'),('失败伤害候选','0'),('失败状态','restrained')]:p.get_by_label(label,exact=True).select_option(value)
  p.get_by_role('button',name='生成 DSL 预览').click();assert '预览通过' in p.get_by_label('编译状态').inner_text()
  assert p.get_by_role('button',name='批准并导出规则审核包').is_disabled()
  p.get_by_label('确认审核规则').check();p.get_by_label('规则名称').fill('晶尘警戒格');assert p.get_by_role('button',name='批准并导出规则审核包').is_disabled()
  p.get_by_role('button',name='生成 DSL 预览').click();p.get_by_label('确认审核规则').check()
  with p.expect_download() as d:p.get_by_role('button',name='批准并导出规则审核包').click()
  receipt=json.load(open(d.value.path()));assert receipt['rule']['test']['dc']==13 and receipt['source']['edition']=='2024'
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  p.goto(URL);wait(p,"document.querySelector('#status').textContent.includes('WASM Worker 就绪') && !document.querySelector('.workspace').inert")
  click(p,'模组工坊');click(p,'载入 P8 地图示例');click(p,'战术地图')
  p.get_by_text('规则程序（原创或经审核 JSON）',exact=True).click()
  p.get_by_label('导入规则审核包').set_input_files({'name':'rule.review.json','mimeType':'application/json','buffer':json.dumps(receipt).encode()})
  p.once('dialog',lambda d:d.accept());click(p,'追加审核规则到地图');assert '已追加' in p.locator('#notice').inner_text()
  p.get_by_text('规则程序（原创或经审核 JSON）',exact=True).click()
  draft=json.loads(p.get_by_label('规则程序 JSON').input_value());draft['rules'][0]['test']['dc']=14;p.get_by_label('规则程序 JSON').fill(json.dumps(draft));click(p,'校验并应用规则程序');assert '审核记录失效' in p.locator('#notice').inner_text()
  click(p,'校验战术地图');click(p,'保存模组');click(p,'开始冒险');click(p,'角色队伍');click(p,'＋ 创建角色');p.locator('#hero-name').fill('试炼者');p.locator('#first').select_option('Fighter');click(p,'确认创建');wait(p,"document.querySelector('#results').textContent.includes('HP 上限')")
  race=p.get_by_label('Race',exact=True);race.select_option(race.locator('option').filter(has_text='Human').first.get_attribute('value'));idle(p)
  click(p,'战术地图');click(p,'开始模组遭遇：工坊平面图');wait(p,"document.querySelector('#vtt-content').textContent.includes('当前：试炼者')")
  before=save(p);click(p,'格 5,3');after=save(p);assert after['vtt']['tokens'][0]['cell']=={'x':3,'y':3};assert after['characters'][0]['currentHP']==before['characters'][0]['currentHP']-1
  assert after['adventure']['definition']['cartography']['maps'][0]['ruleReviews'][0]==receipt
  assert any(e['kind']=='test' and e['dc']==13 and not e['success'] for e in after['vtt']['rules']['events'])
  # The new compiler is also directly usable offline after the shell cache is installed.
  ctx.set_offline(True);p.goto(URL+'rule-library.html');p.locator('#packs').get_by_text('P8.4 原创编译测试',exact=False).wait_for();p.locator('#query').fill('原创晶尘警戒格');p.locator('#search').click();p.get_by_role('button',name='查看来源').click();assert p.get_by_role('button',name='生成 DSL 预览').is_visible()
  assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors
  print(name,'PASS: reference -> explicit preview -> approval reset -> reviewed export -> map attach -> tamper reject -> WASM trap -> persistent provenance -> offline compiler',flush=True);b.close()
