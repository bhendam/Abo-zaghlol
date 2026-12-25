// نفس البيانات في الدفترين: كل رقم الشاشات بتعرضه لازم يطلع واحد. وبعدها عمليات وتعديلات وأسئلة
import fs from 'fs';import assert from 'assert';import{makeHost}from'./eng-host.mjs';
const ENG=process.env.ENG||'/tmp/eng2/src/',s=p=>fs.readFileSync(new URL('../src/'+p,import.meta.url),'utf8');
const F=new Function('let HOST={};'+s('util.js')+s('book.js')+s('engine-book.js')+s('seed.js')+';return{makeBook,engineBook,seedFeed,today,plus}')();
const load=f=>import(ENG+f);let n=0;const t=async(name,f)=>{try{await f();n++}catch(e){console.log('✗',name,'\n ',String(e.stack).slice(0,900));process.exitCode=1}};
const both=async()=>{const S=F.seedFeed(),h=await makeHost(load,S);return{P:F.makeBook(S),E:F.engineBook(h),h}};
const eq=(b,a,k)=>{const x=JSON.stringify(a),y=JSON.stringify(b);if(x!=y){let i=0;while(x[i]==y[i])i++;throw new Error(`${k}\n   النموذج: ${x.slice(Math.max(0,i-90),i+120)}\n   المحرك: ${y.slice(Math.max(0,i-90),i+120)}`)}};
const m=id=>({k1:'s4',k2:'s5'}[id]||id),r=q=>Math.round(q);
const shot=B=>({
 net:['',F.plus(F.today(),-10)].flatMap(a=>['9999',F.plus(F.today(),-10),F.plus(F.today(),-13)].map(b=>{const x=B.net(a,b);return JSON.stringify([a,b,x.sold,x.back,x.dist,x.supply,x.office,x.net,x.kg,x.fr,x.np,x.unsold.kg,x.unsold.cost,x.raw.kg,x.raw.cost,x.making])})),
 sup:B.supply().map(x=>[x.id,x.date,x.sup,x.inv||'',x.item,x.kind,x.kg||0,x.price||0,x.amt,x.type||'',x.sale||0,!!x.np,x.kind=="f"?0:x.left,x.parts.map(p=>[p.b,p.q,p.cost])]),
 inv:B.invoices().map(v=>[v.id,v.date,v.sup,!!v.open,v.amt,v.lines.map(l=>l.id)]),
 src:B.sources().map(x=>[x.id,x.k,x.date,x.type,m(x.maker),x.made,x.cost,x.sale,x.per,x.out,x.ret,x.clr,x.rev,x.left,x.over,x.uc,!!x.np]),
 dist:B.dists().map(x=>[x.id,x.date,x.cl,x.src,x.kg,x.price,x.feed,x.fr||0,x.drv||'',x.trip||'',x.back,x.type]),ret:B.rets().map(x=>[x.id,x.dist,x.kg,x.price,x.amt,x.cl]),
 ord:B.orders().filter(o=>o.left).map(o=>[o.id,o.cl,o.type,o.kg,o.left,o.got]),needs:B.needs().map(o=>[o.type,o.kg,o.n,o.have]).sort(),haul:B.hauls().map(x=>[x.id,x.drv,x.amt]),
 log:B.log().map(x=>x.id),voids:B.voids().map(x=>JSON.stringify([x.t,x.date,x.kind||'',x.item||'',x.type||'',x.sup||'',x.cl||'',x.kg,x.price,x.amt])).sort(),free:B.free().map(x=>[x.id,x.left]),
 cl:B.clients().map(c=>[c.id,c.kg,c.feed,c.fr,c.back,c.pay,c.cut,c.total,c.left,c.rows.map(x=>[x.t,x.id,x.kg,x.feed,x.fr,x.after]),c.cycles.map(y=>[y.total,y.left,y.on,y.closed])]).sort(),
 sp:B.suppliers().map(c=>[c.id,c.total,c.paid||0,c.bal,c.rows.map(x=>[x.t,x.amt,c.id=='OFFICE'?0:x.after])]).sort(),al:B.alerts().map(a=>[a.k,a.id,a.t,a.x]).sort()});
