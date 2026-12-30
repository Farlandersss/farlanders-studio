import {validateModule} from './modules.js';
const $=id=>document.getElementById(id);
let report=null, page=null, mapPage=null, grid=null, walls=new Set(),hero=null,enemy=null,source=null;
const keys=['hp','ac','speed','initiative','bonus','count','sides','damageBonus'];
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const cell=(x,y)=>x+','+y;
function say(s){$('status').textContent=s}
function options(el,items){el.replaceChildren(...items.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o}))}
function checkReport(r){
 if(!r||r.format!=='farlanders-pdf-review'||r.schema!==1||!/^([a-f0-9]{64})$/.test(r.sha256)||typeof r.document!=='string'||r.document.length>160||!int(r.totalPages,1,100000)||!Array.isArray(r.pages)||r.pages.length<1||r.pages.length>100)throw Error('审核报告格式错误');
 const seen=new Set();for(const p of r.pages){if(!int(p.page,1,r.totalPages)||seen.has(p.page)||typeof p.text!=='string'||p.text.length>20000||typeof p.preview!=='string'||p.preview.length>500000||!p.preview.startsWith('/9j/')||!/^[A-Za-z0-9+/]+={0,2}$/.test(p.preview)||!Array.isArray(p.candidates)||p.candidates.length>100||!Array.isArray(p.warnings))throw Error('页记录不合法');seen.add(p.page)}
 return r
}
function load(r){
 report=checkReport(r);$('editor').hidden=false;const pages=r.pages.map(p=>[p.page,'第 '+p.page+' 页']);options($('page'),pages);options($('map-page'),pages);
 $('page').value=r.pages[0].page;$('map-page').value=(r.pages.find(p=>p.grid)||r.pages[0]).page;
 const monsters=r.pages.flatMap(p=>p.candidates.filter(c=>c.kind==='monster').map(c=>({...c,page:p.page})));
 options($('monster-select'),[['','手动填写'],...monsters.map((m,i)=>[i,m.name+' · 第 '+m.page+' 页'])]);
 $('monster-select').onchange=()=>fillMonster(monsters[$('monster-select').value]||null);
 fillMonster(null);$('title').value='';$('scene').value='';$('location').value='';$('npc').value='';$('scene-text').value='';$('approved').checked=false;
 showPage();showMap();say('已载入 '+r.document+' · '+r.pages.length+' 页，所有结果待人工审核。');
}
function showPage(){page=report.pages.find(p=>p.page===+ $('page').value);$('method').textContent=page.method+' · '+page.warnings.join('；');$('text').textContent=page.text||'无文本';$('candidates').replaceChildren(...page.candidates.map(c=>{const p=document.createElement('p');p.textContent=c.kind+' · '+c.name+'：'+(c.evidence?.quote||'');if(c.kind==='npc'||c.kind==='scene'){const b=document.createElement('button');b.type='button';b.textContent='采用名称';b.onclick=()=>{$(c.kind==='npc'?'npc':'scene').value=String(c.name??'').slice(0,160);$('approved').checked=false};p.append(b)}return p}))}
function validGrid(g){return g&&Array.isArray(g.crop)&&g.crop.length===4&&g.crop.every(v=>typeof v==='number'&&v>=0&&v<=1)&&g.crop[0]<g.crop[2]&&g.crop[1]<g.crop[3]&&int(g.cols,2,40)&&int(g.rows,2,40)}
function showMap(){
 mapPage=report.pages.find(p=>p.page===+ $('map-page').value);$('map-img').src='data:image/jpeg;base64,'+mapPage.preview;
 const g=validGrid(mapPage.grid)?mapPage.grid:{crop:[.1,.1,.9,.9],cols:10,rows:10};['left','top','right','bottom'].forEach((k,i)=>$(k).value=(g.crop[i]*100).toFixed(4));$('cols').value=g.cols;$('rows').value=g.rows;
 $('grid-hint').textContent=mapPage.grid?'检测候选 '+g.cols+'×'+g.rows+'；线支持度 '+(mapPage.grid.lineSupport??'未知')+'（不是正确率）。':'未检测到可靠网格，请手动设置范围和格数。';calibrate();
}
function calibrate(){const g={crop:['left','top','right','bottom'].map(k=>Number($(k).value)/100),cols:+$('cols').value,rows:+$('rows').value};if(!validGrid(g))throw Error('裁切范围或行列不合法');grid=g;walls.clear();hero=enemy=null;renderGrid();$('dark').disabled=!validGrid(mapPage.grid)||grid.cols!==mapPage.grid.cols||grid.rows!==mapPage.grid.rows||grid.crop.some((v,i)=>Math.abs(v-mapPage.grid.crop[i])>.00001)}
function renderGrid(){const el=$('grid'),[l,t,r,b]=grid.crop;Object.assign(el.style,{left:l*100+'%',top:t*100+'%',width:(r-l)*100+'%',height:(b-t)*100+'%',gridTemplateColumns:'repeat('+grid.cols+',1fr)',gridTemplateRows:'repeat('+grid.rows+',1fr)'});
 const cells=[];for(let y=0;y<grid.rows;y++)for(let x=0;x<grid.cols;x++){const id=cell(x,y),b=document.createElement('button');b.type='button';b.setAttribute('aria-label','格 '+x+','+y);b.dataset.cell=id;b.className=hero===id?'hero':enemy===id?'enemy':walls.has(id)?'wall':'';b.textContent=hero===id?'H':enemy===id?'E':walls.has(id)?'×':'';b.onclick=()=>{const mode=document.querySelector('input[name=mode]:checked').value;if(mode==='wall'){if(hero===id||enemy===id)return;walls.has(id)?walls.delete(id):walls.add(id)}else if(!walls.has(id)){if(mode==='hero'&&enemy!==id)hero=id;if(mode==='enemy'&&hero!==id)enemy=id}renderGrid()};cells.push(b)}el.replaceChildren(...cells);$('marks').textContent='障碍 '+walls.size+' 格 · 英雄 '+(hero??'未设置')+' · 敌人 '+(enemy??'未设置');$('approved').checked=false}
