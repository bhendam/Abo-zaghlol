// ---- الحركة المحفوظة مقفولة: الضغط عليها بيعرضها للقراءة، و«تعديل» هو اللي بيفتح الفورم ----
// الناقصة (فاتورة من غير مبلغ، أو وارد مستني الفرز) لسه ماخلصتش، فبتفتح على خانتها على طول
let vwR=id=>X.live.find(r=>r.id==id);const opnQ=r=>r.type=='sale'&&!r.amt||!!r.w;
const vwL=r=>{const o=opOf(r),[a,b]=ends(r),M=OPS[o]?.m,W={farm:'المزرعة',merch:'المبيع',driver:'السائق',ice:'المصنع'},P=x=>isP(x)?[[W[kd(x)]||'الجهة',nm(x)]]:[],n=(t,v,u='')=>[t,`${m$(v)}${u&&' '+u}`,1],J='جنيه';
 const L=r.type=='open'?[...(r.p=='WH'?[]:P(r.p)),...(r.amt?[n('المبلغ',r.amt,J)]:[]),...(r.boxes?[n('البكش',r.boxes)]:[]),...(r.bad?[n('منه تالف',r.bad)]:[])]:
 r.type=='sale'?[...P(r.f),...P(r.m),n('عدد البكش',r.boxes),...(r.emp?[n('بكش فارغ',r.emp),n('إجمالي البكش',r.boxes+r.emp)]:[]),n('إجمالي البيعة',r.amt,J),n('سعر البكشة',Math.round(r.amt/r.boxes),J)]:
 r.type=='ice'?[...P(r.i),...P(r.f),n('عدد البلاط',r.q),n('سعر الشراء',r.sp,J),n('السعر على العميل',r.fp,J),...(r.wt?[['على المزرعة','بانتظار التأكيد']]:[n('على المزرعة',r.q*r.fp,J)])]:
 r.type=='trip'?[...P(r.d),...(X.E[r.r]?[['نوع الرحلة',nm(r.r)]]:[]),...(r.f?P(r.f):[]),...(r.cl?[['العميل',nm(r.cl)]]:[]),n('للسائق',r.sf,J),...(r.f?[n('على المزرعة',r.ff,J)]:[])]:
 r.type=='audit'?[n('السليم',r.ok),n('التالف',r.bad||0)]:
 M?[...P(isP(a)?a:b),...(r.cat||r.why?[[o=='disc'?'السبب':'البند',r.cat||r.why]]:[]),n('المبلغ',cnt(r),J)]:
 r.type=='box'?[['من',isP(a)?short(a):a=='WH'?'المخزن':o=='swap'?'التدوير':o=='buy'?'شراء':'خارج المخزن'],['إلى',isP(b)?short(b):b=='WH'?'المخزن':o=='rec'?'التدوير':'مفقود'],...(r.ok?[n('السليم',r.ok)]:[]),...(r.bad?[n('التالف',r.bad)]:[]),...(r.neg?[['سبب التلف','إهمال السائق']]:[]),...(r.cost?[n('التكلفة',r.cost,J)]:[])]:
 [...P(r.d),n('العدد',cnt(r))];
 return[...L,...(r.d&&!['trip','dclr'].includes(o)&&!M?[[o=='ice'?'الناقل':'السائق',nm(r.d)]]:[]),...(r.note?[['ملاحظة',r.note]]:[])]};
