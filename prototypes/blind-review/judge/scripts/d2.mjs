import {open,serve,sf} from '/tmp/rev/base.mjs';import fs from 'fs';
fs.rmSync('/tmp/judge/pd2',{recursive:true,force:true});
const s=await serve(8502);const{c,p}=await open('/tmp/judge/pd2',{url:'http://localhost:8502/Abo-zaghlol/?sample'});
await p.setViewportSize({width:360,height:740});await p.waitForTimeout(1500);
const f=sf(p);const btns=()=>f.evaluate(()=>[...document.querySelectorAll('[data-a]')].filter(e=>e.offsetParent).map(e=>e.dataset.a+':'+(e.dataset.v||'').slice(0,10)+':'+e.innerText.slice(0,18).replace(/\n/g,' ')).join(' | '));
const drafts=()=>f.evaluate(()=>document.querySelector('[data-a=sec][data-v=dr]')?.innerText.replace(/\n/g,' '));
console.log('before',await drafts());
await f.click('[data-a=tab][data-v=ops]');await p.waitForTimeout(400);
await f.click('[data-a=og][data-v=cash]');await p.waitForTimeout(400);console.log('CASH',await btns());
const firstParty=await f.$('[data-a=party]');if(firstParty){await firstParty.click();await p.waitForTimeout(400);}
await p.screenshot({path:'/tmp/judge/d2a.png'});
await p.goBack();await p.waitForTimeout(400);console.log('LIST',await btns());await p.goBack();await p.waitForTimeout(400);
await f.click('[data-a=tab][data-v=home]');await p.waitForTimeout(500);console.log('after1',await drafts());
await f.click('[data-a=tab][data-v=ops]');await p.waitForTimeout(300);await f.click('[data-a=og][data-v=drv]');await p.waitForTimeout(300);
const fp=await f.$('[data-a=party]');if(fp){await fp.click();await p.waitForTimeout(300);await p.goBack();await p.waitForTimeout(300);await p.goBack();await p.waitForTimeout(300);}
await f.click('[data-a=tab][data-v=home]');await p.waitForTimeout(500);console.log('after2',await drafts());
await f.click('[data-a=sec][data-v=dr]');await p.waitForTimeout(400);await p.screenshot({path:'/tmp/judge/d2b.png'});

await c.close();s.close();
