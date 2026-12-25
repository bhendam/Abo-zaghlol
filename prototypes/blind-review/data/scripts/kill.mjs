import {open,serve,run,seedSteps,D,fs,PORT} from './base.mjs';import {execSync} from 'child_process';
const dir='/tmp/rev/pk'+PORT;fs.rmSync(dir,{recursive:true,force:true});const s=await serve(PORT);
let{c,p}=await open(dir);await run(p,seedSteps());await c.close();
const res=[];let total=0;
for(let i=0;i<9;i++){({c,p}=await open(dir));
 const st=await p.evaluate(()=>({n:HOST.store.ledger.length,ok:HOST.store.health?.ok,dlg:document.getElementById('dlg').innerText}));
 const seen=await p.evaluate(()=>HOST.book.state.live.filter(r=>r.type=='collection').map(r=>r.amount));
 if(i&&res.at(-1)){const miss=res.at(-1).acked.filter(a=>!seen.includes(a)),started=res.at(-1).started,dup=seen.length-new Set(seen).size;console.log('جولة',i,'اتأكد حفظها',res.at(-1).acked.length,'بدأت',started.length,'ناقص من المؤكد',miss.length,'ناقص من اللي بدأ',started.filter(a=>!seen.includes(a)).length,'مكرر',dup,'سلسلة',(await p.evaluate(async()=>{await HOST.store.checking;return HOST.store.health.ok})),st.dlg?'رسالة: '+st.dlg.slice(0,60):'')}
 const acked=[],started=[];await p.exposeFunction('ack',a=>acked.push(a));await p.exposeFunction('beg',a=>started.push(a));
 p.evaluate(async([i,d])=>{for(let k=0;k<400;k++){const a=1e6*(i+1)+k+1;const q=HOST.run([{op:'collect',input:{merchantId:'m1',amount:a,date:d}}]);beg(a);await q;ack(a)}},[i,D(0)]).catch(()=>{});
 await new Promise(r=>setTimeout(r,120+i*83));
 const pids=execSync(`pgrep -f -- "${dir}" || true`).toString().trim().split('\n').filter(Boolean).filter(x=>+x!==process.pid);for(const x of pids)try{if(fs.readFileSync(`/proc/${x}/cmdline`,'utf8').includes('chrom'))process.kill(+x,'SIGKILL')}catch{}
 res.push({acked:[...acked],started:[...started]});await new Promise(r=>setTimeout(r,250));await c.close().catch(()=>{});try{fs.rmSync(dir+'/SingletonLock')}catch{}}
s.close();process.exit();
