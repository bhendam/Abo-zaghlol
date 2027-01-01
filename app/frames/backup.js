// النسخة الاحتياطية في شاشات السمك: عرض وزراير. الشغل نفسه في الهيكل (shell)
let bkI=()=>parent.HOST.backup(),bkC=()=>parent.HOST.cloud.info(),bkN=()=>parent.HOST.sample?0:bkI().since,bkAuto=()=>{},
bkWhen=()=>{const a=bkI().at;if(!a)return'لا توجد';const d=new Date(a),x=mk(d);return`${x==today()?'اليوم':dm(x)} ${d.getHours()%12||12}:${p2(d.getMinutes())} ${d.getHours()<12?'ص':'م'}`},
bkO=n=>nW(n,'عملية واحدة','عمليتين',n>2&&n<11?'عمليات':'عملية'),
bkRow=()=>`<div class="wt2"><span class="tx"><b>${bkO(bkN())} لم تُنسخ</b><small>آخر نسخة${bkC().linked?' على Drive':''}: ${bkWhen()}</small></span>${B('bknow','',bkC().linked?'نسخ الآن':'حفظ نسخة','p1')}</div>`,
bkF=(k,t)=>`<label class="bkf"><span>${t}</span><input inputmode="numeric" data-bk="${k}" value="${db.bk[k]}" aria-label="${t}"><span>عملية</span></label>`,
bkD8=t=>{const d=new Date(t);return dm(mk(d))},
bkS=()=>{const h=parent.HOST,i=h.info(),c=bkC();return`<div class="lbl">النسخة الاحتياطية</div><p class="mu">آخر نسخة${c.linked?' على Drive':''}: <b>${bkWhen()}</b>. ${bkN()?`بعدها ${bkO(bkN())}.`:''}${c.busy?' جارٍ النسخ.':''}</p>
${c.linked?`${c.err?`<p class="mu c-cash" role="status">آخر محاولة لم تنجح: ${esc(c.err)}</p>`:''}${B('bknow','','نسخ على Drive الآن','ad')}${bkF('auto','نسخ تلقائي بعد كل')}${bkF('warn','تنبيه بعد كل')}<p class="mu">ينسخ أيضًا كل 12 ساعة إذا وُجد جديد. ${i.app?'وينسخ الجديد والتطبيق مغلق متى سمح الهاتف وتوفر الإنترنت.':'النسخ التلقائي يعمل والبرنامج مفتوح ومعه إنترنت فقط.'}${c.mail?`<br>الحساب: ${esc(c.mail)}`:''}${c.until?`<br><b>ينتهي إذن Google ${bkD8(c.until)}</b>، لأن المشروع في وضع Testing.`:''}</p>`
:`${h.sample?'':B('bkcon','','ربط Google Drive','ad')}${bkF('warn','تنبيه بعد كل')}<p class="mu">بدون ربط لا يوجد نسخ تلقائي. احفظ نسخة في ملف خارج الهاتف.</p>`}
${B(c.linked?'bkfile':'bknow','','حفظ نسخة في ملف','ad')}${B('bkin','',c.linked?'استرجاع نسخة':'استرجاع من ملف','ad')}${i.asides?B('bkas','',`نسخ مستبدلة محفوظة (${i.asides})`,'ad'):''}${c.linked?B('bkoff','','إلغاء الربط مع Drive','ad'):''}${i.app?`<div class="lbl">الودجت على الشاشة الرئيسية</div><p class="mu">يراها كل من يمسك الهاتف.</p>${B('pinw','buyers','إضافة مديونية المبايع','ad')}${B('pinw','orders','إضافة طلبات العلف','ad')}${B('hidm',i.hide?'':'1',i.hide?'إظهار المبالغ في الودجت':'إخفاء المبالغ في الودجت','ad')}`:''}<div class="lbl">البرنامج</div><p class="mu">نسخة ${h.version}${h.sample?'':` · ${i.persisted?'التخزين دائم على الهاتف':'الهاتف لم يؤكد التخزين الدائم، فاحفظ نسخة باستمرار'}`}</p>${i.update?B('upd','','تحديث جاهز، اضغط للتحديث','ad'):''}`};
// مسح كل البيانات: لوحده تحت كل المجموعات بإطار أحمر، مش جوه مجموعة البرنامج
dngS=()=>parent.HOST.sample?'':`<section class="cd dng" data-s="sg-wipe">${B('wipe','',`${I('warn')}<span class="tx"><b>مسح كل البيانات</b><small>للبدء بالبيانات الحقيقية بعد التجربة. يُطلب التأكيد مرتين.</small></span>`,'sgh')}</section>`;
Object.assign(X2,{bknow(){parent.HOST.backupNow()},bkfile(){parent.HOST.backupFile()},bkcon(){parent.HOST.cloud.connect()},bkoff(){parent.HOST.cloud.unlink()},bkin(){parent.HOST.restore()},bkrs(){parent.HOST.restore()},bkas(){parent.HOST.asides()},wipe(){parent.HOST.wipe()},upd(){parent.HOST.update()},pinw(v){parent.HOST.pin(v)},hidm(v){parent.HOST.hideMoney(v=='1')}});
document.addEventListener('change',e=>{const k=e.target.dataset?.bk;if(!k)return;const n=Math.round(ar(e.target.value));APP.act(()=>{if(n>0&&n<1000){db.bk[k]=n;if(db.bk.warn>db.bk.auto)db.bk[k=='auto'?'warn':'auto']=n;store()}draw()})});

// السمك والعلف
const swF=()=>`<div class="fsw" role="tablist" aria-label="القسم">${B('dep','fish','السمك','on','role="tab" aria-selected="true"')}${B('dep','feed','العلف','','role="tab" aria-selected="false"')}</div>`;
X2.dep=v=>{if(v=='feed')parent.HOST.show('feed')};
