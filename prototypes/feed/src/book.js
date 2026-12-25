// حساب النموذج على سجل إضافة فقط. الحساب الحقيقي في محرك PR 1، والملف ده بيتشال وقت التركيب.
// نفس الدوال هي كل اللي الشاشات بتناديه، فتغيير المصدر مابيلمسش الشاشات.
const OFFICE='OFFICE';
function makeBook(data,onSave=()=>{}){
 const db=data;let X;
 const bad=m=>{throw new Error(m)};
 function calc(){
  const cur=new Map(),pos=new Map(),dead=new Set();
  db.L.forEach((r,i)=>{if(r.void){dead.add(r.void);return}const k=r.rep||r.id;if(!pos.has(k))pos.set(k,i);dead.delete(k);cur.set(k,{...r,id:k})});
  dead.forEach(k=>cur.delete(k));
  const R=[...cur.values()].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:pos.get(a.id)-pos.get(b.id)),by=t=>R.filter(r=>r.t==t),E=new Map(db.E.map(e=>[e.id,e]));
  const inv=new Map(by('inv').map(v=>[v.id,{...v,lines:[],amt:0}]));
  const sup=[];for(const r of by('sup')){const v=r.inv&&inv.get(r.inv);if(r.inv&&!v)continue;const amt=r.kind=='s'?r.amt||0:lineAmt(r.kg||0,r.price||0),s={...r,date:v?v.date:r.date,sup:v?v.sup:r.sup,amt,np:!amt,used:0,left:r.kind=='s'?amt:r.kg||0,parts:[]};sup.push(s);if(v){v.lines.push(s);v.amt+=amt}}
  sup.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:pos.get(a.inv||a.id)-pos.get(b.inv||b.id)||pos.get(a.id)-pos.get(b.id));
  const S=new Map(sup.map(s=>[s.id,s])),src=new Map();
  // جزء من بند: بالوزن للخامة وبالمبلغ للخدمة. آخر جزء بياخد باقي القروش
  const part=(p,b)=>{const s=S.get(p.line);if(!s)return null;const q=s.kind=='s'?(p.amt??Math.max(0,s.left)):p.kg,was=sum(s.parts,x=>x.cost),whole=s.kind=='s'?s.amt:s.kg,cost=s.kind=='s'?q:s.used+q>=whole&&s.used<whole?s.amt-was:Math.round(s.amt*q/(whole||1));s.used+=q;s.left=whole-s.used;const o={line:s.id,b:b.id,q,cost,s,all:s.kind=='s'&&p.amt==null};s.parts.push(o);return o};
  for(const b of by('batch')){const parts=b.parts.map(p=>part(p,b)).filter(Boolean),cost=sum(parts,p=>p.cost);src.set(b.id,{id:b.id,k:'b',date:b.date,type:b.type,maker:b.maker,made:b.made||0,cost,sale:b.sale||0,parts,note:b.note,np:parts.some(p=>p.s.np)||!parts.length})}
  for(const s of sup)if(s.kind=='f')src.set(s.id,{id:s.id,k:'f',date:s.date,type:s.type,maker:s.sup,made:s.kg,cost:s.amt,sale:s.sale||0,parts:[],np:s.np});
  for(const b of src.values()){b.per=b.made?Math.round(b.cost*1000/b.made):0;b.out=0;b.ret=0;b.clr=0;b.rev=0}
  const dist=by('dist').map(d=>({...d,feed:lineAmt(d.kg,d.price),fr:d.fr||0,back:0})),D=new Map(dist.map(d=>[d.id,d]));
  dist.forEach(d=>{const b=src.get(d.src);if(b){b.out+=d.kg;b.rev+=d.feed;d.type=b.type;d.maker=b.maker}});
  const ret=by('ret').map(r=>{const d=D.get(r.dist);if(!d)return null;const price=r.price??d.price,o={...r,price,cl:d.cl,src:d.src,type:d.type,amt:lineAmt(r.kg,price),d};d.back+=r.kg;const b=src.get(d.src);if(b){b.ret+=r.kg;b.rev-=o.amt}return o}).filter(Boolean);
  by('clear').forEach(c=>{const b=src.get(c.src);if(b)b.clr+=c.kg});
  for(const b of src.values()){const l=b.made-b.out+b.ret-b.clr;b.left=b.made?Math.max(0,l):0;b.over=b.made?Math.max(0,-l):0;b.uc=b.made?Math.round(b.cost*b.left/b.made):0}
  // الطلب بينقص بأي توزيع اتسجّل بعده لنفس العميل ونفس النوع، والأقدم الأول
  const ord=by('ord').map(o=>({...o,left:o.kg,got:0}));
  [...dist].sort((a,b)=>pos.get(a.id)-pos.get(b.id)).forEach(d=>{let q=d.kg;for(const o of ord)if(q&&o.left&&o.cl==d.cl&&o.type==d.type&&pos.get(o.id)<pos.get(d.id)){const x=Math.min(q,o.left);o.left-=x;o.got+=x;q-=x}});
  X={R,pos,E,inv,sup,S,src,dist,D,ret,ord,pays:by('payS'),payc:by('payC'),haul:by('haul'),close:by('close'),clear:by('clear'),cut:by('cut')};
 }
 calc();
 const nm=id=>id==OFFICE?'المكتب':X.E.get(id)?.name||'—';
 const push=recs=>{const op=uid(),n=db.L.length;db.L.push(...recs.map(r=>({id:uid(),op,at:Date.now(),...r})));try{calc()}catch(e){db.L.length=n;calc();throw e}onSave();return op};
 const need=(v,m)=>v||bad(m);
 const users=id=>{const s=X.S.get(id),b=X.src.get(id);return s?.parts.length?`داخل في تشغيلة ${nm(X.src.get(s.parts[0].b).type)} ${dm(X.src.get(s.parts[0].b).date)}`:b&&X.dist.some(d=>d.src==id)?`موزّع منها على ${nm(X.dist.find(d=>d.src==id).cl)}`:X.D.has(id)&&X.ret.some(r=>r.dist==id)?'عليها مرتجع':''};
 // العميل اتقفلت دورته: مافيش حركة بتاريخ أقدم من القفل
 const ask=a=>{throw Object.assign(new Error(a.t),{ask:a})},inC=(cl,date,p)=>X.close.filter(c=>c.cl==cl&&(c.date<date||c.date==date&&X.pos.get(c.id)<p)).length,val=r=>!r?0:r.t=='dist'?lineAmt(r.kg,r.price)+(r.fr||0):r.t=='ret'?-lineAmt(r.kg,r.price??X.D.get(r.dist).price):-r.amt,clO=r=>r.cl||X.D.get(r.dist)?.cl;
 const cyc=(r,old,opt)=>{const cl=clO(r||old),all=X.close.filter(c=>c.cl==cl),p=old?X.pos.get(old.id):1e9,at=r?inC(cl,r.date,p):inC(cl,old.date,p),no=c=>bad(`دورة ${nm(cl)} مغلقة بتاريخ ${dm(c.date)}. اختر تاريخًا بعدها.`);if(!old||clO(old)!=cl){if(at<all.length)no(all.at(-1));if(old&&inC(clO(old),old.date,p)<X.close.filter(c=>c.cl==clO(old)).length)bad('العملية في دورة مغلقة، ولا يمكن تغيير العميل');return}const w=inC(cl,old.date,p);if(w!=at)no(all[Math.min(w,at)]);if(w<all.length){const x=val(r)-val(old)-(r&&old.t=='dist'?sum(X.R.filter(b=>b.t=='ret'&&b.dist==old.id&&b.price==null),b=>lineAmt(b.kg,r.price)-lineAmt(b.kg,old.price)):0);if(x&&opt?.acceptClosed!==x)ask({t:'العملية في دورة مغلقة',x:(l=>`دورة ${esc(nm(cl))}: <b class="n">${mo(l)}</b> ← <b class="n">${mo(l+x)}</b>`)(B.client(cl).cycles.find(c=>c.id==all[w].id).left),why:1,opt:{acceptClosed:x}})}};
 const OP={
  invoice(i){need(i.sup,'اختر المورد');need(i.lines.length,'أضف بندًا واحدًا على الأقل');const out=[],vid=i.one?'':i.id||uid(),old=i.id?i.one?[X.S.get(i.id)]:X.inv.get(i.id).lines:[];
   if(!i.one)out.push({...(i.id?{rep:i.id}:{id:vid}),t:'inv',date:i.date,sup:i.sup,open:!!i.open,note:i.note||''});
   old.filter(l=>!i.lines.some(x=>x.id==l.id)).forEach(l=>{const u=users(l.id);if(u)bad(`«${l.item}» ${u}. ألغِ ذلك أولًا.`);out.push({t:'void',void:l.id,date:i.date})});
   if(!i.one&&!i.lines.some(l=>!l.off)){if(i.id)bad('كل البنود على المكتب. ألغِ الفاتورة وسجّلها بنودًا منفردة.');out.length=0}
   i.lines.forEach(l=>{if(l.kind!='s'&&!(l.kg>0))bad(`اكتب وزن «${l.item}»`);if(l.kind=='f'&&!l.type)bad('اختر نوع العلف');const x={t:'sup',date:i.date,item:l.item,kind:l.kind,note:l.note||'',...(l.kind=='s'?{amt:l.amt||0}:{kg:l.kg,price:l.price||0}),...(l.kind=='f'?{type:l.type,sale:l.sale||0}:{}),...(l.off?{sup:OFFICE}:i.one?{sup:i.sup}:{inv:vid})};out.push(l.id?{...x,rep:l.id}:x)});return out},
  line(i){const s=need(X.S.get(i.id),'البند غير موجود');if(i.kind!='s'&&!(i.kg>0))bad('اكتب الوزن');const o=[];if(s.inv&&(i.date!=s.date||i.sup!=s.sup)){const v=X.inv.get(s.inv);o.push({t:'inv',rep:v.id,date:i.date,sup:i.sup,open:v.open,note:v.note})}if(i.kind=='s'&&s.kind!='s'&&s.parts.length)bad(`البند ${users(s.id)}. لا يمكن تحويله إلى خدمة.`);if(s.kind=='f'&&i.kind!='f'&&users(s.id))bad(`البند ${users(s.id)}.`);
   o.push({t:'sup',rep:s.id,date:i.date,item:i.item,kind:i.kind,note:i.note||'',...(i.kind=='s'?{amt:i.amt||0}:{kg:i.kg,price:i.price||0}),...(i.kind=='f'?{type:need(i.type,'اختر نوع العلف'),sale:i.sale||0}:{}),...(s.inv?{inv:s.inv}:{sup:i.sup})});return o},
  batch(i){need(i.type,'اختر نوع العلف');need(i.parts.length,'أضف بندًا من التوريد');const fee=i.fee&&{id:uid(),t:'sup',date:i.date,item:'أجرة تصنيع',kind:'s',amt:i.fee,sup:X.E.get(i.maker).sup};const x={t:'batch',date:i.date,type:i.type,maker:i.maker||'',parts:i.parts.map(p=>{const s=X.S.get(p.line);return s.kind=='s'?{line:p.line,...(p.amt==null?{}:{amt:p.amt})}:{line:p.line,kg:need(p.kg,`اكتب كمية «${s.item}»`)}}),made:i.made||0,sale:i.sale||0,note:i.note||''};if(fee)x.parts.push({line:fee.id});if(i.id&&!x.made&&users(i.id))bad(`التشغيلة ${users(i.id)}. الكمية المنتجة مطلوبة.`);return[...(fee?[fee]:[]),i.id?{...x,rep:i.id}:x]},
  dist(i){need(i.cl,'اختر العميل');need(i.lines.length,'اختر العلف');return i.lines.map((l,j)=>{need(l.kg>0,'اكتب الكمية');need(l.price>0,'اكتب سعر الطن');const x={t:'dist',date:i.date,cl:i.cl,src:l.src,kg:l.kg,price:l.price,note:i.note||'',...(!j&&i.drv?{drv:i.drv,trip:i.trip||'',fr:i.fr||0}:{})};return l.id?{...x,rep:l.id}:x})},
  ret(i){const d=need(X.D.get(i.dist),'اختر التوزيع');need(i.kg>0,'اكتب الكمية المرتجعة');const was=i.id?X.ret.find(r=>r.id==i.id).kg:0;if(i.kg>d.kg-d.back+was)bad(`الموزّع ${tn(d.kg-d.back+was)} طن فقط`);const x={t:'ret',date:i.date,dist:i.dist,kg:i.kg,price:i.price==null||i.price==d.price?null:i.price,note:i.note||''};return[i.id?{...x,rep:i.id}:x]},
  ord(i){need(i.cl,'اختر العميل');need(i.type,'اختر نوع العلف');need(i.kg>0,'اكتب الكمية');const x={t:'ord',date:i.date,cl:i.cl,type:i.type,kg:i.kg,note:i.note||''};return[i.id?{...x,rep:i.id}:x]},
  clear(i){const b=X.src.get(i.src);return[{t:'clear',date:i.date,src:i.src,kg:b.left}]},
  payS(i){need(i.sup,'اختر المورد');need(i.amt>0,'اكتب المبلغ');const x={t:'payS',date:i.date,sup:i.sup,amt:i.amt,note:i.note||''};return[i.id?{...x,rep:i.id}:x]},
  payC(i){need(i.cl,'اختر العميل');need(i.amt>0,'اكتب المبلغ');const x={t:'payC',date:i.date,cl:i.cl,amt:i.amt,note:i.note||''};return[i.id?{...x,rep:i.id}:x]},
  haul(i){need(i.drv,'اختر السائق');need(i.amt>0,'اكتب الأجرة');const x={t:'haul',date:i.date,drv:i.drv,trip:i.trip||'',amt:i.amt,note:i.note||''};return[i.id?{...x,rep:i.id}:x]},
  close(i){need(i.cl,'اختر العميل');const l=B.client(i.cl).rows.at(-1);if(l&&i.date<l.date)bad(`آخر حركة بتاريخ ${dm(l.date)}. اختر تاريخًا بعدها.`);return[{t:'close',date:i.date,cl:i.cl,amt:B.client(i.cl).left}]}};
 const B={OFFICE,name:nm,
  ents:k=>db.E.filter(e=>e.k==k&&!e.off),ent:id=>X.E.get(id),set:()=>db.set,
  putSet(o){Object.assign(db.set,o);onSave()},
  putEnt(e){const n=(e.name||'').trim();need(n,'اكتب الاسم');if(db.E.some(x=>x.k==e.k&&x.id!=e.id&&!x.off&&norm(x.name)==norm(n)))bad(twinT(e.k,db.E.find(x=>x.k==e.k&&x.id!=e.id&&!x.off&&norm(x.name)==norm(n))));const o=e.id&&db.E.find(x=>x.id==e.id);if(o){Object.assign(o,e,{name:n});if(o.k=='maker'&&o.sup)db.E.find(x=>x.id==o.sup).name=n}else{e={open:0,...e,id:uid(),name:n};db.E.push(e);if(e.k=='maker'){const s=db.E.find(x=>x.k=='supplier'&&norm(x.name)==norm(n))||{id:uid(),k:'supplier',name:n,open:0};if(!db.E.includes(s))db.E.push(s);e.sup=s.id}}calc();onSave();return(o||e).id},
  offEnt(id){const e=db.E.find(x=>x.id==id);e.off=1;calc();onSave()},hidden:k=>db.E.filter(e=>e.off&&e.k==k),onEnt(id){delete db.E.find(x=>x.id==id).off;calc();onSave()},
  run(op,i,opt){if(i.date>today()&&!opt?.acceptFuture&&X.R.find(r=>r.id==i.id)?.date!=i.date)ask({t:'التاريخ بعد اليوم',x:dF(i.date),opt:{acceptFuture:true}});const L=OP[op](i);if(['dist','ret','payC'].includes(op))L.forEach(r=>cyc(r,r.rep&&X.R.find(o=>o.id==r.rep),opt));return push(opt?.why?L.map(r=>r.rep?{...r,note:opt.why}:r):L)},
  cancel(id,opt){const r=X.R.find(x=>x.id==id),u=r.t=='inv'?X.inv.get(id).lines.map(l=>users(l.id)&&`«${l.item}» ${users(l.id)}`).find(Boolean):users(id);if(u)bad(`${u}. ألغِ ذلك أولًا.`);if(['dist','ret','payC'].includes(r.t))cyc(null,r,opt);return push([{t:'void',void:id,date:today(),note:opt?.why||''}])},
  undo(){const l=db.L.at(-1);if(!l)return;const n=db.L.findIndex(r=>r.op==l.op);db.L.length=n;calc();onSave()},
  rec:id=>X.S.get(id)||X.inv.get(id)||X.src.get(id)||X.D.get(id)||X.R.find(r=>r.id==id),
  // الملغي للعرض بس، من غير أثر على أي رقم. اللي اتراجع عنه مش هنا
  voids(){const by=new Map();db.L.forEach(r=>{if(!r.void)by.set(r.rep||r.id,{...by.get(r.rep||r.id),...r})});return db.L.filter(r=>r.void).map(v=>by.get(v.void)).filter(r=>['sup','dist','ret'].includes(r?.t)).map(r=>{const v=r.inv&&by.get(r.inv),d=r.t=='ret'?by.get(r.dist):r,p=r.price??d.price;return{t:r.t,date:v?v.date:r.date,item:r.item,kind:r.kind,type:r.t=='sup'?r.type:X.src.get(d.src)?.type||by.get(d.src)?.type,sup:v?v.sup:r.sup,cl:d.cl,kg:r.kg||0,price:p||0,amt:r.kind=='s'?r.amt||0:lineAmt(r.kg||0,p||0)}})},
  type:id=>X.R.find(r=>r.id==id)?.t,line:id=>X.S.get(id),invoice:id=>X.inv.get(id),source:id=>X.src.get(id),
  supply:()=>X.sup,invoices:()=>[...X.inv.values()],sources:()=>[...X.src.values()].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:X.pos.get(a.id)-X.pos.get(b.id)),dists:()=>X.dist,rets:()=>X.ret,orders:()=>X.ord,hauls:()=>X.haul,log:()=>X.R.filter(r=>r.t!='sup'||!r.inv).map(r=>r).reverse(),recs:()=>X.R,
  dist:id=>X.D.get(id),
  // بنود لسه ليها باقي يدخل تشغيلة. except: التشغيلة اللي بتتعدّل، فاللي فيها يرجع للباقي
  free:except=>X.sup.filter(s=>s.kind!='f').map(s=>{const mine=sum(s.parts.filter(p=>p.b==except),p=>p.q);return{...s,left:s.left+mine}}).filter(s=>s.left>0||s.parts.some(p=>p.b==except)),
  needs(){const m=new Map();X.ord.forEach(o=>{if(o.left){const x=m.get(o.type)||m.set(o.type,{type:o.type,kg:0,n:0}).get(o.type);x.kg+=o.left;x.n++}});return[...m.values()].map(x=>({...x,have:sum([...X.src.values()].filter(s=>s.type==x.type),s=>s.left)})).sort((a,b)=>b.kg-a.kg)},
  suppliers:()=>[{id:OFFICE,name:'المكتب',k:'supplier'},...db.E.filter(e=>e.k=='supplier')].map(e=>({...e,...B.supplier(e.id)})).filter(e=>!e.off||e.bal),
  supplier(id){const e=X.E.get(id),R=[...(e?.open?[{t:'open',date:'',amt:e.open}]:[]),...[...X.sup.filter(s=>s.sup==id).map(s=>({t:'sup',id:s.id,date:s.date,amt:s.amt,r:s})),...X.pays.filter(p=>p.sup==id).map(p=>({t:'payS',id:p.id,date:p.date,amt:-p.amt,r:p}))].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:X.pos.get(a.id)-X.pos.get(b.id))];let a=0;R.forEach(r=>r.after=a+=r.amt);const total=sum(R.filter(r=>r.t=='sup'),r=>r.amt);return{id,rows:R,total,paid:-sum(R.filter(r=>r.t=='payS'),r=>r.amt),bal:id==OFFICE?0:a}},
  // حساب العلف عند العميل: «أخد» = علف + نقل − مرتجع. الدفع والخصم سطور لوحدها
  client(id){const ev=[...X.dist.filter(d=>d.cl==id).map(d=>({t:'dist',id:d.id,date:d.date,kg:d.kg,feed:d.feed,fr:d.fr,r:d})),...X.ret.filter(r=>r.cl==id).map(r=>({t:'ret',id:r.id,date:r.date,kg:-r.kg,feed:-r.amt,fr:0,r})),...X.payc.filter(p=>p.cl==id).map(p=>({t:'payC',id:p.id,date:p.date,kg:0,feed:0,fr:0,pay:p.amt,r:p})),...X.cut.filter(p=>p.cl==id).map(p=>({t:'cut',id:p.id,date:p.date,kg:0,feed:0,fr:0,cut:p.amt,r:p})),...X.close.filter(c=>c.cl==id).map(c=>({t:'close',id:c.id,date:c.date,r:c}))].sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:X.pos.get(a.id)-X.pos.get(b.id));
   const mkC=()=>({rows:[],kg:0,feed:0,fr:0,back:0,pay:0,cut:0}),cs=[];let c=mkC();for(const e of ev){if(e.t=='close'){cs.push({...c,total:c.feed+c.fr,left:c.feed+c.fr-c.pay-c.cut,on:e.r.amt,closed:e.date,id:e.id});c=mkC();continue}c.rows.push(e);c.kg+=e.kg;c.feed+=e.feed;c.fr+=e.fr;if(e.t=='ret')c.back-=e.kg;c.pay+=e.pay||0;c.cut+=e.cut||0;e.after=c.feed+c.fr}
   return{id,...c,total:c.feed+c.fr,left:c.feed+c.fr-c.pay-c.cut,cycles:cs}},
  clients:()=>db.E.filter(e=>e.k=='client'&&!e.off).map(e=>({...e,...B.client(e.id)})),
  net(a='',b='9999'){if(b<today()&&X.R.some(r=>r.date>b)){const o=makeBook({E:db.E,set:db.set,L:X.R.filter(r=>r.date<=b)});return o.net(a)}const inR=d=>d>=a&&d<=b,sold=sum(X.dist.filter(d=>inR(d.date)),d=>d.feed),back=sum(X.ret.filter(d=>inR(d.date)),d=>d.amt),supply=sum(X.sup.filter(s=>inR(s.date)),s=>s.amt),office=sum(X.sup.filter(s=>inR(s.date)&&s.sup==OFFICE),s=>s.amt),src=[...X.src.values()],raw=X.sup.filter(s=>s.kind=='w'&&s.left>0);
   return{sold,back,dist:sold-back,supply,office,net:sold-back-supply,kg:sum(X.dist.filter(d=>inR(d.date)),d=>d.kg)-sum(X.ret.filter(d=>inR(d.date)),d=>d.kg),fr:sum(X.dist.filter(d=>inR(d.date)),d=>d.fr),np:X.sup.filter(s=>s.np&&inR(s.date)).length,unsold:{kg:sum(src,s=>s.left),cost:sum(src,s=>s.uc)},raw:{kg:sum(raw,s=>s.left),cost:sum(raw,s=>s.amt-sum(s.parts,p=>p.cost))},making:sum(src,s=>s.made?0:s.cost)}},
  alerts(){const p=db.set.over,o=[];for(const s of X.src.values())if(s.over>s.made*p/100)o.push({k:'over',id:s.id,t:`${nm(s.type)} · ${dm(s.date)}`,x:`الموزّع يزيد ${tn(s.over)} طن عن المنتج`});X.sup.filter(s=>s.np).forEach(s=>o.push({k:'np',id:s.id,t:s.item,x:`بدون سعر · ${nm(s.sup)} ${dm(s.date)}`}));X.haul.filter(h=>!X.sup.some(s=>s.sup==OFFICE&&s.date==h.date)).forEach(h=>o.push({k:'haul',id:h.id,t:`رحلة مكونات · ${nm(h.drv)}`,x:`${dm(h.date)} · لا يوجد بند نقل في التوريد`}));[...X.src.values()].filter(s=>s.k=='b'&&!s.made).forEach(s=>o.push({k:'made',id:s.id,t:`تشغيلة ${nm(s.type)} ${dm(s.date)}`,x:'بدون كمية منتجة، ولا تظهر في التوزيع'}));return o}};
 return B}
