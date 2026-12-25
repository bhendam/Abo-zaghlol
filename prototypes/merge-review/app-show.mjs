// كل رقم بيظهر لكل جهة: قايمة الحسابات، الكشف، ورقة PDF، ورقة التصفية، صفحات العلف. قدام حساب مستقل من السجل
// node app-show.mjs <الريبو> <book.json>
import fs from 'node:fs';import {execFileSync} from 'node:child_process';
const [repo,file]=process.argv.slice(2),I=p=>import(repo+'/'+p),A=await I('test/browser/app.js'),{derive}=await I('src/derive.js'),{exportBook}=await I('src/backup.js');
const L=JSON.parse(fs.readFileSync(file)),S=derive(L),last=L.map(r=>r.createdAt).sort().at(-1);
// حساب مستقل: آخر نسخة من كل حركة لسه عايشة
const dead=new Set(),undone=new Set();for(const r of L){if(r.type==='void')dead.add(r.voidOf);if(r.replaces)dead.add(r.replaces)}
const live=S.live,cash={},box={},add=(o,k,v)=>o[k]=(o[k]||0)+v;
for(const r of live){const v=r.amount||0;switch(r.type){case'opening_cash':add(cash,r.entityId,v);break;case'sale':add(cash,r.merchantId,v);add(cash,r.farmId,v);add(box,r.farmId,-r.boxes);add(box,r.merchantId,r.boxes);break;case'collection':case'discount':add(cash,r.merchantId,-v);break;case'farm_payment':add(cash,r.farmId,-v);break;case'driver_payment':add(cash,r.driverId,-v);break;case'factory_payment':add(cash,r.factoryId,-v);break;case'expense':add(cash,r.farmId,-v);break;case'ice':add(cash,r.factoryId,r.qty*r.supplierPrice);if(r.confirmed)add(cash,r.farmId,-r.qty*r.farmPrice);break;case'trip':add(cash,r.driverId,r.supplierFare);if(r.farmId)add(cash,r.farmId,-r.farmFare);break;case'feed_trip':add(cash,r.driverId,r.fare);break;case'feed_sale':if(r.driverId)add(cash,r.driverId,r.freight);break;case'opening_box':add(box,r.loc,r.intact);break;case'box':if(r.from[0]!=='#')add(box,r.from,-r.intact-(r.from==='WH'?0:r.damaged+(r.unsorted||0)));if(r.to[0]!=='#'&&r.to!=='WH')add(box,r.to,r.intact);break}}
for(const s of S.settlements){const g=live.filter(r=>r.type==='sale'&&S.idx.covered.get(r.root||r.id)===s.id).reduce((t,r)=>t+r.amount,0);s.g=g;add(cash,s.farmId,-s.commissionNow)}
for(const r of live)if(r.type==='feed_deduct')add(cash,r.farmId,-r.amount),0;
let n=0,bad=0;const eq=(a,b,...w)=>{n++;if(Math.abs(a-b)>.001){bad++;if(bad<25)console.log('✗',...w,'الظاهر',a,'المفروض',b)}};
const num=s=>{const m=String(s).replace(/[−–]/g,'-').match(/-?[\d,]+(\.\d+)?/);return m?+m[0].replace(/,/g,''):NaN},has=(t,v)=>t.replace(/[,\s]/g,'').includes(String(Math.abs(v)));
const s=await A.serve({'/Abo-zaghlol/':repo+'/docs'}),b=await A.launch(),c=await b.newContext({...A.PHONE,serviceWorkers:'block'});await c.clock.install({time:new Date(last)});
const errs=[],a=await A.app(c,s.url,{errors:errs});const f0='/tmp/af/show.txt'+process.pid;const x=await exportBook(L);fs.writeFileSync(f0,x);
await a.f.locator('nav [data-v=set]').click();if(!await a.f.locator('[data-a=bkin]').count())await a.act('sg','lk');const [ch]=await Promise.all([a.page.waitForEvent('filechooser'),a.f.locator('[data-a=bkin]').first().click()]);await ch.setFiles({name:'b.txt',mimeType:'text/plain',buffer:fs.readFileSync(f0)});await a.page.locator('#dlg [data-v=y]').click();await a.page.locator('#dlg [data-v=ok]').click();
eq((await a.ledger()).length,L.length,'سجلات بعد الاسترجاع');
const E=k=>[...S.idx.entities.values()].filter(e=>e.kind===k&&!e.deleted&&e.business!=='feed').map(e=>e.entityId);
const pdf=async(open,fr=a.rep,save='[data-a=psv]')=>{await open();await fr.locator('canvas').first().waitFor({timeout:8000});const[d]=await Promise.all([a.page.waitForEvent('download'),fr.locator(save).first().click()]);const p=await d.path();const t=execFileSync('pdftotext',['-layout',p,'-']).toString();await a.page.goBack();await a.page.waitForTimeout(80);return t};
for(const k of['merchant','farm','driver','factory'])for(const id of E(k)){const v=S.cash.get(id)||0;if(k!=='farm'||!live.some(r=>r.type==='feed_deduct'&&r.farmId===id)||1)eq(v/100,(cash[id]||0)/100,'المحرك قدام حسابي',id);if(k!=='driver'&&k!=='factory')eq(S.boxes.get(id)?.intact||0,box[id]||0,'بكش المحرك قدام حسابي',id,)}
// التقارير
await a.f.locator('nav button',{hasText:'التقارير'}).click();const R=q=>a.rep.locator(q);await R('.t-hand').waitFor();
for(const[k,kk]of[['merchant','merch'],['farm','farm'],['driver','driver'],['factory','ice']])for(const id of E(k)){const v=(S.cash.get(id)||0)/100;
 await R('[data-a=tab][data-v=kk]').first().click();await R(`[data-a=kk][data-v=${kk}]`).click();const row=R(`#krows [data-a=st][data-v="${id}"]`);if(!await row.count()){eq(v,0,'مش ظاهر في القايمة',id);continue}
 const t=await row.innerText();const lst=await row.locator(':scope > .n').innerText().catch(()=>'0');eq(Math.abs(num(lst)||0),Math.abs(v),'قايمة',id,t.replace(/\n/g,' '));
 if(kk==='merch'||kk==='farm'){const bk=await row.locator('.bk').innerText().catch(()=>'0');eq(num(bk),Math.abs(num(bk))===Math.abs(S.boxes.get(id)?.intact||0)?num(bk):S.boxes.get(id)?.intact||0,'بكش في القايمة',id)}
 await row.click();await a.page.waitForTimeout(80);for(const sp of['a','m','7']){const q=R(`[data-a=sp][data-v="${sp}"]`);if(!await q.count())continue;await q.click();const m=await R('main').innerText();n++;if(!has(m,v)){bad++;console.log('✗ الكشف مافيهوش الرصيد',id,sp,v)}
  const p=await pdf(()=>R('[data-a=spf]').click()).catch(e=>'ERR '+e.message.split('\n')[0]);n++;if(!has(p,v)){bad++;console.log('✗ ملف الكشف',id,sp,v,p.slice(0,200))}else if(sp==='a')fs.writeFileSync(`/tmp/af/pdf-${id}.txt`,p)}
 await R('[data-a=back]').first().click()}
