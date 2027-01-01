// ---- عملية اتقطعت: بتفضل فوق في الرئيسية لحد ما تكمّلها أو تمسحها بنفسك ----
const hasD=d=>!!(d.tc||(d.op=='audit'||d.au?0:d.a||d.b));
// رحلة وتصفية أرقامهم مقترحة، فبتتعدّ لما يكتب هو (ty)
const wrD=d=>{const v=o=>Object.values(o||{});return!!(svX(d).length||d.note||(['trip','settle'].includes(d.op)?d.ty:[d.n,d.bad,d.cost,d.emp].some(num))||d.lines?.some(l=>num(l.n)||num(l.pr))||v(d.mq).some(l=>num(l.n)||num(l.bad))||v(d.cv).some(c=>num(c?.n)||c?.t)||v(d.px).some(num)||v(d.tr).some(t=>t?.st)||d.ic||d.qt&&num(d.q)||d.rep&&d.tc)};
const stash=d=>{if(!d||!d.tc||!wrD(d))return;S.hold.push({...d,bk:null});say(`${d.rep?'تعديل ':''}${oT(okK(d))} لم تُحفظ، موجودة في «مسودات»`,0)};
const unfW=d=>[d.a||d.b?esc(nm(d.a||d.b)):'',d.lines?.length?`${nW(d.lines.length,'مبيع واحد','مبيعين','مبايع')} · ${m$(sum(d.lines,l=>num(l.n)))} بكش`:num(d.n)&&d.op!='settle'?`${m$(num(d.n))} ${OPS[d.op].m?'جنيه':d.op=='ice'?'بلاطة':'بكش'}`:'',d.date!=today()?dm(d.date):''].filter(Boolean).join(' · ');
const unfL=()=>[...Object.entries(S.fm).filter(([,d])=>wrD(d)).map(([k,d])=>['op',k,d]),...S.hold.map((d,i)=>['held',i,d])].map(([a,v,d])=>`<div class="cd unf g-${grp(d.op)}">${B(a,v,`${I(OPS[d.op].ic)}<span class="tx"><b>${d.rep?'تعديل ':''}${oT(okK(d))}</b><small>${unfW(d)}</small></span><em>متابعة</em>`)}${B('unx',a+'|'+v,I('x'),'ib','aria-label="امسحها"')}</div>`).join('');
// أكتر من عملية مفتوحة في نفس الوقت: كل واحدة باسم مزرعتها، والتبديل بضغطة
const swB=(d,top)=>{const L=S.hold.map((h,i)=>[h,i]).filter(x=>!x[0].rep),u=d&&(d.a||d.b);if(!top||!L.length)return'';const N1=x=>esc(x.a||x.b?short(x.a||x.b):oT(okK(x))),n=x=>x.op=='sale'?`${x.a&&x.b?` · ${esc(nm(x.b))}`:''}${num(x.n)?` <i class="n">${m$(num(x.n))}</i>`:''}`:x.lines?.length?` <i class="n">${m$(sum(x.lines,l=>num(l.n)))}</i>`:x.op!='sale'?` <i>${oT(okK(x))}</i>`:'';return`<div class="swh"><span>معلّق</span>${L.map(([h,i])=>B('held',i,N1(h)+n(h),'g-'+grp(h.op))).join('')}</div>`};
const unfN=()=>Object.values(S.fm).filter(wrD).length+S.hold.length;
const setInl=d=>{const k=okK(d),o=S.fm[k];if(o&&wrD(o))S.hold.push(o);delete S.fm[k];d.inl=1;d.bk=null;d.once=0;S.op=k;S.og=ogOf(k);S.lo[S.og]=k;S.tab='ops';S.root='ops';S.more=0;S.top=1;S.d=d};
Object.assign(X2,{held(i){const d=S.hold[+i],_=d.fresh=1,c=S.d?.inl&&!S.d.rep&&wrD(S.d)?S.d:0;toast=null;if(c)S.hold[+i]={...c,inl:0};else S.hold.splice(+i,1);if(c&&c!==d)delete S.fm[okK(c)];if(d.rep){d.inl=0;S.d=d;S.enter=1}else setInl(d)},
 park(){const d=S.d,k=okK(d);S.hold.push({...d,inl:0});delete S.fm[k];begin(k,{inl:1});S.enter=0;S.top=1;},
 unx(v){const[a,k]=v.split('|'),d=a=='op'?S.fm[k]:S.hold[+k];if(a=='op')delete S.fm[k];else S.hold.splice(+k,1);S.gone=d;say('تم المسح',0,{a:'unb',v:'',t:'إعادة'})},unb(){if(S.gone)S.hold.push({...S.gone,inl:0});S.gone=0;toast=null},
 srt0(id){const r=X.live.find(x=>x.id==id);if(!r?.w)return;mark=db.L.length;const{at,id:_,...o}=r;db.L.push({...o,ok:r.w,bad:0,w:0,id:uid(),rep:id});calc();store();say(`${m$(r.w)} بكش من ${nm(r.from)} الكل سليم`)}});