// كل سطر بلون معناه، زي الفورم
const vwC=(k,n)=>/^(المزرعة|العميل)$/.test(k)?'farm':k=='المبيع'?'mer':/^(السائق|الناقل)$/.test(k)?'drv':k=='المصنع'?'fac':n?'num':k=='ملاحظة'?'day':'what';
let vwPg=()=>{const r=vwR(S.vw);if(!r)return'';const o=opOf(r),s=S4.includes(r.type)&&sOfR(r),t=['open','adv'].includes(r.type)?TYPE[r.type]:o=='oth'?opN(r):OPS[o].t;return`<div class="fl vw g-${o=='oth'?'bk':grp(o)}" role="dialog" aria-label="${t}"><div class="et"><h2>${t} <small class="n">${dm(r.date)}</small></h2></div><div class="bd"><dl>${vwL(r).map(([k,v,n])=>`<div class="k-${vwC(k,n)}"><dt>${k}</dt><dd${n?' class="nn"':''}>${esc(v)}</dd></div>`).join('')}</dl>${s?`<p class="mu">ضمن تصفية ${dm(s.date)}.</p>`:''}</div><div class="ft"><div class="fxb">${B('edit',r.id,'تعديل','go')}${r.type=='open'?'':B('dlq',r.id,'حذف','rd')}${B('vwx','','رجوع')}</div></div></div>`};
Object.assign(X2,{vw(id){const r=vwR(id);if(!r)return;if(opnQ(r))return X2.edit(id);if(r.type=='settle'){S.fnd=0;return X2.arcv(X.rt(r))}S.vw=id;S.enter=1;toast=null},vwx(){S.vw=0}});
// ---- تأكيد الكل: قايمة واحدة بالمبالغ، كله متعلّم، وأي سطر يتشال. حفظة واحدة وتراجع واحد ----
// بيدخل اللي يتأكد زي ما هو بس. الناقص أو اللي محتاج اختيار بيفضل بره ومكتوب سببه، ومابيتأكدش بالتخمين
// S.cx اللي اتشال التعليم من عليه. cfAll(T) بتسجّل رحلات العلف، والهيكل بيحط مكانها عمليته في نفس الحفظة
const okE=(...L)=>L.every(id=>!id||X.E[id]&&live(X.E[id])),dOk=(f,x)=>X.days?X.days.get(f+'|'+x)?.status=='confirmed':db.L.some(r=>r.type=='dayok'&&r.f==f&&r.date==x);
const caL=()=>{const R=rt0(),A=[],no=(g,t,w)=>A.push({g,t,w}),on=(g,k,t,x)=>A.push({g,k:g+'|'+k,t,...x});
 tripQ().forEach(t=>{const n={n:nm(t.d),s:`${nm(t.f)} · ${dm(t.date)}`,f:t.f,date:t.date};cvd(t.f,t.date)?no('trip',n,'رحلة في تصفية سابقة'):!R.sf?no('trip',n,'رحلة بدون أجرة في الإعدادات'):!okE(t.d,t.f)?no('trip',n,'رحلة لاسم موقوف'):on('trip',[t.date,t.d,t.f],n,{d:R.sf,c:R.ff,r:{date:t.date,f:t.f,d:t.d,type:'trip',r:R.id,sf:R.sf,ff:R.ff}})});
 ftQ().forEach(t=>{const n={n:nm(t.d),s:`${nm(t.cl)} · ${dm(t.date)}`};t.chg||t.off?no('ftrip',n,'رحلة علف تغيّرت بعد تأكيدها'):!t.amt?no('ftrip',n,'رحلة علف بدون أجرة'):on('ftrip',t.id,n,{d:t.amt,ft:t})});
 iceQ().forEach(t=>{const s=iceS(t.f,t.date),n={n:nm(t.f),s:`${s?.q?`${m$(s.q)} بلاطة × ${m$(s.fp)} · `:''}${dm(t.date)}`,f:t.f,date:t.date};!s?.id?no('ice',n,'ثلج بدون عدد'):cvd(t.f,t.date)?no('ice',n,'ثلج في تصفية سابقة'):!s.q?no('ice',n,'ثلج بدون عدد'):!s.fp?no('ice',n,'ثلج بدون سعر للعميل'):!okE(t.f,s.i)?no('ice',n,'ثلج لاسم موقوف'):on('ice',s.id,n,{c:s.q*s.fp,r:{date:t.date,f:t.f,...cfI(s)}})});
 // مصاريف يوم: لازم ثلجها ورحلاتها يتأكدوا معاها أو قبلها
 const wt=(f,x)=>A.filter(a=>['trip','ice'].includes(a.g)&&a.t.f==f&&a.t.date==x);
 dirty().forEach(t=>{const n={n:nm(t.f),s:`${dm(t.date)} · ${t.ch.slice(-2).join('، ')}`,f:t.f,date:t.date};wt(t.f,t.date).some(a=>a.w)?no('day',n,'مصاريف لها ثلج أو رحلة غير مؤكدة'):on('day',t.f+'|'+t.date,n,{r:{type:'dayok',f:t.f,date:t.date}})});
 srtQ().forEach(r=>no('srt',{n:nm(r.from)},'بكش بانتظار الفرز'));stl().forEach(s=>no('st',{n:nm(s.f)},'تصفية تحتاج مراجعة'));
 const off=a=>(S.cx||{})[a.k];A.forEach(a=>{if(a.g=='day'&&!a.w)a.lk=wt(a.t.f,a.t.date).some(off);a.on=!a.w&&!a.lk&&!off(a)});return A};
