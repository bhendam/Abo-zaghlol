// ---- توصيل شاشات السمك بالحسابات ----
// الشاشة بتغيّر db بطريقتها، وcalc() بتقارن وتحوّل الفرق لعمليات وترجّع db وX من الدفتر.
const H=parent.HOST,FORM=H.key+'form',UI=H.key+'ui';
V0=H.version;
let ui={};try{ui=JSON.parse(localStorage.getItem(UI))||{}}catch{}
let pj=null,base=null,tx=null,acting=0,busy=0,want=0,late,closeAs,grab=null,lastOp='',shown=null;
uid=()=>crypto.randomUUID();
sum=(a,f)=>Math.round(a.reduce((t,x)=>t+f(x),0)*1e4)/1e4;
comm=(t,n,d)=>n>0&&d>0?H.commissionOf(Math.round(t*100),Math.round(n*100)/100,d)/100:0;
EFF.fx=r=>r.fx;
const mvR0=mvR;mvR=(r,me)=>r.type=='fx'?mvR0({...r,type:'fx'},me).replace(/<b>[^<]*<\/b>/,`<b>${esc(r.lab)}</b>`):mvR0(r,me);
opN=(o=>r=>r.type=='fx'?r.lab:o(r))(opN);

// كل قايمة جاهزة من الدفتر بدل ما تتحسب من الأول
tripQ=()=>X.trips;iceQ=()=>X.ice;
// بعد صافي التصفية: نفس حساب ورقة الـPDF بالظبط
{let was=null,F;arcB=s=>{if(was!=H.book.ledger){was=H.book.ledger;F=H.figures.figures(was,{today:today()})}const z=F.BK.setB(F.X.live.find(r=>r.id==s.id));return Object.fromEntries(Object.entries(z).map(([k,v])=>[k,typeof v=='number'?v/100:v]))}}
stl=()=>X.live.filter(r=>r.type=='settle'&&r.pnd);
sItems=s=>X.items.get(s.id)||[];sOfR=r=>X.ofItem(r);
pdC=()=>0; // العمولة بتتصحّح في الحسابات مع التعديل نفسه
rtF=f=>f&&X.E[f]?X.ratio(f):[db.num,db.den];
lateQ=()=>of('merch').flatMap(e=>{const a=X.ages.get(e.id);return a?.late?[{e,b:a.balance/100,sold:a.recent.sold/100,old:a.older.owed/100,rec:a.recent.owed/100}]:[]}).sort((a,b)=>b.old-a.old);
{const d0=dayM;let was=null,M;dayM=()=>{if(was==X)return M;M=d0();was=X;for(const[k,v]of M){const d=X.days.get(k);if(!d){v.ok=0;v.ch=[]}else if(d.status=='confirmed'){v.ok=d.at;v.ch=[]}else if(d.status=='changed'&&!v.ch.length){v.at=v.ok||d.at;v.ch=['تعديل في البنود']}}
 for(const[k,d]of X.days)if(d.status=='changed'&&!M.has(k)){const[f,date]=k.split('|');M.set(k,{f,date,ok:0,at:d.at,ch:['تعديل في البنود']})}return M}}
{let was=null,m;has=(type,l,what)=>{if(was!=X){was=X;m=new Set();for(const r of X.live){const k=r.date+'|'+r.f;if(r.type=='trip')m.add('trip|'+k+'|'+r.d);else if(r.type=='ice')m.add('ice|'+k);else if(r.type=='no'){m.add(r.what+'|'+k+(r.what=='trip'?'|'+r.d:''))}}}return m.has(type+'|'+l.date+'|'+l.f+(type=='trip'?'|'+l.d:''))}}

