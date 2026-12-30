// ---- مصاريف اليوم: التلج والمشوار اقتراح لحد ما يتأكدوا، وأي تعديل يستنى تأكيد ----
const CT=['ice','trip','exp'];
const tm2=at=>{const d=new Date(at),D=mk(d);return`${D==today()?'':dm(D)+' '}${d.getHours()%12||12}:${p2(d.getMinutes())} ${d.getHours()<12?'ص':'م'}`};
const cNm=r=>r.type=='ice'?'الثلج':r.type=='trip'?'رحلة '+nm(r.d):r.cat;
// حالة كل يوم من السجل نفسه: متأكد امتى، أو اتعدّل بعد التأكيد
function dayM(){const M=new Map(),by=new Map(db.L.map(r=>[r.id,r])),g=r=>{const k=r.f+'|'+r.date;if(!M.has(k))M.set(k,{f:r.f,date:r.date,ok:0,ch:[]});return M.get(k)},amt=r=>m$(costOn([r],r.f));
 for(const r of db.L){const o=by.get(r.rep||r.void),is=x=>x&&x.f&&!x.wt&&(CT.includes(x.type)||x.type=='no');
  if(r.void){if(is(o)&&o.type!='no')Object.assign(g(o),{at:r.at}).ch.push(`${cNm(o)} حُذف`)}
  else if(r.type=='dayok')Object.assign(g(r),{ok:r.at,ch:[]});
  else if(is(r)){if(r.rep&&!r.cf){const moved=o.date!=r.date||o.f!=r.f;if(moved)Object.assign(g(o),{at:r.at}).ch.push(`${cNm(o)} نُقل`);Object.assign(g(r),{at:r.at}).ch.push(`${cNm(r)} ${moved?amt(r):`كان ${amt(o)} وأصبح ${amt(r)}`}`)}else if(!g(r).ch.length)g(r).ok=r.at}}
 return M}