const same=(P,E)=>{const a=shot(P),b=shot(E);for(const k in a)eq(b[k],a[k],k)};
await t('كل القوايم والأرقام واحدة',async()=>{const{P,E}=await both();same(P,E)});
const act=[
 ['فاتورة مفتوحة',(B,i)=>B.run('invoice',{sup:'s3',date:F.today(),open:1,lines:[{item:'ذرة',kind:'w',kg:2500,price:1200000},{item:'شكاير',kind:'s',amt:70000}]})],
 ['نعدّل بندها ونزوّد ونشيل ونغيّر تاريخها ومورّدها',B=>{const v=B.invoices().at(-1);return B.run('invoice',{id:v.id,sup:'s2',date:F.plus(F.today(),-1),open:false,note:'x',lines:[{...v.lines[0],price:1300000},{item:'صويا',kind:'w',kg:1000,price:2500000}]})}],
 ['بند: سعر واسم',B=>{const s=B.supply().find(s=>s.item=='صويا');return B.run('line',{...s,price:2600000,item:'صويا مستورد',date:s.date,sup:s.sup})}],
 ['بند لوحده: مورد وتاريخ',B=>{const s=B.supply().find(s=>s.item=='مواصلات');return B.run('line',{...s,amt:40000,sup:'s3',date:F.plus(F.today(),-2)})}],
 ['تشغيلة من غير إنتاج',B=>{const L=B.free();return B.run('batch',{date:F.today(),type:'t2',maker:B.ents('maker')[1].id,parts:[{line:L.find(s=>s.kind=='w'&&s.left>3000).id,kg:3000},{line:L.find(s=>s.kind=='s').id}],made:0,sale:1900000})}],
 ['نكتب إنتاجها',B=>{const b=B.sources().filter(s=>s.k=='b').at(-1);return B.run('batch',{id:b.id,date:b.date,type:b.type,maker:b.maker,parts:b.parts.map(p=>p.s.kind=='s'?{line:p.line}:{line:p.line,kg:2800}),made:3100,sale:b.sale})}],
 ['توزيع من مصدرين بنقل',B=>{const s=B.sources().filter(s=>s.left>0);return B.run('dist',{cl:'c2',date:F.today(),lines:s.slice(-2).map(x=>({src:x.id,kg:700,price:2000000})),drv:'d1',trip:'r2',fr:90000})}],
 ['نعدّل التوزيع ونشيل السواق',B=>{const d=B.dists().filter(d=>d.cl=='c2'&&d.fr).at(-1);return B.run('dist',{cl:'c2',date:d.date,lines:[{id:d.id,src:d.src,kg:900,price:2000000}],drv:''})}],
 ['مرتجع',B=>{const d=B.dists().filter(d=>d.cl=='c1')[0];return B.run('ret',{dist:d.id,kg:250,price:d.price,date:F.today()})}],
 ['سعر التوزيع يتصحّح فالمرتجع يمشي معاه',B=>{const d=B.dists().filter(d=>d.cl=='c1')[0];return B.run('dist',{cl:'c1',date:d.date,lines:[{id:d.id,src:d.src,kg:d.kg,price:1700000}],drv:d.drv,trip:d.trip,fr:d.fr})}],
 ['مرتجع بسعر تاني',B=>{const x=B.rets().at(-1);return B.run('ret',{id:x.id,dist:x.dist,kg:x.kg,price:1500000,date:x.date})}],
 ['دفعة عميل ودفعة مورد',async B=>{await B.run('payC',{cl:'c1',amt:100000,date:F.today()});await B.run('payS',{sup:'s1',amt:5000000,date:F.today()})}],
 ['نعدّل الطلب',B=>{const o=B.orders().find(o=>o.left);return B.run('ord',{id:o.id,cl:o.cl,type:o.type,kg:5000,date:o.date})}],
 ['نقفل دورة',B=>B.run('close',{cl:'c1',date:F.today()})],
 ['تصفية مخزن',B=>B.run('clear',{src:B.sources().find(s=>s.left>0).id,date:F.today()})]];
