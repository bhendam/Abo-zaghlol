// ---- النسخة الاحتياطية: شكلها بس. مافيش حاجة بتتبعت من النموذج ده ----
// العدّ على العمليات اللي حصلت بعد آخر نسخة وصلت، مش على السطور: فاتورة بـ3 مبايع عملية واحدة
const bkN=()=>new Set(db.L.slice(db.bk.i).map(r=>r.op)).size;
const bkWhen=()=>{const d=new Date(db.bk.at),x=mk(d);return`${x==today()?'اليوم':dm(x)} ${d.getHours()%12||12}:${p2(d.getMinutes())} ${d.getHours()<12?'ص':'م'}`};
const bkDo=()=>{db.bk={...db.bk,i:db.L.length,at:Date.now()};store()};
const bkAuto=()=>{if(bkN()>=db.bk.auto||Date.now()-db.bk.at>=db.bk.h*36e5)bkDo()};
const bkRow=()=>`<div class="wt2"><span class="tx"><b>${nW(bkN(),'عملية واحدة','عمليتين',bkN()<11?'عمليات':'عملية')} لم تُنسخ</b><small>آخر نسخة ${bkWhen()}</small></span>${B('bknow','','نسخ الآن','p1')}</div>`;
const bkS=()=>`<div class="lbl">نسخة Drive</div><p class="mu">آخر نسخة: <b>${bkWhen()}</b>. بعدها ${nW(bkN(),'عملية واحدة','عمليتين',bkN()>2&&bkN()<11?'عمليات':'عملية')}.</p>${[['warn','تنبيه بعد كل','عملية'],['auto','نسخ تلقائي بعد كل','عملية'],['h','وكذلك كل','ساعة']].map(([k,t,u])=>`<label class="bkf"><span>${t}</span><input inputmode="numeric" data-bk="${k}" value="${db.bk[k]}" aria-label="${t}"><span>${u}</span></label>`).join('')}${B('bknow','','نسخ الآن','ad')}<p class="mu">عرض فقط. النموذج لا يرسل شيئًا إلى  Drive.</p>`;
// البرنامج الحقيقي بيفتح اختيار الملف هنا
X2.bkrs=()=>say('الاسترجاع يعمل في البرنامج المثبّت',0);
X2.bknow=()=>{bkDo();say('تمت النسخة (تجربة، لم يُرسل شيء)',0)};
document.addEventListener('change',e=>{const k=e.target.dataset?.bk;if(!k)return;const n=Math.round(ar(e.target.value));if(n>0){db.bk[k]=n;if(db.bk.warn>=db.bk.auto){if(k=='warn')db.bk.auto=n+1;else if(k=='auto')db.bk.warn=Math.max(1,n-1)}bkAuto();store()}draw()});
