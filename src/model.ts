import {validateVtt,type Vtt} from './vtt.js';
import {validateMemory,type Memory} from './memory.js';
import {validatePlay,type Play} from './play.js';
import {validateDM,type DM} from './dm.js';
import {evaluateAdventure,type Adventure} from './modules.js';
import {migrateLegacy} from './rules.js';
export const CLASS_NAMES=['Barbarian','Bard','Cleric','Druid','Fighter','Monk','Paladin','Ranger','Rogue','Sorcerer','Warlock','Wizard'] as const;
export type Build={abilities:number[];levels:string[]};
export type Hero={id:string;name:string;build:Build;engine:'wasm'|'ts';engineState?:any;currentHP:number|null;tempHP:number;coinsCP:number;legacy?:any};
export const RULEPACK={ruleset:'dnd2024',pack:'srd-5.2.1',revision:'f9e2e48ac055651eea3f7f8d8c6a18ce04779c24'} as const;
export type Campaign={schema:3;format:'farlanders-studio';rulepack:typeof RULEPACK;id:string;name:string;revision:number;createdAt:string;updatedAt:string;characters:Hero[];journal:{id:string;text:string;at:string}[];world:Record<string,any>;legacy?:any;importedFrom?:string;adventure?:Adventure;dm?:DM;play?:Play;memory?:Memory;vtt?:Vtt};
const copy=<T>(v:T):T=>structuredClone(v);
export const newId=()=>crypto.randomUUID();
export const now=()=>new Date().toISOString();
const object=(x:any)=>!!x&&typeof x==='object'&&!Array.isArray(x);
const str=(x:any,max=160)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
const int=(x:any,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const compatibleState=(s:any,b:Build)=>object(s)&&s.ruleset==='dnd2024'&&Array.isArray(s.levels)&&s.levels.length===b.levels.length&&Array.isArray(s.abilities?.base)&&s.abilities.base.length===6&&s.abilities.base.every((a:any,i:number)=>a===b.abilities[i]);
export function validateBuild(x:any):asserts x is Build{
 if(!object(x)||!Array.isArray(x.abilities)||x.abilities.length!==6||!x.abilities.every((a:any)=>int(a,1,20))||!Array.isArray(x.levels)||!x.levels.length||x.levels.length>20||!x.levels.every((n:any)=>CLASS_NAMES.includes(n)))throw Error('无效的职业或能力值');
}
export function validateCampaign(x:any):asserts x is Campaign{
 if(!object(x)||x.schema!==3||x.format!=='farlanders-studio'||!object(x.rulepack)||x.rulepack.ruleset!==RULEPACK.ruleset||x.rulepack.pack!==RULEPACK.pack||x.rulepack.revision!==RULEPACK.revision||!str(x.id)||!str(x.name)||!int(x.revision)||!str(x.createdAt)||!str(x.updatedAt)||!Array.isArray(x.characters)||x.characters.length>200||!Array.isArray(x.journal)||x.journal.length>10000||!object(x.world))throw Error('战役格式无效');
 const ids=new Set();for(const h of x.characters){if(!object(h)||!str(h.id)||ids.has(h.id)||!str(h.name)||!['wasm','ts'].includes(h.engine)||!(h.currentHP===null||int(h.currentHP))||!int(h.tempHP)||!int(h.coinsCP))throw Error('角色记录无效或重复');ids.add(h.id);validateBuild(h.build);if(h.engine==='wasm'&&!compatibleState(h.engineState,h.build))throw Error('WASM 状态缺失或版本不匹配');}
 if(x.adventure!==undefined)evaluateAdventure(x.adventure);if(x.dm!==undefined)validateDM(x.dm);if(x.play!==undefined)validatePlay(x.play,x);if(x.memory!==undefined)validateMemory(x.memory);if(x.vtt!==undefined)validateVtt(x);
 const logs=new Set();for(const j of x.journal){if(!object(j)||!str(j.id)||logs.has(j.id)||!str(j.text,10000)||!str(j.at))throw Error('日志记录无效或重复');logs.add(j.id)}
}
export function createCampaign(name:string):Campaign{const t=now();const c:Campaign={schema:3,format:'farlanders-studio',rulepack:{...RULEPACK},id:newId(),name:name.trim(),revision:0,createdAt:t,updatedAt:t,characters:[],journal:[],world:{}};validateCampaign(c);return c}
export function appendHero(c:Campaign,h:Hero):Campaign{const n=copy(c);n.characters.push(h);validateCampaign(n);return n}
export function replaceHero(c:Campaign,h:Hero):Campaign{const n=copy(c);const i=n.characters.findIndex(x=>x.id===h.id);if(i<0)throw Error('角色不存在');n.characters[i]=h;validateCampaign(n);return n}
export function appendJournal(c:Campaign,text:string):Campaign{const n=copy(c);n.journal.push({id:newId(),text:text.trim(),at:now()});validateCampaign(n);return n}
export function importCampaign(raw:any):Campaign{
 if(raw?.schema===3){validateCampaign(raw);const n=copy(raw);n.importedFrom=n.id;n.id=newId();if(n.dm)delete n.dm.pending;n.revision=0;n.name=n.name.slice(0,155)+'（导入）';n.updatedAt=now();validateCampaign(n);return n}
 const m=raw?.schema===1?migrateLegacy(raw):raw;
 if(m?.schema!==2||m.format!=='farlanders-p0'||!object(m.character))throw Error('不支持的文件格式');
 const b=m.character.build;validateBuild(b);
 const c=createCampaign(String(m.character.name||'旧角色').slice(0,150)+' · 迁移战役');
 c.legacy=copy(raw);c.world=copy(m.campaign??{});if(!object(c.world))throw Error('旧战役数据无效');
 // Only restore a verified WASM engine state; a legacy build has no semantic mapping yet.
 const hasState=m.engine==='wasm'&&compatibleState(m.engineState,b);
 c.characters.push({id:newId(),name:String(m.character.name||'旧角色').slice(0,160),build:copy(b),engine:hasState?'wasm':'ts',...(hasState?{engineState:copy(m.engineState)}:{}),currentHP:int(m.character.currentHP)?m.character.currentHP:null,tempHP:int(m.character.tempHP)?m.character.tempHP:0,coinsCP:int(m.character.coinsCP)?m.character.coinsCP:0,legacy:{sourceSchema:raw.schema,warnings:m.migrationWarnings??['P0 状态仅做导入，不覆盖历史资源']}});
 validateCampaign(c);return c;
}
export function verifySnapshot(h:Hero,s:any){if(!s||s.level!==h.build.levels.length)throw Error('规则状态与构筑等级不一致');const expected=new Map<string,number>();for(const n of h.build.levels)expected.set(n,(expected.get(n)||0)+1);const actual=new Map((s.classes??[]).map((x:any)=>[x.class?.name,x.level]));if(expected.size!==actual.size||[...expected].some(([n,l])=>actual.get(n)!==l))throw Error('规则状态与职业路径不一致')}
