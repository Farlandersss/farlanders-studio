import {inspectCandidate,previewRule,approveRule} from './rule-compiler.js';
const el=(t,text)=>{const x=document.createElement(t);if(text!==undefined)x.textContent=text;return x};
function field(root,label,input){const l=el('label',label);input.setAttribute('aria-label',label);l.append(input);root.append(l);return input}
function select(root,label,items){const x=el('select');for(const [v,t,disabled] of items){const o=new Option(t,String(v));o.disabled=!!disabled;x.append(o)}return field(root,label,x)}
function input(root,label,type='text',value=''){const x=el('input');x.type=type;x.value=value;return field(root,label,x)}
function button(root,label,fn){const b=el('button',label);b.type='button';b.onclick=fn;root.append(b);return b}
function download(obj){const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));const link=el('a');link.href=url;link.download=obj.rule.id+'.review.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
export function renderCompiler(root,match){
 root.replaceChildren(el('h3','P8.4 规则编译与人工审核'));
 const a=inspectCandidate(match.entry);
 if(a.reason){root.append(el('p',a.reason));return}
 root.append(el('p','下列数值来自候选索引，触发、目标、次数、结果分支与持续时间必须由作者核对原文后明确选择。不支持的数值不会被缩小或替换。'));
 if(a.hints.trigger||a.hints.duration)root.append(el('p','原始提示（不自动映射）：'+[a.hints.trigger,a.hints.duration].filter(Boolean).join(' · ')));
 const form=el('div');form.className='review-fields';root.append(form);
 const rid=input(form,'规则 ID','text','compiled-'+match.entry.id.slice(-12)),name=input(form,'规则名称','text',match.entry.name.slice(0,100));
 const trigger=select(form,'触发',[['','请选择'],['enterCell','进入指定格'],['turnStart','回合开始'],['turnEnd','回合结束'],['use','主动使用']]);
 const x=input(form,'触发格 X','number','3'),y=input(form,'触发格 Y','number','3');for(const f of [x,y]){f.min='0';f.max='39'}
 const side=select(form,'触发阵营',[['','请选择'],['hero','英雄'],['enemy','敌人'],['any','任意']]),target=select(form,'目标',[['','请选择'],['actor','触发单位自身'],['adjacentEnemy','相邻敌人（仅主动）']]),repeat=select(form,'重复次数',[['','请选择'],['once','遭遇一次'],['perActor','每单位一次'],['repeat','每次']]);
 const check=select(form,'检定候选',[['','无检定'],...a.checks.map(z=>[z.index,z.value?JSON.stringify(z.value):'不支持：'+z.error,!!z.error])]);
 const damageOptions=[['','无伤害'],...a.damage.map(z=>[z.index,z.value?JSON.stringify(z.value):'不支持：'+z.error,!!z.error])];
 function branch(prefix){const damage=select(form,prefix+'伤害候选',damageOptions),status=select(form,prefix+'状态',[['','无状态'],['poisoned','中毒'],['restrained','束缚']]),duration=input(form,prefix+'状态持续（目标回合结束次数）','number','1');duration.min='1';duration.max='10';return ()=>({... (damage.value!==''?{damage:Number(damage.value)}:{}),...(status.value?{status:{condition:status.value,targetTurnEnds:Number(duration.value)}}:{})})}
 const success=branch('成功'),failure=branch('失败');
 const action=select(form,'主动动作成本',[['','无（自动触发）'],['action','动作'],['bonus','附赠动作']]);
 const extra=select(form,'额外资源（仅英雄主动）',[['','无'],['standard','标准法术位'],['pact','契约法术位'],['item','物品']]),level=input(form,'法术位等级或物品数量','number','1'),item=input(form,'物品名称');
 function design(){
  const cost=action.value?[{type:'action',kind:action.value}]:[];if(extra.value)cost.push(extra.value==='item'?{type:'item',name:item.value,quantity:Number(level.value)}:{type:'slot',pool:extra.value,level:Number(level.value)});
  return {id:rid.value,name:name.value,trigger:trigger.value==='enterCell'?{type:'enterCell',cell:{x:Number(x.value),y:Number(y.value)}}:{type:trigger.value},side:side.value,target:target.value,repeat:repeat.value,...(check.value!==''?{check:Number(check.value)}:{}),success:success(),failure:failure(),...(cost.length?{cost}:{})};
 }
 const status=el('p');status.setAttribute('role','status');status.setAttribute('aria-label','编译状态');const preview=el('pre');preview.setAttribute('aria-label','DSL 预览');let reviewed=null;
 const approval=el('input');approval.type='checkbox';const l=el('label','已逐项核对来源、触发、目标、检定、成功失败效果、持续时间及成本。确认当前引擎限制。');l.className='review-check';l.prepend(approval);approval.setAttribute('aria-label','确认审核规则');
 button(root,'生成 DSL 预览',()=>{reviewed=null;approval.checked=false;approval.disabled=true;exportBtn.disabled=true;preview.textContent='';try{const d=design(),r=previewRule(match,d);reviewed=d;preview.textContent=JSON.stringify({schema:1,rules:[r]},null,2);status.textContent='预览通过。核对后批准导出；还需在目标地图校验坐标。';approval.disabled=false}catch(e){status.textContent=e.message}});
 root.append(status,preview,l);approval.disabled=true;
 const exportBtn=button(root,'批准并导出规则审核包',()=>{try{if(!reviewed||!approval.checked)throw Error('先预览并确认审核');download(approveRule(match,reviewed,true));status.textContent='审核包已导出；请在模组工坊导入到指定地图。'}catch(e){status.textContent=e.message}});exportBtn.disabled=true;
 approval.onchange=()=>{exportBtn.disabled=!approval.checked||!reviewed};
 form.addEventListener('input',()=>{reviewed=null;approval.checked=false;approval.disabled=true;exportBtn.disabled=true;preview.textContent='';status.textContent='设计已修改，请重新生成预览'});
 form.addEventListener('change',()=>{reviewed=null;approval.checked=false;approval.disabled=true;exportBtn.disabled=true;preview.textContent='';status.textContent='设计已修改，请重新生成预览'});
}
