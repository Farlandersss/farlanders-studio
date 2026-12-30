import {validateRulePack} from './rule-library.js';
const DB='fs-p82-private-rule-library';
function req(r){return new Promise((yes,no)=>{r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error)})}
function done(t){return new Promise((yes,no)=>{t.oncomplete=yes;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error)})}
async function open(){const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('packs',{keyPath:'id'});return req(r)}
export async function listRulePacks(){const db=await open();try{const rows=await req(db.transaction('packs','readonly').objectStore('packs').getAll());for(const p of rows)validateRulePack(p);return rows}finally{db.close()}}
export async function saveRulePack(p){validateRulePack(p);const bytes=new Blob([JSON.stringify(p)]).size;if(bytes>20*1024**2)throw Error('单个规则包超过 20 MiB');const db=await open();try{const t=db.transaction('packs','readwrite'),s=t.objectStore('packs'),end=done(t);try{const ids=await req(s.getAllKeys());if(!ids.includes(p.id)&&ids.length>=6)throw Error('本地最多保存六个规则包；请先移除旧包');await req(s.put(p));await end}catch(e){try{t.abort()}catch{}await end.catch(()=>{});throw e}}finally{db.close()}}
export async function removeRulePack(id){const db=await open();try{const t=db.transaction('packs','readwrite'),end=done(t);await req(t.objectStore('packs').delete(id));await end}finally{db.close()}}
