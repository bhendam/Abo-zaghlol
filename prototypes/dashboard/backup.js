// ---- النسخة الاحتياطية: شكلها بس. مافيش حاجة بتتبعت من النموذج ده ----
// العدّ على العمليات اللي حصلت بعد آخر نسخة وصلت، مش على السطور: فاتورة بـ3 مبايع عملية واحدة
const bkN=()=>new Set(db.L.slice(db.bk.i).map(r=>r.op)).size;
const bkWhen=()=>{const d=new Date(db.bk.at),x=mk(d);return`${x==today()?'النهارده':dm(x)} ${d.getHours()%12||12}:${p2(d.getMinutes())} ${d.getHours()<12?'ص':'م'}`};
const bkDo=()=>{db.bk={...db.bk,i:db.L.length,at:Date.now()};store()};
const bkAuto=()=>{if(bkN()>=db.bk.auto||Date.now()-db.bk.at>=db.bk.h*36e5)bkDo()};
const bkRow=()=>`<div class="wt2"><span class="tx"><b>${nW(bkN(),'عملية واحدة','عمليتين',bkN()<11?'عمليات':'عملية')} لسه مش في نسخة</b><small>آخر نسخة وصلت ${bkWhen()}</small></span>${B('bknow','','انسخ دلوقتي','p1')}</div>`;
const bkS=()=>`<div class="lbl">نسخة Drive</div><p class="mu">آخر نسخة وصلت: <b>${bkWhen()}</b>. بعدها ${nW(bkN(),'عملية واحدة','عمليتين',bkN()>2&&bkN()<11?'عمليات':'عملية')}.</p>${[['warn','نبّهني بعد كل','عملية'],['auto','انسخ لوحدك بعد كل','عملية'],['h','وكمان كل','ساعة']].map(([k,t,u])=>`<label class="bkf"><span>${t}</span><input inputmode="numeric" data-bk="${k}" value="${db.bk[k]}" aria-label="${t}"><span>${u}</span></label>`).join('')}${B('bknow','','انسخ دلوقتي','ad')}<p class="mu">ده شكلها بس. النموذج مابيبعتش حاجة لـ Drive.</p>`;
X2.bknow=()=>{bkDo();say('النسخة وصلت (تجربة، مافيش حاجة اتبعتت)',0)};
document.addEventListener('change',e=>{const k=e.target.dataset?.bk;if(!k)return;const n=Math.round(ar(e.target.value));if(n>0){db.bk[k]=n;if(db.bk.warn>=db.bk.auto){if(k=='warn')db.bk.auto=n+1;else if(k=='auto')db.bk.warn=Math.max(1,n-1)}bkAuto();store()}draw()});
