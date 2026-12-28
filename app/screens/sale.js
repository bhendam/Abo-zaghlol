// ---- شكل واحد لكل العمليات، زي البرنامج القديم: كل الخانات في مكانها من الأول، وكيبورد الموبايل، وتحتها آخر الحركات بتعديل وحذف ----
const cp=(a,v,t,on,x='')=>B(a,v,t+(x?` <small>${x}</small>`:''),'cp'+(on?' on':''),`aria-pressed="${!!on}"`);
// خانة رقم. act هي اللي بتعرف كل مفتاح بيقرا ويكتب فين
const mnK=(d,k)=>/^(pr|ff|sp|fp|cost|xs|pc|fe)$/.test(k)||/^[ptsc]:/.test(k)||k=='n'&&!!OPS[d.op].m;
const nI=(d,k,al,v,ph='',c='',raw=0)=>`<input class="fd nu ${c}" data-n="${esc(k)}" value="${raw?esc(v):v===''||v==null?'':blN(v)}" placeholder="${ph}" aria-label="${esc(al)}" inputmode="${mnK(d,k)?'decimal':'numeric'}" autocomplete="off" enterkeyhint="next">`;
const misK=d=>d.er?parts(d).filter(p=>!p.ok&&!p.opt).map(p=>p.k):[];
// صف أسامي: البحث جنب العنوان، والأكتر استعمالًا ظاهر، واللي متختار مايختفيش
// صف قصير: العنوان والاختيارات جنب بعض
const fxP=(d,k)=>{const{K,c,L,top,act}=plist(d,k),o=OPS[d.op],wh=o.wh&&(d.pk=='WH'||d[k]=='WH'),sl=d.op=='sale'&&!d.rep,t=c.length>1||o.wh?{merch:'المبيع',farm:'المزرعة',driver:'السائق',ice:'المصنع'}[K]:LB(d,k),
 kinds=c.length>1||o.wh?fxI('pk',Array.isArray(o.to)&&!Array.isArray(o.from)?'إلى':'الجهة',(o.wh?cp('pk','WH','المخزن',wh):'')+c.map(x=>cp('pk',x,{farm:'مزرعة',merch:'مبيع',driver:'سائق',ice:'مصنع'}[x],!wh&&x==K)).join('')):'';if(wh)return kinds;
 // فاتورة البيع: الدورات المفتوحة قدامك، وأي مزرعة تانية بالبحث وبتفتح دورة
 const P=needCy(d)&&!sl?top:K=='farm'?fmO(L,act):L,ow=d.op=='pay'&&K=='farm'?new Set(oweQ()):0,T0=ow?[...L.filter(e=>ow.has(e.id)),...top.filter(e=>!ow.has(e.id))]:K=='farm'&&!OPS[d.op].m?fmO(top,act):top,T=sl&&k=='a'?(x=>x.length?x:P)([...T0,...wantCy(act)]):T0;
 return kinds+fxN(d,k,t,{P,top:T,val:d[k],add:needCy(d)&&!sl?'':K=='farm'?'client':K,no:'لا توجد دورة مفتوحة. تُفتح مع أول فاتورة بيع.',sub:sl&&k=='a'?e=>act.has(e.id)?'':'دورة جديدة':ow&&ow.size?e=>ow.has(e.id)?'مصفّاة':'':d.op=='dclr'?e=>X.neg[e.id]>0?`عليه ${m$(X.neg[e.id])}`:'':null})};
// الأرقام السريعة تحت خانتها
const qkL=(d,k)=>{const M=OPS[d.op].m,who=d.a||d.b,o=d.op;if(o=='sale')return k=='n'?quick().slice(0,3):['000'];if(o=='ice')return k=='n'?db.iceq.slice(0,3):[];if(o=='in'&&k=='bad')return[['0','الكل سليم']];if(k!='n'||['trip','audit','swap','settle'].includes(o))return[];
 // وقت التعديل: المقترح هو الرصيد قبل الحركة دي نفسها، عشان الضغط عليه مايقللهاش
 const rp=d.rep&&X.live.find(r=>r.id==d.rep),me=rp&&ends(rp)[d.a?0:1]==who?cnt(rp)||0:0;
 const al=o=='fcol'?Math.max(0,me-bal(who)):!who||['cx','exp','buy'].includes(o)?0:kd(who)=='farm'&&o=='pay'?isCy(who)?0:Math.max(0,payN(who).net+me):o=='dclr'?Math.max(0,(X.neg[who]||0)+me):M?Math.max(0,bal(who)+me):isP(d.a)?Math.max(0,bx(d.a)+me):0;
 return[...(al?[[String(al),`${M?'الرصيد':'كله'} <span class="n">${m$(al)}</span>`]]:[]),...(M?['000']:['fix','dclr','lost','found'].includes(o)?[]:quick().slice(0,al&&flds(d).length>1?2:3))]};
