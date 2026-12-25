import{mk}from'./press-lib.mjs';
const a=await mk(0),p=a.page;await p.reload();await a.up();const seen=new Set(),er=()=>{const n=a.errors.length;return n};
const step=async(fr,sel,t)=>{const k=er();try{await fr().locator(sel).first().click({timeout:2500});await p.waitForTimeout(150)}catch(e){console.log('ماتضغطش',t);return}if(er()>k)console.log('✗',t,a.errors.slice(k).map(x=>x.split('\n').slice(0,3).join(' ')).join('|').slice(0,260));else console.log('✓',t)};
const S=()=>a.f,R=()=>a.rep;
// كل العمليات
for(const g of['bk','fish','cash','drv','ice']){await step(S,'nav [data-v=ops]','ops');await step(S,`.og5 [data-v=${g}]`,g);const o=await S().locator('.opc [data-v]').evaluateAll(L=>L.map(x=>x.dataset.v));for(const x of o){await step(S,`.opc [data-v="${x}"]`,g+'/'+x);for(const pp of await S().locator('[data-a=party]').evaluateAll(L=>L.map(x=>x.dataset.v))){if(await S().locator(`[data-a=party][data-v="${pp}"]`).count())await step(S,`[data-a=party][data-v="${pp}"]`,g+'/'+x+'/'+pp)}while(await S().locator('.pad .kn').count()){const n=await S().locator('.pad .kn').count();await S().locator('.pad .kn').first().click();if(seen.size>400)break;seen.add(Math.random())}}}
await p.reload();await a.up();
await S().locator('nav button',{hasText:'التقارير'}).click();await R().locator('.t-hand').waitFor();
const vals=async s=>R().locator(s).evaluateAll(L=>[...new Set(L.map(x=>x.dataset.v))]);
await step(R,'[data-a=tab][data-v=kk]','حسابات');for(const k of await vals('[data-a=kk]')){await step(R,`[data-a=kk][data-v="${k}"]`,'حسابات/'+k);const L=await vals('main [data-a=st]');if(L[0]){await step(R,`main [data-a=st][data-v="${L[0]}"]`,'كشف '+L[0]);await p.reload();await a.up();await S().locator('nav button',{hasText:'التقارير'}).click();await R().locator('.t-hand').waitFor();await step(R,'[data-a=tab][data-v=kk]','حسابات')}}
await step(R,'[data-a=tab][data-v=rp]','تقارير');const B=await R().locator('main button').evaluateAll(L=>L.map(x=>[x.dataset.a,x.dataset.v]).filter(x=>x[0]&&!['mode','tab'].includes(x[0])));console.log(JSON.stringify(B));
for(const[x,v]of B){await step(R,`main [data-a="${x}"][data-v="${v}"]`,'تقرير '+v);await p.reload();await a.up();await S().locator('nav button',{hasText:'التقارير'}).click();await R().locator('.t-hand').waitFor();await step(R,'[data-a=tab][data-v=rp]','تقارير')}
await step(R,'[data-a=tab][data-v=log]','الحركة');console.log('كل الأخطاء',a.errors.length);process.exit()