const take=(l,s)=>{pj=H.project(s,l,{today:today()});db=pj.db;X=pj.X;db.nw=ui.nwx||X.live.some(r=>r.type=='settle')?0:1;base={...db,L:db.L.slice(),E:db.E.map(e=>({...e})),plus:[...db.plus],wk:{...db.wk},bk:{...db.bk},co:{...db.co}};mark=db.L.length};
const sync=()=>{const w=db.nw,st=H.stepsOf(db,base,{source:pj.source,state:tx?tx.state:H.book.state,newId:uid});if(!st.length)return;tx??=H.book.begin({opId:db.L[base.L.length]?.op,late,close:closeAs});tx.add(st);take(tx.ledger,tx.state);if(!acting)queueMicrotask(flush)};
calc=()=>sync();
store=()=>{sync();const m=ui.mode;ui={...ui,mode:S.mode};try{localStorage.setItem(UI,JSON.stringify(ui))}catch{}if(m!=S.mode)H.theme(S.mode||"")};
APP.keep=t=>{if(grab)grab=[t];else if(!busy)localStorage.setItem(FORM,t)};
const formNow=()=>{grab=[];keepF();const t=grab[0];grab=null;return t};
const fresh=()=>{tx=null;take(H.book.ledger,H.book.state)};
const tell=t=>{if(S.ed){S.ed.err=t;return}toast={t,u:0,x:0};clearTimeout(tm);tm=setTimeout(()=>{toast=null;draw()},9000)};
const words=e=>{if(!e?.code){console.error(e);return'لم تُحفظ العملية. حاول مرة أخرى.'}return H.words(e)};
// تاريخ الفورم: اللي مااتكتبش فيه حاجة على اليوم، أو على التاريخ اللي هو اختاره للتسجيل. واللي اتكتب فيه بيفضل بتاريخه.
// التاريخ المختار بيفضل طول ما هو شغّال عليه، ولو رجع في يوم تاني بعد ساعتين يبدأ من اليوم
let lastAt=Date.now(),wdOf='',wdDay='';
const typed=d=>!!(d.tc||d.fx||d.note||d.lines?.length||d.xd?.length||Object.values(d.tr||{}).some(t=>t?.st));
const redate=()=>{const T=today();if((S.wd||'')!=wdOf){wdOf=S.wd||'';wdDay=T}if(S.wd&&T!=wdDay&&Date.now()-lastAt>72e5)S.wd=wdOf='';
 const to=S.wd||T,d=S.d;for(const f of Object.values(S.fm))if(f!=d&&!f.rep&&!typed(f))f.date=to;
 if(d&&!d.rep&&d.date&&d.date!=to&&!typed(d)){d.date=to;d.sd=0;setDr(d)}};
{const k0=key;key=q=>{redate();const d=S.d,t=d?.tc;k0(q);if(q=='next'&&d)d.tc=t}}
{let sv=0;const b0=begin,s0=save;begin=(op,x={})=>{if(sv&&x.date&&x.inl)x={...x,date:S.wd||today()};b0(op,x);if(!sv&&x.date&&!x.rep&&S.d)S.d.fx=x.date!=(S.wd||today())};save=a=>{sv=1;try{return s0(a)}finally{sv=0}}}
// يوم المصاريف مختار بالضغط عليه، فمايرجعش لليوم حتى لو لسه مااتكتبش فيه حاجة
{const y0=X2.day;X2.day=v=>{y0(v);const d=S.d;if(d)d.fx=d.date!=(S.wd||today())}}
const draw0=draw;draw=()=>{if(tx||busy){want=1;return}want=0;redate();draw0()};
// حفظ من بره ضغطة زرار: سطر في «إضافة عدة أسماء»، أو خانة في الإعدادات
const flush=()=>{const t=tx;tx=null;if(!t?.recs.length)return Promise.resolve();lastOp=t.opId;return H.book.commit(t,{from:'screens'}).catch(e=>{fresh();tell(words(e));draw()})};
const snap=()=>structuredClone({S,toast,undoL});
const restore=s=>{({S,toast,undoL}=structuredClone(s));fresh()};
// اللي الشاشة قالته قبل الحفظ عن التصفية، عشان مايتسألش عليه تاني
const said=()=>{const d=S.d;try{return{cov:d?covW(d):'',...(d?.op=='settle'&&d.rep?{add:Math.round(kpV(d)*100),z:[0,1].map(k=>Math.round(kpZ(d,k)*100))}:{add:null,z:[]})}}catch{return{cov:'',add:null,z:[]}}};
APP.act=fn=>{if(busy)return;redate();lastAt=Date.now();shown=said();run(fn,snap())};
function run(fn,s,lt,cl){acting=1;late=lt;closeAs=cl;tx=null;let er;try{fn()}catch(e){er=e}acting=0;late=closeAs=undefined;if(!er)return finish(s);
 if(er.code=='NO_CYCLE'&&er.settled){const day=db.L.findLast(r=>r.type=='sale'&&r.f==er.farmId)?.date,st=H.book.state.settlements.find(x=>x.id==er.settled);restore(s);
  // في يوم التصفية نفسه الدورة خلصت، والشاشة قايلة «تفتح دورة جديدة»
  if(day>=st.date)return run(fn,s,false,cl);
  busy=1;H.ask({t:'تاريخ الفاتورة داخل دورة مصفّاة',x:`دورة ${nm(er.farmId)} صُفّيت ${dm(st.date)}.`,b:[['late','فاتورة منسية من الدورة نفسها'],['new','دورة جديدة']]}).then(v=>{busy=0;if(v)run(fn,s,v=='late',cl);else draw()});return}
 // فرق على مزرعة مدفوعة، والشاشة مابعتتش الاختيار
 if(er.code=='CONFIRM'&&er.close!==undefined&&!cl){const n=er.close;restore(s);busy=1;shown.add=n;
  H.ask({t:'فرق بعد التصفية والدفع',x:`${m$(Math.abs(n)/100)} ${n>0?'للعميل':'على العميل'}.`,b:[['out','اتحاسبنا'],['keep','لسه في حسابه']]}).then(v=>{busy=0;if(v)run(fn,s,lt,v);else draw()});return}
 restore(s);S.ask=0;tell(words(er));draw()}
