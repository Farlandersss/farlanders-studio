import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {inspectCandidate,previewRule,approveRule,attachReceipt,validateReceipts,validateReceipt,auditLibrary} from '../web/rule-compiler.js';
import {validateModule} from '../web/modules.js';import {moduleEncounter} from '../web/cartography.js';
import {validateRulePack} from '../web/rule-library.js';
const pack=JSON.parse(fs.readFileSync(new URL('../examples/p84-original-candidates.json',import.meta.url)));
const match=()=>{const p=structuredClone(pack);return {pack:p,entry:p.entries[0]}};
const design=()=>({id:'crystal-dust',name:'晶尘训练格',trigger:{type:'enterCell',cell:{x:3,y:3}},side:'hero',target:'actor',repeat:'once',check:0,success:{},failure:{damage:0,status:{condition:'restrained',targetTurnEnds:1}}});
const map={width:10,height:8,blocked:[]};
test('P8.4 no auto activation, candidate maps exact values and explicit branches',()=>{
 const m=match(),before=structuredClone(m);const a=inspectCandidate(m.entry);assert.equal(a.reason,null);assert.equal(a.checks[0].value.ability,'dexterity');
 const d=design(),r=previewRule(m,d,map);assert.deepEqual(r.test,{type:'save',ability:'dexterity',dc:13});assert.deepEqual(r.onSuccess,[]);assert.deepEqual(r.onFailure[0],{type:'damage',damageType:'force',dice:{count:1,sides:4,bonus:0}});assert.deepEqual(m,before);assert.throws(()=>approveRule(m,d,false),/人工核对/);
});
test('P8.4 no unsupported sources, editions, indexes, legacy metadata, or unrelated objects',()=>{
 for(const change of [e=>e.edition='2014',e=>e.edition='unknown',e=>e.sourceFamily='third-party',e=>delete e.sourceFamily,e=>e.sourceRole='index',e=>e.sourceRole='reference',e=>delete e.sourceRole]){const m=match();change(m.entry);assert.ok(inspectCandidate(m.entry).reason);assert.throws(()=>approveRule(m,design(),true))}
 const m=match();assert.throws(()=>approveRule({...m,entry:structuredClone(m.entry)},design(),true),/不属于/);assert.throws(()=>previewRule(m,{...design(),execute:'eval'}));
});
test('P8.4 unsupported dice, skill and choice indexes fail closed, never approximate',()=>{
 const m=match();m.entry.effectCandidates.damage[0].sides=100;assert.match(inspectCandidate(m.entry).damage[0].error,/超出/);assert.throws(()=>previewRule(m,design()));
 m.entry.effectCandidates.damage[0].sides=4;m.entry.effectCandidates.checks[0]={dc:12,ability:'wis',kind:'check',skill:'察觉'};assert.equal(previewRule(m,design()).test.skill,'perception');
 m.entry.effectCandidates.checks[0].skill='奥秘';assert.throws(()=>previewRule(m,design()));m.entry.effectCandidates.checks[0].skill='mystery skill';assert.throws(()=>previewRule(m,design()));
 const d=design();d.failure.damage=99;assert.throws(()=>previewRule(match(),d),/编号/);
});
test('P8.4 no implied branch or source-free recipe, wrong trigger/target and costs rejected',()=>{
 for(const edit of [d=>delete d.check,d=>{delete d.check;delete d.failure.damage},d=>d.target='adjacentEnemy',d=>d.cost=[{type:'action',kind:'action'}],d=>d.trigger.cell={x:40,y:0}]){const d=design();edit(d);assert.throws(()=>previewRule(match(),d,map))}
 const d=design();d.trigger={type:'use'};d.cost=[{type:'action',kind:'bonus'},{type:'slot',pool:'standard',level:1}];assert.equal(previewRule(match(),d,map).cost.length,2);
});
test('P8.4 review package portable, metadata and rule detachment checked; append atomic',()=>{
 const m=match(),r=approveRule(m,design(),true,map);assert.equal(r.source.sourceHash,m.entry.source.sha256);assert.ok(!JSON.stringify(r).includes(m.entry.text));validateReceipt(JSON.parse(JSON.stringify(r)),map);
 const attached=attachReceipt(map,undefined,undefined,r);const old=structuredClone(attached);assert.throws(()=>attachReceipt(map,attached.rules,attached.ruleReviews,r),/规则定义/);assert.deepEqual(attached,old);
 assert.throws(()=>attachReceipt({...map,blocked:[{x:3,y:3}]},undefined,undefined,r),/触发器/);
 const changed=structuredClone(attached.rules);changed.rules[0].test.dc=14;assert.throws(()=>validateReceipts(attached.ruleReviews,changed,map),/失效/);
 const reordered=JSON.parse(JSON.stringify(attached.rules));reordered.rules[0]=Object.fromEntries(Object.entries(reordered.rules[0]).reverse());validateReceipts(attached.ruleReviews,reordered,map);
});
test('P8.4 approved module roundtrip and provenance not sent to engine/AI',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('../examples/p8-workshop.module.json',import.meta.url)));const grid=m.cartography.maps[0];const d=design();d.trigger.cell={x:2,y:3};Object.assign(grid,attachReceipt(grid,undefined,undefined,approveRule(match(),d,true)));
 validateModule(m);const restored=JSON.parse(JSON.stringify(m));validateModule(restored);const enc=moduleEncounter(restored,grid.id,grid.sceneId,'hero-1');assert.equal(enc.rules.rules[0].id,d.id);assert.ok(!JSON.stringify(enc).includes('sourceHash'));restored.cartography.maps[0].rules.rules[0].name='changed';assert.throws(()=>validateModule(restored),/失效/);
});
test('P8.4 aggregate readiness is not an execution claim',()=>{
 validateRulePack(pack);const old=structuredClone(pack);old.id='pack-'+'f'.repeat(32);old.entries[0].edition='2014';const a=auditLibrary([pack,old]);assert.equal(a.entries,2);assert.equal(a.candidateEntries,2);assert.equal(a.eligible,1);assert.equal(a.blocked,1);assert.equal(a.withSupportedDamage,1);assert.equal(a.withSupportedCheck,1);
});