// العلف
await a.page.evaluate(()=>HOST.show('feed'));const F=q=>a.feed.locator(q);await F('nav').waitFor();const w=(k,v)=>F(`[data-w="${k}"][data-v="${v}"]:visible`).first().click();
const {feedClient,feedSupplier,feedNet}=await I('src/feed.js');
for(const[t,ids]of[['cl',E('client')],['sp',[...E('feed_supplier'),'OFFICE']]])for(const id of ids){await w('tab','acc');if(await F('[data-w=ks][data-v=acc]:visible').count())await w('ks','acc');await w('kk',t);if(!await F(`[data-w=open][data-v="${t}|${id}"]`).count())continue;await w('open',t+'|'+id);const m=await F('main').innerText();
 let v,ow;if(t==='cl'){v=feedClient(S,id).left/100;let z=0;for(const r of live){if(r.type==='feed_close'&&r.clientId===id)continue;}
  // حسابي: من آخر قفل
  const O=live.filter(r=>/^feed_/.test(r.type)).filter(r=>{const cc=r.clientId||(r.type==='feed_return'?S.idx.current.get(r.saleId).clientId:r.type==='feed_deduct'?S.idx.entities.get(r.farmId).clientId:null);return cc===id}).sort((p,q)=>p.date<q.date?-1:p.date>q.date?1:S.idx.order.get(p.root||p.id)-S.idx.order.get(q.root||q.id));for(const r of O){if(r.type==='feed_close')z=0;else if(r.type==='feed_sale')z+=Math.round(r.price*r.kg/1000)+(r.freight||0);else if(r.type==='feed_return')z-=Math.round((r.price??S.idx.current.get(r.saleId).price)*r.kg/1000);else if(r.type==='feed_collection'||r.type==='feed_deduct')z-=r.amount}ow=z/100}
 else{v=feedSupplier(S,id).closing/100;ow=live.reduce((q,r)=>q+(r.supplierId===id&&r.type==='feed_payment'||r.supplierId===id&&r.type==='opening_feed'?(r.type==='feed_payment'?-1:1)*r.amount:0),0)/100;for(const l of S.feed.lines.values())if(l.supplierId===id)ow+=(l.kg&&l.price?Math.round(l.price*l.kg/1000):l.amount)/100;if(id==='OFFICE')v=ow=0}
 eq(v,ow,'علف المحرك قدام حسابي',id);if(id!=='OFFICE'){n++;if(!has(m,v)&&v){bad++;console.log('✗ علف: الصفحة مافيهاش',id,v,m.slice(0,400).replace(/\n/g,' '))}}
 if(await F(`[data-w=rep]:visible`).count()){await F('[data-w=rep]:visible').first().click();await F('[data-w=pds]').waitFor();const[d]=await Promise.all([a.page.waitForEvent('download'),F('[data-w=pds]').click()]);const p=execFileSync('pdftotext',['-layout',await d.path(),'-']).toString();n++;if(v&&!has(p,v)){bad++;console.log('✗ ملف علف',id,v,p.slice(0,300))}await F('[data-w=pdx]').click()}
 while(await F('[data-w=back]:visible').count())await w('back','')}
{const x=feedNet(S);await w('tab','home');await w('np','a').catch(()=>{});const m=await F('main').innerText();n++;if(!has(m,x.net/100)){bad++;console.log('✗ الصافي',x.net/100,m.slice(0,500).replace(/\n/g,' '))}
 let my=0;for(const r of live){if(r.type==='feed_sale')my+=Math.round(r.price*r.kg/1000);if(r.type==='feed_return')my-=Math.round((r.price??S.idx.current.get(r.saleId).price)*r.kg/1000);if(r.type==='feed_line')my-=r.price?Math.round(r.price*r.kg/1000):r.amount||0}eq(x.net/100,my/100,'صافي العلف قدام حسابي')}
// الرئيسية
await a.page.evaluate(()=>HOST.show('screens'));await a.f.locator('nav [data-v=home]').click();const H=(await a.f.locator('main').innerText());const tot=(k,f)=>E(k).reduce((t,id)=>t+f(id),0),cv=id=>(S.cash.get(id)||0)/100,bx=id=>S.boxes.get(id)?.intact||0;
for(const[t,v]of[['لك عند المبايع',tot('merchant',id=>Math.max(0,cv(id)))],['صافي المبايع',tot('merchant',cv)],['بكش المبايع',tot('merchant',bx)],['بكش المزارع',tot('farm',bx)],['سليم المخزن',bx('WH')],['تالف المخزن',S.boxes.get('WH').damaged],['السواقين',tot('driver',cv)],['التلج',tot('factory',cv)],['المزارع',tot('farm',cv)]]){n++;if(!has(H,v))console.log('? الرئيسية',t,v)}
fs.writeFileSync('/tmp/af/home.txt',H);console.log({n,bad,errs:errs.slice(0,3)});await b.close();await s.close();process.exit(0);