const asks=t=>{const A=[],n=v=>m$(v/100);
 for(const q of t.settled())if(!shown.cov.includes(`ويصبح ${n(q.now)}،`))A.push(`ضمن تصفية ${nm(q.farmId)} ${dm(q.date)}. صافيها كان ${n(q.was)} ويصبح ${n(q.now)}، وتحتاج تأكيدًا جديدًا.`);
 for(const q of t.asks){if(q.kind=='close'&&q.amount!==shown.add)A.push(`${n(Math.abs(q.amount))} ${q.amount>0?'للعميل':'على العميل'} ${q.pick=='keep'?'تبقى في حسابه':'تمت تسويتها خارج البرنامج'}.`);
  if(q.kind=='balance'&&!(q.after!==q.before&&shown.z.includes(q.after)))A.push(`رصيد المزرعة ${n(q.before)} ويصبح ${n(q.after)}.`);
  if(q.kind=='future')A.push(`التاريخ ${dm(q.date)} بعد اليوم.`);
  if(q.kind=='pending')A.push(q.boxes?`${nW(q.boxes,'وارد واحد','واردين','واردات')} بانتظار الفرز، والجرد لا يشملها.`:`بانتظار التأكيد: ${[q.ice&&nW(q.ice,'ثلج','ثلج مرتين','مرات ثلج'),q.trips&&nW(q.trips,'رحلة','رحلتين','رحلات')].filter(Boolean).join(' و')}. لا تدخل في هذه التصفية.`)}
 for(const r of t.recs)if(r.type=='feed_trip'&&!r.replaces&&H.engine.feedTrips(H.book.state,{driverId:r.driverId,status:'pending',from:r.date,to:r.date}).length)A.push(`${nm(r.driverId)} له رحلة توزيعة علف بانتظار التأكيد في نفس اليوم. لو هي نفسها، أكّدها بدل تسجيل رحلة جديدة.`);
 return[...new Set(A)]};
async function finish(s){const t=tx;if(!t?.recs.length){tx=null;if(want)draw();return}
 busy=1;try{const A=asks(t);if(A.length&&!await H.ask({t:'تأكيد قبل الحفظ',x:A.join('\n'),b:[['y','حفظ']]})){busy=0;restore(s);draw();return}
  await H.book.commit(t,{from:'screens',key:FORM,form:formNow()});lastOp=t.undo?'':t.opId;tx=null;busy=0;draw()}
 catch(e){busy=0;restore(s);S.ask=0;tell(words(e));draw()}}
