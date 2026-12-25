import { gen } from './gen.mjs';
import * as D from '/home/user/pr1/src/derive.js'; import { appendChecked } from '/home/user/pr1/src/rules.js';
import { exportBook } from '/home/user/pr1/src/backup.js'; import { alerts } from '/home/user/pr1/src/alerts.js'; import { verifyChain } from '/home/user/pr1/src/chain.js';
import zlib from 'zlib'; import fs from 'fs';
const T=async(n,f)=>{const a=performance.now();const r=await f();console.log('  ',n.padEnd(18),Math.round(performance.now()-a)+'ms');return r};
for (const y of [1,3,5]) { const L=await gen(y); console.log(y,'سنين',L.length,'حركة');
 for(let i=0;i<2;i++) D.derive(L);
 const s=await T('derive',()=>D.derive(L)); await T('append(0)',()=>appendChecked(L,[])); await T('alerts',()=>alerts(s,{today:L.at(-1).date}));
 await T('verify',()=>verifyChain(L)); const b=await T('export',()=>exportBook(L)); console.log('   ملف',(b.length/1e6).toFixed(1),'م حرف ·',(Buffer.byteLength(b)/1e6).toFixed(1),'MB · gzip',(zlib.gzipSync(b,{level:6}).length/1e6).toFixed(1),'MB');
 fs.writeFileSync(`book${y}.json`,b); }
