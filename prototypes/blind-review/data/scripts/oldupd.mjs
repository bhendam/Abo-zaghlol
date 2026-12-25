import {open,seedSteps,run,fs,PORT,U} from './base.mjs';import http from 'http';import path from 'path';
const dir='/tmp/rev/po'+PORT;fs.rmSync(dir,{recursive:true,force:true});
const T={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json'};const mk=()=>new Promise(ok=>{const s=http.createServer((q,r)=>{let f=new URL(q.url,'http://x').pathname;if(f.endsWith('/'))f+='index.html';fs.readFile(path.join('/tmp/rev/web',f),(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':T[path.extname(f)]||'image/png','cache-control':'no-store'});r.end(b)})}).listen(PORT,()=>ok(s))});
let s=await mk();let{c,p}=await open(dir);await run(p,seedSteps());await p.waitForTimeout(1500);
const q=await c.newPage();await q.goto(`http://localhost:${PORT}/BIDO/`);await q.waitForTimeout(2000);
await p.close();
await q.evaluate(async()=>{const rs=await navigator.serviceWorker.getRegistrations();await Promise.all(rs.map(r=>r.unregister()));const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))});
s.closeAllConnections();s.close();const z=await c.newPage();await z.goto(U).then(()=>console.log('فتح')).catch(e=>console.log('الجديد أوفلاين بعد «تحديث التطبيق» في القديم:',e.message.split('\n')[0]));
s=await mk();await z.waitForTimeout(1500);await z.goto(U);await z.waitForFunction(()=>window.HOST?.book);console.log('لما النت رجع، الحركات',await z.evaluate(()=>HOST.store.ledger.length));await c.close();s.closeAllConnections();s.close();