X2.undo=()=>{if(undoL){db[undoL.k]=undoL.b;undoL=null;store();toast=null;return}toast=null;if(!lastOp)return;tx=H.book.begin();tx.undo=1;tx.add([{op:'undo',input:{opId:lastOp}}]);take(tx.ledger,tx.state)};
const runOp=(op,input)=>{tx=H.book.begin();tx.add([{op,input}]);take(tx.ledger,tx.state)};
// رحلات التوزيعات: التأكيد و«لا يوجد» حركات في الدفتر. واللي اتغيّرت توزيعتها بعد التأكيد ليها سطر لوحدها
X2.ftq=v=>{const i=v.lastIndexOf('|'),id=v.slice(0,i),y=v.slice(i+1)=='y',t=ftQ().find(t=>t.id==id);if(!t)return tell('الرحلة تغيّرت. راجع القائمة.');
 if(t.chg||t.off){runOp('fixFeedTrip',{id});return say(t.off?'تم إلغاء رحلة العلف':'تم تعديل رحلة العلف')}
 runOp(y?'confirmFeedTrip':'dismissFeedTrip',{saleId:t.sale,driverId:t.d,freight:t.fr});say(y?'تم تأكيد رحلة العلف':'تم: لا توجد رحلة')};
// «تأكيد الكل»: رحلات العلف عمليات في نفس حفظة رحلات السمك والثلج، فالتراجع بيرجّعهم كلهم
cfAll=T=>{if(!T.length)return;sync();tx??=H.book.begin({late,close:closeAs});tx.add(T.map(({ft:t})=>({op:'confirmFeedTrip',input:{saleId:t.sale,driverId:t.d,freight:t.fr}})));take(tx.ledger,tx.state)};
{const r0=ftR;ftR=(t,me)=>!t.chg&&!t.off?r0(t,me):`<div class="wt2 ftw"><span class="tx"><b>${me?esc(nm(t.cl)):'رحلة '+esc(nm(t.d))} <i class="fdt">علف</i></b><small>${[me?'':esc(nm(t.cl)),dm(t.was.date)].filter(Boolean).join(' · ')}<br>${t.off?`لم تعد في التوزيعة. في حسابه <b class="n">${m$(t.was.amt)}</b>`:`اتغيّرت التوزيعة بعد التأكيد: <b class="n">${m$(t.was.amt)}</b> ← <b class="n">${m$(t.now)}</b>${t.was.date!=t.date?` · ${dm(t.date)}`:''}`}</small></span>${B('ftq',t.id+'|y',t.off?'إلغاء الرحلة':'اعتماد التعديل','p1')}</div>`}
/* المتجاهَل من التنبيهات حركة في الدفتر، فبيرجع مع النسخة وبيتلغي بالتراجع. print حالة التنبيه وقتها: لو اتغيّرت بيرجع يظهر */
let igS=null,igM;const igE=()=>{const st=H.book.state;if(igS!=st){igS=st;const k=H.engine.alerts(st,{today:today()}).know;igM=new Map([...k.items,...k.ignored].map(a=>[a.key,a]))}return igM};
const igK=a=>{const key={late:'late_payment',dneg:'driver_damage',owe:'unpaid_settlement',neg:a.x||a.id=='WH'?'negative_boxes':'negative_cash'}[a.g]+':'+a.id,b=H.book.state.boxes.get(a.id);
 return{key,print:igE().get(key)?.print??(key.startsWith('negative_boxes')?`${b.intact}|${b.damaged}`:String(Math.round((a.g=='neg'?-a.v:a.v)*100)))}};
