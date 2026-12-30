// Optional: never commit input packs, their contents, or original books.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {validateRulePack,exactMonster,findRules,reviewedEnemy} from '../web/rule-library.js';
for(const f of process.argv.slice(2)){
 const p=JSON.parse(fs.readFileSync(f));validateRulePack(p);
 const types=Object.fromEntries([...new Set(p.entries.map(e=>e.kind))].map(k=>[k,p.entries.filter(e=>e.kind===k).length]));
 console.log('PASS private pack',p.entries.length,'kinds',JSON.stringify(types));
 if(p.entries.some(e=>e.edition==='2014')){
  const a=exactMonster([p],'Hobgoblin','2014'),b=exactMonster([p],'大地精','2014');assert.ok(a&&b&&a.entry.id===b.entry.id);assert.equal(exactMonster([p],'Hobgoblin','2024'),null);assert.throws(()=>reviewedEnemy(a,'enemy',0,true),/2024/);console.log('PASS actual CHM bilingual one-entry match; 2014 blocked from 2024 engine')
 }
 if(p.entries.some(e=>e.edition==='2024')){
  const s=findRules([p],'Acid Splash','2024','spell',true);assert.equal(s.length,1);assert.equal(p.entries.filter(e=>e.aliases.length).length,p.entries.length);for(const k of ['castingTime','range','components','duration'])assert.equal(p.entries.filter(e=>e.fields[k]).length,p.entries.length);console.log('PASS actual 2024 H4 spell layout and four fields',p.entries.length)
 }
}