const dayS=(f,date)=>dayM().get(f+'|'+date)||{f,date,ok:0,ch:[]};
const dirty=()=>[...dayM().values()].filter(x=>x.ch.length);
// التلج: سحبة مسجّلة على المصنع تستنى تأكيد على المزرعة. من غير سحبة العدد فاضي
// لو كتبت سعر تاني للعميل النهارده، هو اللي يتقترح لآخر اليوم
const fpD=i=>lastOf('ice',r=>r.i==i&&r.fp&&!r.wt&&(r.cf||r.ic2)&&mk(new Date(r.at||0))==today()&&r.fp!=X.E[i]?.fp)?.fp;
// مزرعة لا تأخذ ثلج: ni عليها، فمايتطلبش تأكيده كل يوم. أول ثلج يتسجّل لها بيشيلها وترجع تتسأل
const noIce=f=>!!X.E[f]?.ni,iceBk=R=>R.forEach(r=>{if(r.type=='ice'&&r.q&&noIce(r.f))X.E[r.f].ni=0});
// اختيارها يتعرض بعد «لا يوجد»، لمزرعة ماتسجّلش لها ثلج أبدًا. مايتاخدش لوحده، عشان يوم منسي مايسكتش
const nicX=f=>f&&!noIce(f)&&!X.live.some(r=>r.type=='ice'&&r.f==f)?{a:'nic',v:f,t:'لا تأخذ ثلج'}:0;
const iceS=(f,date)=>{if(!f)return null;const w=X.live.find(r=>r.type=='ice'&&r.wt&&r.f==f&&r.date==date);if(w)return w;if(has('ice',{f,date})||noIce(f))return null;const l=lastOf('ice',r=>r.f==f)||lastOf('ice',()=>1),i=l&&live(X.E[l.i])?l.i:of('ice').find(live)?.id,e=X.E[i];return e?{i,q:0,sp:e.sp,fp:fpD(i)??e.fp}:null};
const cfI=(w,x={})=>{const{id,op,at,wt,rep,...o}=w;return{...o,...x,rep:id,cf:1}};
const iceV=d=>d.qt?num(d.q):iceS(d.a,d.date)?.q||0;
const pendC=d=>[...(iceS(d.a,d.date)&&!d.ic?['ice']:[]),...cars(d).filter(id=>!car(d,id).st)];
// عدد مكتوب من غير تأكيد: بيتسجّل على المصنع ويفضل مستني، زي السحبة بالظبط. مابيضيعش ومابيتحسبش على المزرعة
const iceR=d=>{if(!d.i)return[];const s=iceS(d.a,d.date),q=iceV(d);if(s&&!d.ic&&d.qt&&q&&!(s.id&&q==s.q))return[s.id?(({id,op,at,...o})=>({...o,q,rep:id}))(s):{type:'ice',wt:1,i:d.i,f:d.a,q,sp:num(d.sp),fp:num(d.fp),d:idr(d)||undefined}];return s?.id?d.ic?[cfI(s,{q,fp:d.ic=='n'?0:num(d.fp),i:d.i,sp:num(d.sp),d:idr(d)||undefined})]:[]:s&&d.ic=='n'?[{type:'no',what:'ice',f:d.a}]:q&&(s?d.ic=='y':d.qt)?[{type:'ice',ic2:1,i:d.i,f:d.a,q,sp:num(d.sp),fp:num(d.fp),d:idr(d)||undefined}]:[]};
const dayB=d=>{const s=dayS(d.a,d.date),p=pendC(d).length;return s.ch.length?`<p class="st sw">${I('warn')}<span><b>عُدّلت ${tm2(s.at)}، وبانتظار التأكيد</b>${esc(s.ch.slice(-3).join('، '))}</span></p>`:p||costR(d).length?`<p class="st sp">${I('cal')}<span><b>${p?`${nW(p,'مقترح واحد بانتظار التأكيد','مقترحان بانتظار التأكيد','مقترحات بانتظار التأكيد')}`:'جاهزة للتأكيد'}</b>${p?'لا يُحسب على المزرعة قبل التأكيد.':''}</span></p>`:s.ok?`<p class="st sk">${I('ok')}<span><b>متأكدة ${tm2(s.ok)}</b>أي تعديل لاحق يظهر هنا حتى يُؤكّد.</span></p>`:''};
const dayT=(f,x)=>{const s=dayS(f,x);return s.ch.length?' · <i class="tw">عُدّلت، بانتظار التأكيد</i>':s.ok?' · <i class="tk">متأكدة</i>':''};
const setI=(d,s)=>{if(!d.qt&&s){if(s.d)d.idr=s.d;d.i=s.i;d.sp=String(s.sp);d.fp=String(s.fp)}};
Object.assign(X2,{ics(v){const d=S.d;if(v=='y'&&!iceV(d)){d.act='q';S.nf='q';return}d.ic=v=='0'?'':v;d.act=''},allc(){const d=S.d;if(iceS(d.a,d.date)&&!d.ic){if(iceV(d))d.ic='y';else{d.act='q';S.nf='q'}}cars(d).forEach(id=>{const t=car(d,id);t.st||='y'})},
 cday(v){const[a,date]=v.split('|'),b=S.d;begin('exp',{a,date,day:1});if(b)S.d.bk=b;setI(S.d,iceS(a,date))},okd(v){const[f,date]=v.split('|');mark=db.L.length;db.L.push({id:uid(),op:uid(),type:'dayok',f,date});calc();store();say('تم تأكيد التعديل')},
 iq(v){const[i,y]=v.split('|'),t=iceQ()[i],s=iceS(t.f,t.date);if(y=='e'||(y=='y'&&(!s?.id||cvd(t.f,t.date)))){X2.cday(t.f+'|'+t.date);S.d.act='q';S.d.fresh=1;return}mark=db.L.length;db.L.push({id:uid(),op:uid(),date:t.date,f:t.f,...(s?.id?cfI(s,y=='y'?{}:{fp:0}):{type:'no',what:'ice'})});calc();store();say(y=='y'?`تم تأكيد الثلج: ${s.q} بلاطة على ${nm(t.f)}`:'تم: لا يوجد ثلج',1,y=='y'?0:nicX(t.f))},
 nic(f){X.E[f].ni=1;calc();store();say(`لن يُطلب تأكيد ثلج ${nm(f)} كل يوم`,0,{a:'ed',v:'client|'+X.E[f].c,t:'تعديل'})}});
{const t0=X2.tq,v0=X2.void,e0=X2.edit;X2.tq=v=>{const[i,y]=v.split('|'),t=tripQ()[i];if(y=='y'&&cvd(t.f,t.date))X2.cday(t.f+'|'+t.date);else t0(v)};
 X2.edit=id=>{const b=S.d;e0(id);if(b&&S.d!=b)S.d.bk=b};X2.void=id=>{const d=S.d;v0(id);S.d=d?.inl&&d.rep!=id?d:bkD(d)}}

// تأكيد التلج من رسالة الحفظ نفسها
X2.tcf=id=>{const w=X.live.find(r=>r.id==id&&r.wt);toast=null;if(!w)return;if(cvd(w.f,w.date)){X2.cday(w.f+'|'+w.date);S.d.ic='y';return}mark=db.L.length;db.L.push({id:uid(),op:uid(),date:w.date,f:w.f,...cfI(w)});calc();store();say(`تم تأكيد الثلج: ${m$(w.q)} بلاطة على ${nm(w.f)}`)};
