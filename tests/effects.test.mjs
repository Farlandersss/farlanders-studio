import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';
import init from '../web/farlanders_wasm.js';
import {createCampaign,appendHero,importCampaign,validateCampaign} from '../web/model.js';
import {demoSpec,beginEncounter,applyVtt,envelope,boardSnapshot,dmBoardPrompt,path,abortEncounter} from '../web/vtt.js';
import {makeOwlbearAdapter} from '../web/obr-adapter.js';
const e=await init({module_or_path:fs.readFileSync(new URL('../web/farlanders_wasm_bg.wasm',import.meta.url))});
function wasmRun(command){const b=Buffer.from(JSON.stringify(command)),ptr=e.allocate(b.length);new Uint8Array(e.memory.buffer,ptr,b.length).set(b);const len=e.run();const raw=JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.output_ptr(),len)));assert.ok(raw.ok);return raw.result}
const initial=wasmRun({op:'build',abilities:[15,14,16,13,13,17],levels:['Fighter']});const species=initial.snapshot.slots.find(x=>x.name==='Race');const human=species.options.find(x=>x.name==='Human');assert.ok(human);const built=wasmRun({op:'select',state:initial.state,key:species.key,choice:{element:human.id}});assert.equal(built.snapshot.speed.walk,30);
function setup(){const h={id:'hero-1',name:'试炼者',engine:'wasm',engineState:built.state,build:{abilities:[15,14,16,13,13,17],levels:['Fighter']},currentHP:built.snapshot.hit_points,tempHP:0,coinsCP:0};const c=appendHero(createCampaign('P7 test'),h);let n=0;const snaps={[h.id]:built.snapshot};return {c:beginEncounter(c,demoSpec(h.id),snaps,()=>n++===0?20:1),snaps}}
import {ruleDemoSpec} from '../web/vtt.js';
import {validateProgram,ruleDemoProgram,attackMode,hasCondition,effectiveSpeed} from '../web/effects.js';
import {applyPlay} from '../web/play.js';
import {moduleEncounter,validateCartography} from '../web/cartography.js';
const hero='hero-1',dice=(...d)=>()=>{assert.ok(d.length,'unexpected roll');return d.shift()};
const call=(c,s,a,r=()=>1,role='player')=>applyVtt(c,envelope(c,a),role,s,r);
const move=(c,s,x,y,r=()=>1)=>call(c,s,{type:'move',actor:hero,to:{x,y}},r);
const use=(c,s,ruleId,target=hero,r=()=>1,actor=hero,role='player')=>call(c,s,{type:'useRule',actor,ruleId,target},r,role);
const end=(c,s,actor=hero,role='player',r=()=>1)=>call(c,s,{type:'endTurn',actor},r,role);
function start(spec=ruleDemoSpec(hero),extra=()=>{},build=built,klass='Fighter'){
 const h={id:hero,name:'试炼者',engine:'wasm',engineState:build.state,build:{abilities:[15,14,16,13,13,17],levels:[klass]},currentHP:build.snapshot.hit_points,tempHP:0,coinsCP:0};let c=appendHero(createCampaign('P8.3'),h);const s={[hero]:build.snapshot};c=extra(c,s)??c;return {c:beginEncounter(c,spec,s,dice(20,1)),s};
}
const effect={type:'damage',damageType:'force',dice:{count:1,sides:4,bonus:0}};
const base={id:'extra-rule',name:'原创规则',trigger:{type:'use'},side:'hero',target:'actor',repeat:'repeat',cost:[{type:'action',kind:'action'}],onSuccess:[effect],onFailure:[]};
test('P8.3 failed DEX save, traversed cell interrupts movement, condition expiry, replay prevention, portable save',()=>{
 let {c,s}=start(); const old=c, hp=c.characters[0].currentHP;
 c=move(c,s,5,3,dice(1,4));assert.deepEqual(c.vtt.tokens[0].cell,{x:3,y:3});assert.equal(c.characters[0].currentHP,hp-4);assert.equal(c.vtt.used,10);assert.equal(effectiveSpeed(c,hero),0);assert.equal(attackMode(c,hero,c.vtt.tokens[1].id),'disadvantage');assert.throws(()=>move(c,s,4,3),/束缚/);assert.equal(old.vtt.rules.events.length,0);
 assert.equal(c.vtt.rules.events.find(e=>e.kind==='test').success,false);
 const restored=importCampaign(JSON.parse(JSON.stringify(c)));assert.deepEqual(restored.vtt,c.vtt);validateCampaign(restored);
 c=end(c,s);assert.equal(hasCondition(c,hero,'restrained'),false);assert.equal(c.vtt.rules.events.at(-1).kind,'expire');c=end(c,s,c.vtt.turn,'dm');c=move(c,s,2,3);c=move(c,s,3,3,()=>{throw Error('should not roll')});assert.equal(c.characters[0].currentHP,hp-4);
});
test('P8.3 successful save travels full route; successful check heals and spends bonus action',()=>{
 let {c,s}=start();c=move(c,s,5,3,dice(20));assert.deepEqual(c.vtt.tokens[0].cell,{x:5,y:3});assert.equal(c.vtt.rules.events.at(-1).success,true);
 c=use(c,s,'training-focus',hero,dice(20,4));assert.equal(c.play.combat.bonus,true);assert.equal(c.play.combat.action,false);assert.equal(c.vtt.rules.events.at(-1).kind,'heal');assert.throws(()=>use(c,s,'training-focus'),/不可用/);
});
test('P8.3 manual AI enemy rule, no secret program, poisoned disadvantage, forged results rejected',()=>{
 let {c,s}=start();c=move(c,s,3,3,dice(20));c=end(c,s);const enemy=c.vtt.turn;c=call(c,s,{type:'move',actor:enemy,to:{x:4,y:3}},()=>1,'dm');
 assert.match(dmBoardPrompt(c),/mist-pulse/);assert.doesNotMatch(dmBoardPrompt(c),/mist-sigil/);let a={type:'useRule',actor:enemy,ruleId:'mist-pulse',target:hero};const old=structuredClone(c);assert.throws(()=>call(c,s,{...a,damage:999},()=>1,'dm'));assert.throws(()=>call(c,s,a,()=>1,'player'));assert.deepEqual(c,old);
 c=call(c,s,a,dice(1,3),'dm');assert.equal(hasCondition(c,hero,'poisoned'),true);assert.equal(c.play.combat.action,true);assert.throws(()=>call(c,s,a,()=>1,'dm'));c=end(c,s,enemy,'dm');assert.equal(attackMode(c,hero,enemy),'disadvantage');c=call(c,s,{type:'attack',actor:hero,target:enemy},dice(20,1));assert.equal(c.vtt.tokens[1].hp,9);c=end(c,s);assert.equal(hasCondition(c,hero,'poisoned'),false);
});
test('P8.3 item consumption atomic on insufficient resources; declarative input rejects arbitrary code',()=>{
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{...base,cost:[{type:'action',kind:'action'},{type:'item',name:'原创徽章',quantity:1}]}]};let {c,s}=start(spec,(c,s)=>applyPlay(c,{type:'item',actor:hero,name:'原创徽章',delta:1},s));c=use(c,s,'extra-rule',hero,dice(2));assert.equal(c.play.heroes[hero].items.length,0);assert.equal(c.play.combat.action,true);c=end(c,s);c=end(c,s,c.vtt.turn,'dm');const old=structuredClone(c);assert.throws(()=>use(c,s,'extra-rule'),/物品数量/);assert.deepEqual(c,old);
 for(const r of [{...base,eval:'alert(1)'},{...base,cost:[]},{...base,onSuccess:[{...effect,dice:{count:100000,sides:4,bonus:0}}]},{...base,test:{type:'save',ability:'wisdom',skill:'perception',dc:10}}])assert.throws(()=>validateProgram({schema:1,rules:[r]},spec.grid));
});
test('P8.3 turn-start and turn-end automatic triggers and conditional branch',()=>{
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{...base,trigger:{type:'turnStart'},cost:undefined,onSuccess:[{type:'condition',condition:'poisoned',targetTurnEnds:2}]},{...base,id:'end-rule',trigger:{type:'turnEnd'},cost:undefined,condition:{targetStatus:'poisoned'},onSuccess:[{type:'condition',condition:'restrained',targetTurnEnds:1}]}].map(({cost,...r})=>r)};
 let {c,s}=start(spec);assert.equal(hasCondition(c,hero,'poisoned'),true);c=end(c,s);assert.equal(hasCondition(c,hero,'restrained'),true);assert.equal(c.vtt.rules.statuses.find(r=>r.condition==='poisoned').remaining,1);
});
test('P8.3 explicit enemy save profile and adjacency; missing profile fails transactionally',()=>{
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{...base,target:'adjacentEnemy',test:{type:'save',ability:'dexterity',dc:10},onSuccess:[],onFailure:[effect]}]};
 let {c,s}=start(spec);c=move(c,s,6,3);const enemy=c.vtt.tokens[1].id;const old=structuredClone(c);assert.throws(()=>use(c,s,'extra-rule',enemy),/检定档案/);assert.deepEqual(c,old);
 const vals=Object.fromEntries(['strength','dexterity','constitution','intelligence','wisdom','charisma'].map(a=>[a,0]));spec.enemies[0].ruleProfile={checks:vals,saves:vals};({c,s}=start(spec));c=move(c,s,6,3);c=use(c,s,'extra-rule',c.vtt.tokens[1].id,dice(1,4));assert.equal(c.vtt.tokens[1].hp,5);
});
test('P8.3 standard spell slot use real WASM Wizard and atomic exhaustion',()=>{
 const init=wasmRun({op:'build',abilities:[15,14,16,13,13,17],levels:['Wizard']});const race=init.snapshot.slots.find(x=>x.name==='Race');const wiz=wasmRun({op:'select',state:init.state,key:race.key,choice:{element:race.options.find(x=>x.name==='Human').id}});
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{...base,cost:[{type:'action',kind:'action'},{type:'slot',pool:'standard',level:1}],onSuccess:[{type:'heal',dice:{count:1,sides:4,bonus:0}}]}]};let {c,s}=start(spec,()=>{},wiz,'Wizard');for(let i=0;i<2;i++){c=use(c,s,'extra-rule',hero,dice(1));c=end(c,s);c=end(c,s,c.vtt.turn,'dm')}assert.equal(c.play.heroes[hero].slots[0],2);const old=structuredClone(c);assert.throws(()=>use(c,s,'extra-rule'),/法术位不可用/);assert.deepEqual(c,old);
});
test('P8.3 stored module DSL propagates through cartography; malformed map rejected',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('../examples/p8-workshop.module.json',import.meta.url)));const map=m.cartography.maps[0];map.rules={schema:1,rules:[structuredClone(base)]};const spec=moduleEncounter(m,map.id,map.sceneId,hero);assert.deepEqual(spec.rules,map.rules);map.rules.rules[0].trigger={type:'enterCell',cell:{x:999,y:999}};assert.throws(()=>moduleEncounter(m,map.id,map.sceneId,hero));
});
test('P8.3 skill check with real WASM proficiency and Poisoned disadvantage; natural 20 does not guarantee success',()=>{
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{id:'poison-start',name:'原创雾气',side:'hero',target:'actor',trigger:{type:'turnStart'},repeat:'once',onSuccess:[{type:'condition',condition:'poisoned',targetTurnEnds:2}],onFailure:[]},{...base,test:{type:'check',ability:'wisdom',skill:'perception',dc:40},onSuccess:[effect],onFailure:[]}]};
 let {c,s}=start(spec);c=use(c,s,'extra-rule',hero,dice(20,20));const e=c.vtt.rules.events.at(-1);assert.deepEqual(e.dice,[20,20]);assert.equal(e.success,false);assert.equal(e.total,20+built.snapshot.skills.find(k=>k.name==='perception').total);
});
test('P8.3 restraint DEX save disadvantage and advantage cancellation',()=>{
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{id:'bind-start',name:'原创绳网',side:'any',target:'actor',trigger:{type:'turnStart'},repeat:'perActor',onSuccess:[{type:'condition',condition:'restrained',targetTurnEnds:2}],onFailure:[]},{...base,test:{type:'save',ability:'dexterity',dc:13},onSuccess:[],onFailure:[effect]}]};
 let {c,s}=start(spec);c=use(c,s,'extra-rule',hero,dice(20,1,2));assert.deepEqual(c.vtt.rules.events.find(e=>e.kind==='test').dice,[20,1]);assert.equal(c.vtt.rules.events.find(e=>e.kind==='test').success,false);c=end(c,s);assert.equal(attackMode(c,hero,c.vtt.turn),'normal');assert.equal(attackMode(c,c.vtt.turn,hero),'normal');
});
test('P8.3 pact slot real WASM Warlock, standard pool not interchangeable',()=>{
 const init=wasmRun({op:'build',abilities:[15,14,16,13,13,17],levels:['Warlock']});const race=init.snapshot.slots.find(x=>x.name==='Race');const lock=wasmRun({op:'select',state:init.state,key:race.key,choice:{element:race.options.find(x=>x.name==='Human').id}});
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{...base,cost:[{type:'action',kind:'action'},{type:'slot',pool:'pact',level:1}],onSuccess:[{type:'heal',dice:{count:1,sides:4,bonus:0}}]}]};let {c,s}=start(spec,()=>{},lock,'Warlock');c=use(c,s,'extra-rule',hero,dice(1));assert.equal(c.play.heroes[hero].pact,1);assert.equal(c.play.heroes[hero].slots[0],0);c=end(c,s);c=end(c,s,c.vtt.turn,'dm');assert.throws(()=>use(c,s,'extra-rule'),/契约位不可用/);
});
test('P8.3 damage delegates temporary HP, fatal damage ends encounter in same transaction',()=>{
 const spec=ruleDemoSpec(hero);spec.rules={schema:1,rules:[{...base,trigger:{type:'enterCell',cell:{x:2,y:3}},onSuccess:[{...effect,dice:{count:10,sides:4,bonus:20}}]}].map(({cost,...r})=>r)};
 let {c,s}=start(spec,(c)=>{c.characters[0].tempHP=3;return c});c=move(c,s,3,3,()=>4);assert.equal(c.vtt.status,'defeat');assert.equal(c.characters[0].tempHP,0);assert.equal(c.characters[0].currentHP,0);assert.equal(c.play.combat,undefined);validateCampaign(c);
});
function mockSdk(){let items=[{id:'unrelated',name:'user map',position:{x:3,y:3},metadata:{}}],meta={},role='GM',listeners=new Set();const fire=()=>{for(const cb of listeners)cb(structuredClone(items))};return {items:()=>items,change:(id,p)=>{items.find(i=>i.id===id).position=p;fire()},sceneMeta:m=>{meta=m},role:r=>{role=r},sdk:{player:{getRole:async()=>role},scene:{isReady:async()=>true,getMetadata:async()=>meta,setMetadata:async u=>{meta={...meta,...u}},grid:{getType:async()=>'SQUARE',getDpi:async()=>100},items:{getItems:async()=>structuredClone(items),addItems:async arr=>{items.push(...structuredClone(arr));fire()},updateItems:async(arr,cb)=>{cb(items.filter(x=>arr.some(i=>i.id===x.id)));fire()},deleteItems:async(ids)=>{items=items.filter(i=>!ids.includes(i.id));fire()},onChange:cb=>{listeners.add(cb);return()=>listeners.delete(cb)}}}}}}
function shape(){let item={id:crypto.randomUUID(),type:'SHAPE'};const api={build:()=>item};for(const k of ['shapeType','width','height','fillColor','strokeColor','strokeWidth','name','layer','position','metadata','locked','visible'])api[k]=v=>{item[k]=v;return api};return api}
test('P8.3 Owlbear SDK contract: drag beyond trap reconciles to interrupted canonical cell',async()=>{
 let {c,s}=start(),m=mockSdk();const a=makeOwlbearAdapter(m.sdk,shape,{getSnapshot:()=>boardSnapshot(c),onMove:async req=>{c=applyVtt(c,req,'player',s,dice(1,2));c.revision++}});
 try{await a.bind(boardSnapshot(c));const tag='studio.farlanders.vtt',token=()=>m.items().find(i=>i.metadata?.[tag]?.tokenId===hero);m.change(token().id,{x:550,y:350});await a.scan();assert.deepEqual(c.vtt.tokens[0].cell,{x:3,y:3});assert.deepEqual(token().position,{x:350,y:350});assert.equal(boardSnapshot(c).tokens[0].speed,0);assert.equal(m.items()[0].name,'user map');}finally{a.dispose()}
});