const fxG=d=>{const F=flds(d),er=misK(d).includes('n'),ph={sale:{pr:'مسودة'},in:{bad:'للفرز لاحقًا'}}[d.op]||{},T=(k,l)=>k=='n'&&['sale','out','in','emp','mv','mf','ff','mm','buy'].includes(d.op)?'عدد البكش':l;
 return band('n','num','الأرقام',`<div class="fxg f${F.length}${d.op=='sale'?' sl2':''}">${F.map(([k,l],i)=>{const e=er&&(k=='bad'&&num(d.bad)>num(d.n)||i==0&&!num(d[k]))&&(d.op!='rec'||k=='bad'),Q=qkL(d,k);return`<div class="${e?'er':''}" data-k="g-${k}"><label><b>${T(k,l)}</b>${nI(d,k,T(k,l),d[k],ph[k]||(k=='cost'?'اختياري':''))}</label>${Q.length?`<div class="fxq">${Q.map(x=>Array.isArray(x)?B('qk',k+'|'+x[0],x[1]):B('qk',k+'|'+x,x,'n')).join('')}</div>`:''}</div>`}).join('')}</div>`)};
// سطر تحت الأرقام: سعر البكشة، أو الرصيد قبل وبعد
const fxH=d=>{const A=[],n=num(d.n),p=num(d.pr);if(d.op=='sale'){if(d.a&&!d.rep&&!isCy(d.a))A.push('تبدأ دورة جديدة');if(n)A.push(p?`البكشة بـ <b class="n">${m$(Math.round(p/n))}</b>`:'بدون مبلغ تُحفظ مسودة')}
 else if(!['ice','audit','dclr'].includes(d.op)&&!(d.op=='pay'&&kd(d.b)=='farm'&&!d.rep&&(x=>x.a||x.q||x.pd)(payN(d.b))))for(const k of['a','b'])if(d[k]&&Array.isArray(OPS[d.op][k=='a'?'from':'to'])){const x=lineT(d,k)[1],M=OPS[d.op].m;if(x)A.push(`${M?'رصيد':'عهدة'} ${d[k]=='WH'?'المخزن':{merch:'المبيع',farm:'المزرعة',driver:'السائق',ice:'المصنع'}[kd(d[k])]}${M&&isCy(d[k])?' قبل العمولة':''}: ${x}`)}
 return`<div class="fxh" data-k="f-h">${A.map(x=>`<p>${x}</p>`).join('')}${hintB(d)}</div>`};
