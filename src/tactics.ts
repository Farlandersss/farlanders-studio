// P8.4.2: encounter-scoped, strictly bounded persistent effect and reaction state.
import type {Campaign} from './model.js';
import type {Cell} from './vtt.js';
import type {Roll} from './play.js';
export const CONCENTRATION={
 'ID_2024_SPELL_BLESS':{name:'祝福术 / Bless',rounds:10,kind:'action'},
 'ID_2024_SPELL_SHIELD_OF_FAITH':{name:'信仰护盾 / Shield of Faith',rounds:100,kind:'bonus'}
} as const;
export type ConcentrationId=keyof typeof CONCENTRATION;
export type Focus={spellId:ConcentrationId;caster:string;target:string;startedRound:number;expiresRound:number};
export type Pending={mover:string;reactor:string;route:Cell[]};
export type Tactics={schema:1;opportunity?:true;focus?:Focus;pending?:Pending};
export const isFocusId=(x:unknown):x is ConcentrationId=>typeof x==='string'&&Object.hasOwn(CONCENTRATION,x);
const int=(x:unknown,a:number,b:number):x is number=>Number.isSafeInteger(x)&&Number(x)>=a&&Number(x)<=b;
const exact=(x:any,required:string[],optional:string[]=[])=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&required.every(k=>Object.hasOwn(x,k))&&Object.keys(x).every(k=>required.includes(k)||optional.includes(k));
function need(x:unknown,msg:string):asserts x{if(!x)throw Error(msg)}
export const adjacent=(a:Cell,b:Cell)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
const same=(a:Cell,b:Cell)=>a.x===b.x&&a.y===b.y;
function log(c:Campaign,text:string){need(c.vtt&&c.vtt.log.length<10000,'战术日志已满');c.vtt.log.push(text)}
export function validateTactics(c:Campaign){
 const v=c.vtt!,s=v.tactics;if(s===undefined)return;
 need(exact(s,['schema'],['opportunity','focus','pending'])&&s.schema===1&&(s.opportunity===undefined||s.opportunity===true),'战术扩展状态无效');
 const b=c.play?.combat;
 if(s.focus!==undefined){const f=s.focus;need(v.status==='active'&&b&&exact(f,['spellId','caster','target','startedRound','expiresRound'])&&isFocusId(f.spellId)&&f.caster===f.target&&v.tokens.some(t=>t.id===f.caster&&t.side==='hero'&&t.hp>0)&&int(f.startedRound,1,b.round)&&f.expiresRound===f.startedRound+CONCENTRATION[f.spellId].rounds&&b.round<=f.expiresRound,'专注状态无效')}
 if(s.pending!==undefined){const p=s.pending;need(v.status==='active'&&b&&s.opportunity&&exact(p,['mover','reactor','route'])&&p.mover===v.turn&&Array.isArray(p.route)&&p.route.length>=1&&p.route.length<=24&&!b.disengaged&&!b.reactionUsed.includes(p.reactor),'待处理反应无效');
  const m=v.tokens.find(t=>t.id===p.mover),r=v.tokens.find(t=>t.id===p.reactor);need(m?.side==='enemy'&&m.hp>0&&r?.side==='hero'&&r.hp>0&&adjacent(m.cell,r.cell)&&!adjacent(p.route[0],r.cell)&&v.used+5*p.route.length<=m.speed,'待处理反应参照无效');
  let prev=m.cell;const visited=new Set([prev.x+','+prev.y]);for(const q of p.route){need(exact(q,['x','y'])&&int(q.x,0,v.grid.width-1)&&int(q.y,0,v.grid.height-1)&&adjacent(prev,q)&&!v.grid.blocked.some(x=>same(x,q))&&!v.tokens.some(t=>t.id!==m.id&&t.hp>0&&same(t.cell,q))&&!visited.has(q.x+','+q.y),'待处理路径无效');visited.add(q.x+','+q.y);prev=q}
 }
}
export function endFocus(c:Campaign,reason:string){if(!c.vtt?.tactics?.focus)return;const f=c.vtt.tactics.focus;delete c.vtt.tactics.focus;log(c,CONCENTRATION[f.spellId].name+' 专注结束：'+reason)}
export function beginFocus(c:Campaign,id:string,spellId:ConcentrationId){const b=c.play?.combat;need(c.vtt&&b,'无战斗');endFocus(c,'施放新的专注法术');const s=c.vtt.tactics??={schema:1};s.focus={spellId,caster:id,target:id,startedRound:b.round,expiresRound:b.round+CONCENTRATION[spellId].rounds};log(c,CONCENTRATION[spellId].name+' 专注开始，最迟第 '+s.focus.expiresRound+' 轮自身回合开始时结束')}
export function tickFocus(c:Campaign,id:string){const f=c.vtt?.tactics?.focus;if(f&&f.caster===id&&c.play!.combat!.round>=f.expiresRound)endFocus(c,'持续时间届满')}
export function acBonus(c:Campaign,id:string){const f=c.vtt?.tactics?.focus;return c.vtt?.status==='active'&&f?.target===id&&f.spellId==='ID_2024_SPELL_SHIELD_OF_FAITH'?2:0}
export function blessBonus(c:Campaign,id:string,roll:Roll){const f=c.vtt?.tactics?.focus;if(c.vtt?.status!=='active'||f?.target!==id||f.spellId!=='ID_2024_SPELL_BLESS')return 0;const r=roll(4);need(int(r,1,4),'祝福骰值无效');return r}
// Called from the shared damage primitive after HP/tempHP changes, once per damage event.
export function onFocusDamage(c:Campaign,id:string,amount:number,snaps:Record<string,any>,roll:Roll){
 const f=c.vtt?.tactics?.focus;if(!f||f.caster!==id||amount===0)return;
 const h=c.characters.find(x=>x.id===id);if(!h||h.currentHP===0){endFocus(c,'失去行动能力');return}
 const mod=snaps[id]?.abilities?.find((x:any)=>x.name==='constitution')?.save;need(int(mod,-20,40),'缺少当前体质豁免加值');
 const dc=Math.min(30,Math.max(10,Math.floor(amount/2))),d=roll(20);need(int(d,1,20),'专注豁免骰值无效');const extra=blessBonus(c,id,roll),total=d+mod+extra;
 log(c,'专注体质豁免 '+d+' + '+mod+(extra?' + 祝福 '+extra:'')+' = '+total+' / DC '+dc+' '+(total>=dc?'成功':'失败'));
 if(total<dc)endFocus(c,'专注豁免失败')
}
export function clearTactics(c:Campaign,reason:string){endFocus(c,reason);if(c.vtt?.tactics)delete c.vtt.tactics.pending}