function fillMonster(m){source=m?.evidence||null;$('monster-name').value=m?.name||'';$('monster-page').value=m?.page||'';const s=m?.stats||{};for(const k of keys)$(k).value=s[k]??s.attack?.[k]??'';$('monster-evidence').textContent=source?'候选原文：'+source.quote+'；未识别字段留空。':'手动填写，必须核对原始页。';$('approved').checked=false}
function number(k){const v=$(k).value.trim();if(!v)throw Error('请填写 '+k);const n=Number(v);if(!Number.isSafeInteger(n))throw Error('数值必须是整数：'+k);return n}
const asCell=s=>{const [x,y]=s.split(',').map(Number);return {x,y}};
function recipe(){
 if(!$('map-img').naturalWidth)throw Error('地图预览尚未载入');const ratio=$('map-img').naturalWidth/$('map-img').naturalHeight*(grid.crop[2]-grid.crop[0])/(grid.crop[3]-grid.crop[1]);if(Math.abs(ratio/(grid.cols/grid.rows)-1)>.05)throw Error('裁切比例与网格不匹配，请先重新校准');
 if(['left','top','right','bottom'].some((k,i)=>Math.abs(Number($(k).value)/100-grid.crop[i])>1e-7)||+$('cols').value!==grid.cols||+$('rows').value!==grid.rows)throw Error('请先应用修改后的地图校准');if(!$('approved').checked)throw Error('请先确认人工审核');if(!hero||!enemy)throw Error('请设置两个出生点');const q=number('monster-page');if(!int(q,1,report.totalPages))throw Error('怪物来源页无效');
 const title=$('title').value.trim(),scene=$('scene').value.trim(),location=$('location').value.trim(),npc=$('npc').value.trim();const e={id:'enemy-template',name:$('monster-name').value.trim(),hp:number('hp'),ac:number('ac'),speed:number('speed'),initiative:number('initiative'),attack:{bonus:number('bonus'),count:number('count'),sides:number('sides'),damageBonus:number('damageBonus')},source:{document:report.document,page:q,note:'PDF 审核：'+(source&&q===source.page?'候选数值已人工确认':'人工填写') }};
 const m={format:'farlanders-module',schema:3,id:'pdf-'+report.sha256.slice(0,16),version:'1.0.0',title,author:'本地审核者',description:'从本地 PDF 经人工确认的单场景草稿。',world:'',start:'scene',flags:[],quests:[],npcs:npc?[{id:'npc',name:npc,description:''}]:[],scenes:[{id:'scene',title:scene,location,text:$('scene-text').value,x:50,y:50,npcs:npc?['npc']:[],choices:[]}],cartography:{maps:[{id:'map',sceneId:'scene',title:scene+'地图',width:grid.cols,height:grid.rows,feetPerCell:5,blocked:[...walls].map(asCell),heroSpawn:asCell(hero),enemies:[{templateId:e.id,cell:asCell(enemy)}],source:{document:report.document,page:mapPage.page,note:'人工确认裁切、格子与出生点'}}],enemies:[e]}};
 validateModule(m);return {sha256:report.sha256,module:m,crops:[{mapId:'map',page:mapPage.page,crop:grid.crop,note:'P8.1 经审核的裁切范围'}]}
}
function guard(fn){return async(...args)=>{try{await fn(...args)}catch(e){say(e.message);$('export-status').textContent=e.message}}}
$('file').onchange=guard(async()=>{const f=$('file').files[0];if(!f||f.size>20*1024*1024)throw Error('请选择 20 MiB 以内的 JSON');load(JSON.parse(await f.text()))});
$('demo').onclick=guard(async()=>{const r=await fetch('./p81-review.json');if(!r.ok)throw Error('示例不可用');load(await r.json())});
$('page').onchange=showPage;$('map-page').onchange=guard(showMap);$('calibrate').onclick=guard(calibrate);
$('dark').onclick=guard(()=>{for(const p of mapPage.grid.darkCells??[]){if(int(p.x,0,grid.cols-1)&&int(p.y,0,grid.rows-1)&&cell(p.x,p.y)!==hero&&cell(p.x,p.y)!==enemy)walls.add(cell(p.x,p.y))}renderGrid()});
$('copy-text').onclick=()=>{$('scene-text').value=page.text.slice(0,10000);$('approved').checked=false};
$('editor').addEventListener('input',e=>{if(e.target.id!=='approved')$('approved').checked=false});
$('export').onclick=guard(()=>{const r=recipe(),url=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='farlanders-reviewed-recipe.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);$('export-status').textContent='配方已通过模组结构校验。请执行本地 assemble 生成最终 JSON。'});
