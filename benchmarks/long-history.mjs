import {performance} from 'node:perf_hooks';import {writeFileSync} from 'node:fs';
import {createCampaign,validateCampaign} from '../web/model.js';import {bytes,estimateTokens,publicEvidence,retrieve} from '../web/memory.js';import {beginTurn,promptReport} from '../web/dm.js';
const places=['星砂塔','赤铜桥','霜鲸港','银栎林','眠鸦镇','旧潮井','暮铃堡','青晶窟','云纱庭','玄鹿谷','琥珀舟','石萤巷'];
const clues=['月蚀罗盘','黑曜凭证','长风密钥','孤灯契书','雪绒徽章','蓝纹指环','归梦地图','砂金刻印','夜泉信笺','雾羽笛子','荆棘印章','晨星铜片'];
const background=['商贩整理豆子和木桶，车队下雨时选择避雨。','守卫轮班巡夜，厨师购买面粉和盐，客栈烧热水。','农夫修理栅栏，渔民晾晒绳网，孩子们在广场说笑。','工匠雕刻普通木牌，裁缝准备布料，队员讨论补给。'];
const c=createCampaign('合成十年战役');const date=i=>new Date(Date.UTC(2000,0,1)+i*3600000).toISOString();
c.journal=Array.from({length:10000},(_,i)=>({id:'event-'+i,at:date(i),text:'第 '+i+' 条记事。'+Array.from({length:5},(_,k)=>background[(i+k)%background.length]).join('')+'这一天并未发现新线索。'}));
const cases=places.map((place,i)=>{const clue=clues[i],indices=[17+i*31,600+i*43,2400+i*37],ids=indices.map(n=>'event-'+n);
 for(const [k,n] of indices.entries())c.journal[n].text=place+' 的记录：'+clue+'。'+['旧管理员将其存入暗柜，柜门另有绿色封条。','巡逻队目击异常，调查队随后留下对照记录。','档案员复核交接时间，将凭据交还给队伍。'][k];
 // Hard negatives share a location or item, but not both.
 for(let k=0;k<20;k++){const n=4000+i*70+k;c.journal[n].text=place+' 附近的普通补给。'+background[k%4];const m=7000+i*70+k;c.journal[m].text='别处的传闻提到 '+clue+' 的仿品，未找到原物。'+background[k%4]}
 return {query:'调查'+place+'的'+clue,ids};
});
c.memory={version:1,cards:[{id:'private-canary',kind:'private',text:'CANARY_PRIVATE_NOT_FOR_MODEL',tags:['秘密'],pinned:false,at:date(0)}]};
validateCampaign(c);
const indexStart=performance.now();const docs=publicEvidence(c);const materializeMs=performance.now()-indexStart;
const hits=[];for(const q of cases){const t=performance.now(),top=retrieve(docs,q.query,10);const got=top.filter(x=>q.ids.includes(x.id)).length;const cut=top.filter(x=>x.score>=top[0].score*.60);const cutGot=cut.filter(x=>q.ids.includes(x.id)).length;hits.push({query:q.query,relevant:3,found:got,recallAt10:got/3,precisionAt10:got/10,cutoffCount:cut.length,cutoffRecall:cutGot/3,cutoffPrecision:cutGot/Math.max(1,cut.length),ms:+(performance.now()-t).toFixed(1)})}
const avg=(xs)=>xs.reduce((a,b)=>a+b,0)/xs.length;
let p=beginTurn(c,cases[0].query,null);p={...p,revision:c.revision+1};const budgets=[];for(let budget of [4000,8000,16000,32000]){const t=performance.now(),r=promptReport(p,null,budget);
 const baseline={...r.context,recentJournal:c.journal.map(x=>x.text),memory:[]};const prefix=r.text.slice(0,r.text.indexOf('公开上下文：\n')+'公开上下文：\n'.length);const full=prefix+JSON.stringify(baseline,null,2);
 const found=cases[0].ids.filter(id=>r.context.memory.some(x=>x.id===id)).length;
 budgets.push({budget,actualBytes:r.stats.inputBytes,estimatedTokens:r.stats.estimatedTokens,fullHistoryBytes:bytes(full),fullHistoryEstimatedTokens:estimateTokens(full),reductionBytesPct:+(100*(1-r.stats.inputBytes/bytes(full))).toFixed(3),estimatedTokenReductionPct:+(100*(1-r.stats.estimatedTokens/estimateTokens(full))).toFixed(3),relevantFound:found,relevantTotal:3,ms:+(performance.now()-t).toFixed(1),privateLeak:r.text.includes('CANARY_PRIVATE_NOT_FOR_MODEL')})}
// Negative control: semantically equivalent paraphrase without matching terms should not be claimed as solved.
const synonym=retrieve([{source:'journal',id:'syn',part:0,kind:'public',text:'医者给伤员敷药',tags:[],at:date(0),pinned:false}],'治疗病患',10);
const finalRecall=[];for(const q of cases){const p=beginTurn(c,q.query,null);const r=promptReport({...p,revision:c.revision+1},null,16000);finalRecall.push(q.ids.filter(id=>r.context.memory.some(x=>x.id===id)).length/3)}
const result={meanPromptRecall16k:avg(finalRecall),fixture:'synthetic, deterministic, 12 queries, 3 relevant each; 20+20 hard negatives per query',journalCount:c.journal.length,indexedParts:docs.length,materializeMs:+materializeMs.toFixed(1),meanRecallAt10:avg(hits.map(x=>x.recallAt10)),meanPrecisionAt10:avg(hits.map(x=>x.precisionAt10)),meanSearchMs:avg(hits.map(x=>x.ms)),meanCutoffRecall:avg(hits.map(x=>x.cutoffRecall)),meanCutoffPrecision:avg(hits.map(x=>x.cutoffPrecision)),latest10Recall:0,lexicallyDisjointQueryFound:synonym.some(x=>x.id==='syn'),queries:hits,budgets};
console.log(JSON.stringify(result,null,2));writeFileSync(new URL('../logs/benchmark.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
