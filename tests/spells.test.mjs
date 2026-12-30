import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';
import init from '../web/farlanders_wasm.js';
import {createCampaign,appendHero,importCampaign,validateCampaign} from '../web/model.js';
import {beginEncounter,spellDemoSpec,applyVtt,envelope} from '../web/vtt.js';
import {SPELLS,castOptions,spellCells,clearLine,editPrepared} from '../web/spells.js';
import {damageAdjusted,validateRuleProfile} from '../web/effects.js';
const e=await init({module_or_path:fs.readFileSync(new URL('../web/farlanders_wasm_bg.wasm',import.meta.url))});
function run(command){const b=Buffer.from(JSON.stringify(command)),ptr=e.allocate(b.length);new Uint8Array(e.memory.buffer,ptr,b.length).set(b);const len=e.run();const raw=JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.output_ptr(),len)));assert.ok(raw.ok,JSON.stringify(raw));return raw.result}
const abilities=[10,14,14,16,12,10],hero='hero';
function choose(r,name){const slot=r.snapshot.slots.find(x=>!x.chosen&&x.options?.some(o=>o.name===name));assert.ok(slot,name);return run({op:'select',state:r.state,key:slot.key,choice:{element:slot.options.find(o=>o.name===name).id}})}
function wizard(level=1,prepare=true){let r=run({op:'build',abilities,levels:Array(level).fill('Wizard')});r=choose(r,'Human');for(const name of ['Fire Bolt','Burning Hands',...(level>=5?['Fireball','Lightning Bolt']:[])])r=choose(r,name);
 if(prepare)for(const name of ['Burning Hands',...(level>=5?['Fireball','Lightning Bolt']:[])]){const p=SPELLS.find(x=>x.name.endsWith(name));r=run({op:'derive',state:editPrepared(r.state,r.snapshot,'Wizard',p.id,true)});assert.equal(r.snapshot.spellcasting[0].spells.find(x=>x.id===p.id).prepared,true)}
 return r}
