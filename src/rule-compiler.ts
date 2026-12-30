// P8.4: deterministic, human-reviewed bridge from reference candidates to P8.3 DSL.
// No natural-language inference, eval, network, or automatic activation.
import {validateRulePack,validRuleRef,type Match,type RulePack,type RuleRef,type RuleEntry} from './rule-library.js';
import {validateProgram,type Rule,type Program,type Effect,type Test,type Trigger,type Cost,type Ability,type Dice,type DamageType,type Condition} from './effects.js';
import type {Grid} from './vtt.js';
type Board=Pick<Grid,'width'|'height'|'blocked'>;
type Branch={damage?:number;status?:{condition:Condition;targetTurnEnds:number}};
export type Design={id:string;name:string;trigger:Trigger;side:Rule['side'];target:Rule['target'];repeat:Rule['repeat'];check?:number;success:Branch;failure:Branch;cost?:Cost[]};
export type Receipt={format:'farlanders-reviewed-rule';schema:1;source:RuleRef;sourceKind:RuleEntry['kind'];sourceFamily:'core'|'original';rule:Rule};
const kinds=['trap','poison','environment','hazard','disease','curse','magic-item','dm-procedure'];
const abilities:Record<string,Ability>={str:'strength',dex:'dexterity',con:'constitution',int:'intelligence',wis:'wisdom',cha:'charisma'};
const skills:Record<string,string>={'运动':'athletics','杂技':'acrobatics','巧手':'sleight of hand','隐匿':'stealth','奥秘':'arcana','历史':'history','调查':'investigation','自然':'nature','宗教':'religion','驯兽':'animal handling','洞悉':'insight','医药':'medicine','察觉':'perception','生存':'survival','欺瞒':'deception','威吓':'intimidation','表演':'performance','说服':'persuasion'};
const obj=(v:any)=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v:any,req:string[],opt:string[]=[])=>obj(v)&&req.every(k=>Object.hasOwn(v,k))&&Object.keys(v).every(k=>req.includes(k)||opt.includes(k));
const int=(v:any,a:number,b:number)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
function need(v:unknown,m:string):asserts v{if(!v)throw Error(m)}
export const previewBoard:Board={width:40,height:40,blocked:[]};
export function eligibility(e:RuleEntry):string|null{
 if(e.edition!=='2024')return '仅支持 2024 规则；2014 / 未知版本保留参考';
 if(e.sourceRole!=='definition')return '须为明确实体定义，参考及速查页不可编译';
 if(e.sourceFamily!=='core'&&e.sourceFamily!=='original')return '仅核心或原创来源可编译';
 if(!kinds.includes(e.kind)||!e.effectCandidates)return '此类别没有效果候选';
 if(!e.effectCandidates.checks.length&&!e.effectCandidates.damage.length)return '没有检定或伤害数值候选';
 return null;
}
function checkOption(c:NonNullable<RuleEntry['effectCandidates']>['checks'][number]):Test{
 const ability=abilities[c.ability],skill=c.skill&&(Object.hasOwn(skills,c.skill)?skills[c.skill]:c.skill.trim().toLowerCase());
 const test:Test={type:c.kind,ability,dc:c.dc,...(skill?{skill}:{})};
 // Validate exact skill/ability pair with the existing runtime; refuse unknown skills.
 validateProgram({schema:1,rules:[{id:'check-preview',name:'check',trigger:{type:'turnStart'},side:'hero',target:'actor',repeat:'once',test,onSuccess:[{type:'damage',damageType:'force',dice:{count:1,sides:4,bonus:0}}],onFailure:[]}]},previewBoard);
 return test;
}
function damageOption(d:NonNullable<RuleEntry['effectCandidates']>['damage'][number]):Effect{
 need(int(d.count,1,10)&&[4,6,8,10,12,20].includes(d.sides)&&int(d.modifier,-20,20),'此伤害数值超出 P8.3 支持范围（禁止截断）');
 return {type:'damage',damageType:d.damageType as DamageType,dice:{count:d.count,sides:d.sides as Dice['sides'],bonus:d.modifier}};
}
export function inspectCandidate(e:RuleEntry){
 const reason=eligibility(e),m=e.effectCandidates;
 const option=<T,R>(xs:T[],fn:(x:T)=>R)=>xs.map((x,index)=>{try{return {index,value:fn(x),error:null}}catch(err){return {index,value:null,error:(err as Error).message}}});
 return {reason,checks:option(m?.checks??[],checkOption),damage:option(m?.damage??[],damageOption),hints:{trigger:m?.trigger??null,duration:m?.duration??null}};
}
export function auditLibrary(packs:RulePack[]){
 const result={entries:0,candidateEntries:0,eligible:0,withSupportedOption:0,withSupportedDamage:0,withSupportedCheck:0,unsupportedOptions:0,blocked:0,blockedReasons:{} as Record<string,number>,byKind:{} as Record<string,{candidates:number;eligible:number;withSupportedDamage:number;withSupportedCheck:number}>};
 for(const p of packs){validateRulePack(p);for(const e of p.entries){result.entries++;if(!e.effectCandidates)continue;result.candidateEntries++;const a=inspectCandidate(e),k=result.byKind[e.kind]??={candidates:0,eligible:0,withSupportedDamage:0,withSupportedCheck:0};k.candidates++;if(a.reason){result.blocked++;result.blockedReasons[a.reason]=(result.blockedReasons[a.reason]??0)+1;continue;}result.eligible++;k.eligible++;if(a.damage.some(x=>x.value)||a.checks.some(x=>x.value))result.withSupportedOption++;if(a.damage.some(x=>x.value)){result.withSupportedDamage++;k.withSupportedDamage++}if(a.checks.some(x=>x.value)){result.withSupportedCheck++;k.withSupportedCheck++}result.unsupportedOptions+=a.damage.filter(x=>x.error).length+a.checks.filter(x=>x.error).length}}
 return result;
}
function sourceMatch(m:Match){
 // Revalidate the selected entry and pack header (the store validates complete packs on import).
 validateRulePack({...m.pack,entries:[m.entry]});need(m.pack.entries.some(e=>e===m.entry),'条目不属于所选规则包');
 const why=eligibility(m.entry);need(!why,why??'不可编译');
 return {edition:'2024',packId:m.pack.id,entryId:m.entry.id,sourceHash:m.entry.source.sha256,path:m.entry.source.path,anchor:m.entry.source.anchor,origin:m.pack.origin} as const;
}
export function previewRule(m:Match,d:Design,board:Board=previewBoard):Rule{
 sourceMatch(m);need(exact(d,['id','name','trigger','side','target','repeat','success','failure'],['check','cost']),'编译设计格式无效');
 const e=m.entry,meta=e.effectCandidates!;
 const pick=<T>(xs:T[],i:number)=>{need(int(i,0,xs.length-1),'候选编号无效');return xs[i]};
 const branch=(b:Branch):Effect[]=>{need(exact(b,[],['damage','status']),'结果分支格式无效');const out:Effect[]=[];if(b.damage!==undefined)out.push(damageOption(pick(meta.damage,b.damage)));if(b.status!==undefined){need(exact(b.status,['condition','targetTurnEnds']),'状态参数无效');out.push({type:'condition',...b.status})}return out};
 // At least one selected source candidate, not a fabricated recipe mislabelled as imported.
 need(d.check!==undefined||d.success.damage!==undefined||d.failure.damage!==undefined,'至少选取一个原始候选数值');
 const r:Rule={id:d.id,name:d.name,trigger:structuredClone(d.trigger),side:d.side,target:d.target,repeat:d.repeat,...(d.check!==undefined?{test:checkOption(pick(meta.checks,d.check))}:{}),onSuccess:branch(d.success),onFailure:branch(d.failure),...(d.cost!==undefined?{cost:structuredClone(d.cost)}:{})};
 validateProgram({schema:1,rules:[r]},board);return r;
}
export function approveRule(m:Match,d:Design,approved:boolean,board:Board=previewBoard):Receipt{
 need(approved===true,'必须人工核对来源、触发、分支、目标、持续时间及限制后批准');
 const source=sourceMatch(m),rule=previewRule(m,d,board);
 return {format:'farlanders-reviewed-rule',schema:1,source,sourceKind:m.entry.kind,sourceFamily:m.entry.sourceFamily as Receipt['sourceFamily'],rule};
}
export function validateReceipt(r:any,board:Board=previewBoard):asserts r is Receipt{
 need(exact(r,['format','schema','source','sourceKind','sourceFamily','rule'])&&r.format==='farlanders-reviewed-rule'&&r.schema===1&&validRuleRef(r.source)&&kinds.includes(r.sourceKind)&&['core','original'].includes(r.sourceFamily),'审核记录格式无效');
 validateProgram({schema:1,rules:[r.rule]},board);
}
// Canonical structural comparison, not cryptographic signing; local trust model.
function canonical(x:any):string{if(Array.isArray(x))return '['+x.map(canonical).join(',')+']';if(obj(x))return '{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+canonical(x[k])).join(',')+'}';return JSON.stringify(x)}
export function validateReceipts(rs:any,program:Program|undefined,board:Board){
 need(Array.isArray(rs)&&rs.length>=1&&rs.length<=24&&program,'审核记录必须关联规则程序');const ids=new Set();
 for(const r of rs){validateReceipt(r,board);need(!ids.has(r.rule.id),'重复审核记录');ids.add(r.rule.id);const match=program.rules.find(x=>x.id===r.rule.id);need(match&&canonical(match)===canonical(r.rule),'规则已修改，审核记录失效：'+r.rule.id)}
}
export function attachReceipt(board:Board,program:Program|undefined,receipts:Receipt[]|undefined,receipt:unknown){
 validateReceipt(receipt,board);if(program)validateProgram(program,board);if(receipts)validateReceipts(receipts,program,board);
 const next:Program={schema:1,rules:[...(program?.rules??[]),structuredClone(receipt.rule)]};const reviews=[...(receipts??[]),structuredClone(receipt)];validateProgram(next,board);validateReceipts(reviews,next,board);return {rules:next,ruleReviews:reviews};
}
