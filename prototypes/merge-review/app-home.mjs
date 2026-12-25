// نافذة حقيقية: بنفتح نافذة تانية فالأولى تفقد التركيز، وبعدين نقتل المتصفح
import{createRequire}from'node:module';import fs from'node:fs';import{execSync}from'node:child_process';const{chromium}=createRequire(import.meta.url)('playwright');const A=await import('/tmp/app/test/browser/app.js');const s=await A.serve({'/Abo-zaghlol/':'/tmp/app/docs'});const url=s.url+'/Abo-zaghlol/';
for(const mode of['blur','tab','none']){const dir=fs.mkdtempSync('/tmp/hm-');const st=async()=>{const c=await chromium.launchPersistentContext(dir,{headless:false,viewport:null,serviceWorkers:'block',locale:'ar-EG',timezoneId:'Africa/Cairo'});const p=c.pages()[0]||await c.newPage();await p.goto(url);const a=A.tools(p);a.page=p;await a.up();return{c,p,a}};
let{c,p,a}=await st();await a.f.locator('[data-a=blk][data-v=merch]').click();await a.f.locator('input[data-b="0|name"]').fill('مشتري ألف');await a.f.locator('input[data-b="0|oa"]').pressSequentially('2500');
await a.f.evaluate(()=>{window.EV=[];for(const e of['focusout'])document.addEventListener(e,x=>EV.push(e));addEventListener('blur',()=>EV.push('blur'));document.addEventListener('visibilitychange',()=>EV.push('vis '+document.visibilityState))});
const d=await c.newCDPSession(p);await d.send('Emulation.setFocusEmulationEnabled',{enabled:false});
if(mode=='tab'){const b=await c.browser()?.newBrowserCDPSession?.().catch(()=>null);const q=await c.newPage();await q.bringToFront()}
if(mode=='blur'){execSync('true');const q=await c.newCDPSession(p);await q.send('Target.createTarget',{url:'about:blank',newWindow:true}).catch(e=>console.log(e.message))}
await p.waitForTimeout(700);console.log(mode,await a.f.evaluate(()=>[EV.join(','),document.visibilityState,document.hasFocus()].join(' | ')),'سجلات',await p.evaluate(()=>HOST.store.ledger.map(r=>r.type).join()));
await p.waitForTimeout(300);try{execSync(`pkill -9 -f -- "user-data-dir=${dir}"`)}catch{}await new Promise(r=>setTimeout(r,500));({c,p,a}=await st());console.log('  بعد القتل',await p.evaluate(()=>HOST.store.ledger.map(r=>r.type).join())||'فاضي');await c.close()}
process.exit()
