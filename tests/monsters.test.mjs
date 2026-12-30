import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import init from '../web/farlanders_wasm.js';
import {createCampaign,appendHero,importCampaign,validateCampaign} from '../web/model.js';
import {newAdventure,advanceAdventure,evaluateAdventure,validateModule} from '../web/modules.js';
import {moduleEncounter} from '../web/cartography.js';
import {LIGHTHOUSE_DEMO as demo} from '../web/lighthouse-demo.js';
import {beginEncounter,applyVtt,envelope,boardSnapshot,localOpponentCommand} from '../web/vtt.js';
import {validateMonsterActions} from '../web/monsters.js';
const e=await init({module_or_path:fs.readFileSync(new URL('../web/farlanders_wasm_bg.wasm',import.meta.url))});
function run(command){const b=Buffer.from(JSON.stringify(command)),p=e.allocate(b.length);new Uint8Array(e.memory.buffer,p,b.length).set(b);const len=e.run();const raw=JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.output_ptr(),len)));assert.ok(raw.ok,JSON.stringify(raw));return raw.result}
const abilities=[15,14,13,10,12,8],levels=['Fighter','Fighter'],hero='hero';let w=run({op:'build',abilities,levels});const race=w.snapshot.slots.find(x=>!x.chosen&&x.options.some(o=>o.name==='Human'));w=run({op:'select',state:w.state,key:race.key,choice:{element:race.options.find(o=>o.name==='Human').id}});
const s={[hero]:w.snapshot},dice=(...d)=>()=>{assert.ok(d.length,'unexpected roll');return d.shift()};
function campaign(){const h={id:hero,name:'Farlanders',engine:'wasm',engineState:w.state,build:{abilities,levels},currentHP:w.snapshot.hit_points,tempHP:0,coinsCP:0};let c=appendHero(createCampaign('Demo'),h);c.adventure=newAdventure(demo);for(const x of ['accept','tower'])c.adventure=advanceAdventure(c.adventure,x);return c}
function start(change=()=>{}){const c=campaign(),spec=moduleEncounter(demo,'tower-map','tower',hero);change(spec);return beginEncounter(c,spec,s,dice(20,1))}
const cmd=(c,a,roll=()=>1,role=a.actor===hero?'player':'dm')=>applyVtt(c,envelope(c,a),role,s,roll);
const end=(c,roll=()=>1)=>cmd(c,{type:'endTurn',actor:c.vtt.turn},roll);
const enemy=c=>c.vtt.tokens[1].id;
const use=(c,actionId,roll)=>cmd(c,{type:'monsterAction',actor:enemy(c),actionId,target:hero},roll);
test('P843 real WASM save attack, recharge 5-6, two uses, local opponent choices and save restore',()=>{
 let c=end(start());assert.deepEqual(boardSnapshot(c).monsterActions.map(a=>a.id),['spark','bolt']);assert.equal(localOpponentCommand(c).actionId,'spark');const hp=c.characters[0].currentHP;
 c=use(c,'spark',dice(1,3));assert.equal(c.characters[0].currentHP,hp-3);assert.equal(c.vtt.tokens[1].actionState[0].spent,true);assert.equal(c.vtt.tokens[1].actionState[0].used,1);assert.throws(()=>use(c,'bolt',()=>1));c=end(c);c=end(c,dice(4));assert.ok(!boardSnapshot(c).monsterActions.some(x=>x.id==='spark'));c=end(c);c=end(c,dice(6));assert.ok(boardSnapshot(c).monsterActions.some(x=>x.id==='spark'));c=use(c,'spark',dice(20,3));assert.equal(c.characters[0].currentHP,hp-4);c=importCampaign(JSON.parse(JSON.stringify(c)));c=end(c);c=end(c,()=>{throw Error('exhausted recharge should not roll')});assert.equal(c.vtt.tokens[1].actionState[0].used,2);assert.ok(!boardSnapshot(c).monsterActions.some(x=>x.id==='spark'));
});
test('P843 multiattack spends one action and independently rolls, wall/range and injection rejected',()=>{
 let c=end(start(spec=>{spec.enemies[0].cell={x:2,y:2}})),hp=c.characters[0].currentHP;
 c=use(c,'slam',dice(19,2,19,3));assert.equal(c.characters[0].currentHP,hp-5);assert.equal(c.play.combat.action,true);assert.throws(()=>use(c,'slam',()=>1));
 c=end(start(spec=>{spec.grid.blocked.push({x:3,y:2})}));const copy=structuredClone(c);assert.equal(boardSnapshot(c).monsterActions.length,0);assert.throws(()=>use(c,'bolt',()=>1));assert.throws(()=>cmd(c,{type:'monsterAction',actor:enemy(c),actionId:'spark',target:hero,damage:99}));assert.throws(()=>cmd(c,{type:'attack',actor:enemy(c),target:hero}));assert.deepEqual(c,copy);
});
test('P843 victory gate cannot be clicked, combat victory advances real adventure and ends quest',()=>{
 let c=start(spec=>{spec.enemies[0].cell={x:2,y:2};spec.enemies[0].hp=5});assert.throws(()=>advanceAdventure(c.adventure,'win'));c=cmd(c,{type:'attack',actor:hero,target:enemy(c)},dice(20,6,6));assert.equal(c.vtt.status,'victory');assert.equal(evaluateAdventure(c.adventure).sceneId,'lamp');assert.equal(c.adventure.history.at(-1).victoryMap,'tower-map');c.adventure=advanceAdventure(c.adventure,'repair');assert.equal(evaluateAdventure(c.adventure).quests.light,'completed');validateCampaign(importCampaign(c));
});
test('P843 peaceful branch and malformed enemy state rejected',()=>{
 validateModule(demo);let a=newAdventure(demo);for(const x of ['accept','search','learn','parley','repair'])a=advanceAdventure(a,x);assert.equal(evaluateAdventure(a).sceneId,'ending');
 const c=start();c.vtt.tokens[1].actionState[0].id='forged';assert.throws(()=>validateCampaign(c));const defs=structuredClone(demo.cartography.enemies[0].actions);defs[0].dc=500;assert.throws(()=>validateMonsterActions(defs));
});