const ttl=d=>({'out:farm':'صادر بكش لمزرعة','out:merch':'صادر بكش لمبيع','in:merch':'وارد بكش من مبيع','in:farm':'وارد بكش من مزرعة',sale:'فاتورة بيع',trip:'رحلة سائق',ice:'سحب ثلج',rec:'صادر للتدوير',swap:'وارد من التدوير',buy:'شراء بكش',emp:'بكش من مزرعة لمبيع',mf:'بكش من مبيع لمزرعة',ff:'بكش بين مزرعتين',mm:'بكش بين مبيعين',exp:'مصاريف مزرعة',settle:'تصفية مزرعة',coll:'تحصيل من مبيع',fcol:'تحصيل من عميل','pay:farm':'دفع لعميل','pay:driver':'دفع لسائق','pay:ice':'دفع لمصنع ثلج',disc:'خصم أو سماح',cx:'مصروف شركة',audit:'جرد',dclr:'تالف على السائق',px:'مبالغ المسودات'})[okK(d)]||OPS[d.op].t||oT(okK(d));
const fxT=d=>{const x=d.date,T=today();return`<div class="fxt" data-k="f-t"><h2>${d.rep?'التاريخ':ttl(d)}</h2>${d.op=='px'?'':`${x!=T&&!d.rep?B('wd0','','العودة لليوم','wd1'):''}<label class="fxd${x==T?'':' old'}"><span>${x==T?'اليوم ':x==plus(T,-1)?'أمس ':dn(x)+' '}<span class="n">${dm(x)}</span></span><u>تغيير</u><input type="date" data-d="date" max="${T}" value="${x}" aria-label="التاريخ"></label>`}</div>`};
// البكش: «إلى مين» و«من مين» أول خانة، ولو اتغيّرت العدد والسائق بيفضلوا
const KDL={out:['إلى',['مزرعة','مبيع','التدوير']],in:['من',['مبيع','مزرعة','التدوير','شراء']],mv:['',['مزرعة لمبيع','مبيع لمزرعة','مزرعة لمزرعة','مبيع لمبيع']],st:['',['جرد','تصحيح','فاقد','بدون مصدر']]};
const fxK=d=>{if(d.inl&&/^f?coll?$/.test(d.op))return fxI('kd','من',[['coll','مبيع'],['fcol','عميل']].map(([o,t])=>cp('kd',o,t,o==d.op)).join(''));const g=d.inl&&bgOf(okK(d));return g?fxI('kd',KDL[g[0]][0],g[2].filter(x=>x[0]!='openwh').map(([o],i)=>cp('kd',o,KDL[g[0]][1][i],o==okK(d))).join('')+(g[0]=='st'?B('ed','wh|','افتتاحي','cp'):'')):''};
const form=d=>{const o=d.op,c=OPS[o],T=[fxT(d)],er=misK(d);if(o=='px')return`<div class="fx">${T}${pxB(d)}</div>`;const fixd=o=='settle'&&d.rep,pc=parts(d).map(p=>p.k);
 T.push(fxK(d));
 if(o=='ice'&&!d.rep||o=='ice'&&of('ice').filter(live).length>1)T.push(fxI('i','المصنع',of('ice').filter(live).map(e=>cp('fac',e.id,esc(e.name),e.id==d.i)).join('')+(of('ice').some(live)?'':B('add','ice|fac',`${I('plus')}مصنع جديد`,'cp ad1')),er.includes('i')));
 if(fixd)T.push(band('a','farm','المزرعة',`<p class="fxf">${esc(nm(d.a))}</p>`));else for(const k of['a','b'])if(Array.isArray(c[k=='a'?'from':'to']))T.push(fxP(d,k));
 if(pc.includes('cat'))T.push(fxI('cat',o=='disc'?'السبب':o=='fix'?'النوع':'البند',catL(d).map(x=>cp('cat',x,esc(x),x==d.cat)).join(''),er.includes('cat')));
 if(pc.includes('rt'))T.push(fxI('rt','نوع الرحلة',of('route').filter(live).map(e=>cp('rt',e.id,rtL(e),e.id==d.r,`<span class="n">${m$(e.sf)}</span>`)).join('')||rtN(),er.includes('rt')));
 if(pc.includes('tf')){const{L,act}=plist({op:'out',pk:'farm',a:'',b:''},'b'),P=fmO(L,act);T.push(fxN(d,'tf','المزرعة <small>اختياري</small>',{P,top:P.filter(e=>act.has(e.id)),val:d.tf,a:'tf'}))}
 if(o=='exp'&&!d.rep){if(d.a)T.push(band('day','day','اليوم',dayC(d)),band('cs','num','مصاريف اليوم',`<div data-p="cs">${costB(d)}</div>`,0,1))}
 else if(o=='settle'){if(d.a)T.push(band('st','num','الحساب',setX(d),0,1))}
 else{if(pc.includes('drv'))T.push(o=='ice'?fxD(d,'idr','الناقل',idr(d)):fxD(d,'drv','السائق',d.drv));T.push(fxG(d));if(pc.includes('neg')&&d.drv)T.push(fxI('neg','سبب التلف',cp('neg','0','عادي',!d.neg)+cp('neg','1','إهمال السائق',!!d.neg)));T.push(fxH(d))}
 T.push(`<div class="fxe" data-k="f-e">${d.op=='settle'?'':d.nt||d.note?`<input class="tx1" data-d="note" value="${esc(d.note)}" placeholder="ملاحظة" aria-label="ملاحظة" autocomplete="off">`:B('nt','','+ ملاحظة')}${d.inl&&(d.a&&d.a!='WH'||d.b||d.tc)?B('clr','','مسح الكل','mu1'):''}</div>`);
 return`<div class="fx">${T.join('')}</div>`};