igH=a=>{const k=igK(a);return H.book.state.idx.ignored.get(k.key)===k.print};
igSet=(k,v)=>{const a=alI().find(a=>a.k==k);if(a)runOp(v==null?'showAlert':'ignoreAlert',v==null?{key:igK(a).key}:igK(a))};
X2.nwx=()=>{ui.nwx=1;db.nw=0;store()};
// سطر في «إضافة عدة أسماء»: الرفض بيتكتب تحت السطر نفسه
{const b0=blSave;blSave=i=>{const r=S.bl?.R[i];if(!r||busy)return;const was={...r},own=!acting;if(own)acting=1;try{b0(i);if(own){acting=0;flush()}}catch(e){fresh();Object.assign(r,was,{ok:0,err:words(e)})}finally{if(own)acting=0}}}
empS=()=>`<div class="lbl">دفتر التجربة</div>${H.sample?B('smp','0','العودة للدفتر الحقيقي','ad'):B('smp','1','فتح دفتر التجربة','ad')}<p class="mu">بيانات متخيّلة في دفتر منفصل تمامًا.</p>`;
// رقم من جهات الاتصال، وملف Excel. v: رقم السطر في «إضافة عدة أسماء»، وفاضي أو P وخانة الرقم الزيادة في صفحة الاسم
pickOn=()=>H.canPick;pickOn.xl=1;
X2.xl=()=>{H.clientsFile()};
X2.pk=v=>{const at=v[0]=='P'?v:'',ed=v===''||at?S.ed:null,r=ed?null:S.bl?.R[+v];H.pickContact().then(async c=>{if(!c)return;while(busy||tx)await new Promise(r=>setTimeout(r,20)); // السطر لسه بيتحفظ من الضغطة نفسها
 if(ed){if(S.ed?.k!=ed.k||S.ed.id!=ed.id)return;if(at&&S.ed.v.phs[+at.slice(1)]===undefined)return;S.ed.err='';pkSet(S.ed.v,ed.k,c,at);return draw()}
 const b=S.bl,i=+v,q=b?.R[i];if(!q||!r||q.id!=r.id)return;pkSet(q,b.k,c);q.ok=0;if(i==b.R.length-1&&q.name.trim())b.R.push(blNew());if(q.name.trim())blSave(i);draw()}).catch(e=>{tell(words(e));draw()})};
X2.smp=v=>H.openSample(v=='1');
// كارت البداية: أجرة السروح لازم تتكتب مرة، لأن الرحلة بتتقترح بيها
{const c0=startC;startC=()=>{const h=c0();if(!h)return h;const r=of('route').find(r=>r.def),x=r.sf?`للسائق ${m$(r.sf)} · على العميل ${m$(r.ff)}`:'';return h.replace('<button type="button" class="itb"',()=>B('ed','route|'+r.id,`<i class="${x?'dn1':''}">${x?I('ok'):''}</i><span class="tx"><b>أجرة رحلة السروح</b>${x?`<small>${x}</small>`:''}</span>${I('fw')}`,'str')+'<button type="button" class="itb"')}}
// نسخة جديدة نزلت وجاهزة: سطر أول الرئيسية بس، فمابيقطعش عملية. المسودات بتتحفظ أول بأول وبترجع بعد التحديث
{const c0=startC;startC=()=>(H.info().update?`<div class="upl" role="status"><span>نسخة جديدة جاهزة<small>الدفتر والمسودات تبقى كما هي</small></span>${B('upd','','تحديث','p1')}</div>`:'')+c0()}
{const t0=X2.tq;X2.tq=v=>{const[i,y]=v.split('|'),t=tripQ()[i];if(y=='y'&&!of('route').find(r=>r.def).sf)return X2.cday(t.f+'|'+t.date);t0(v)}}
guard=()=>{};
document.addEventListener('click',()=>H.guard(),true);

// علف العميل في تصفية السمك: الباقي من السابق والجديد للعلم، والخصم اختياري وبره العمولة وصافي التصفية
// حسابين علف: المزرعة نفسها (fef ← fdf)، وحساب العميل الشخصي (fe ← fd). كل واحد بخصمه
const FA=[['fef','fdf','علف المزرعة'],['fe','fd','علف العميل']];
const fdOf=d=>H.engine.feedAtSettlement(H.book.state,d.rep?{settlementId:d.rep}:{farmId:d.a,date:d.date}).accounts.map((f,i)=>({k:FA[i][0],r:FA[i][1],t0:!i||farms(X.E[d.a].c).length<2?FA[i][2]:'علف الحساب الشخصي',p:f.previous/100,n:f.fresh/100,t:f.total/100}));
const fdX=(d,f)=>d[f.k]==null?X.live.find(r=>r.id==d.rep)?.[f.r]||0:num(d[f.k]),fdV=d=>FA.reduce((t,[k,r])=>t+fdX(d,{k,r}),0);
// مبلغ الفرق ورصيد كل اختيار من الحسابات نفسها، قبل الحفظ: نفس الرقم اللي هيتسجّل
{let k='',v=null;const ask=(d,x)=>{const st=H.book.state.settlements.find(s=>s.id==d.rep);if(!st)return null;const cm=Math.round(x.n*100),xd=Math.round(setD(d)*100),fix={id:st.id,...(cm!=st.commissionNow?{commission:cm}:{}),...(xd!=st.costDiff?{costTotal:st.costsNow-st.costDiff+xd}:{})};
  try{H.book.begin().add([...(Object.keys(fix).length>1?[{op:'fixSettlement',input:fix}]:[]),...H.confirmSteps(st.id)]);return{add:0}}catch(e){return e.code=='CONFIRM'&&e.close!==undefined?{add:e.close/100,after:e.after/100,old:!e.diff}:null}};
 const at=(d,x)=>{const t=[d.rep,x.n,setD(d),H.book.ledger.at(-1)?.id].join();if(t!=k){k=t;v=ask(d,x)}return v};
 const f0=sFix,z0=kpZ;sFix=d=>{const x=f0(d),q=!tx&&at(d,x);return q?{...x,add:q.add,old:q.old}:x};
 kpZ=(d,kp)=>{const q=!tx&&at(d,f0(d));return q&&q.after!==undefined?q.after+(kp?q.add:0):z0(d,kp)}}
