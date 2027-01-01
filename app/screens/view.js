// ---- الحركة المحفوظة مقفولة: الضغط عليها بيعرضها للقراءة، و«تعديل» هو اللي بيفتح الفورم ----
// الناقصة (فاتورة من غير مبلغ، أو وارد مستني الفرز) لسه ماخلصتش، فبتفتح على خانتها على طول
const vwR=id=>X.live.find(r=>r.id==id),opnQ=r=>r.type=='sale'&&!r.amt||!!r.w;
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
const vwPg=()=>{const r=vwR(S.vw);if(!r)return'';const o=opOf(r),s=S4.includes(r.type)&&sOfR(r),t=['open','adv'].includes(r.type)?TYPE[r.type]:o=='oth'?opN(r):OPS[o].t;return`<div class="fl vw g-${o=='oth'?'bk':grp(o)}" role="dialog" aria-label="${t}"><div class="et"><h2>${t} <small class="n">${dm(r.date)}</small></h2></div><div class="bd"><dl>${vwL(r).map(([k,v,n])=>`<div class="k-${vwC(k,n)}"><dt>${k}</dt><dd${n?' class="nn"':''}>${esc(v)}</dd></div>`).join('')}</dl>${s?`<p class="mu">ضمن تصفية ${dm(s.date)}.</p>`:''}</div><div class="ft"><div class="fxb">${B('edit',r.id,'تعديل','go')}${r.type=='open'?'':B('dlq',r.id,'حذف','rd')}${B('vwx','','رجوع')}</div></div></div>`};
Object.assign(X2,{vw(id){const r=vwR(id);if(!r)return;if(opnQ(r))return X2.edit(id);if(r.type=='settle'){S.fnd=0;return X2.arcv(X.rt(r))}S.vw=id;S.enter=1;toast=null},vwx(){S.vw=0}});