// اللي بيفضل بعد «حفظ وواحدة تانية»
const AG={sale:'حفظ وفاتورة أخرى',out:'حفظ وصادر آخر',in:'حفظ ووارد آخر',emp:'حفظ وحركة أخرى',mf:'حفظ وحركة أخرى',ff:'حفظ وحركة أخرى',mm:'حفظ وحركة أخرى',trip:'حفظ ورحلة أخرى',ice:'حفظ وسحب آخر'};
const agK=d=>({drv:d.drv||'',drvT:1,...(['sale','emp','mf','ff','mm'].includes(d.op)?{a:d.a}:{}),...(d.op=='trip'?{b:d.b,r:d.r,n:String(X.E[d.r]?.sf||'')}:{}),...(d.op=='ice'?{i:d.i,idr:d.idr,fp:d.fp,sp:d.sp}:{})});
const foot=d=>{if(d.askD&&d.askD==d.date&&oldD(d))return askB(d);const ok=ready(d),o=d.op,del=d.rep?B('dlq',d.rep,'حذف','rd'):'',W=ftW(d)||(d.er&&!ok?`<p class="wn er" role="alert">${miss(d)}</p>`:'');
 if(kpQ(d))return`<div class="ft">${W}${kpB(d,kpQ(d))}<div class="fxb">${del}</div></div>`;
 if(['px','exp','settle'].includes(o)&&!d.rep){if(o=='px'?!pxL().length:!d.a||o=='exp'&&!ok&&!pendC(d).length&&dayS(d.a,d.date).ok)return'';return`<div class="ft">${W}<button type="button" class="go wide" data-a="save" data-v="" ${ok?'':'disabled'}>${ok?goT(d):miss(d)}</button></div>`}
 return`<div class="ft">${W}<div class="fxb">${B('save','',d.rep?goT(d):'حفظ','go')}${d.rep?del:d.inl&&AG[o]?B('save','g',AG[o]):''}</div></div>`};
