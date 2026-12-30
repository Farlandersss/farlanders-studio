// Local reference resources; never execute text or use it as a rules authority.
import type {EnemyTemplate} from './cartography.js';
export type Edition='2014'|'2024'|'unknown';
export type Kind='rule'|'monster'|'spell'|'equipment'|'feat'|'class'|'background'|'species'|'subclass'|'class-feature'|'glossary'|'condition'|'action'|'hazard'|'trap'|'poison'|'environment'|'disease'|'curse'|'magic-item'|'encounter'|'treasure'|'dm-procedure'|'rule-table';
export type Attack={bonus:number;count:number;sides:number;damageBonus:number};
export type Stats={hp:number;ac:number;speed:number|null;initiative:number|null;initiativeBasis:'explicit'|'dex-base-only'|null;abilities:Record<string,number>;cr:string|null;attacks:Attack[]};
export type SourceFamily='core'|'playtest'|'third-party'|'unknown'|'original';
export type SourceGroup='core'|'supplement'|'adventure'|'index'|'third-party'|'mixed'|'unknown';
export type SourceRole='definition'|'reference'|'index'|'adventure';
export type EffectCandidates={mode:'reference-only';trigger?:string;duration?:string;checks:{dc:number;ability:string;kind:'save'|'check';skill?:string}[];damage:{count:number;sides:number;modifier:number;damageType:string}[]};
export type TableCandidate={mode:'reference-only';truncated:boolean;rows:{text:string;colSpan:number;rowSpan:number}[][]};
export type RuleEntry={effectCandidates?:EffectCandidates;tableCandidate?:TableCandidate;sourceBook?:string;sourceGroup?:SourceGroup;sourceRole?:SourceRole;sourceFamily?:SourceFamily;id:string;edition:Edition;kind:Kind;name:string;aliases:string[];source:{path:string;anchor:string;sha256:string;encoding:string};text:string;stats:Stats|null;fields:Record<string,string>};
export type RulePack={format:'farlanders-rule-library';schema:1;id:string;label:string;origin:string;entries:RuleEntry[]};
export type RuleRef={edition:'2024';packId:string;entryId:string;sourceHash:string;path:string;anchor:string;origin:string};
export type Match={pack:RulePack;entry:RuleEntry};
const obj=(v:any)=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const str=(v:any,n:number,empty=false)=>typeof v==='string'&&v.length<=n&&(empty||v.trim().length>0);
const int=(v:any,a:number,b:number)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const hash=(v:any)=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const rid=(v:any,p:string)=>typeof v==='string'&&v.startsWith(p+'-')&&new RegExp('^'+p+'-[a-f0-9]{32}$').test(v);
const safePath=(v:any)=>str(v,300)&&!/^[/\\]/.test(v)&&!v.includes('\\')&&!v.includes(':')&&!v.split('/').includes('..');
const editions=['2014','2024','unknown'],kinds=['rule','monster','spell','equipment','feat','class','background','species','subclass','class-feature','glossary','condition','action','hazard','trap','poison','environment','disease','curse','magic-item','encounter','treasure','dm-procedure','rule-table'];
const atk=(a:any)=>obj(a)&&int(a.bonus,-20,40)&&int(a.count,1,20)&&[4,6,8,10,12,20].includes(a.sides)&&int(a.damageBonus,-20,40);
function check(ok:unknown,msg:string):asserts ok{if(!ok)throw Error(msg)}
export function validRuleRef(v:any):v is RuleRef{return obj(v)&&Object.keys(v).length===7&&v.edition==='2024'&&rid(v.packId,'pack')&&rid(v.entryId,'r')&&hash(v.sourceHash)&&safePath(v.path)&&str(v.anchor,160)&&str(v.origin,160)}
export function validateRulePack(p:any):asserts p is RulePack{
 check(obj(p)&&p.format==='farlanders-rule-library'&&p.schema===1&&rid(p.id,'pack')&&str(p.label,160)&&str(p.origin,160)&&Array.isArray(p.entries)&&p.entries.length<=12000,'规则包格式无效');
 const seen=new Set<string>();
 for(const e of p.entries){
  check(obj(e)&&rid(e.id,'r')&&!seen.has(e.id)&&editions.includes(e.edition)&&kinds.includes(e.kind)&&str(e.name,160)&&Array.isArray(e.aliases)&&e.aliases.length<=10&&e.aliases.every((x:any)=>str(x,160))&&str(e.text,6000,true),'规则条目无效或重复');seen.add(e.id);
  check(e.sourceBook===undefined||str(e.sourceBook,160),'来源书目无效');
  check(e.sourceGroup===undefined||['core','supplement','adventure','index','third-party','mixed','unknown'].includes(e.sourceGroup),'来源分组无效');
  check(e.sourceRole===undefined||['definition','reference','index','adventure'].includes(e.sourceRole),'来源用途无效');
  check(e.sourceFamily===undefined||['core','playtest','third-party','unknown','original'].includes(e.sourceFamily),'来源分类无效');
  check(obj(e.source)&&safePath(e.source.path)&&str(e.source.anchor,160)&&hash(e.source.sha256)&&str(e.source.encoding,30),'来源无效');
  check(obj(e.fields)&&Object.keys(e.fields).length<=20&&Object.entries(e.fields).every(([k,v])=>str(k,100)&&str(v,500,true)),'字段无效');
  if(e.effectCandidates!==undefined){const m=e.effectCandidates;
   check(obj(m)&&m.mode==='reference-only'&&['trap','poison','environment','hazard','disease','curse','magic-item','dm-procedure'].includes(e.kind)&&(m.trigger===undefined||str(m.trigger,200))&&(m.duration===undefined||str(m.duration,200))&&Array.isArray(m.checks)&&m.checks.length<=20&&m.checks.every((v:any)=>obj(v)&&int(v.dc,1,40)&&['str','dex','con','int','wis','cha'].includes(v.ability)&&['save','check'].includes(v.kind)&&(v.skill===undefined||str(v.skill,50)))&&Array.isArray(m.damage)&&m.damage.length<=20&&m.damage.every((v:any)=>obj(v)&&int(v.count,1,100)&&[4,6,8,10,12,20,100].includes(v.sides)&&int(v.modifier,-100,100)&&['acid','bludgeoning','cold','fire','force','lightning','necrotic','piercing','poison','psychic','radiant','slashing','thunder'].includes(v.damageType)),'效果候选无效');
  }
  if(e.tableCandidate!==undefined){const t=e.tableCandidate;check(e.kind==='rule-table'&&obj(t)&&t.mode==='reference-only'&&typeof t.truncated==='boolean'&&Array.isArray(t.rows)&&t.rows.length<=100&&t.rows.length>0&&t.rows.every((row:any)=>Array.isArray(row)&&row.length>0&&row.length<=20&&row.every((v:any)=>obj(v)&&str(v.text,500,true)&&int(v.colSpan,1,100)&&int(v.rowSpan,1,100))),'表格候选无效')}
  if(e.stats!==null){const s=e.stats;check(e.kind==='monster'&&obj(s)&&int(s.hp,1,999999)&&int(s.ac,1,100)&&(s.speed===null||int(s.speed,0,1000))&&(s.initiative===null||int(s.initiative,-20,40))&&['explicit','dex-base-only',null].includes(s.initiativeBasis)&&obj(s.abilities)&&Object.entries(s.abilities).every(([k,v])=>['str','dex','con','int','wis','cha'].includes(k)&&int(v,0,30))&&(s.cr===null||str(s.cr,16))&&Array.isArray(s.attacks)&&s.attacks.length<=12&&s.attacks.every(atk),'怪物候选数值无效')}
 }
}
export const normalizeName=(s:string)=>s.normalize('NFKC').toLocaleLowerCase('en').replace(/[\s\p{P}\p{S}]+/gu,'');
export function findRules(packs:RulePack[],query:string,edition:Edition,kind:Kind|'all'='all',exact=false,limit=50,filter?:{book?:string;role?:SourceRole;excludeIndex?:boolean}):Match[]{
 const q=normalizeName(query);if(!q)return [];
 const out:Match[]=[];for(const pack of packs)for(const entry of pack.entries){
  if(filter?.book&&entry.sourceBook!==filter.book||filter?.role&&entry.sourceRole!==filter.role||filter?.excludeIndex&&entry.sourceRole==='index')continue;
  if(entry.edition!==edition||(kind!=='all'&&entry.kind!==kind))continue;
  const names=[entry.name,...entry.aliases].map(normalizeName);
  if(names.some(n=>exact?n===q:n.includes(q))||(!exact&&normalizeName(entry.text).includes(q)))out.push({pack,entry});
 }
 // Exact names first; ambiguity is never silently resolved.
 return out.sort((a,b)=>Number(![a.entry.name,...a.entry.aliases].map(normalizeName).includes(q))-Number(![b.entry.name,...b.entry.aliases].map(normalizeName).includes(q))).slice(0,limit)
}
export function exactMonster(packs:RulePack[],query:string,edition:Edition){const hits=findRules(packs,query,edition,'monster',true,2,{excludeIndex:true});return hits.length===1?hits[0]:null}
export function reviewedEnemy(match:Match,id:string,attackIndex:number,approved:boolean):EnemyTemplate{
 const {pack,entry}=match,s=entry.stats;
 check(approved,'必须人工审核数值与简化攻击');check(entry.sourceRole!=='index','速查索引不可直接用于战斗模板');check(entry.sourceFamily===undefined||['core','original'].includes(entry.sourceFamily),'非核心或未分类来源仅供查阅');check(entry.edition==='2024','当前 WASM 战斗仅支持 2024；2014/未知条目只能查阅');
 check(s&&int(s.hp,1,9999)&&int(s.ac,1,40)&&int(s.speed,0,120)&&int(s.initiative,-20,40)&&int(attackIndex,0,s.attacks.length-1)&&atk(s.attacks[attackIndex]),'缺少移动、先攻加值或兼容近战攻击；请手动创建模板');
 const ref:RuleRef={edition:'2024',packId:pack.id,entryId:entry.id,sourceHash:entry.source.sha256,path:entry.source.path,anchor:entry.source.anchor,origin:pack.origin};
 check(validRuleRef(ref),'引用无效');
 return {id,name:entry.name,hp:s.hp,ac:s.ac,speed:s.speed!,initiative:s.initiative!,attack:structuredClone(s.attacks[attackIndex]),libraryRef:ref};
}
