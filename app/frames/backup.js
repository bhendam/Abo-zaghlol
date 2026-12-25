// النسخة الاحتياطية في شاشات السمك: عرض وزراير. الشغل نفسه في الهيكل (shell)
let bkI=()=>parent.HOST.backup(),bkN=()=>parent.HOST.sample?0:bkI().since,bkAuto=()=>{},
bkWhen=()=>{const a=bkI().at;if(!a)return'لا توجد';const d=new Date(a),x=mk(d);return`${x==today()?'اليوم':dm(x)} ${d.getHours()%12||12}:${p2(d.getMinutes())} ${d.getHours()<12?'ص':'م'}`},
bkO=n=>nW(n,'عملية واحدة','عمليتين',n>2&&n<11?'عمليات':'عملية'),
bkRow=()=>`<div class="wt2"><span class="tx"><b>${bkO(bkN())} لم تُنسخ</b><small>آخر نسخة: ${bkWhen()}</small></span>${B('bknow','','حفظ نسخة','p1')}</div>`,
bkS=()=>{const h=parent.HOST,i=h.info();return`<div class="lbl">النسخة الاحتياطية</div><p class="mu">آخر نسخة: <b>${bkWhen()}</b>. ${bkN()?`بعدها ${bkO(bkN())}.`:''}</p>${B('bknow','','حفظ نسخة في ملف','ad')}${B('bkin','','استرجاع من ملف','ad')}${i.asides?B('bkas','',`نسخ مستبدلة محفوظة (${i.asides})`,'ad'):''}<label class="bkf"><span>تنبيه بعد كل</span><input inputmode="numeric" data-bk="warn" value="${db.bk.warn}" aria-label="تنبيه بعد كل"><span>عملية</span></label><p class="mu">الرفع على Drive غير متاح في هذه النسخة. احفظ الملف على Drive من قائمة المشاركة.</p><div class="lbl">البرنامج</div><p class="mu">نسخة ${h.version}${h.sample?'':` · ${i.persisted?'التخزين دائم على الهاتف':'الهاتف لم يؤكد التخزين الدائم، فاحفظ نسخة باستمرار'}`}</p>${i.update?B('upd','','تحديث جاهز، اضغط للتحديث','ad'):''}`};
Object.assign(X2,{bknow(){parent.HOST.backupNow()},bkin(){parent.HOST.restore()},bkrs(){parent.HOST.restore()},bkas(){parent.HOST.asides()},upd(){parent.HOST.update()}});
document.addEventListener('change',e=>{const k=e.target.dataset?.bk;if(!k)return;const n=Math.round(ar(e.target.value));APP.act(()=>{if(n>0&&n<1000){db.bk[k]=n;if(db.bk.warn>db.bk.auto)db.bk.auto=n;store()}draw()})});

// السمك والعلف
const swF=()=>`<div class="fsw" role="tablist" aria-label="القسم">${B('dep','fish','السمك','on','role="tab" aria-selected="true"')}${B('dep','feed','العلف','','role="tab" aria-selected="false"')}</div>`;
X2.dep=v=>{if(v=='feed')parent.HOST.show('feed')};
