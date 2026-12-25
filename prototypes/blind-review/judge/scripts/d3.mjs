import {open,serve,sf} from '/tmp/rev/base.mjs';import fs from 'fs';
fs.rmSync('/tmp/judge/pd3',{recursive:true,force:true});
const s=await serve(8503);const{c,p}=await open('/tmp/judge/pd3',{url:'http://localhost:8503/Abo-zaghlol/?sample'});
await p.setViewportSize({width:360,height:740});await p.waitForTimeout(1500);
const f=sf(p);const parties=()=>f.evaluate(()=>[...document.querySelectorAll('[data-a=party]')].filter(e=>e.offsetParent).slice(0,4).map(e=>e.innerText.replace(/\n/g,' / ')).join(' || '));
await f.click('[data-a=tab][data-v=ops]');await p.waitForTimeout(300);
for(const [g,o] of [['cash','coll'],['cash','pay'],['drv',null],['ice',null]]){await f.click(`[data-a=og][data-v=${g}]`);await p.waitForTimeout(300);
 const ops=await f.evaluate(()=>[...document.querySelectorAll('[data-a=op]')].filter(e=>e.offsetParent).map(e=>e.dataset.v));
 for(const op of ops){await f.click(`[data-a=op][data-v="${op}"]`);await p.waitForTimeout(300);console.log(g,op,'=>',await parties());}}
await p.screenshot({path:'/tmp/judge/d3.png'});
await c.close();s.close();
