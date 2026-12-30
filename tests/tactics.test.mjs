import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';
import init from '../web/farlanders_wasm.js';
import {createCampaign,appendHero,importCampaign,validateCampaign} from '../web/model.js';
import {beginEncounter,tacticsDemoSpec,applyVtt,envelope,dmBoardPrompt,abortEncounter,boardSnapshot} from '../web/vtt.js';
import {applyPlay} from '../web/play.js';
import {editPrepared} from '../web/spells.js';
import {acBonus,blessBonus,onFocusDamage} from '../web/tactics.js';
import {hasCondition} from '../web/effects.js';
const e=await init({module_or_path:fs.readFileSync(new URL('../web/farlanders_wasm_bg.wasm',import.meta.url))});
function run(command){const b=Buffer.from(JSON.stringify(command)),ptr=e.allocate(b.length);new Uint8Array(e.memory.buffer,ptr,b.length).set(b);const len=e.run();const raw=JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.output_ptr(),len)));assert.ok(raw.ok,JSON.stringify(raw));return raw.result}
const stats=[14,14,14,10,16,10],levels=['Cleric'],hero='hero',bless='ID_2024_SPELL_BLESS',shield='ID_2024_SPELL_SHIELD_OF_FAITH';
let w=run({op:'build',abilities:stats,levels});const race=w.snapshot.slots.find(x=>!x.chosen&&x.options?.some(o=>o.name==='Human'));w=run({op:'select',state:w.state,key:race.key,choice:{element:race.options.find(o=>o.name==='Human').id}});
for(const id of [bless,shield])w=run({op:'derive',state:editPrepared(w.state,w.snapshot,'Cleric',id,true)});
const s={[hero]:w.snapshot};
const dice=(...d)=>()=>{assert.ok(d.length,'unexpected roll');return d.shift()};
function start(change=()=>{}){const h={id:hero,name:'牧师',engine:'wasm',engineState:w.state,build:{abilities:stats,levels},currentHP:w.snapshot.hit_points,tempHP:0,coinsCP:0},spec=tacticsDemoSpec(hero);change(spec);return beginEncounter(appendHero(createCampaign('P842'),h),spec,s,()=>10)}
const cmd=(c,a,roll=()=>1,role=a.actor===hero?'player':'dm')=>applyVtt(c,envelope(c,a),role,s,roll);
const cast=(c,spellId,aim=c.vtt.tokens[0].cell)=>cmd(c,{type:'castSpell',actor:hero,spellId,castingClass:'Cleric',pool:'standard',slotLevel:1,aim});
const end=c=>cmd(c,{type:'endTurn',actor:c.vtt.turn});
const nextHero=c=>{do{c=end(c)}while(c.vtt.turn!==hero);return c};
const enemy=c=>c.vtt.tokens[1].id;
test('P842 real WASM preparation, bonus action AC, 1 slot per turn, replacement and voluntary dismiss',()=>{
 let c=start();assert.equal(c.vtt.turn,hero);c=cast(c,shield);assert.equal(acBonus(c,hero),2);assert.equal(c.play.combat.bonus,true);assert.equal(c.play.combat.action,false);assert.equal(c.play.heroes[hero].slots[0],1);
 const old=structuredClone(c);assert.throws(()=>cast(c,bless),/本回合已消耗法术位/);assert.deepEqual(c,old);
 c=nextHero(c);c=cast(c,bless);assert.equal(acBonus(c,hero),0);assert.equal(blessBonus(c,hero,()=>3),3);assert.equal(c.vtt.tactics.focus.spellId,bless);assert.equal(c.play.heroes[hero].slots[0],2);
 c=end(c);c=cmd(c,{type:'endFocus',actor:hero});assert.equal(c.vtt.tactics.focus,undefined);
});
test('P842 shield modifies actual attack AC, focus save pass/fail on damage, temporary HP and zero damage',()=>{
 let c=cast(start(),shield);c=end(c);const ac=w.snapshot.armor_class;const roll=ac-3;assert.ok(roll>=2&&roll<20);
 c=cmd(c,{type:'attack',actor:enemy(c),target:hero},dice(roll));assert.equal(c.characters[0].currentHP,w.snapshot.hit_points);assert.match(c.vtt.log.join(' '),new RegExp('AC '+(ac+2)));
 c=nextHero(c);c=end(c);c.characters[0].tempHP=4;
 c=cmd(c,{type:'attack',actor:enemy(c),target:hero},dice(19,2,20));assert.equal(c.characters[0].currentHP,w.snapshot.hit_points);assert.equal(c.characters[0].tempHP,1);assert.ok(c.vtt.tactics.focus);assert.match(c.vtt.log.join(' '),/专注体质豁免.*成功/);
 c=nextHero(c);c=end(c);c=cmd(c,{type:'attack',actor:enemy(c),target:hero},dice(19,2,1));assert.equal(c.vtt.tactics.focus,undefined);assert.match(c.vtt.log.join(' '),/专注豁免失败/);
 let n=cast(start(),shield);onFocusDamage(n,hero,0,s,()=>{throw Error('zero damage must not roll')});assert.ok(n.vtt.tactics.focus);
});
test('P842 Bless affects weapon attack and its own concentration save, no check bonus',()=>{
 let c=cast(start(),bless);c=nextHero(c);const attack=c.vtt.tokens[0].attack.bonus;
 c=cmd(c,{type:'attack',actor:hero,target:enemy(c)},dice(12-attack-2,2,4));assert.equal(c.vtt.tokens[1].hp,24-4-c.vtt.tokens[0].attack.damageBonus);assert.match(c.vtt.log.join(' '),/祝福 \+2/);
 c=end(c);c=cmd(c,{type:'attack',actor:enemy(c),target:hero},dice(19,1,5,3));assert.ok(c.vtt.tactics.focus);assert.match(c.vtt.log.join(' '),/祝福 3.*成功/);
});
test('P842 concentration expires on caster turn, abort clears it and legacy archives load',()=>{
 let c=cast(start(),bless);for(let i=0;i<9;i++)c=nextHero(c);assert.equal(c.play.combat.round,10);assert.ok(c.vtt.tactics.focus);c=nextHero(c);assert.equal(c.play.combat.round,11);assert.equal(c.vtt.tactics.focus,undefined);
 c=cast(start(),shield);c=abortEncounter(c,s);assert.equal(c.vtt.tactics.focus,undefined);validateCampaign(c);
 const old=start();delete old.vtt.tactics;validateCampaign(importCampaign(old));
});
test('P842 pending reaction save, stale commands blocked, hit resumes route without using mover action',()=>{
 let c=end(start());const id=enemy(c),move={type:'move',actor:id,to:{x:4,y:3}},stale=envelope(c,move);c=cmd(c,move);assert.deepEqual(c.vtt.tokens[1].cell,{x:2,y:3});assert.equal(c.vtt.used,0);assert.equal(c.vtt.tactics.pending.route.length,2);assert.throws(()=>dmBoardPrompt(c));assert.throws(()=>applyVtt(c,stale,'dm',s));assert.throws(()=>cmd(c,{type:'endTurn',actor:id}));assert.throws(()=>cmd(c,{type:'react',actor:hero,accept:true},()=>1,'dm'));
 c=importCampaign(JSON.parse(JSON.stringify(c)));const copy=structuredClone(c);assert.throws(()=>cmd(c,{type:'react',actor:hero,accept:true,damage:99}));assert.deepEqual(c,copy);
 c=cmd(c,{type:'react',actor:hero,accept:true},dice(20,6,6));assert.equal(c.vtt.tactics.pending,undefined);assert.deepEqual(c.vtt.tokens[1].cell,{x:4,y:3});assert.equal(c.vtt.used,10);assert.equal(c.vtt.tokens[1].hp,10);assert.equal(c.play.combat.action,false);assert.ok(c.play.combat.reactionUsed.includes(hero));assert.ok(!nextHero(c).play.combat.reactionUsed.includes(hero));
});
test('P842 decline and disengage do not spend reaction; lethal interrupt stops movement',()=>{
 let c=end(start());const id=enemy(c),move={type:'move',actor:id,to:{x:4,y:3}};c=cmd(c,move);c=cmd(c,{type:'react',actor:hero,accept:false});assert.equal(c.vtt.used,10);assert.equal(c.play.combat.reactionUsed.length,0);
 c=end(start());const id2=enemy(c);c=cmd(c,{type:'disengage',actor:id2});c=cmd(c,{type:'move',actor:id2,to:{x:4,y:3}});assert.equal(c.vtt.tactics.pending,undefined);assert.equal(c.play.combat.action,true);assert.equal(c.vtt.used,10);
 c=end(start(spec=>{spec.enemies[0].hp=4}));c=cmd(c,{type:'move',actor:enemy(c),to:{x:4,y:3}});c=cmd(c,{type:'react',actor:hero,accept:true},dice(20,6,6));assert.equal(c.vtt.tokens[1].hp,0);assert.deepEqual(c.vtt.tokens[1].cell,{x:2,y:3});assert.notEqual(c.vtt.turn,c.vtt.tokens[1].id);
});
test('P842 multiple DSL sources expire independently; malformed persistent state rejected',()=>{
 let c=start(spec=>{spec.rules={schema:1,rules:[1,2].map(i=>({id:'mist-'+i,name:'Mist '+i,trigger:{type:'turnStart'},side:'hero',target:'actor',repeat:'once',onSuccess:[{type:'condition',condition:'poisoned',targetTurnEnds:i}],onFailure:[]}))}});
 assert.equal(c.vtt.rules.statuses.length,2);assert.equal(boardSnapshot(c).conditions.length,1);c=nextHero(c);assert.equal(c.vtt.rules.statuses.length,1);assert.ok(hasCondition(c,hero,'poisoned'));c=nextHero(c);assert.ok(!hasCondition(c,hero,'poisoned'));
 c=cast(start(),shield);c.vtt.tactics.focus.expiresRound+=1;assert.throws(()=>validateCampaign(c));c=end(start());c=cmd(c,{type:'move',actor:enemy(c),to:{x:4,y:3}});c.vtt.tactics.pending.route[0]={x:8,y:3};assert.throws(()=>validateCampaign(c));
});
test('P842 DSL damage triggers focus save through shared damage, dropping to zero ends without save',()=>{
 const setup=()=>start(spec=>{spec.rules={schema:1,rules:[{id:'arc-pulse',name:'Arc pulse',trigger:{type:'use'},side:'enemy',target:'adjacentEnemy',repeat:'repeat',cost:[{type:'action',kind:'action'}],onSuccess:[{type:'damage',damageType:'force',dice:{count:1,sides:4,bonus:0}}],onFailure:[]}]}});
 let c=end(cast(setup(),shield));c=cmd(c,{type:'useRule',actor:enemy(c),ruleId:'arc-pulse',target:hero},dice(1,1));assert.equal(c.vtt.tactics.focus,undefined);assert.match(c.vtt.log.join(' '),/专注豁免失败/);
 c=end(cast(setup(),shield));c.characters[0].currentHP=1;c.vtt.tokens[0].hp=1;c=cmd(c,{type:'useRule',actor:enemy(c),ruleId:'arc-pulse',target:hero},dice(1));assert.equal(c.vtt.status,'defeat');assert.equal(c.vtt.tactics.focus,undefined);assert.match(c.vtt.log.join(' '),/失去行动能力/);
});
