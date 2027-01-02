// نفس واجهة book.js بالظبط، بس فوق الحسابات الحقيقية: host.engine (دوال src/) و host.ledger() و host.run().
// الأرقام كلها من state.feed ودوال feed.js. اللي هنا ترجمة أسامي وتجهيز خطوات الحفظ، مش حساب تاني.
// id في الشاشات هو أصل الحركة، والتعديل والإلغاء بآخر نسخة.
function engineBook(host){
 const Q=host.engine,OFFICE='OFFICE',N=v=>v||null,uuid=()=>crypto.randomUUID();let X,was;
 const ST=()=>host.state?.()||Q.derive(host.ledger());
 // الخدمة والخامة مابتتسجّلش مع اسم البند في الإعدادات: آخر استعمال ليه، وإلا من اسمه
 const SC=l=>l.unit=='piece'?1000:1,UE={kg:'kilo',pc:'piece'},UB={kilo:'kg',piece:'pc'};
 const guess=n=>/شكاير|تصنيع|أجر|نقل|مصار|مواصل/.test(n)?'s':'w';
 const V=()=>{const L=host.ledger();if(X&&was===L&&X.n===L.length)return X;was=L;const s=ST(),x=s.idx,F=s.feed,rt=r=>r.root||r.id,E=new Map(),items=[],kinds=new Map();
  const K={client:'client',driver:'driver',feed_supplier:'supplier',feed_type:'type',route:'trip'};
  for(const e of x.entities.values())if(K[e.kind]&&!e.deleted&&(e.kind!='route'||e.business=='feed'))E.set(e.entityId,{id:e.entityId,k:K[e.kind],name:e.name,off:!!e.archived,maker:!!e.maker,price:e.fare||0,open:0,def:!!e.isDefault});
  // مزارع العميل: كل واحدة ليها حساب علف لوحدها
  const farms=new Map();for(const e of x.entities.values())if(e.kind=='farm'&&!e.deleted){if(!farms.has(e.clientId))farms.set(e.clientId,[]);farms.get(e.clientId).push({id:e.entityId,name:e.name,off:!!e.archived})}const ac=r=>r.farmId||r.clientId;
  const C=[...x.current.values()].filter(r=>r.type.startsWith('feed_')||r.type=='opening_feed'),pos=r=>x.order.get(rt(r)),by=(a,b)=>a.date<b.date?-1:a.date>b.date?1:pos(a.o)-pos(b.o),mk=(r,t,f)=>({t,id:rt(r),rec:r.id,date:r.date,note:r.note,o:r,...f});
  const inv=new Map(),S=new Map(),src=new Map(),sup=[];
  for(const v of F.bills.values()){const r=x.current.get(v.id);inv.set(v.id,mk(r,'inv',{sup:v.supplierId,open:!v.closed,lines:[],amt:v.total}))}
  for(const l of F.lines.values()){const r=x.current.get(l.haul||l.id),kind=l.feedTypeId?'f':l.kg||l.unit&&l.qty?'w':'s',u=l.qty?UB[l.unit]:'';if(kind!='f')kinds.set(l.name,kind);const o=mk(r,'sup',{sup:l.supplierId,inv:l.billId,item:l.name||'علف جاهز',kind,...(u?{u}:{}),kg:u?l.qty*SC(l):l.kg||0,price:l.price||(l.kg&&l.amount?Q.shareOf(l.amount,1000,l.kg):0),amt:l.amount,type:l.feedTypeId,sale:l.salePrice||0,np:l.unpriced,left:Math.max(0,l.left)*(u?SC(l):1),used:0,sold:(l.sold-l.returned||0)*(u?SC(l):1),sales:!!l.sold,soldA:l.soldCost||0,parts:[],outs:[]});if(l.haul)Object.assign(o,{id:l.id,bat:l.batches[0],drv:l.driverId});S.set(o.id,o);sup.push(o)}
  for(const v of F.bills.values())inv.get(v.id).lines=v.lines.map(id=>S.get(id));
  sup.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.inv?pos(inv.get(a.inv).o):pos(a.o))-(b.inv?pos(inv.get(b.inv).o):pos(b.o))||pos(a.o)-pos(b.o));
  const given=new Map(),B0=[...F.sources.values()],bat=B0.filter(b=>b.kind=='batch').sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:x.order.get(a.id)-x.order.get(b.id));
  const pq=p=>p.kg||p.amount||(p.qty||0)*SC(F.lines.get(p.line)||{});for(const b of bat)for(const p of b.parts)given.set(p.line,(given.get(p.line)||0)+pq(p));for(const s of sup)if(s.sold>0)given.set(s.id,(given.get(s.id)||0)+s.sold);
  const waste=[];for(const w of(F.wastes||new Map()).values()){const s=S.get(w.line),kg=w.kg||w.qty*SC(w),o=mk(x.current.get(w.id)||x.recs.get(w.recId),'waste',{line:w.line,s,kg,amt:w.amount});given.set(w.line,(given.get(w.line)||0)+kg);s.outs.push(o);waste.push(o)}
  for(const b of B0){const r=x.current.get(b.id),o={t:b.kind=='batch'?'batch':'sup',id:b.id,k:b.kind=='batch'?'b':'f',date:b.date,type:b.feedTypeId,maker:b.makerId||b.supplierId||'',made:b.made,cost:b.cost,sale:b.salePrice||0,parts:[],extras:(b.extras||[]).map(e=>({name:e.name,kg:e.kg||0,price:e.price||0,amt:e.total??e.amount})),hauls:(b.hauls||[]).map(h=>({id:h.id,drv:h.driverId,amt:h.amount})),note:b.note,np:b.incomplete,per:b.perTon||0,out:b.sold,ret:b.returned,clr:b.cleared,rev:b.revenue,res:b.result,left:Math.max(0,b.left),over:b.over,uc:b.leftCost};src.set(b.id,o)}
  // نصيب كل جزء للعرض بس، بنفس تقسيم الحسابات فمجموعه تكلفة التشغيلة
  for(const b of bat)for(const p of b.parts){const l=S.get(p.line),size=l.kind=='s'?l.amt:l.kg,all=!pq(p),q=all?Math.max(0,size-given.get(p.line)):pq(p),cost=size?Q.shareOf(l.amt,l.used+q,size)-Q.shareOf(l.amt,l.used,size):0;l.used+=q;const o={line:l.id,b:b.id,q,cost,s:l,all};l.parts.push(o);src.get(b.id).parts.push(o)}
  const R=[],dist=[],ret=[],pays=[],payc=[],haul=[],D=new Map(),of=t=>C.filter(r=>r.type==t);
  const MT=id=>{const s=S.get(id);return s?.kind=='w'?s:null},kq=r=>r.qty?r.qty*SC(r):r.kg||0;
  for(const r of of('feed_sale')){const m=MT(r.source),b=m?{type:rawT(m),maker:m.sup}:src.get(r.source),o=mk(r,'dist',{cl:r.clientId,ac:ac(r),src:r.source,...(m?{raw:1,u:m.u||''}:{}),kg:kq(r),price:r.price,...trF(r.trips?.length?r.trips.map(t=>({drv:t.driverId,trip:t.routeId||'',fr:t.freight||0,kg:t.kg||0})):trsOf({drv:r.driverId,trip:r.routeId,fr:r.freight})),feed:Q.shareOf(r.price,kq(r),1000),back:0,type:b?.type,maker:b?.maker});dist.push(o);D.set(o.id,o)}dist.sort(by);
  for(const r of of('feed_return')){const d=D.get(r.saleId),kg=d.u?r.qty*SC({unit:UE[d.u]}):r.kg;d.back+=kg;const price=r.price??d.price;ret.push(mk(r,'ret',{dist:d.id,d,kg,price,cl:d.cl,ac:d.ac,src:d.src,type:d.type,raw:d.raw,u:d.u,amt:Q.shareOf(price,kg,1000)}))}ret.sort(by);
  for(const r of of('feed_payment'))pays.push(mk(r,'payS',{sup:r.supplierId,amt:r.amount}));for(const r of of('feed_collection'))payc.push(mk(r,'payC',{cl:r.clientId,ac:ac(r),amt:r.amount}));for(const r of of('feed_trip'))haul.push(mk(r,'haul',{drv:r.driverId,trip:r.routeId||'',amt:r.fare,...(r.batchId?{bat:r.batchId}:{})}));haul.sort(by);
  const misc=[...of('feed_clear').map(r=>mk(r,'clear',{src:r.source,kg:r.kg})),...of('feed_close').map(r=>mk(r,'close',{cl:r.clientId,ac:ac(r),amt:r.amount})),...of('feed_deduct').filter(r=>!x.dead.has(r.settlementId)).map(r=>mk(r,'cut',{cl:x.entities.get(r.farmId).clientId,ac:r.farmAccount?r.farmId:x.entities.get(r.farmId).clientId,amt:r.amount})),...of('feed_order').map(r=>mk(r,'ord',{cl:r.clientId,ac:ac(r),type:r.feedTypeId,kg:r.kg}))];
  waste.sort(by);R.push(...waste,...inv.values(),...sup,...bat.map(b=>({...src.get(b.id),o:x.current.get(b.id),rec:b.recId})),...dist,...ret,...pays,...payc,...haul,...misc);R.sort(by);
  const open=new Map();for(const r of of('opening_feed')){open.set(r.supplierId,r);const e=E.get(r.supplierId);if(e)e.open=r.amount}
  const ord=F.orders.map(o=>({t:'ord',id:o.id,rec:o.recId,date:o.date,cl:o.clientId,ac:ac(o),type:o.feedTypeId,kg:o.kg,left:o.left,got:o.delivered,note:o.note}));
  for(const[l,k]of[['feedItems',''],['feedOfficeItems','s']])for(const n of s.settings[l]||[])if(!items.some(i=>i.name==n))items.push({id:'item:'+n,k:'item',name:n,l,kind:k||kinds.get(n)||guess(n)});
  // وحدة الصنف من الإعدادات، واللي ليه وحدة خامة مش خدمة
  const ut=new Map((s.settings.feedUnits||[]).map(x=>[x.name,x]));for(const i of items){const x=ut.get(i.name);if(x){i.kind='w';i.u=UB[x.unit];i.g=x.grams||0}}
  // اسم اتكتب قبل كده وماهوش في القايمة يفضل قدامه
  for(const[n,kind]of kinds)if(!items.some(i=>i.name==n))items.push({id:'item:'+n,k:'item',name:n,l:'',kind});
  return X={waste,n:L.length,s,x,F,E,items,inv,S,src,sup,dist,D,ret,pays,payc,haul,R,by:new Map(R.map(r=>[r.id,r])),ord,open,farms,cl:new Map(),sp:new Map()}};
 const nm=id=>id==OFFICE?'المكتب':rawN(id)||V().E.get(id)?.name||V().items.find(i=>i.id==id)?.name||'—',bad=m=>{throw new Error(m)},need=(v,m)=>v||bad(m),rec=id=>V().by.get(id)?.rec||bad('العملية غير موجودة');
 const users=id=>{const v=V(),s=v.S.get(id),d=v.dist.find(d=>d.src==id);if(s?.parts.length)return inB(s,v.src,nm,dm);if(s?.outs.length)return outB(s,dm);return d?`موزّع منها على ${B.who(d)}`:v.ret.some(r=>r.dist==id)?'عليها مرتجع':''};
 // كلام الشاشة مكان كلام المحرك، والسؤال اللي محتاج رد بيرجع e.ask
 const wE=e=>B.who({cl:e.clientId,ac:e.farmId||e.clientId}),fA=i=>({farmId:i.ac&&i.ac!=i.cl?i.ac:null});
 // نقل حركة من حساب دورته اتقفلت: التاريخ مابيحلهاش، الدورة لازم تتفتح الأول
 const mvA=(o,i,t)=>{const a=i.ac||i.cl;if(o&&o.ac!=a&&!B.acct(o.ac).rows.some(r=>r.id==o.id))bad(`أعد فتح دورة ${B.who(o)} أولًا، ثم انقل ${t}.`)};
 const tell=e=>{const v=V(),o=(e.ids||[]).map(i=>v.R.find(r=>r.rec==i)).find(Boolean);
  if(e.code=='FUTURE')e.ask={t:'التاريخ بعد اليوم',x:dF(e.date),opt:{acceptFuture:true}};
  else if(e.code=='CONFIRM'&&e.closedDelta!=null||e.code=='NOTE')e.ask={t:'العملية في دورة مغلقة',x:e.closedDelta==null?'':(l=>`دورة ${esc(wE(e))}: <b class="n">${mo(l)}</b> ← <b class="n">${mo(l+e.closedDelta)}</b>`)(B.acct(e.farmId||e.clientId).cycles.find(c=>c.id==(v.x.recs.get(e.closeId).root||e.closeId)).left),why:1,opt:e.closedDelta==null?{}:{acceptClosed:e.closedDelta}};
  else if(e.code=='FEED_LATER')return new Error(`توجد حركة بتاريخ ${dm(e.date)}. أغلق الدورة بهذا التاريخ أو بعده.`);
  else if(e.code=='FEED_CLOSED'&&e.closeId)return new Error('ألغِ إغلاق دورة العلف أولًا، ثم أعد المحاولة.');
  else if(e.code=='FEED_CLOSED'&&!e.until)return new Error('يمكن إعادة فتح آخر دورة فقط.');
  else if(e.code=='FEED_CLOSED')return new Error(`دورة ${wE(e)} مغلقة بتاريخ ${dm(e.until)}. اختر تاريخًا بعدها.`);
  else if(e.code=='USED'&&o)return new Error(o.t=='batch'?`البند داخل في تشغيلة ${nm(o.type)} ${dm(o.date)}. ألغِ ذلك أولًا.`:o.t=='dist'?`موزّع منها على ${B.who(o)}. ألغِ ذلك أولًا.`:o.t=='waste'?'خرج من البند هالك. ألغِ ذلك أولًا.':o.t=='ret'?'التوزيع عليه مرتجع. ألغِ المرتجع أولًا.':'العملية مستخدمة في غيرها. ألغِ ذلك أولًا.');
  else if(e.code=='WASTE'&&e.max!=null)return new Error('الكمية أكبر من المتبقي من البند');
  else if(e.code=='MATERIAL')return new Error(/رجعت/.test(e.message)||e.max==null?'الكمية المرتجعة استُخدمت أو بيعت بعد رجوعها':'الكمية أكبر من المتبقي من الخامة');
  else if(e.code=='RETURN'&&e.max!=null)return new Error('الكمية أكبر من المتاح للمرتجع');
  else if(e.code=='RETURN')return new Error('التوزيع عليه مرتجع. عدّل المرتجع أو ألغِه أولًا.');
  return e};
 const go=async(steps,opt={})=>{steps=steps.filter(Boolean);if(!steps.length)return[];const{why,...o}=opt||{};try{return await host.run(steps.map(([op,input])=>({op,input:why&&(op=='edit'||op=='cancel')?{...input,note:why}:input,opts:o})))}catch(e){throw tell(e)}};
 // التعديل يبعت اللي اتغيّر بس، عشان السجل مايتمليش بنسخ زي بعض
 const ed=(id,p)=>{const r=V().by.get(id).o,ch=Object.fromEntries(Object.entries(p).filter(([k,v])=>(v??'')!==(r[k]??'')&&JSON.stringify(v)!==JSON.stringify(r[k])));return Object.keys(ch).length?['edit',{id:r.id,...ch}]:null};
 const line=l=>({name:l.item,note:N(l.note),...(l.kind=='s'?{kg:null,unit:null,qty:null,price:null,amount:N(l.amt),feedTypeId:null,salePrice:null}:{...(l.u?{kg:null,unit:UE[l.u],qty:l.u=='pc'?l.kg/1000:l.kg}:{kg:l.kg,unit:null,qty:null}),price:N(l.price),amount:null,...(l.kind=='f'?{feedTypeId:need(l.type,'اختر نوع العلف'),salePrice:N(l.sale)}:{feedTypeId:null,salePrice:null})})});
 // المبلغ المكتوب جملة من غير سعر طن مايتغيّرش لو الوزن والسعر ماتلمسوش
 const lineEd=(id,l)=>{const s=V().S.get(id),f=line(l);if(s.o.amount&&s.kg&&!l.u&&!s.u&&l.kg==s.kg&&l.price==s.price){delete f.price;delete f.amount}return f};
 // كمية التوزيع والمرتجع بوحدة البند لو خامة، وبالكيلو للعلف
 const qf=(s,kg)=>s?.kind=='w'&&s.u?{kg:null,unit:UE[s.u],qty:s.u=='pc'?kg/1000:kg}:{kg,unit:null,qty:null},qr=(s,kg)=>{const{unit,...f}=qf(s,kg);return f};
 const OP={
  invoice(i){need(i.sup,'اختر المورد');need(i.lines.length,'أضف بندًا واحدًا على الأقل');if(i.one)return i.lines.map(l=>l.id?ed(l.id,{date:i.date,supplierId:i.sup,...lineEd(l.id,l)}):['feedLine',{date:i.date,supplierId:i.sup,...line(l)}]);
   const off=l=>({date:i.date,supplierId:OFFICE,...line(l)}),mine=i.lines.filter(l=>!l.off);if(!mine.length){if(i.id)bad('كل البنود على المكتب. ألغِ الفاتورة وسجّلها بنودًا منفردة.');return i.lines.map(l=>['feedLine',off(l)])}
   if(!i.id){const id=uuid();return[['feedBill',{id,date:i.date,supplierId:i.sup,closed:!i.open,note:N(i.note)}],...i.lines.map(l=>['feedLine',l.off?off(l):{billId:id,date:i.date,...line(l)}])]}
   const v=V().inv.get(i.id),gone=v.lines.filter(l=>!i.lines.some(x=>x.id==l.id));gone.forEach(l=>{const u=users(l.id);if(u)bad(`«${l.item}» ${u}. ألغِ ذلك أولًا.`)});
   // البنود الأول والفاتورة في الآخر: تغيير تاريخها بينقل بنودها، فأرقام نسخها بتتغيّر
   return[...i.lines.map(l=>l.off?l.id?ed(l.id,{billId:null,supplierId:OFFICE,date:i.date,...lineEd(l.id,l)}):['feedLine',off(l)]:l.id?ed(l.id,lineEd(l.id,l)):['feedLine',{billId:v.id,date:v.date,...line(l)}]),...gone.map(l=>['cancel',{id:l.rec}]),ed(v.id,{date:i.date,supplierId:i.sup,closed:!i.open,note:N(i.note)})]},
  line(i){const s=V().S.get(i.id),u=users(s.id);if(i.kind!=s.kind&&u&&(s.kind=='f'||i.kind=='s'||i.kind=='f'))bad(`البند ${u}. لا يمكن تغيير نوعه.`);if((s.outs.length||s.sales)&&i.kind!='w')bad(`البند ${u}. لا يمكن تغيير نوعه.`);if(u&&i.kind=='w'&&(i.u||'')!=(s.u||''))bad(`البند ${u}. لا يمكن تغيير وحدته.`);const f=lineEd(i.id,i);return s.inv?[ed(s.id,f),ed(s.inv,{date:i.date,supplierId:i.sup})]:[ed(s.id,{...f,date:i.date,supplierId:i.sup})]},
  batch(i){need(i.type,'اختر نوع العلف');const was=i.id&&V().src.get(i.id).hauls||[],H=i.hauls||was;need(i.parts.length+(i.extras?.length||0)+(i.fee?1:0)+H.length,'أضف بندًا');const f={date:i.date,feedTypeId:i.type,makerId:N(i.maker),kg:N(i.made),salePrice:N(i.sale),note:N(i.note),parts:i.parts.map(p=>({line:p.line,...(p.kg?(u=>u?{qty:u=='pc'?p.kg/1000:p.kg}:{kg:p.kg})(V().S.get(p.line)?.u):p.amt?{amount:p.amt}:{})}))};if(i.extras?.length||i.id&&V().src.get(i.id).extras.length)f.extras=(i.extras||[]).map(e=>e.price?{name:e.name,kg:e.kg,price:e.price}:{name:e.name,amount:e.amt});if(i.id&&!i.made&&users(i.id))bad(`التشغيلة ${users(i.id)}. الكمية المنتجة مطلوبة.`);const bid=!i.id&&H.length&&uuid(),id=i.fee&&uuid();if(id)f.parts.push({line:id});return[...(id?[['feedLine',{id,date:i.date,supplierId:need(i.maker,'اختر المصنع'),name:i.fee.name,amount:i.fee.amt}]]:[]),
   // نقل المكونات حركة لوحدها مربوطة بالتشغيلة: التعديل والحذف قبلها لأن تغيير يومها بينقلهم معاها، والجديد بعدها
   ...(i.hauls?was.filter(h=>!H.some(x=>x.id==h.id)).map(h=>['cancel',{id:rec(h.id)}]):[]),...H.filter(h=>h.id).map(h=>ed(h.id,{driverId:h.drv,fare:h.amt})),
   i.id?ed(i.id,f):['feedBatch',{...(bid?{id:bid}:{}),...f}],...H.filter(h=>!h.id).map(h=>['feedTrip',{batchId:i.id||bid,driverId:need(h.drv,'اختر السائق'),fare:need(h.amt,'اكتب تكلفة النقل')}])]},
  dist(i){for(const l of i.lines)if(l.id)mvA(V().D.get(l.id),i,'التوزيع');i={...i,trs:trsOf(i)};need(i.cl,'اختر العميل');need(i.lines.length,'اختر العلف');return i.lines.map((l,j)=>{const T=j?[]:i.trs,o=l.id&&V().D.get(l.id).trs,f={date:i.date,clientId:i.cl,...fA(i),source:l.src,...qf(V().S.get(l.src),l.kg),price:l.price,note:N(i.note)};const same=JSON.stringify(T.map(t=>[t.drv,t.trip||'',t.fr||0,t.kg||0]))==JSON.stringify((o||[]).map(t=>[t.drv,t.trip||'',t.fr||0,t.kg||0]));if(!same)f.trips=T.length?T.map(t=>({driverId:t.drv,...(t.trip?{routeId:t.trip}:{}),freight:t.fr||0,...(t.kg?{kg:t.kg}:{})})):null;return l.id?ed(l.id,f):['feedSale',f]})},
  ret(i){const d=need(V().D.get(i.dist),'اختر التوزيع'),f={date:i.date,...qr(V().S.get(d.src),i.kg),price:i.price??d.price,note:N(i.note)};if(!i.id)return[['feedReturn',{saleId:d.id,...f}]];const o=V().by.get(i.id);if(o.dist==d.id&&f.price==o.price)delete f.price;return o.dist==d.id?[ed(i.id,f)]:[['cancel',{id:o.rec}],['feedReturn',{saleId:d.id,...f}]]},
  ord(i){const f={date:i.date,clientId:i.cl,...fA(i),feedTypeId:i.type,kg:i.kg,note:N(i.note)};return[i.id?ed(i.id,f):['feedOrder',f]]},
  waste(i){const s=need(V().S.get(i.line),'اختر البند'),f={date:i.date,...(s.u?{qty:s.u=='pc'?i.kg/1000:i.kg}:{kg:i.kg}),note:N(i.note)};return[i.id?ed(i.id,f):['feedWaste',{line:i.line,...f}]]},
  clear:i=>[['feedClear',{source:i.src,date:i.date}]],
  payS(i){const f={date:i.date,supplierId:i.sup,amount:i.amt,note:N(i.note)};return[i.id?ed(i.id,f):['payFeedSupplier',f]]},
  payC(i){if(i.id)mvA(V().by.get(i.id),i,'الدفعة');const f={date:i.date,clientId:i.cl,...fA(i),amount:i.amt,note:N(i.note)};return[i.id?ed(i.id,f):['feedCollect',f]]},
  haul(i){const f={date:i.date,driverId:i.drv,routeId:N(i.trip),fare:i.amt,note:N(i.note)};return[i.id?ed(i.id,f):['feedTrip',f]]},
  close(i){const c=B.acct(i.ac||i.cl),l=c.rows.at(-1);if(l&&i.date<l.date)bad(`آخر حركة بتاريخ ${dm(l.date)}. اختر تاريخًا بعدها.`);return[['closeFeedCycle',{clientId:i.cl,...fA(i),date:i.date,amount:c.left}]]}};
 const list=(l,f)=>go([['setSettings',{[l]:f(V().s.settings[l]||[])}]]);
 const nqL=()=>V().s.settings.feedHaulItems,hasN=n=>/نقل/.test(n);
 const B={OFFICE,name:nm,
  // «بند نقل» علامة على البند في الإعدادات. قبل ما المالك يغيّر أي علامة، البداية من الاسم
  nq:n=>{const L=nqL();return L?L.includes(n):hasN(n)},
  ents:k=>k=='item'?V().items:k=='maker'?[...V().E.values()].filter(e=>e.maker&&!e.off):[...V().E.values()].filter(e=>e.k==k&&!e.off),
  ent:id=>V().E.get(id)||V().items.find(i=>i.id==id),set:()=>({over:V().s.settings.feedOverPct,plus:V().s.settings.feedPlus}),putSet:o=>go([['setSettings',{...('over'in o?{feedOverPct:o.over}:{}),...(o.plus?{feedPlus:[...o.plus]}:{})}]]),
  async putEnt(e){const v=V(),n=need((e.name||'').trim(),'اكتب الاسم'),sup=e.k=='supplier'||e.k=='maker',twin=[...(e.k=='item'?v.items:v.E.values())].find(x=>(sup?x.k=='supplier':x.k==e.k)&&x.id!=e.id&&!x.off&&norm(x.name)==norm(n));
   if(twin&&!(e.k=='maker'&&!e.id&&!twin.maker))bad(twinT(e.k,twin));
   if(e.k=='item'){const l=e.kind=='s'?'feedOfficeItems':'feedItems',o=e.id&&v.items.find(i=>i.id==e.id);const us=v.s.settings.feedUnits||[],un0=us.filter(x=>x.name!=(o?.name??n)&&x.name!=n),un1=e.kind!='s'&&e.u?[...un0,{name:n,unit:UE[e.u],...(e.u=='pc'&&e.g?{grams:e.g}:{})}]:un0;if(('u'in e||o&&o.name!=n)&&JSON.stringify(us)!=JSON.stringify(un1)){if(!('u'in e)&&us.some(x=>x.name==o.name))un1.push({...us.find(x=>x.name==o.name),name:n});await go([['setSettings',{feedUnits:un1}]])}if(o&&o.l&&o.l!=l)await list(o.l,L=>L.filter(x=>x!=o.name));await list(l,L=>o&&o.l==l?L.map(x=>x==o.name?n:x):L.includes(n)?L:[...L,n]);
    // العلامة بالاسم: أول تغيير بيكتب القايمة كاملة، والاسم القديم بيفضل بعلامته لأن بنوده القديمة متسجّلة بيه
    if(e.kind=='s'){const was=B.nq(o?.name??n),on=e.nq??(o?was:hasN(n));if(on!=B.nq(n)){const L=new Set(nqL()||V().items.filter(i=>hasN(i.name)).map(i=>i.name));on?L.add(n):L.delete(n);await go([['setSettings',{feedHaulItems:[...L]}]])}}return'item:'+n}
   const id=e.id||twin?.id||uuid(),old=v.E.get(id),K={client:'client',driver:'driver',supplier:'feed_supplier',maker:'feed_supplier',type:'feed_type',trip:'route'},steps=[];
   if(e.k=='trip'&&!e.price)bad('اكتب سعر الرحلة');
   // رقم هاتف العميل الجديد من الإضافة السريعة: أرقام بس، والدولي المصري بيبقى محلي
   const ph=['client','driver'].includes(e.k)&&e.phone!=null?String(e.phone).replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[^\p{L}\d+\/]/gu,'').replace(/^(?:\+|00)20(?=\d{8,10}$)/,'0'):'';if(ph&&!/^\+?\d{5,15}$/.test(ph))bad('رقم الهاتف غير صحيح. اكتب رقمًا واحدًا، أرقام فقط.');
   if(!old||old.name!=n||(ph&&old.phone!=ph)||(e.k=='maker'&&!old.maker)||(e.k=='trip'&&old.price!=e.price))steps.push(['setEntity',{entityId:id,kind:K[e.k],name:n,...(ph?{phone:ph}:{}),...(e.k=='maker'?{maker:true}:{}),...(e.k=='trip'?{business:'feed',fare:e.price,...(old||B.ents('trip').length?{}:{isDefault:true})}:{})}]);
   if(e.k=='supplier'&&e.open!=null){const r=v.open.get(id);if(r&&r.amount!=e.open)steps.push(['edit',{id:r.id,amount:e.open}]);else if(!r&&e.open)steps.push(['openFeed',{supplierId:id,amount:e.open}])}
   await go(steps);return id},
  async offEnt(id){const i=V().items.find(i=>i.id==id);if(i){if(i.l)await list(i.l,L=>L.filter(x=>x!=i.name));return}const e=V().x.entities.get(id);await go([['setEntity',{entityId:id,kind:e.kind,archived:true}]])},
  onEnt:id=>go([['setEntity',{entityId:id,kind:V().x.entities.get(id).kind,archived:false}]]),hidden:k=>[...V().E.values()].filter(e=>e.off&&(k=='maker'?e.maker:e.k==k)),
  grp:id=>V().x.recs.get(id)?.opId||id,
  run:async(op,i,opt)=>go(OP[op](i),opt),
  async cancel(id,opt){const r=V().by.get(id),u=r.t=='inv'?r.lines.map(l=>users(l.id)&&`«${l.item}» ${users(l.id)}`).find(Boolean):users(id);if(u)bad(noX(u));return go([['cancel',{id:r.rec}]],opt)},
  undo:async()=>{const opId=V().x.lastOp;if(opId)return go([['undo',{opId}]])},
  wastes:()=>V().waste,
  rec:id=>V().S.get(id)||V().inv.get(id)||V().src.get(id)||V().D.get(id)||V().by.get(id),voids(){const x=V().x,g=id=>x.current.get(id)||[...x.recs.values()].filter(r=>(r.root||r.id)==id).at(-1);return[...x.recs.values()].filter(r=>r.type=='void').map(v=>x.recs.get(v.voidOf)).filter(r=>['feed_line','feed_sale','feed_return'].includes(r?.type)).map(r=>{const t={feed_line:'sup',feed_sale:'dist',feed_return:'ret'}[r.type],b=r.billId&&g(r.billId),d=t=='ret'?g(r.saleId):r,s=t!='sup'&&g(d.source),m=s&&s.type=='feed_line'&&!s.feedTypeId&&s,p=r.price??d.price??0,kind=r.feedTypeId?'f':r.kg||r.qty?'w':'s',u=r.qty?UB[r.unit||m.unit]:'',kg=u?r.qty*SC({unit:UE[u]}):r.kg||0;return{t,...(u?{u}:{}),date:b?b.date:r.date,item:r.name||'علف جاهز',kind,type:t=='sup'?r.feedTypeId:m?rawT({u,item:m.name}):s?.feedTypeId,sup:b?b.supplierId:r.supplierId,cl:d.clientId,ac:d.farmId||d.clientId,kg,price:p,amt:r.amount||Q.shareOf(p,kg,1000)}})},type:id=>V().by.get(id)?.t,line:id=>V().S.get(id),invoice:id=>V().inv.get(id),source:id=>V().src.get(id)||(s=>s?.kind=='w'?matS(s):undefined)(V().S.get(id)),mats:()=>V().sup.filter(s=>s.kind=='w').map(matS),dist:id=>V().D.get(id),
  supply:()=>V().sup,invoices:()=>[...V().inv.values()].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:V().x.order.get(a.id)-V().x.order.get(b.id)),sources:()=>[...V().src.values()].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:V().x.order.get(a.id)-V().x.order.get(b.id)),dists:()=>V().dist,rets:()=>V().ret,orders:()=>V().ord,hauls:()=>V().haul,log:()=>V().R.filter(r=>!r.bat&&(r.t!='sup'||!r.inv)).reverse(),recs:()=>V().R,
  free:ex=>V().sup.filter(s=>s.kind!='f').map(s=>({...s,left:s.left+sum(s.parts.filter(p=>p.b==ex),p=>p.q)})).filter(s=>s.left>0||s.parts.some(p=>p.b==ex)),
  needs:()=>Q.feedOrderTotals(V().s).map(o=>({type:o.feedTypeId,kg:o.kg,n:o.orders,have:sum([...V().src.values()].filter(s=>s.type==o.feedTypeId),s=>s.left)})),
  suppliers:()=>[{id:OFFICE,name:'المكتب',k:'supplier'},...[...V().E.values()].filter(e=>e.k=='supplier')].map(e=>({...e,...B.supplier(e.id)})).filter(e=>!e.off||e.bal),
  supplier(id){const v=V();if(v.sp.has(id))return v.sp.get(id);const f=Q.feedSupplier(v.s,id),op=v.open.get(id)?.amount||0;let a=op;const o={id,rows:[...(op?[{t:'open',date:'',amt:op,after:op}]:[]),...f.rows.filter(r=>r.type!='opening_feed').map(r=>{const k=v.by.get(r.line||v.x.recs.get(r.id).root||r.id);return{t:k.t,id:k.id,date:r.date,amt:r.amount,after:id==OFFICE?0:a+=r.amount,r:k}})],total:f.supplied,paid:f.paid,bal:id==OFFICE?0:f.closing};v.sp.set(id,o);return o},
  farms:cl=>V().farms.get(cl)||[],
  acct(id){const v=V();if(v.cl.has(id))return v.cl.get(id);const f=Q.feedClient(v.s,id),mk=(c,i)=>({rows:f.rows.filter(r=>r.cycle==i&&r.type!='feed_close').map(r=>{const k=v.by.get(v.x.recs.get(r.id).root||r.id),g=r.type=='feed_sale'?1:r.type=='feed_return'?-1:0;return{t:k.t,id:k.id,date:r.date,raw:k.raw,u:k.u,kg:g*(k.kg||0),feed:g*(r.amount||0),fr:r.freight||0,pay:k.t=='payC'?r.info:0,cut:k.t=='cut'?r.info:0,after:r.taken,r:k}}),kg:c.kg,rawA:c.materials||0,rawK:Math.round((c.materialGrams||0)/1000),feed:c.amount,fr:c.freight,back:c.returnedKg,pay:c.paid,cut:c.deducted,total:c.total,left:c.left}),no={kg:0,materials:0,materialGrams:0,amount:0,freight:0,returnedKg:0,paid:0,deducted:0,total:0,left:0};
   const cs=f.cycles.map(mk),n=f.cycles.at(-1),live=n&&!n.end?cs.at(-1):mk(no,-1),o={id,...live,cycles:cs.filter((c,i)=>f.cycles[i].end).map((c,i)=>({...c,closed:f.cycles[i].end,on:f.cycles[i].closedOn,id:v.x.recs.get(f.cycles[i].closeId).root||f.cycles[i].closeId}))};v.cl.set(id,o);return o},
  clients:()=>B.ents('client').map(e=>({...e,...B.client(e.id)})),
  ignore:(a,on)=>go([on?['ignoreAlert',{key:a.ig.key,print:a.ig.print}]:['showAlert',{key:a.ig.key}]]),
  trips:id=>Q.feedTrips(V().s,id?{saleId:id}:{}).map(t=>({st:t.status,key:t.id||`${t.saleId}/${t.driverId}/${t.freight}`,id:t.id,sale:t.saleId,cl:t.clientId,ac:t.farmId||t.clientId,drv:t.driverId,trip:t.routeId||'',fr:t.freight,date:t.date,...(t.was?{was:{fr:t.was.freight,date:t.was.date}}:{})})).reverse(),
  // كل الرحلات في عملية واحدة، فالتراجع بيرجّعها كلها
  tripAll:L=>go(L.map(t=>['confirmFeedTrip',{saleId:t.sale,driverId:t.drv,freight:t.fr}])),
  tripDo:(k,t)=>go([k=='fix'?['fixFeedTrip',{id:t.id}]:k=='back'?['cancel',{id:t.id}]:[k=='ok'?'confirmFeedTrip':'dismissFeedTrip',{saleId:t.sale,driverId:t.drv,freight:t.fr}]]),
  net(a='',b='9999'){const v=V(),x=Q.feedNet(v.s,{from:a,to:b}),I=d=>d.date>=a&&d.date<=b;return{sold:x.sales,back:x.returns,dist:x.distribution,supply:x.supply,office:x.office,net:x.net,fr:x.freight,kg:sum(v.dist.filter(d=>I(d)&&!d.raw),d=>d.kg)-sum(v.ret.filter(d=>I(d)&&!d.raw),d=>d.kg),rawA:x.materials||0,np:v.sup.filter(s=>s.np&&I(s)).length,unsold:x.stock.feed,raw:{...x.stock.materials,pc:sum(v.sup.filter(s=>s.u=='pc'&&s.date<=b),s=>s.left/1000)},making:x.stock.making,waste:x.waste||0,val:Q.feedStock(v.s,{to:b})}},
  alerts(ig){const v=V(),{know,confirm}=Q.feedAlerts(v.s),T=k=>((ig?know.ignored:know.items)||[]).filter(i=>i.kind==k),s=id=>v.src.get(id),l=id=>v.S.get(id);const L=[...T('feed_over').map(i=>({ig:i,k:'over',id:i.id,t:`${nm(s(i.id).type)} · ${dm(s(i.id).date)}`,x:`الموزّع يزيد ${tn(i.over)} طن عن المنتج`})),...T('feed_line_over').map(i=>({ig:i,k:'line',id:i.id,t:l(i.id).item,x:`المستخدم والمباع يزيد ${i.unit=='money'?mo(i.over):i.unit=='piece'?`${i.over} وحدة`:l(i.id).u=='kg'?qU(l(i.id),i.over):tn(i.over)+' طن'} عن البند`}))];return ig?L:[...L,...confirm.items.filter(i=>i.kind=='feed_unpriced').map(i=>({k:'np',id:i.id,t:i.name||'علف جاهز',x:`بدون سعر · ${nm(i.supplierId)} ${dm(i.date)}`})),...B.sources().filter(b=>b.k=='b'&&!b.made).map(b=>({k:'made',id:b.id,t:`تشغيلة ${nm(b.type)} ${dm(b.date)}`,x:'بدون كمية منتجة، ولا تظهر في التوزيع'}))]}};
 return accB(B)}