await t('نفس العمليات بنفس الأرقام خطوة خطوة، والتراجع يرجّع',async()=>{const{P,E}=await both();const ids=B=>{const map=new Map();let i=0;return x=>JSON.parse(JSON.stringify(x),(k,v)=>typeof v=='string'&&v.length>9&&/^[a-z0-9-]+$/.test(v)&&!/^\d{4}-\d\d-\d\d$/.test(v)?(map.get(v)||map.set(v,'#'+i++).get(v)):v)};
 const cmp=k=>{const a=shot(P),b=shot(E);const f=ids(),g=ids();for(const q in a)eq(g(b[q]),f(a[q]),k+' / '+q)};
 for(const[k,f]of act){await f(P);await f(E);cmp(k)}P.undo();await E.undo();cmp('تراجع')});
await t('الأسئلة: تاريخ بعد اليوم، وتصحيح جوه دورة مغلقة',async()=>{const{P,E}=await both();for(const B of[P,E]){const go=async(...a)=>B.run(...a),f={cl:'c4',amt:5000,date:F.plus(F.today(),1)};
  const e=await go('payC',f).catch(e=>e);assert.equal(e.ask?.t,'التاريخ بعد اليوم');await go('payC',{...f,date:F.today()});await go('close',{cl:'c4',date:F.today()});
  const d=B.dists().find(d=>d.cl=='c4'),i={cl:'c4',date:d.date,lines:[{id:d.id,src:d.src,kg:d.kg+1000,price:d.price}],drv:d.drv,trip:d.trip,fr:d.fr};const q=await go('dist',i).catch(e=>e);assert.equal(q.ask?.why,1);assert.equal(q.ask.opt.acceptClosed,d.price);
  await go('dist',i,{...q.ask.opt,why:'غلط في الوزن'});const y=B.client('c4').cycles[0];assert.equal(y.left-y.on,d.price);assert.equal(B.client('c4').total,0);assert.equal(B.dist(d.id).note,'غلط في الوزن');
  const c=await (async()=>B.cancel(d.id))().catch(e=>e);assert(c.ask?.why);await B.cancel(d.id,{...c.ask.opt,why:'مكرر'});const w=await go('dist',{cl:'c4',date:F.plus(F.today(),-3),lines:[{src:d.src,kg:1,price:100}]}).catch(e=>e);assert.match(w.message,/مغلقة/)}});
await t('الرفض بكلام الشاشة',async()=>{const{E}=await both();const no=async(f,re)=>assert.match((await f().catch(e=>e)).message,re),d=E.dists().find(d=>d.cl=='c5');await no(()=>E.cancel(d.id),/مرتجع/);await no(async()=>E.run('ret',{dist:d.id,kg:9000,date:F.today()}),/متاح/);await no(()=>E.cancel(d.src),/موزّع/);await no(()=>E.cancel(E.invoices()[0].id),/تشغيلة/)});
await t('الأسامي: مورد برصيد وتعديله، مصنع، نوع، رحلة، بند، إخفاء وإظهار',async()=>{const{E}=await both();const a=await E.putEnt({k:'supplier',name:'مورد جديد',open:150000});assert.equal(E.supplier(a).bal,150000);await E.putEnt({k:'supplier',id:a,name:'مورد أحدث',open:90000});assert.equal(E.supplier(a).bal,90000);assert.equal(E.name(a),'مورد أحدث');const b=await E.putEnt({k:'maker',name:'مصنع جديد'});assert(E.ents('supplier').some(e=>e.id==b));assert(E.ents('maker').some(e=>e.id==b));assert.equal(await E.putEnt({k:'maker',name:'مورد أحدث'}),a);await assert.rejects(E.putEnt({k:'supplier',name:'مصنع جديد'}),/مسجّل/);
 const y=await E.putEnt({k:'type',name:'نامي'});await E.offEnt(y);assert(!E.ents('type').some(e=>e.id==y));assert.equal(E.hidden('type').length,1);await E.onEnt(y);assert(E.ents('type').some(e=>e.id==y));const w=await E.putEnt({k:'trip',name:'بعيد',price:120000});assert.equal(E.ent(w).price,120000);const i=await E.putEnt({k:'item',kind:'w',name:'نخالة'});assert.equal(E.name(i),'نخالة');await E.putEnt({k:'item',id:i,kind:'s',name:'نخالة ٢'});assert.equal(E.ents('item').find(x=>x.name=='نخالة ٢').kind,'s');assert(!E.ents('item').some(x=>x.name=='نخالة'));await E.putSet({over:4});assert.equal(E.set().over,4)});
console.log(n+' اختبارات توصيل ناجحة');