const caN=()=>caL().filter(a=>!a.w).length;
const CA=[['ice','ثلج على المزارع','ice'],['trip','رحلات السمك','drv'],['ftrip','رحلات العلف','drv'],['day','مصاريف مُعدّلة','day']];
const caPg=()=>{const A=caL(),Y=A.filter(a=>!a.w),T=Y.filter(a=>a.on),c=sum(T,a=>a.c||0),d=sum(T,a=>a.d||0),W=new Map();A.filter(a=>a.w).forEach(a=>W.set(a.w,[...(W.get(a.w)||[]),a.t.n]));
 const am=a=>a.g=='day'?'':`<span class="caa"><b class="n">${m$(a.g=='ice'?a.c:a.d)}</b>${a.g=='trip'&&a.c!=a.d?`<small>على المزرعة <span class="n">${m$(a.c)}</span></small>`:''}</span>`;
 return`<div class="fl ca" role="dialog" aria-label="تأكيد الكل"><div class="et"><h2>تأكيد الكل</h2></div><div class="bd">${CA.map(([g,t,k])=>{const L=Y.filter(a=>a.g==g);return L.length?`<section class="cag k-${k=='ice'?'fac':k}"><h3>${I({ice:'ice',trip:'truck',ftrip:'truck',day:'cal'}[g])}<span>${t}</span><b class="n">${L.filter(a=>a.on).length}${L.every(a=>a.on)?'':` من ${L.length}`}</b></h3>${L.map(a=>`<button type="button" class="car" role="checkbox" aria-checked="${a.on}" ${a.lk?'disabled':''} data-a="cax" data-v="${esc(a.k)}"><i></i><span class="tx"><b>${esc(a.t.n)}</b><small>${a.lk?'أكّد ثلج اليوم ورحلاته أولًا':esc(a.t.s)}</small></span>${am(a)}</button>`).join('')}${g=='day'?'<p class="mu">مبالغها محسوبة بالفعل.</p>':''}</section>`:''}).join('')}${W.size?`<section class="cag k-day cano"><h3><span>لا تدخل في التأكيد</span><b class="n">${A.length-Y.length}</b></h3>${[...W].map(([w,L])=>{const U=[...new Set(L)];return`<p><b>${w}${L.length>1?` <span class="n">(${L.length})</span>`:''}</b><small>${U.slice(0,4).map(esc).join('، ')}${U.length>4?` و${U.length-4} غيرها`:''}</small></p>`}).join('')}</section>`:''}</div><div class="ft">${toast&&!toast.u?`<p class="wn" role="alert">${esc(toast.t)}</p>`:''}<div class="cat"><div>على المزارع<b class="n">${m$(c)}</b></div><div>للسائقين<b class="n">${m$(d)}</b></div></div><div class="fxb">${B('cago','',T.length?`تأكيد ${m$(T.length)}`:'تأكيد','go',T.length?'':'disabled')}${B('vwx','','رجوع')}</div></div></div>`};
{const r0=vwR,p0=vwPg,c0=cfPg;vwR=id=>id=='#all'?caN():r0(id);vwPg=()=>S.vw=='#all'?caPg():p0();
 cfPg=()=>{const n=caN();return(n>1?`<div class="caq">${B('ca','',`${I('ok')}تأكيد الكل <span class="n">(${n})</span>`)}</div>`:'')+c0()}}
let cfAll=T=>T.forEach(a=>db.L.push({id:uid(),op:uid(),date:a.ft.date,d:a.ft.d,cl:a.ft.cl,ft:a.ft.id,type:'trip',r:a.ft.r,sf:a.ft.amt,ff:0}));
Object.assign(X2,{ca(){S.cx={};S.vw='#all';S.enter=1;toast=null},cax(k){const o=S.cx={...S.cx};o[k]?delete o[k]:o[k]=1;toast=null},
 cago(){const A=caL(),T=A.filter(a=>a.on),P=T.filter(a=>a.r);if(!T.length)return;
  // يوم كان متأكد ودخله ثلج أو رحلة من هنا: يتأكد معاهم، وإلا يرجع في القايمة بعد «تأكيد الكل». لو باقي منه حاجة يفضل
  const D=new Map(P.filter(a=>a.g!='day').map(a=>[a.t.f+'|'+a.t.date,a.t]));for(const[k,t]of D)if(dOk(t.f,t.date)&&!P.some(a=>a.k=='day|'+k)&&!A.some(a=>['trip','ice'].includes(a.g)&&!a.on&&a.t.f==t.f&&a.t.date==t.date))P.push({r:{type:'dayok',f:t.f,date:t.date}});
  mark=db.L.length;P.forEach(a=>db.L.push({id:uid(),op:uid(),...a.r}));cfAll(T.filter(a=>a.ft));S.vw=0;S.cx={};calc();store();say(`تم تأكيد ${m$(T.length)}`)}});
