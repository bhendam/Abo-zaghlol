// ---- المدخل الوحيد لأرقام التقارير ----
// كل رقم في التقارير بييجي من BK أو من X.live. هنا نسخة النموذج، والبرنامج الحقيقي بيحط مكانها figures.js اللي بيقرا من المحرك
// المبالغ بوحدة unit: النموذج بالجنيه (1)، والمحرك بالقروش (100). القسمة وقت العرض بس، عشان الجمع يفضل أعداد صحيحة
const p$=v=>m$(v/BK.unit+0),ps=v=>(v>0?'+':'−')+p$(Math.abs(v)),cF=c=>c&&(c.ct||c.c=='bk')?m$:p$;
const BK=(()=>{
const cashAt=d=>{const o={};for(const r of X.live)if(r.date<=d)(EFF[r.type]?.(r)||[]).forEach(([a,v])=>o[a]=(o[a]||0)+v);return o};
const ed4=(a,b)=>{const by=new Map(db.L.map(r=>[r.id,r]));return db.L.filter(r=>(r.rep||r.void)&&r.at).map(e=>({e,o:by.get(e.rep||e.void)})).filter(({e,o})=>o&&o.type!='no'&&!e.cf&&mk(new Date(e.at))>=a&&mk(new Date(e.at))<=b&&o.date<a&&dels(o.date).some(x=>x.at<=e.at))};
// المتأخر على المبيع: الدفع بيقفل الأقدم الأول، فالباقي بيتقسم: سمك آخر 7 أيام، واللي قبل كده متأخر. والاتنين = الرصيد
const late=(id,b=today())=>{const B0=cashAt(b)[id]||0,a=plus(b,-6),s7=sum(X.live.filter(r=>r.type=='sale'&&r.m==id&&r.date>=a&&r.date<=b),r=>r.amt),w=Math.min(Math.max(B0,0),s7);return{b:B0,a,s7,w,old:Math.max(B0,0)-w,paid:s7-w}};
// base: رصيد المزرعة بعد التصفية على طول. اللي قبل أول حركة في الدورة «من قبل الدورة»، والمدفوع من ساعتها «مدفوع قبل كده»
const setB=s=>{const f=s.f,I=new Set(sItems(s)),L=X.live,e=L.indexOf(s),a=L.findIndex(r=>I.has(r)),R=L.filter((r,i)=>r!=s&&!I.has(r)&&i<e&&onF(r,f)),pay=R.filter(r=>r.type=='payF'&&L.indexOf(r)>=a),paid=-sum(pay,r=>onF(r,f)),pre=sum(R,r=>onF(r,f))+paid,net=sNet(s),adj=s.adj||0;const due=net+pre-paid-adj,nx=L.slice(e+1).find(r=>r.type=='settle'&&r.f==f),I2=nx&&new Set(sItems(nx)),post=L.slice(e+1,nx?Math.min(L.indexOf(nx),L.findIndex(r=>I2.has(r))):undefined),pd=-sum(post.filter(r=>r.type=='payF'&&r.f==f),r=>onF(r,f)),newer=!nx&&L.some(r=>['sale','ice','trip','exp'].includes(r.type)&&r.f==f&&!r.wt&&!X.cov.has(X.rt(r))),after=newer?Math.min(pd,Math.max(0,due)):pd,left=due-after;return{net,pre,paid,back0:0,adj,fd:0,after,back:0,fg:0,kept:0,...(nx&&left?{to:nx.date,moved:left,left:0}:{left})}},rate=s=>{const g=sum(sItems(s).filter(r=>r.type=='sale'),r=>r.amt),n=s.num||db.num,d=s.den||db.den;return s.comm==comm(g,n,d)?`${n} على ${d}`:'مُعدّلة'};
// أقدم فلوس لسه ماتدفعتش: الدفع بيقفل الأقدم الأول، ورصيد البداية أقدم حاجة
const oldO=(id,b=today())=>{let p=sum(X.live.filter(r=>r.m==id&&r.date<=b&&['coll','disc'].includes(r.type)),r=>r.amt)+Math.max(0,-sum(X.live.filter(r=>r.type=='open'&&r.p==id&&r.date<=b),r=>r.amt||0));for(const r of X.live.filter(r=>r.date<=b&&(r.type=='sale'&&r.m==id&&r.amt||r.type=='open'&&r.p==id&&r.amt>0)).sort((x,y)=>(y.type=='open')-(x.type=='open')||(x.date<y.date?-1:x.date>y.date?1:0))){if((p-=r.amt)<0)return r}return 0};
// صافي المدة بنفس بنود «ملخص الشهر» في المواصفة. البند اللي بصفر مابيتكتبش، غير العمولة
// xd بالسالب تنازل على حساب الشركة، وبالزيادة مصروف كان منسي: مدفوع ومتخصم، فمالوش أثر
const moS=(a,b)=>{const L=X.live.filter(r=>r.date>=a&&r.date<=b),T=(t,f)=>sum(L.filter(r=>r.type==t),f),dw=r=>/معدوم/.test(r.why)?'b':/سماح/.test(r.why)?'s':'d',D=k=>-T('disc',r=>dw(r)==k?r.amt:0),
 R=[['العمولة',T('settle',r=>r.comm)],['فرق سعر الثلج',T('ice',r=>(r.wt?0:r.q*r.fp)-r.q*r.sp)],['فرق سعر الرحلات',T('trip',r=>(r.f?r.ff:0)-r.sf)],['خصومات',D('d')],['ديون معدومة',D('b')],['سماح',D('s')],['تنازل عن مصاريف',T('settle',r=>Math.min(0,r.xd||0))],['شراء بكش',-T('box',r=>r.from=='#BUY'?r.amt||0:0)],['مصاريف الشركة',-T('cx',r=>r.amt)]].filter((x,i)=>!i||x[1]),
 O=of('farm').map(f=>open(f.id,['sale']).filter(r=>r.date<=b)).filter(x=>x.length),wt=L.filter(r=>r.type=='ice'&&r.wt);return{R,net:sum(R,x=>x[1]),wf:O.length,ws:sum(O,x=>sum(x,r=>r.amt)),wi:wt.length,wa:sum(wt,r=>r.q*r.fp)}};
// اللي كان متسجّل وقت «اتفقنا» بالظبط: السجل إضافة بس، فعدد سطوره وقتها هو النقطة
const xOf=(r,id)=>({r,m:onF(r,id),b:sum(boxEff(r).filter(x=>x[0]==id),x=>x[1])}),rvB=(id,v)=>{const L=db.L.slice(0,v.n),dead=new Set(L.flatMap(r=>[r.rep,r.void]).filter(Boolean)),M=new Map();L.forEach(r=>{if(r.void||dead.has(r.id)||r.date>v.date)return;const x=xOf(r,id);if(x.m||x.b||r.type=='sale'&&r.m==id)M.set(X.rt(r),x)});return M};
const since=(id,v,to)=>{const O=rvB(id,v),rows=[],changes=[],now=new Map(led(id).filter(x=>x.r.date<=to).map(x=>[X.rt(x.r),x]));
 now.forEach((x,k)=>{const o=O.get(k);if(!o){const w={kind:'new',r:x.r,m:x.m,b:x.b,d:x.r.date};rows.push(w);if(x.r.date<=v.date)changes.push(w);return}if(o.r.id==x.r.id)return;const w={kind:'changed',r:x.r,m:x.m-o.m,b:x.b-o.b,d:mk(new Date(x.r.at)),was:{m:o.m,b:o.b}};if(w.m||w.b)rows.push(w);else w.kind='edited';changes.push(w)});
 O.forEach((o,k)=>{if(now.has(k))return;const e=db.L.findLast(r=>r.void&&(X.root.get(r.void)||r.void)==k)||db.L.findLast(r=>r.rep&&X.rt(r)==k),w={kind:'removed',r:o.r,m:-o.m,b:-o.b,d:e?.at?mk(new Date(e.at)):today(),was:{m:o.m,b:o.b}};rows.push(w);changes.push(w)});
 rows.sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);let am=v.am,ab=v.ab;rows.forEach(x=>{x.am=am+=x.m;x.ab=ab+=x.b});return{rows,changes}};
const agreed=id=>db.mrv?.[id]?.L.at(-1),agree=(id,x)=>{rvO(id).L.push({...x,n:db.L.length,at:Date.now()})},unagree=id=>{rvO(id).L.pop()};
// نسخ التسليم: بنحفظ كل سطر مش المجاميع
function snap(d){const L={},A={},c=cashAt(d);inD(d,d).forEach(r=>L[X.rt(r)]=snR(r));of('merch').forEach(m=>A['c|'+m.id]=c[m.id]||0);[...of('merch'),...of('farm')].forEach(e=>{const v=bAt(e.id,d).a;if(v)A['b|'+e.id]=v});const w=bAt('WH',d);A['w|ok']=w.a;A['w|bad']=w.b;return{L,A}}
function sdiff(o,n){const R=[],hit=new Set();let bx1=0;const add=(id,t,x)=>{R.push({id,k:x.k,w:x.w,t});x.ids.forEach(i=>hit.add(i));if(x.bx)bx1=1};
 for(const id in n.L)if(!o.L[id])add(id,`أُضيفت: ${n.L[id].v}`,n.L[id]);else if(o.L[id].v!=n.L[id].v||o.L[id].w!=n.L[id].w){add(id,chS(o.L[id],n.L[id]),n.L[id]);o.L[id].ids.forEach(i=>hit.add(i))}
 for(const id in o.L)if(!n.L[id])add('',`حُذفت: ${o.L[id].v}`,o.L[id]);
 for(const k of new Set([...Object.keys(o.A),...Object.keys(n.A)])){const[t,id]=k.split('|'),x=o.A[k]||0,z=n.A[k]||0;if(x==z||hit.has(id)||(t=='w'&&bx1))continue;R.push({id:'',st:t=='w'?'':id,k:t=='c'?'صافي حساب':t=='b'?'بكش':`المخزن ${id=='ok'?'سليم':'تالف'}`,w:t=='w'?'':nm(id),t:`كان ${(t=='c'?p$:m$)(x)} · أصبح ${(t=='c'?p$:m$)(z)}، بسبب تعديل في يوم آخر`})}return R}
const dels=d=>hDay(d).del||[],delCh=(d,dl)=>sdiff(dl.s,snap(d)),delDoc=dl=>dl.doc,undel=d=>hD(d,x=>x.del.pop());
const deliver=(V,n)=>{const chP=V.dl?V.ch:null;hD(V.a,x=>x.del.push({n,at:Date.now(),s:snap(V.a),lk:V.lk}));const W=hV();W.chP=chP;hD(V.a,x=>x.del.at(-1).doc={...shDoc(handDoc(W)),fz:1})};
// المحتاج تأكيد، نوع واحد لكل سطر
const wait=()=>[...tripQ().map(t=>({...t,k:'trip'})),...iceQ().map(t=>({...t,k:X.live.some(r=>r.type=='ice'&&r.f==t.f&&r.date==t.date)?'ice':'noice'})),...dirty().map(t=>({f:t.f,date:t.date,k:'day'})),...stl().map(s=>({f:s.f,date:s.date,id:s.id,k:'settle'}))];
return{unit:1,fx:r=>EFF[r.type]?.(r)||[],bfx:boxEff,led,bled,bAt,onF,sItems,sNet,rate,stl,payN,wait,noPrice,cashAt,late,oldO,moS,setB,open,bal,bx,ed4,since,agreed,agree,unagree,dels,delCh,delDoc,deliver,undel,day:today,lateSet:7}})();
