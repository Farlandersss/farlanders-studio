// Usage: node scripts/audit-compiler.mjs /private/shards-dir
// Only aggregate counts. Never emits source text, paths, names or rule IDs.
import fs from 'node:fs';import path from 'node:path';import {auditLibrary} from '../web/rule-compiler.js';
const dir=process.argv[2];if(!dir)throw Error('Provide local private shard directory');
const m=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
if(m.format!=='farlanders-private-rule-shards'||!Array.isArray(m.parts)||m.parts.length>100)throw Error('Invalid manifest');
const packs=m.parts.map(p=>{if(!/^rules-part-\d{3}\.json$/.test(p.file))throw Error('Invalid shard path');return JSON.parse(fs.readFileSync(path.join(dir,p.file),'utf8'))});
console.log(JSON.stringify(auditLibrary(packs),null,2));