/* السؤال على تسوية قديمة (old)، والصافي اتغيّر كمان: الفرق الجديد كله في الرصيد، والمبلغ المسؤول عنه بيتشرح لوحده تحته */
const oldQ=(d,draw)=>{const x=d.rep&&ready(d)?sFix(d):{};if(!x.old||!x.df)return draw(d);const f0=sFix;sFix=v=>({...f0(v),add:0});let h;try{h=draw(d)}finally{sFix=f0}
 const i=h.indexOf('</div>',h.indexOf('class="df"'))+6;return h.slice(0,i)+poT({out:{was:x.add,now:x.add}})+h.slice(i)};
// دفعة اتغيّرت بعد «اتحاسبنا»: الاختيار من الشاشة بيوصل زي الفرق العادي
// ولو معاه فرق جديد، السؤال على اللي الحسابات بتسأل عنه دلوقتي مش على القديم
{const v0=kpV;kpV=d=>{const x=sFix(d);return x.s.out?x.add:v0(d)}}
{const k0=kpR;kpR=(d,x)=>({...k0(d,x),...(x.s.out?{cl:d.kp?'keep':'out'}:{})})}
// الخانة اللي اتفضّت بتتشال من التعديل، زي fd
{const e0=edR;edR=(d,R)=>{const n=e0(d,R);if(!R[0]?.fdf)delete n.fdf;return n}}
{const f0=flds;flds=d=>d.op=='settle'&&d.a?[...f0(d),...fdOf(d).filter(f=>f.t>0).map(f=>[f.k,'خصم '+f.t0])]:f0(d);
 const z0=setZ;setZ=d=>{const z=z0(d);return{...z,left:z.left-fdV(d)}};
 const r0=recs;recs=d=>{const R=r0(d),v=d.op=='settle'&&R.length?Object.fromEntries(FA.map(([k,r])=>[r,fdX(d,{k,r})]).filter(x=>x[1])):{};return Object.keys(v).length?[{...R[0],...v},...R.slice(1)]:R};
 const x0=setX;setX=d=>{const h=oldQ(d,x0),A=d.a&&fdOf(d);if(!A)return h;const v=fdV(d),L=A.filter(f=>f.p||f.n||fdX(d,f));
 const l=(t,x)=>x?`<tr class="fdi"><td>${t}</td><td><b class="n">${m$(x)}</b></td></tr>`:'',cut=v?`<tr><td>خصم علف</td><td><b class="n">${m$(-v)}</b></td></tr>`:'';
 const info=!L.length?`<tr class="fdi fdh"><td>علف العميل</td><td>لا يوجد</td></tr>`:L.map(f=>{const v=fdX(d,f);return`<tr class="fdi fdh"><td colspan="2">${f.t0}، للعلم</td></tr>${l('من السابق',f.p)}${l('جديد',f.n)}${f.p&&f.n?l('إجمالي العلف',f.t):''}${f.t>0||v?`<tr class="fdi"><td>خصم من التصفية <small>اختياري، الباقي ${m$(f.t-v)}</small></td><td>${nI(d,f.k,'خصم '+f.t0,v||'','0')}</td></tr>`:''}`}).join('');
 const s=h.indexOf('class="stt"'),e=h.indexOf('</table>',s),at=h.indexOf('<tr class="tt lft">',s),i=at<0?e:at;return s<0?h:h.slice(0,i)+cut+h.slice(i,e)+info+h.slice(e)};}