// ---- يوم المزرعة: فواتيره وبكشه ومصاريفه في سطر واحد فوق حركاته ----
const dayH=(f,x)=>{const L=X.live.filter(r=>r.date==x),S0=L.filter(r=>r.type=='sale'&&r.f==f),b=S0.reduce((t,r)=>t+r.boxes,0),v=sum(S0,r=>r.amt),e=costOn(L.filter(r=>r.f==f&&!r.wt),f),i=sum(L,r=>r.type=='box'&&r.to==f?r.ok:0),o=sum(L,r=>r.type=='box'&&r.from==f?r.ok+r.bad+(r.w||0):0)+sum(S0,r=>r.emp||0),c=(t,n,k='')=>n?`<span><small>${t}</small><b class="n ${k}">${m$(n)}</b></span>`:'';
 return`<div class="dyh"><h3>${x==today()?'اليوم':dn(x)} <span class="n">${dm(x)}</span>${S0.length?`<small>${nW(S0.length,'فاتورة واحدة','فاتورتين','فواتير')}</small>`:''}${S0.length?B('cday',f+'|'+x,'مصاريفه','itb'):''}</h3>${S0.length||e?`<div class="dyg">${c('طلع بكش',b,'bk')}${c('البيع',v)}${c('المصاريف',e)}${c('بكش مستلم',i,'bk')}${c('فارغ خرج',o,'bk')}</div>`:''}</div>`};
// ---- أسبوع الحساب: من آخر يوم حساب لحد النهارده. لو النهارده هو اليوم، من اللي قبله ----
const WD=['الأحد','الاتنين','التلات','الأربع','الخميس','الجمعة','السبت'];
const wkS=k=>{let x=plus(today(),-1);while(dt(x).getDay()!=db.wk[k])x=plus(x,-1);return x};
const wkR=k=>!db.wk[k]&&db.wk[k]!==0||S.wk=='0'?null:S.wk=='2'?[plus(wkS(k),-7),plus(wkS(k),-1)]:[wkS(k),today()];
const wkB=(id,x)=>stmt(id).filter(o=>o.r.date<x).pop()?.after||0;
const wkT=(id,R)=>{const L=stmt(id).filter(o=>o.r.date>=R[0]&&o.r.date<=R[1]);return{n:L.filter(o=>['trip','ice'].includes(o.r.type)).length,q:sum(L,o=>o.r.q||0),w:sum(L.filter(o=>o.v>0),o=>o.v),p:-sum(L.filter(o=>o.v<0),o=>o.v)}};
const wkL=e=>{if(!(e.kind in db.wk))return'';const t=wkT(e.id,[wkS(e.kind),today()]);return`<small>من ${WD[db.wk[e.kind]]}: ${t.n?(e.kind=='ice'?`${m$(t.q)} بلاطة`:nW(t.n,'رحلة واحدة','رحلتين','رحلات'))+` · <b class="n">${m$(t.w)}</b>`:'لا يوجد'}</small>`};
const wkH=(e,R)=>{if(!(e.kind in db.wk))return'';const sg3=seg('wk',S.wk||'1',[['1',`من ${WD[db.wk[e.kind]]}`],['2','السابق'],['0','الكل']]);if(!R)return sg3;const t=wkT(e.id,R),b=wkB(e.id,R[0]);return sg3+(S.fd&&e.kind=='ice'?'':`<table class="payx"><tr><td>قبل ${WD[dt(R[0]).getDay()]} ${dm(R[0])}</td><td><b class="n">${m$(b)}</b></td></tr><tr><td>${e.kind=='ice'?`سحب ${m$(t.q)} بلاطة`:t.n?nW(t.n,'رحلة واحدة','رحلتين','رحلات'):'رحلات'}</td><td><b class="n">${m$(t.w)}</b></td></tr><tr><td>مدفوع له</td><td><b class="n">${m$(-t.p||0)}</b></td></tr><tr class="tt"><td>له حتى ${R[1]==today()?'اليوم':dm(R[1])}</td><td><b class="n">${m$(b+t.w-t.p)}</b></td></tr></table>`)};
Object.assign(X2,{wk(v){S.wk=v},late(){const L=[7,14,21,30];db.late=L[(L.indexOf(db.late)+1)%4];store()},wkd(k){db.wk[k]=(db.wk[k]+1)%7;store()}});
// مكان التقارير المطبوعة وتسليم اليوم، بيتصمّموا لوحدهم
const repS=()=>`<p class="soon">${I('log')}<span><b>تسليم اليوم وتقارير PDF</b><small>قيد التصميم.</small></span></p>`;
