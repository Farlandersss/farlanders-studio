import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {validateRulePack,findRules,exactMonster,reviewedEnemy} from '../web/rule-library.js';
import {validateModule} from '../web/modules.js';
import {moduleEncounter} from '../web/cartography.js';
const pack=JSON.parse(fs.readFileSync(new URL('../examples/p82-original-rules.json',import.meta.url)));
const orig=JSON.parse(fs.readFileSync(new URL('../examples/p8-workshop.module.json',import.meta.url)));
test('original fixture has six types and both editions; exact bilingual name resolves within edition',()=>{validateRulePack(pack);assert.equal(new Set(pack.entries.map(x=>x.kind)).size,6);const a=exactMonster([pack],'铜齿守卫','2024'),b=exactMonster([pack],'Copper Cog Guard','2024');assert.equal(a.entry.id,b.entry.id);assert.equal(a.entry.stats.hp,9);assert.equal(exactMonster([pack],'Copper Cog Guard','2014').entry.stats.hp,17);assert.equal(exactMonster([pack],'Copper Cog Guard','unknown'),null)});
test('ambiguous names are not auto-selected and unknown never falls back',()=>{const clone=structuredClone(pack);clone.id='pack-'+'a'.repeat(32);assert.equal(exactMonster([pack,clone],'铜齿守卫','2024'),null);assert.equal(findRules([pack,clone],'铜齿守卫','2024','monster',true).length,2)});
test('explicit review, compatible stats, and edition required',()=>{const a=exactMonster([pack],'Copper Cog Guard','2024'),b=exactMonster([pack],'Copper Cog Guard','2014');assert.throws(()=>reviewedEnemy(a,'enemy',0,false),/人工审核/);assert.throws(()=>reviewedEnemy(b,'enemy',0,true),/2024/);assert.throws(()=>reviewedEnemy(a,'enemy',9,true));const e=reviewedEnemy(a,'enemy',0,true);assert.equal(e.hp,9);assert.equal(e.libraryRef.sourceHash,a.entry.source.sha256);assert.equal(e.initiative,0)});
test('reference snapshot preserves map ID and is portable without library, text not forwarded',()=>{const m=structuredClone(orig);const old=m.cartography.enemies[0].id;const a=reviewedEnemy(exactMonster([pack],'铜齿守卫','2024'),old,0,true);m.cartography.enemies[0]=a;validateModule(m);const m2=JSON.parse(JSON.stringify(m));const s=moduleEncounter(m2,m2.cartography.maps[0].id,m2.start,'hero-1');assert.equal(s.enemies[0].name,'铜齿守卫');assert.equal(s.enemies[0].hp,9);assert.ok(!JSON.stringify(s).includes('sourceHash'));m2.cartography.enemies[0].libraryRef.edition='2014';assert.throws(()=>validateModule(m2),/版本/)});
test('reject malformed, repeated entry, file traversal, bad pack hash',()=>{for(const edit of [p=>p.id='x',p=>p.entries.push(p.entries[0]),p=>p.entries[0].source.path='../evil.htm',p=>p.entries[0].source.sha256='fake',p=>p.entries[0].edition='2025']){const p=structuredClone(pack);edit(p);assert.throws(()=>validateRulePack(p))}});
test('reference fields are plain metadata, spell/class/feat not executable',()=>{const s=findRules([pack],'Clock Spark','2024','spell',true)[0];assert.equal(s.entry.fields.castingTime,'1 动作');assert.equal(s.entry.stats,null);assert.throws(()=>reviewedEnemy(s,'enemy',0,true));});
test('source family is isolated; legacy packs remain valid, tagged non-core entries cannot be promoted',()=>{
 for(const family of ['playtest','third-party','unknown']){
  const p=structuredClone(pack);const m=exactMonster([p],'铜齿守卫','2024');m.entry.sourceFamily=family;validateRulePack(p);assert.throws(()=>reviewedEnemy(m,'enemy',0,true),/非核心/)
 }
 const p=structuredClone(pack);const m=exactMonster([p],'铜齿守卫','2024');m.entry.sourceFamily='core';validateRulePack(p);assert.equal(reviewedEnemy(m,'enemy',0,true).hp,9);m.entry.sourceFamily='fake';assert.throws(()=>validateRulePack(p));
});
test('new source metadata, distinct entity types, index never promoted, legacy package still works',()=>{
 const p=structuredClone(pack);const m=exactMonster([p],'铜齿守卫','2024');
 m.entry.sourceBook='原创书';m.entry.sourceGroup='core';m.entry.sourceRole='index';validateRulePack(p);
 assert.equal(exactMonster([p],'铜齿守卫','2024'),null);
 assert.equal(findRules([p],'铜齿守卫','2024','monster',true,10,{book:'原创书',role:'index'}).length,1);
 assert.throws(()=>reviewedEnemy(m,'enemy',0,true),/速查/);
 const e=structuredClone(m.entry);e.id='r-'+'d'.repeat(32);e.kind='background';e.stats=null;e.sourceRole='definition';p.entries.push(e);validateRulePack(p);
 assert.equal(findRules([p],'铜齿守卫','2024','background',true,10,{book:'原创书'}).length,1);
 e.sourceRole='invalid';assert.throws(()=>validateRulePack(p));
});
test('DMG candidates are inert, validated and never approved as enemy templates',()=>{
 const p=structuredClone(pack);const e=structuredClone(exactMonster([p],'铜齿守卫','2024').entry);e.id='r-'+'f'.repeat(32);e.kind='trap';e.stats=null;
 e.effectCandidates={mode:'reference-only',checks:[{dc:13,ability:'dex',kind:'save'}],damage:[{count:2,sides:6,modifier:0,damageType:'fire'}]};p.entries.push(e);
 validateRulePack(p);assert.throws(()=>reviewedEnemy({pack:p,entry:e},'enemy',0,true));e.effectCandidates.mode='execute';assert.throws(()=>validateRulePack(p),/效果候选/);
 e.effectCandidates.mode='reference-only';e.effectCandidates.checks[0].dc=99;assert.throws(()=>validateRulePack(p),/效果候选/);
});
test('rule table keeps spans but has no execution mode',()=>{
 const p=structuredClone(pack);const e=structuredClone(exactMonster([p],'铜齿守卫','2024').entry);e.id='r-'+'e'.repeat(32);e.kind='rule-table';e.stats=null;e.tableCandidate={mode:'reference-only',truncated:false,rows:[[{text:'原创',colSpan:2,rowSpan:1}]]};p.entries.push(e);validateRulePack(p);e.tableCandidate.rows[0][0].colSpan=0;assert.throws(()=>validateRulePack(p),/表格候选/);
});