APP.refresh=()=>{if(tx||busy)return;fresh();S.hold=S.hold.filter(d=>!d.rep||X.live.some(r=>r.id==d.rep));if(S.d?.rep&&!X.live.some(r=>r.id==S.d.rep))S.d=null;for(const k of['sid'])if(S[k]&&!X.E[S[k]]){S.tab='home';S.sid=''}draw()};
APP.run=(a,v)=>APP.act(()=>{X2[a](v);draw()});
// ورقة مفتوحة فيها كتابة ومالهاش مسودة: تعديل حركة، أو عملية اتفتحت من كشف
APP.unsaved=()=>!!(S.ed||S.d&&!S.d.inl&&(S.d.rep||S.d.tc||S.d.n));
APP.toast=t=>{tell(t);draw()};
APP.view=()=>({S,db,X});
// التقارير في إطار لوحده. اللي يتفتح منها هنا يرجع لها لما يخلص، ومعاه رسالة الحفظ والتراجع
let ret='';
APP.open=(a,v,from)=>{ret=from;toast=null;if(from&&S.tab=='arc')S.tab='home';if(a!='tab'&&S.d&&!S.d.inl)S.d=null;X2[a](v);draw()};
{const d1=draw;draw=()=>{if(ret&&!tx&&!busy&&!(S.d&&!S.d.inl)&&!S.ed&&!S.fnd&&!(S.vw&&vwR(S.vw))&&!['st','arc','xlx'].includes(S.tab)){const to=ret,t=toast;ret='';toast=null;d1();H.show(to,r=>t?r.toast?.(t):0);return}d1()}}
{const t0=X2.tab;X2.tab=v=>{ret='';if(['hand','kk','rp'].includes(v)){if(S.d?.inl&&(S.d.a||S.d.b))S.fm[okK(S.d)]=S.d;H.show('reports',r=>r.open('tab',v,''));return}t0(v)}}
const toSt=(a,v)=>{const n=S.fnd;S.fnd=0;H.show('reports',r=>r.open(a,v,'screens'));if(n)S.fnd=n};
X2.st=v=>toSt('st',v);X2.stb=v=>toSt('stb',v); // stb: كشف البكش على طول
{const s0=SG;SG=()=>{const L=s0();L.splice(-1,0,['shp','pdf','شكل التقارير','محتوى كل ورقة وترتيبها، والختم والتوقيع',SHAPES.map(([k,ic,t])=>['shp',k,ic,t,'',''])]);return L}}
// رقم النسخة باين من غير فتح القسم
{const s1=SG;SG=()=>s1().map(g=>g[0]=='lk'?[...g.slice(0,3),`الألوان والنسخة الاحتياطية ودفتر التجربة · نسخة ${V0}`,...g.slice(4)]:g)}
IC.pdf='M7 3h12l6 6v20H7zM19 3v6h6M12 16h8M12 22h8';
X2.spdf=v=>H.show('reports',r=>r.open('spdf',v,'screens'));
X2.swa=v=>{H.loaded('reports').then(r=>r.setWa(v)).catch(e=>{tell(words(e));draw()})};
X2.shp=k=>H.show('reports',r=>r.open('shp',k,'screens'));

fresh();S.mode=ui.mode||'';S.w??='price';S.op=NK(S.op);
try{const k=JSON.parse(localStorage.getItem(FORM));if(k)Object.assign(S,{fm:k.F,op:k.op,og:k.og,lo:k.lo,hold:(k.H||[]).filter(d=>!d.rep||X.live.some(r=>r.id==d.rep))})}catch{}
// مسودات النسخ اللي قبل 0.1.8: كل مبيع أو جهة لوحدها
S.ask=0;migF();
draw();document.fonts?.ready.then(fabAt);
window.APP=APP;H.ready('screens',APP);
