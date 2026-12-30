import {auditLibrary} from './rule-compiler.js';
import {renderCompiler} from './rule-compiler-ui.js';
import {findRules,validateRulePack} from './rule-library.js';
import {listRulePacks,saveRulePack,removeRulePack} from './rule-store.js';
const $=id=>document.getElementById(id),E=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e};
let packs=[];
const labels={rule:'规则',monster:'怪物',spell:'法术',equipment:'装备',class:'职业',feat:'专长',background:'背景',species:'物种',subclass:'子职业','class-feature':'职业特性',condition:'状态',action:'动作',hazard:'危害',glossary:'术语',trap:'陷阱',poison:'毒药',environment:'环境',disease:'疾病',curse:'诅咒','magic-item':'魔法物品',encounter:'遭遇指南',treasure:'宝藏','dm-procedure':'城主规则','rule-table':'规则表格'};
function guard(fn){return async(...args)=>{try{await fn(...args)}catch(e){$('status').textContent=e.message}}}
function btn(name,fn){const b=E('button',name);b.type='button';b.onclick=guard(fn);return b}
async function refresh(){packs=await listRulePacks();const audit=auditLibrary(packs);$('compiler-audit').textContent='效果候选 '+audit.candidateEntries+' / 总条目 '+audit.entries+'；准入 '+audit.eligible+'；至少一种兼容候选 '+audit.withSupportedOption+'；含兼容伤害 '+audit.withSupportedDamage+'；含兼容检定 '+audit.withSupportedCheck+'。这些不是已执行或已审核的规则。';const selected=$('book').value;const books=[...new Set(packs.flatMap(p=>p.entries.map(e=>e.sourceBook).filter(Boolean)))].sort();$('book').replaceChildren(new Option('全部书目',''),...books.map(b=>new Option(b,b)));if(books.includes(selected))$('book').value=selected;$('packs').replaceChildren(...packs.map(p=>{const r=E('div');r.append(E('span',p.label+' · '+p.entries.length+' 项 · '+[...new Set(p.entries.map(x=>x.edition))].join('/')),btn('移除',async()=>{if(!confirm('从本机删除规则包？已审核的模组快照不会修改。'))return;await removeRulePack(p.id);$('detail').hidden=true;await refresh();search()}));return r}));if(!packs.length)$('packs').append(E('p','尚无规则包，请导入本地索引或原创测试资料。'))}
function showCandidates(e){
 const m=e.effectCandidates,t=e.tableCandidate;
 $('entry-effect').hidden=!m;$('effect-content').replaceChildren();
 if(m){
  const names={str:'力量',dex:'敏捷',con:'体质',int:'智力',wis:'感知',cha:'魅力'};
  if(m.trigger)$('effect-content').append(E('p','触发候选：'+m.trigger));
  if(m.duration)$('effect-content').append(E('p','持续时间候选：'+m.duration));
  for(const c of m.checks)$('effect-content').append(E('p','DC '+c.dc+' · '+names[c.ability]+(c.skill?'（'+c.skill+'）':'')+' · '+(c.kind==='save'?'豁免':'检定')));
  for(const d of m.damage)$('effect-content').append(E('p','伤害骰候选：'+d.count+'d'+d.sides+(d.modifier?((d.modifier>0?'+':'')+d.modifier):'')+' · '+d.damageType));
  $('effect-content').append(E('p','候选值可能来自不同条件、重复效果或范例。必须核对原文后实现规则。'));
 }
 $('entry-table').hidden=!t;$('table-content').replaceChildren();
 if(t){
  $('table-warning').textContent=t.truncated?'表格达到导入长度上限，内容不完整。':'保留原始行及单元格跨度，尚未验证骰区间或表头语义。';
  const table=E('table'),body=E('tbody');
  for(const row of t.rows){const tr=E('tr');for(const c of row){const td=E('td',c.text);td.colSpan=c.colSpan;td.rowSpan=c.rowSpan;tr.append(td)}body.append(tr)}table.append(body);$('table-content').append(table);
 }
}
function show({pack,entry:e}){$('detail').hidden=false;$('entry-title').textContent=e.name+' · '+e.aliases.join(' / ');$('entry-source').textContent=pack.label+' | '+pack.origin+' | '+e.edition+' | '+(e.sourceFamily||'legacy/unclassified')+' | '+(e.sourceBook||'旧包')+' / '+(e.sourceRole||'未分类')+' | '+e.source.path+' #'+e.source.anchor+' | SHA256 '+e.source.sha256;$('entry-stats').textContent=e.stats?JSON.stringify(e.stats,null,2):JSON.stringify(e.fields,null,2);showCandidates(e);renderCompiler($('compiler'),{pack,entry:e});$('entry-text').textContent=e.text;$('detail').scrollIntoView({block:'start'})}
function search(){const hits=findRules(packs,$('query').value,$('edition').value,$('kind').value,$('exact').checked,51,{book:$('book').value||undefined,role:$('source-role').value||undefined});$('count').textContent=hits.length>50?'显示前 50 项，请缩小范围':hits.length+' 项';$('detail').hidden=true;$('results').replaceChildren(...hits.slice(0,50).map(m=>{const r=E('div');r.append(E('span',m.entry.name+' · '+m.entry.aliases.join(' / ')+' · '+labels[m.entry.kind]+' · '+m.pack.label),btn('查看来源',()=>show(m)));return r}))}
$('rule-file').onchange=guard(async()=>{const f=$('rule-file').files[0];if(!f||f.size>20*1024**2)throw Error('请选择 20 MiB 以内规则 JSON');const p=JSON.parse(await f.text());validateRulePack(p);await saveRulePack(p);await refresh();$('status').textContent='导入成功：'+p.entries.length+' 项（仅本机储存）';search()});
$('rule-demo').onclick=guard(async()=>{const r=await fetch('./p82-original-rules.json');if(!r.ok)throw Error('测试资料不可用');await saveRulePack(await r.json());await refresh();$('status').textContent='原创测试包已载入';search()});
$('compiler-demo').onclick=guard(async()=>{const r=await fetch('./p84-original-candidates.json');if(!r.ok)throw Error('测试资料不可用');await saveRulePack(await r.json());await refresh();$('status').textContent='原创编译候选已载入';search()});
$('search').onclick=guard(search);$('query').onkeydown=e=>{if(e.key==='Enter')search()};$('edition').onchange=search;$('kind').onchange=search;$('book').onchange=search;$('source-role').onchange=search;
guard(refresh)();