const sheet=d=>`<div class="fl g-${grp(d.op)}"><div class="et${d.rep?' edb':''}"><h2>${d.rep?'تعديل '+ttl(d):OPS[d.op].t}</h2>${B('close','','إلغاء','edx1')}</div><div class="bd"><div class="fm">${form(d)}</div></div>${foot(d)}</div>`;
// ---- آخر الحركات تحت الفورم: سطر نحيف، و«تعديل» و«حذف» مكتوبين ----
const rwN=r=>{const o=opOf(r),[a,b]=ends(r);return o=='cx'?r.cat:o=='fix'?opN(r):o=='rec'?'التدوير':o=='swap'?'من التدوير':o=='buy'?'شراء':['in','coll','disc','settle','exp','fcol','lost','audit'].includes(o)?short(a):short(b)};
const rwS=r=>{const o=opOf(r),[a,b]=ends(r);return[['sale','emp','mf','ff','mm'].includes(o)?'من '+short(a):o=='ice'?nm(a):o=='trip'?[nm(r.r),r.f&&short(r.f),r.cl&&nm(r.cl)].filter(Boolean).join(' · '):o=='exp'?r.cat:o=='disc'?r.why||'':o=='settle'?`العمولة ${m$(r.comm)}`:'',dm(r.date),r.d&&!['trip','pay','dclr'].includes(o)?nm(r.d):'',r.w?'بانتظار الفرز':r.bad&&o!='rec'?`${m$(r.bad)} تالف`:'',r.type=='sale'&&sOfR(r)?'مصفّاة':'',r.note||''].filter(Boolean).join(' · ')};
const rwV=r=>{const o=opOf(r),M=OPS[o]?.m;return o=='settle'?`<b class="n">${m$(r.net)}</b>`:`<b class="n ${M?'':r.type=='ice'?'c-ice':'bk'}">${m$(cnt(r))}</b>${r.type=='sale'?r.amt?`<b class="n">${m$(r.amt)}</b>`:'<b class="dr0">مسودة</b>':''}`};
const rwL=r=>`<div class="rx" data-k="r-${r.id}"><div class="rx1"><span>${esc(rwN(r))}</span>${rwV(r)}</div><div class="rx2"><span>${esc(rwS(r))}</span>${B('edit',r.id,'تعديل','',`aria-label="تعديل ${esc(rwN(r))}"`)}${B('dlq',r.id,'حذف','rd',`aria-label="حذف ${esc(rwN(r))}"`)}</div></div>`;
// بترتيب التسجيل مش بالتاريخ: آخر حاجة كتبها فوق، ولو بتاريخ قديم
const recL=d=>{const p=new Map(db.L.map((r,i)=>[r.id,i]));return X.live.filter(r=>opOf(r)==d.op&&(!d.fk||kd(ends(r)[d.op=='in'?0:1])==d.fk)).sort((a,b)=>(p.get(X.rt(b))??p.get(b.id)??0)-(p.get(X.rt(a))??p.get(a.id)??0))};
const lstB=d=>{if(d.op=='px')return'';const L=recL(d),n=S.lsx==okK(d)?60:5;return L.length?`<section class="rxl" data-k="rxl"><h3>${{sale:'آخر الفواتير',settle:'آخر التصفيات',exp:'آخر المصاريف'}[d.op]||'آخر الحركات'}</h3>${L.slice(0,n).map(rwL).join('')}${L.length>n?n==5?B('lsx',okK(d),'عرض المزيد','lk c'):B('tab','log','كل الحركة','lk c'):''}</section>`:''};
// الحذف: سؤال واحد بيقول إيه اللي هيتشال، وبعده «تراجع»
const delT=r=>{const o=opOf(r),M=OPS[o]?.m;return`${rwN(r)}، ${o=='settle'?`صافي ${m$(r.net)}`:M?`${m$(cnt(r))} جنيه`:o=='ice'?`${m$(r.q)} بلاطة`:`${m$(cnt(r))} بكش`}${r.type=='sale'?r.amt?`، ${m$(r.amt)} جنيه`:'، مسودة':''}`};
const askV=id=>{const r=X.live.find(x=>x.id==id);if(!r)return'';const o=opOf(r),s=S4.includes(r.type)&&sOfR(r);return`<div class="askw" data-k="ask"><div role="alertdialog" aria-modal="true" aria-label="تأكيد الحذف"><h3>حذف ${OPS[o]?.t||opN(r)}؟</h3><p>${esc(delT(r))}. ${o=='settle'?'ترجع دورة المزرعة مفتوحة.':s?`ضمن تصفية ${dm(s.date)}، وتحتاج تأكيدًا جديدًا.`:'تبقى في السجل كملغاة.'}</p><div class="fxb">${B('void',id,'حذف','go rd1')}${B('dlx','','رجوع')}</div></div></div>`};
// مسودات النسخ القديمة: فاتورة بكذا مبيع أو وارد من كذا جهة بتتقسم، كل واحد لوحده، ومافيش رقم بيضيع
function migF(){const sp=d=>{if(!d)return[];d.act='';d.fresh=1;d.nc=0;d.pick='';const b={...d,lines:[],mq:{}};if(d.op=='sale'&&!d.rep&&d.lines?.length)return d.lines.map(l=>({...b,b:l.m,n:l.n||'',pr:l.pr||''}));const Q=Object.entries(d.mq||{}).filter(([,l])=>num(l.n)||num(l.bad));return d.op=='in'&&Q.length?Q.map(([a,l])=>({...b,a,n:l.n||'',bad:l.bad??''})):[d]};
 for(const k in S.fm){const[a,...z]=sp(S.fm[k]);if(a)S.fm[k]=a;S.hold.push(...z.map(x=>({...x,inl:0})))}S.hold=S.hold.flatMap(sp)}