const w1=wizard(),w5=wizard(5);
const dice=(...d)=>()=>{assert.ok(d.length,'unexpected roll');return d.shift()};
function start(w=w1,change=()=>{}){const level=w.snapshot.level,h={id:hero,name:'法师',engine:'wasm',engineState:w.state,build:{abilities,levels:Array(level).fill('Wizard')},currentHP:w.snapshot.hit_points,tempHP:0,coinsCP:0},c=appendHero(createCampaign('P841'),h),s={[hero]:w.snapshot},spec=spellDemoSpec(hero);change(spec);return {c:beginEncounter(c,spec,s,dice(20,1,1,1)),s}}
const cast=(c,s,spell,aim,r,level=0,pool=level?'standard':'none',role='player')=>applyVtt(c,envelope(c,{type:'castSpell',actor:hero,spellId:SPELLS[spell].id,castingClass:'Wizard',pool,slotLevel:level,aim}),role,s,r);
test('P8.4.1 actual WASM learned cantrip, prepared spell and DC/attack profiles; unprepared rejected',()=>{
 const w=wizard(1,false),{c,s}=start(w);assert.ok(castOptions(c,hero,s[hero]).some(x=>x.spell.level===0));assert.ok(!castOptions(c,hero,s[hero]).some(x=>x.spell.level===1));assert.throws(()=>cast(c,s,1,{x:3,y:3},()=>1,1),/未学会或未准备/);
 const after=run({op:'derive',state:editPrepared(w.state,w.snapshot,'Wizard',SPELLS[1].id,true)});assert.equal(after.snapshot.spellcasting[0].dc,13);assert.equal(after.snapshot.spellcasting[0].attack,5);assert.equal(after.snapshot.spellcasting[0].spells.find(x=>x.id===SPELLS[1].id).prepared,true);assert.throws(()=>editPrepared(w.state,w.snapshot,'Wizard',SPELLS[0].id,true));
});
test('P8.4.1 spell attack uses WASM attack bonus, cantrip growth and critical dice',()=>{
 let {c,s}=start(w1);c=cast(c,s,0,{x:3,y:3},dice(20,3,4));assert.equal(c.vtt.tokens[1].hp,17);assert.equal(c.play.combat.action,true);assert.equal(c.play.heroes[hero].slots[0],0);assert.match(c.vtt.log.join(' '),/重击/);
 ({c,s}=start(w5));c=cast(c,s,0,{x:3,y:3},dice(15,2,5));assert.equal(c.vtt.tokens[1].hp,17);assert.match(c.vtt.log.join(' '),/共同伤害骰 2\+5/);
 ({c,s}=start(w1));c=cast(c,s,0,{x:3,y:3},dice(1));assert.equal(c.vtt.tokens[1].hp,24);assert.equal(c.play.combat.action,true);
});
test('P8.4.1 cone shared roll, save half rounding, resistance, one slot per cast and persisted',()=>{
 let {c,s}=start();const old=structuredClone(c);
 // 1 fails, 20 saves. Shared 3d6 = 7. Resistant target: floor(floor(7/2)/2)=1.
 c=cast(c,s,1,{x:3,y:3},dice(1,20,1,2,4),1);assert.equal(c.vtt.tokens[1].hp,17);assert.equal(c.vtt.tokens[2].hp,23);assert.equal(c.vtt.tokens[3].hp,24);assert.equal(c.play.heroes[hero].slots[0],1);assert.equal(c.play.combat.action,true);assert.match(c.vtt.log.join(' '),/DC 13/);assert.deepEqual(old.vtt.tokens.map(t=>t.hp),[w1.snapshot.hit_points,24,24,24]);
 const restored=importCampaign(JSON.parse(JSON.stringify(c)));assert.deepEqual(restored.vtt,c.vtt);validateCampaign(restored);
});
test('P8.4.1 upcast, 3rd-level sphere includes caster, line width and outside targets',()=>{
 let {c,s}=start(w5);c=cast(c,s,1,{x:3,y:3},dice(1,1,1,1,1,1),2);assert.equal(c.vtt.tokens[1].hp,20);assert.equal(c.vtt.tokens[2].hp,22);assert.equal(c.play.heroes[hero].slots[1],1);
 ({c,s}=start(w5));const hp=c.characters[0].currentHP;c=cast(c,s,2,{x:3,y:3},()=>1,3);assert.equal(c.characters[0].currentHP,hp-8);assert.equal(c.vtt.tokens[1].hp,16);assert.equal(c.vtt.tokens[2].hp,20);assert.equal(c.vtt.tokens[3].hp,24);assert.equal(c.play.heroes[hero].slots[2],1);
 ({c,s}=start(w5));c=cast(c,s,3,{x:3,y:3},()=>1,3);assert.equal(c.vtt.tokens[1].hp,16);assert.equal(c.vtt.tokens[2].hp,24);assert.equal(c.vtt.tokens[3].hp,24);
});
test('P8.4.1 defenses immunity overrides, resistance before vulnerability; bounded profile',()=>{
 const {c,s}=start(w1,spec=>{spec.enemies[0].ruleProfile.defenses={resistances:['fire'],vulnerabilities:['fire'],immunities:[]};spec.enemies[1].ruleProfile.defenses.immunities=['fire']});
 assert.equal(damageAdjusted(c,c.vtt.tokens[1].id,'fire',7,s),6);assert.equal(damageAdjusted(c,c.vtt.tokens[2].id,'fire',7,s),0);
 const p=structuredClone(c.vtt.tokens[1].ruleProfile);p.defenses.resistances.push('fire');assert.throws(()=>validateRuleProfile(p));
});
test('P8.4.1 line of effect blocks corner and wall, deterministic cone and circle geometry',()=>{
 const g={id:'g',title:'g',width:10,height:10,feetPerCell:5,blocked:[{x:2,y:2}]};assert.equal(clearLine(g,{x:1,y:1},{x:3,y:3}),false);assert.throws(()=>spellCells(g,{x:1,y:1},{x:3,y:3},SPELLS[0].shape),/墙/);
 assert.equal(clearLine(g,{x:1,y:3},{x:3,y:3}),true);const pts=spellCells({...g,blocked:[]},{x:1,y:3},{x:3,y:3},SPELLS[1].shape);assert.ok(pts.some(x=>x.x===3&&x.y===4));assert.ok(!pts.some(x=>x.x===3&&x.y===5));assert.throws(()=>spellCells(g,{x:1,y:1},{x:1,y:1},SPELLS[3].shape),/方向/);
});
test('P8.4.1 invalid slot, duplicate action, wrong actor, injected damage, missing saves roll back',()=>{
 let {c,s}=start();const old=structuredClone(c);for(const fn of [()=>cast(c,s,1,{x:3,y:3},()=>1,0),()=>cast(c,s,1,{x:3,y:3},()=>1,3),()=>cast(c,s,1,{x:3,y:3},()=>1,1,'pact'),()=>cast(c,s,1,{x:3,y:3},()=>1,1,'standard','dm'),()=>applyVtt(c,envelope(c,{type:'castSpell',actor:hero,spellId:SPELLS[0].id,castingClass:'Wizard',pool:'none',slotLevel:0,aim:{x:3,y:3},damage:999}), 'player',s),()=>cast(c,s,0,{x:0,y:0},()=>1)])assert.throws(fn);assert.deepEqual(c,old);c=cast(c,s,0,{x:3,y:3},dice(1));assert.throws(()=>cast(c,s,0,{x:3,y:3},()=>1),/动作/);
 ({c,s}=start(w1,spec=>delete spec.enemies[0].ruleProfile));const check=structuredClone(c);assert.throws(()=>cast(c,s,1,{x:3,y:3},()=>1,1),/豁免档案/);assert.deepEqual(check,c);
});
test('P8.4.1 real multiclass WASM pact slot spends independently of wizard standard slot',()=>{
 const stats=[10,14,14,16,10,14],levels=['Wizard','Warlock'];let w=run({op:'build',abilities:stats,levels});w=choose(w,'Human');w=choose(w,'Burning Hands');
 w=run({op:'derive',state:editPrepared(w.state,w.snapshot,'Wizard',SPELLS[1].id,true)});
 const h={id:hero,name:'兼职法师',engine:'wasm',engineState:w.state,build:{abilities:stats,levels},currentHP:w.snapshot.hit_points,tempHP:0,coinsCP:0};
 const s={[hero]:w.snapshot};let c=beginEncounter(appendHero(createCampaign('P841 pact'),h),spellDemoSpec(hero),s,dice(20,1,1,1));
 const options=castOptions(c,hero,s[hero]).filter(x=>x.spell.id===SPELLS[1].id&&x.castingClass==='Wizard');assert.ok(options.some(x=>x.pool==='standard'));assert.ok(options.some(x=>x.pool==='pact'));
 c=cast(c,s,1,{x:3,y:3},()=>1,1,'pact');assert.equal(c.play.heroes[hero].pact,1);assert.equal(c.play.heroes[hero].slots[0],0);
});
test('P8.4.1 actual WASM Dragonborn active ancestry resistance is used for spell damage',()=>{
 let w=run({op:'build',abilities,levels:Array(5).fill('Wizard')});w=choose(w,'Dragonborn');const slot=w.snapshot.slots.find(x=>!x.chosen&&x.options?.some(o=>o.id==='ID_2024_OPTION_DRACONIC_ANCESTRY_RED'));assert.ok(slot);
 w=run({op:'select',state:w.state,key:slot.key,choice:{element:'ID_2024_OPTION_DRACONIC_ANCESTRY_RED'}});w=choose(w,'Fireball');w=run({op:'derive',state:editPrepared(w.state,w.snapshot,'Wizard',SPELLS[2].id,true)});
 assert.ok(w.snapshot.defenses.resistances.some(x=>x.name==='fire'&&x.active));let {c,s}=start(w);const hp=c.characters[0].currentHP;assert.equal(damageAdjusted(c,hero,'fire',7,s),3);assert.equal(damageAdjusted(c,hero,'cold',7,s),7);
 c=cast(c,s,2,{x:3,y:3},()=>1,3);assert.equal(c.characters[0].currentHP,hp-4);
});
