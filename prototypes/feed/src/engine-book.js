// نفس واجهة book.js بالظبط، بس فوق الحسابات الحقيقية: host.engine (دوال src/) و host.ledger() و host.run().
// الأرقام كلها من state.feed ودوال feed.js. اللي هنا ترجمة أسامي وتجهيز خطوات الحفظ، مش حساب تاني.
// id في الشاشات هو أصل الحركة، والتعديل والإلغاء بآخر نسخة.
function engineBook(host){
 const Q=host.engine,OFFICE='OFFICE',N=v=>v||null,uuid=()=>crypto.randomUUID();let X,was;
 const ST=()=>host.state?.()||Q.derive(host.ledger());
 // الخدمة والخامة مابتتسجّلش مع اسم البند في الإعدادات: آخر استعمال ليه، وإلا من اسمه
 const guess=n=>/شكاير|تصنيع|أجر|نقل|مصار|مواصل/.test(n)?'s':'w';
 const V=()=>{const L=host.ledger();if(X&&was===L&&X.n===L.length)return X;was=L;const s=ST(),x=s.idx,F=s.feed,rt=r=>r.root||r.id,E=new Map(),items=[],kinds=new Map();
  const K={client:'client',driver:'driver',feed_supplier:'supplier',feed_type:'type',route:'trip'};
  for(const e of x.entities.values())if(K[e.kind]&&!e.deleted&&(e.kind!='route'||e.business=='feed'))E.set(e.entityId,{id:e.entityId,k:K[e.kind],name:e.name,off:!!e.archived,maker:!!e.maker,price:e.fare||0,open:0,def:!!e.isDefault});
  const C=[...x.current.values()].filter(r=>r.type.startsWith('feed_')||r.type=='opening_feed'),pos=r=>x.order.get(rt(r)),by=(a,b)=>a.date<b.date?-1:a.date>b.date?1:pos(a.o)-pos(b.o),mk=(r,t,f)=>({t,id:rt(r),rec:r.id,date:r.date,note:r.note,o:r,...f});
  const inv=new Map(),S=new Map(),src=new Map(),sup=[];
  for(const v of F.bills.values()){const r=x.current.get(v.id);inv.set(v.id,mk(r,'inv',{sup:v.supplierId,open:!v.closed,lines:[],amt:v.total}))}
  for(const l of F.lines.values()){const r=x.current.get(l.id),kind=l.feedTypeId?'f':l.kg?'w':'s';if(kind!='f')kinds.set(l.name,kind);const o=mk(r,'sup',{sup:l.supplierId,inv:l.billId,item:l.name||'علف جاهز',kind,kg:l.kg||0,price:l.price||(l.kg&&l.amount?Q.shareOf(l.amount,1000,l.kg):0),amt:l.amount,type:l.feedTypeId,sale:l.salePrice||0,np:l.unpriced,left:Math.max(0,l.left),used:0,parts:[]});S.set(o.id,o);sup.push(o)}
  for(const v of F.bills.values())inv.get(v.id).lines=v.lines.map(id=>S.get(id));
  sup.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.inv?pos(inv.get(a.inv).o):pos(a.o))-(b.inv?pos(inv.get(b.inv).o):pos(b.o))||pos(a.o)-pos(b.o));
  const given=new Map(),B0=[...F.sources.values()],bat=B0.filter(b=>b.kind=='batch').sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:x.order.get(a.id)-x.order.get(b.id));
  for(const b of bat)for(const p of b.parts)given.set(p.line,(given.get(p.line)||0)+(p.kg||p.amount||0));
  for(const b of B0){const r=x.current.get(b.id),o={t:b.kind=='batch'?'batch':'sup',id:b.id,k:b.kind=='batch'?'b':'f',date:b.date,type:b.feedTypeId,maker:b.makerId||b.supplierId||'',made:b.made,cost:b.cost,sale:b.salePrice||0,parts:[],note:b.note,np:b.incomplete,per:b.perTon||0,out:b.sold,ret:b.returned,clr:b.cleared,rev:b.revenue,res:b.result,left:Math.max(0,b.left),over:b.over,uc:b.leftCost};src.set(b.id,o)}
  // نصيب كل جزء للعرض بس، بنفس تقسيم الحسابات فمجموعه تكلفة التشغيلة
  for(const b of bat)for(const p of b.parts){const l=S.get(p.line),size=l.kind=='s'?l.amt:l.kg,all=!p.kg&&!p.amount,q=all?Math.max(0,size-given.get(p.line)):p.kg||p.amount,cost=size?Q.shareOf(l.amt,l.used+q,size)-Q.shareOf(l.amt,l.used,size):0;l.used+=q;const o={line:l.id,b:b.id,q,cost,s:l,all};l.parts.push(o);src.get(b.id).parts.push(o)}
  const R=[],dist=[],ret=[],pays=[],payc=[],haul=[],D=new Map(),of=t=>C.filter(r=>r.type==t);
  for(const r of of('feed_sale')){const b=src.get(r.source),o=mk(r,'dist',{cl:r.clientId,src:r.source,kg:r.kg,price:r.price,drv:r.driverId,trip:r.routeId,fr:r.freight||0,feed:Q.shareOf(r.price,r.kg,1000),back:0,type:b?.type,maker:b?.maker});dist.push(o);D.set(o.id,o)}dist.sort(by);
  for(const r of of('feed_return')){const d=D.get(r.saleId);d.back+=r.kg;const price=r.price??d.price;ret.push(mk(r,'ret',{dist:d.id,d,kg:r.kg,price,cl:d.cl,src:d.src,type:d.type,amt:Q.shareOf(price,r.kg,1000)}))}ret.sort(by);
  for(const r of of('feed_payment'))pays.push(mk(r,'payS',{sup:r.supplierId,amt:r.amount}));for(const r of of('feed_collection'))payc.push(mk(r,'payC',{cl:r.clientId,amt:r.amount}));for(const r of of('feed_trip'))haul.push(mk(r,'haul',{drv:r.driverId,trip:r.routeId||'',amt:r.fare}));haul.sort(by);
  const misc=[...of('feed_clear').map(r=>mk(r,'clear',{src:r.source,kg:r.kg})),...of('feed_close').map(r=>mk(r,'close',{cl:r.clientId,amt:r.amount})),...of('feed_deduct').filter(r=>!x.dead.has(r.settlementId)).map(r=>mk(r,'cut',{cl:x.entities.get(r.farmId).clientId,amt:r.amount})),...of('feed_order').map(r=>mk(r,'ord',{cl:r.clientId,type:r.feedTypeId,kg:r.kg}))];
  R.push(...inv.values(),...sup,...bat.map(b=>({...src.get(b.id),o:x.current.get(b.id),rec:b.recId})),...dist,...ret,...pays,...payc,...haul,...misc);R.sort(by);
  const open=new Map();for(const r of of('opening_feed')){open.set(r.supplierId,r);const e=E.get(r.supplierId);if(e)e.open=r.amount}
  const ord=F.orders.map(o=>({t:'ord',id:o.id,rec:o.recId,date:o.date,cl:o.clientId,type:o.feedTypeId,kg:o.kg,left:o.left,got:o.delivered,note:o.note}));
  for(const[l,k]of[['feedItems',''],['feedOfficeItems','s']])for(const n of s.settings[l]||[])if(!items.some(i=>i.name==n))items.push({id:'item:'+n,k:'item',name:n,l,kind:k||kinds.get(n)||guess(n)});
  // اسم اتكتب قبل كده وماهوش في القايمة يفضل قدامه
  for(const[n,kind]of kinds)if(!items.some(i=>i.name==n))items.push({id:'item:'+n,k:'item',name:n,l:'',kind});
  return X={n:L.length,s,x,F,E,items,inv,S,src,sup,dist,D,ret,pays,payc,haul,R,by:new Map(R.map(r=>[r.id,r])),ord,open,cl:new Map(),sp:new Map()}};
 const nm=id=>id==OFFICE?'المكتب':V().E.get(id)?.name||V().items.find(i=>i.id==id)?.name||'—',bad=m=>{throw new Error(m)},need=(v,m)=>v||bad(m),rec=id=>V().by.get(id)?.rec||bad('العملية غير موجودة');
 const users=id=>{const v=V(),s=v.S.get(id),d=v.dist.find(d=>d.src==id);if(s?.parts.length){const b=v.src.get(s.parts[0].b);return`داخل في تشغيلة ${nm(b.type)} ${dm(b.date)}`}return d?`موزّع منها على ${nm(d.cl)}`:v.ret.some(r=>r.dist==id)?'عليها مرتجع':''};
 // كلام الشاشة مكان كلام المحرك، والسؤال اللي محتاج رد بيرجع e.ask
 const tell=e=>{const v=V(),o=(e.ids||[]).map(i=>v.R.find(r=>r.rec==i)).find(Boolean);
  if(e.code=='FUTURE')e.ask={t:'التاريخ بعد اليوم',x:dF(e.date),opt:{acceptFuture:true}};
  else if(e.code=='CONFIRM'&&e.closedDelta!=null||e.code=='NOTE')e.ask={t:'العملية في دورة مغلقة',x:e.closedDelta==null?'':(l=>`دورة ${esc(nm(e.clientId))}: <b class="n">${mo(l)}</b> ← <b class="n">${mo(l+e.closedDelta)}</b>`)(B.client(e.clientId).cycles.find(c=>c.id==(v.x.recs.get(e.closeId).root||e.closeId)).left),why:1,opt:e.closedDelta==null?{}:{acceptClosed:e.closedDelta}};
  else if(e.code=='FEED_LATER')return new Error(`توجد حركة بتاريخ ${dm(e.date)}. أغلق الدورة بهذا التاريخ أو بعده.`);
  else if(e.code=='FEED_CLOSED'&&e.closeId)return new Error('ألغِ إغلاق دورة العلف أولًا، ثم أعد المحاولة.');
  else if(e.code=='FEED_CLOSED'&&!e.until)return new Error('يمكن إعادة فتح آخر دورة فقط.');
  else if(e.code=='FEED_CLOSED')return new Error(`دورة ${nm(e.clientId)} مغلقة بتاريخ ${dm(e.until)}. اختر تاريخًا بعدها.`);
  else if(e.code=='USED'&&o)return new Error(o.t=='batch'?`البند داخل في تشغيلة ${nm(o.type)} ${dm(o.date)}. ألغِ ذلك أولًا.`:o.t=='dist'?`موزّع منها على ${nm(o.cl)}. ألغِ ذلك أولًا.`:o.t=='ret'?'التوزيع عليه مرتجع. ألغِ المرتجع أولًا.':'العملية مستخدمة في غيرها. ألغِ ذلك أولًا.');
  else if(e.code=='RETURN'&&e.max!=null)return new Error(`المتاح للمرتجع ${tn(e.max)} طن فقط`);
  else if(e.code=='RETURN')return new Error('التوزيع عليه مرتجع. عدّل المرتجع أو ألغِه أولًا.');
  return e};
 const go=async(steps,opt={})=>{steps=steps.filter(Boolean);if(!steps.length)return[];const{why,...o}=opt||{};try{return await host.run(steps.map(([op,input])=>({op,input:why&&(op=='edit'||op=='cancel')?{...input,note:why}:input,opts:o})))}catch(e){throw tell(e)}};
 // التعديل يبعت اللي اتغيّر بس، عشان السجل مايتمليش بنسخ زي بعض
 const ed=(id,p)=>{const r=V().by.get(id).o,ch=Object.fromEntries(Object.entries(p).filter(([k,v])=>(v??'')!==(r[k]??'')&&JSON.stringify(v)!==JSON.stringify(r[k])));return Object.keys(ch).length?['edit',{id:r.id,...ch}]:null};
 const line=l=>({name:l.item,note:N(l.note),...(l.kind=='s'?{kg:null,price:null,amount:N(l.amt),feedTypeId:null,salePrice:null}:{kg:l.kg,price:N(l.price),amount:null,...(l.kind=='f'?{feedTypeId:need(l.type,'اختر نوع العلف'),salePrice:N(l.sale)}:{feedTypeId:null,salePrice:null})})});
 // المبلغ المكتوب جملة من غير سعر طن مايتغيّرش لو الوزن والسعر ماتلمسوش
 const lineEd=(id,l)=>{const s=V().S.get(id),f=line(l);if(s.o.amount&&s.kg&&l.kg==s.kg&&l.price==s.price){delete f.price;delete f.amount}return f};
 const OP={
  invoice(i){need(i.sup,'اختر المورد');need(i.lines.length,'أضف بندًا واحدًا على الأقل');if(i.one)return i.lines.map(l=>l.id?ed(l.id,{date:i.date,supplierId:i.sup,...lineEd(l.id,l)}):['feedLine',{date:i.date,supplierId:i.sup,...line(l)}]);
   const off=l=>({date:i.date,supplierId:OFFICE,...line(l)}),mine=i.lines.filter(l=>!l.off);if(!mine.length){if(i.id)bad('كل البنود على المكتب. ألغِ الفاتورة وسجّلها بنودًا منفردة.');return i.lines.map(l=>['feedLine',off(l)])}
   if(!i.id){const id=uuid();return[['feedBill',{id,date:i.date,supplierId:i.sup,closed:!i.open,note:N(i.note)}],...i.lines.map(l=>['feedLine',l.off?off(l):{billId:id,date:i.date,...line(l)}])]}
   const v=V().inv.get(i.id),gone=v.lines.filter(l=>!i.lines.some(x=>x.id==l.id));gone.forEach(l=>{const u=users(l.id);if(u)bad(`«${l.item}» ${u}. ألغِ ذلك أولًا.`)});
   // البنود الأول والفاتورة في الآخر: تغيير تاريخها بينقل بنودها، فأرقام نسخها بتتغيّر
   return[...i.lines.map(l=>l.off?l.id?ed(l.id,{billId:null,supplierId:OFFICE,date:i.date,...lineEd(l.id,l)}):['feedLine',off(l)]:l.id?ed(l.id,lineEd(l.id,l)):['feedLine',{billId:v.id,date:v.date,...line(l)}]),...gone.map(l=>['cancel',{id:l.rec}]),ed(v.id,{date:i.date,supplierId:i.sup,closed:!i.open,note:N(i.note)})]},
  line(i){const s=V().S.get(i.id),u=users(s.id);if(i.kind!=s.kind&&u&&(s.kind=='f'||i.kind=='s'||i.kind=='f'))bad(`البند ${u}. لا يمكن تغيير نوعه.`);const f=lineEd(i.id,i);return s.inv?[ed(s.id,f),ed(s.inv,{date:i.date,supplierId:i.sup})]:[ed(s.id,{...f,date:i.date,supplierId:i.sup})]},
  batch(i){need(i.type,'اختر نوع العلف');need(i.parts.length,'أضف بندًا من التوريد');const f={date:i.date,feedTypeId:i.type,makerId:N(i.maker),kg:N(i.made),salePrice:N(i.sale),note:N(i.note),parts:i.parts.map(p=>({line:p.line,...(p.kg?{kg:p.kg}:p.amt?{amount:p.amt}:{})}))};if(i.id&&!i.made&&users(i.id))bad(`التشغيلة ${users(i.id)}. الكمية المنتجة مطلوبة.`);const id=i.fee&&uuid();if(id)f.parts.push({line:id});return[id&&['feedLine',{id,date:i.date,supplierId:i.maker,name:'أجرة تصنيع',amount:i.fee}],i.id?ed(i.id,f):['feedBatch',f]]},
  dist(i){need(i.cl,'اختر العميل');need(i.lines.length,'اختر العلف');return i.lines.map((l,j)=>{const t=!j&&i.drv,f={date:i.date,clientId:i.cl,source:l.src,kg:l.kg,price:l.price,driverId:N(t&&i.drv),routeId:N(t&&i.trip),freight:N(t&&i.fr),note:N(i.note)};return l.id?ed(l.id,f):['feedSale',f]})},
  ret(i){const d=need(V().D.get(i.dist),'اختر التوزيع'),f={date:i.date,kg:i.kg,price:i.price??d.price,note:N(i.note)};if(!i.id)return[['feedReturn',{saleId:d.id,...f}]];const o=V().by.get(i.id);if(o.dist==d.id&&f.price==o.price)delete f.price;return o.dist==d.id?[ed(i.id,f)]:[['cancel',{id:o.rec}],['feedReturn',{saleId:d.id,...f}]]},
  ord(i){const f={date:i.date,clientId:i.cl,feedTypeId:i.type,kg:i.kg,note:N(i.note)};return[i.id?ed(i.id,f):['feedOrder',f]]},
  clear:i=>[['feedClear',{source:i.src,date:i.date}]],
  payS(i){const f={date:i.date,supplierId:i.sup,amount:i.amt,note:N(i.note)};return[i.id?ed(i.id,f):['payFeedSupplier',f]]},
  payC(i){const f={date:i.date,clientId:i.cl,amount:i.amt,note:N(i.note)};return[i.id?ed(i.id,f):['feedCollect',f]]},
  haul(i){const f={date:i.date,driverId:i.drv,routeId:N(i.trip),fare:i.amt,note:N(i.note)};return[i.id?ed(i.id,f):['feedTrip',f]]},
  close(i){const c=B.client(i.cl),l=c.rows.at(-1);if(l&&i.date<l.date)bad(`آخر حركة بتاريخ ${dm(l.date)}. اختر تاريخًا بعدها.`);return[['closeFeedCycle',{clientId:i.cl,date:i.date,amount:c.left}]]}};
 const list=(l,f)=>go([['setSettings',{[l]:f(V().s.settings[l]||[])}]]);
 const B={OFFICE,name:nm,
  ents:k=>k=='item'?V().items:k=='maker'?[...V().E.values()].filter(e=>e.maker&&!e.off):[...V().E.values()].filter(e=>e.k==k&&!e.off),
  ent:id=>V().E.get(id)||V().items.find(i=>i.id==id),set:()=>({over:V().s.settings.feedOverPct}),putSet:o=>go([['setSettings',{feedOverPct:o.over}]]),
  async putEnt(e){const v=V(),n=need((e.name||'').trim(),'اكتب الاسم'),sup=e.k=='supplier'||e.k=='maker',twin=[...(e.k=='item'?v.items:v.E.values())].find(x=>(sup?x.k=='supplier':x.k==e.k)&&x.id!=e.id&&!x.off&&norm(x.name)==norm(n));
   if(twin&&!(e.k=='maker'&&!e.id&&!twin.maker))bad(twinT(e.k,twin));
   if(e.k=='item'){const l=e.kind=='s'?'feedOfficeItems':'feedItems',o=e.id&&v.items.find(i=>i.id==e.id);if(o&&o.l&&o.l!=l)await list(o.l,L=>L.filter(x=>x!=o.name));await list(l,L=>o&&o.l==l?L.map(x=>x==o.name?n:x):L.includes(n)?L:[...L,n]);return'item:'+n}
   const id=e.id||twin?.id||uuid(),old=v.E.get(id),K={client:'client',driver:'driver',supplier:'feed_supplier',maker:'feed_supplier',type:'feed_type',trip:'route'},steps=[];
   if(e.k=='trip'&&!e.price)bad('اكتب سعر الرحلة');
   if(!old||old.name!=n||(e.k=='maker'&&!old.maker)||(e.k=='trip'&&old.price!=e.price))steps.push(['setEntity',{entityId:id,kind:K[e.k],name:n,...(e.k=='maker'?{maker:true}:{}),...(e.k=='trip'?{business:'feed',fare:e.price,...(old||B.ents('trip').length?{}:{isDefault:true})}:{})}]);
   if(e.k=='supplier'&&e.open!=null){const r=v.open.get(id);if(r&&r.amount!=e.open)steps.push(['edit',{id:r.id,amount:e.open}]);else if(!r&&e.open)steps.push(['openFeed',{supplierId:id,amount:e.open}])}
   await go(steps);return id},
  async offEnt(id){const i=V().items.find(i=>i.id==id);if(i){if(i.l)await list(i.l,L=>L.filter(x=>x!=i.name));return}const e=V().x.entities.get(id);await go([['setEntity',{entityId:id,kind:e.kind,archived:true}]])},
  onEnt:id=>go([['setEntity',{entityId:id,kind:V().x.entities.get(id).kind,archived:false}]]),hidden:k=>[...V().E.values()].filter(e=>e.off&&(k=='maker'?e.maker:e.k==k)),
  run:async(op,i,opt)=>go(OP[op](i),opt),
  async cancel(id,opt){const r=V().by.get(id),u=r.t=='inv'?r.lines.map(l=>users(l.id)&&`«${l.item}» ${users(l.id)}`).find(Boolean):users(id);if(u)bad(`${u}. ألغِ ذلك أولًا.`);return go([['cancel',{id:r.rec}]],opt)},
  undo:async()=>{const opId=V().x.lastOp;if(opId)return go([['undo',{opId}]])},
  rec:id=>V().S.get(id)||V().inv.get(id)||V().src.get(id)||V().D.get(id)||V().by.get(id),voids(){const x=V().x,g=id=>x.current.get(id)||[...x.recs.values()].filter(r=>(r.root||r.id)==id).at(-1);return[...x.recs.values()].filter(r=>r.type=='void').map(v=>x.recs.get(v.voidOf)).filter(r=>['feed_line','feed_sale','feed_return'].includes(r?.type)).map(r=>{const t={feed_line:'sup',feed_sale:'dist',feed_return:'ret'}[r.type],b=r.billId&&g(r.billId),d=t=='ret'?g(r.saleId):r,s=t!='sup'&&g(d.source),p=r.price??d.price??0,kind=r.feedTypeId?'f':r.kg?'w':'s';return{t,date:b?b.date:r.date,item:r.name||'علف جاهز',kind,type:t=='sup'?r.feedTypeId:s?.feedTypeId,sup:b?b.supplierId:r.supplierId,cl:d.clientId,kg:r.kg||0,price:p,amt:r.amount||Q.shareOf(p,r.kg||0,1000)}})},type:id=>V().by.get(id)?.t,line:id=>V().S.get(id),invoice:id=>V().inv.get(id),source:id=>V().src.get(id),dist:id=>V().D.get(id),
  supply:()=>V().sup,invoices:()=>[...V().inv.values()].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:V().x.order.get(a.id)-V().x.order.get(b.id)),sources:()=>[...V().src.values()].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:V().x.order.get(a.id)-V().x.order.get(b.id)),dists:()=>V().dist,rets:()=>V().ret,orders:()=>V().ord,hauls:()=>V().haul,log:()=>V().R.filter(r=>r.t!='sup'||!r.inv).reverse(),recs:()=>V().R,
  free:ex=>V().sup.filter(s=>s.kind!='f').map(s=>({...s,left:s.left+sum(s.parts.filter(p=>p.b==ex),p=>p.q)})).filter(s=>s.left>0||s.parts.some(p=>p.b==ex)),
  needs:()=>Q.feedOrderTotals(V().s).map(o=>({type:o.feedTypeId,kg:o.kg,n:o.orders,have:sum([...V().src.values()].filter(s=>s.type==o.feedTypeId),s=>s.left)})),
  suppliers:()=>[{id:OFFICE,name:'المكتب',k:'supplier'},...[...V().E.values()].filter(e=>e.k=='supplier')].map(e=>({...e,...B.supplier(e.id)})).filter(e=>!e.off||e.bal),
  supplier(id){const v=V();if(v.sp.has(id))return v.sp.get(id);const f=Q.feedSupplier(v.s,id),op=v.open.get(id)?.amount||0;let a=op;const o={id,rows:[...(op?[{t:'open',date:'',amt:op,after:op}]:[]),...f.rows.filter(r=>r.type!='opening_feed').map(r=>{const k=v.by.get(v.x.recs.get(r.id).root||r.id);return{t:k.t,id:k.id,date:r.date,amt:r.amount,after:id==OFFICE?0:a+=r.amount,r:k}})],total:f.supplied,paid:f.paid,bal:id==OFFICE?0:f.closing};v.sp.set(id,o);return o},
  client(id){const v=V();if(v.cl.has(id))return v.cl.get(id);const f=Q.feedClient(v.s,id),mk=(c,i)=>({rows:f.rows.filter(r=>r.cycle==i&&r.type!='feed_close').map(r=>{const k=v.by.get(v.x.recs.get(r.id).root||r.id),g=r.type=='feed_sale'?1:r.type=='feed_return'?-1:0;return{t:k.t,id:k.id,date:r.date,kg:g*(r.kg||0),feed:g*(r.amount||0),fr:r.freight||0,pay:k.t=='payC'?r.info:0,cut:k.t=='cut'?r.info:0,after:r.taken,r:k}}),kg:c.kg,feed:c.amount,fr:c.freight,back:c.returnedKg,pay:c.paid,cut:c.deducted,total:c.total,left:c.left}),no={kg:0,amount:0,freight:0,returnedKg:0,paid:0,deducted:0,total:0,left:0};
   const cs=f.cycles.map(mk),n=f.cycles.at(-1),live=n&&!n.end?cs.at(-1):mk(no,-1),o={id,...live,cycles:cs.filter((c,i)=>f.cycles[i].end).map((c,i)=>({...c,closed:f.cycles[i].end,on:f.cycles[i].closedOn,id:v.x.recs.get(f.cycles[i].closeId).root||f.cycles[i].closeId}))};v.cl.set(id,o);return o},
  clients:()=>B.ents('client').map(e=>({...e,...B.client(e.id)})),
  net(a='',b='9999'){const v=V(),x=Q.feedNet(v.s,{from:a,to:b}),I=d=>d.date>=a&&d.date<=b;return{sold:x.sales,back:x.returns,dist:x.distribution,supply:x.supply,office:x.office,net:x.net,fr:x.freight,kg:sum(v.dist.filter(I),d=>d.kg)-sum(v.ret.filter(I),d=>d.kg),np:v.sup.filter(s=>s.np&&I(s)).length,unsold:x.stock.feed,raw:x.stock.materials,making:x.stock.making}},
  alerts(){const v=V(),{know,confirm}=Q.feedAlerts(v.s),T=k=>know.items.filter(i=>i.kind==k),s=id=>v.src.get(id),l=id=>v.S.get(id);return[...T('feed_over').map(i=>({k:'over',id:i.id,t:`${nm(s(i.id).type)} · ${dm(s(i.id).date)}`,x:`الموزّع يزيد ${tn(i.over)} طن عن المنتج`})),...T('feed_line_over').map(i=>({k:'line',id:i.id,t:l(i.id).item,x:`المستخدم في التشغيلات يزيد ${i.unit=='kg'?tn(i.over)+' طن':mo(i.over)} عن البند`})),...confirm.items.map(i=>({k:'np',id:i.id,t:i.name||'علف جاهز',x:`بدون سعر · ${nm(i.supplierId)} ${dm(i.date)}`})),...T('feed_trip_line').map(i=>({k:'haul',id:v.x.recs.get(i.id).root||i.id,t:`رحلة مكونات · ${nm(i.driverId)}`,x:`${dm(i.date)} · لا يوجد بند نقل في التوريد`})),...B.sources().filter(b=>b.k=='b'&&!b.made).map(b=>({k:'made',id:b.id,t:`تشغيلة ${nm(b.type)} ${dm(b.date)}`,x:'بدون كمية منتجة، ولا تظهر في التوزيع'}))]}};
 return B}
