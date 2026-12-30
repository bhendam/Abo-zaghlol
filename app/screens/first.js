// ---- أول يوم: الدفتر فاضي. كارت بخطوات تقدر تسيبها، وصفحة سطور لكل نوع ----
const BLK={merch:['المبايع','مبيع'],client:['العملاء ومزارعهم','عميل'],driver:['السائقين','سائق'],ice:['مصانع الثلج','مصنع']};
const nOf=k=>k=='client'?of('client').length:of(k).length;
const startC=()=>{if(!db.nw)return'';const R=[['ed','co|','اسم الشركة ورقمها',db.co.name?esc(db.co.name):''],['ed','wh|','بكش المخزن',opV('WH')?`${m$(opV('WH').boxes)} سليم${opV('WH').bad?`، ${m$(opV('WH').bad)} تالف`:''}`:''],...Object.entries(BLK).map(([k,[t]])=>['blk',k,k=='merch'?'المبايع وأرصدتهم':k=='client'?'العملاء وبكشهم':t,nOf(k)?`تم تسجيل ${m$(nOf(k))}`:''])];return`<section class="cd stc">${B('bkrs','',`<span class="tx">لديك نسخة محفوظة؟</span><b>استرجاع</b>`,'stv')}<h2>بدء الدفتر</h2><p>يمكن إضافة الأسماء أثناء التسجيل.</p>${R.map(([a,v,t,x])=>B(a,v,`<i class="${x?'dn1':''}">${x?I('ok'):''}</i><span class="tx"><b>${t}</b>${x?`<small>${x}</small>`:''}</span>${I('fw')}`,'str')).join('')}${B('nwx','','تم، إخفاء البطاقة','itb')}</section>`};
// سطر لكل اسم. بيتحفظ أول ما تسيبه، فالقفل مايضيّعش اللي فات
const blE=k=>k=='client'?of('farm').filter(live):of(k).filter(live);
const blNew=k=>({id:'',name:'',oa:'',os:'1',ob:'',or:'',sp:'',fp:''});
const blOf=(k,e)=>{const o=opG(e.id);return{id:e.id,name:nm(e.id),lk:k=='client'&&farms(e.c).length>1,sp:e.sp||'',fp:e.fp||'',...o}};
const bi=(i,f,l,v,x='')=>`<label><small>${l}</small><input data-b="${i}|${f}" value="${esc(v)}" ${x||'inputmode="decimal" class="nu"'} autocomplete="off" enterkeyhint="next"></label>`;
// فواصل الآلاف وهو بيكتب، والمؤشر مكانه
const blN=v=>{const s=String(v??'').replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g,'.').replace(/[^\d.]/g,'');if(!s)return'';const[a,...b]=s.split('.');return a.replace(/^0+(?=\d)/,'').replace(/\B(?=(\d{3})+$)/g,',')+(b.length?'.'+b.join(''):'')};
const blFmt=t=>{const n=t.value.slice(0,t.selectionStart).replace(/[^\d٠-٩.٫]/g,'').length,v=blN(t.value);if(v==t.value)return;t.value=v;let i=0,k=0;while(i<v.length&&k<n)if(v[i++]!=',')k++;t.setSelectionRange(i,i)};
const blRow=(r,i)=>{const k=S.bl.k,m=k=='merch';return`<div class="blr k-${KX[k]||'what'}" data-r="${i}"><div class="bl1">${bi(i,'name',BLK[k][1]+' '+(i+1),r.name,r.lk?'readonly':'data-nm="1"')}<span class="bok">${r.ok?I('ok'):''}</span></div><div class="bl2">${B('bls',i,m?r.os=='-1'?'له عندك':'لك عنده':r.os=='-1'?'لك عنده':'مستحق له','tg')}${bi(i,'oa','المبلغ',blN(r.oa))}</div>${(x=>x?`<div class="bl2">${x}</div>`:'')((m&&r.os!='-1'?bi(i,'or','منه آخر 7 أيام',blN(r.or)):'')+(m||k=='client'?bi(i,'ob','بكش',blN(r.ob)):'')+(k=='ice'?bi(i,'sp','سعر الشراء',r.sp)+bi(i,'fp','السعر على العميل',r.fp):''))}${r.err?`<p class="wn" role="alert">${r.err}</p>`:''}</div>`};
const blTot=()=>{const{k,R}=S.bl,A=R.filter(r=>r.name.trim()),g=(s)=>sum(A.filter(r=>(r.os=='-1')==s),r=>ar(r.oa||0)),a=g(false),b=g(true),m=k=='merch',bx0=sum(A,r=>ar(r.ob||0));return`<span><small>الأسماء</small><b class="n">${A.length}</b></span><span><small>${m?'لك عندهم':'مستحق لهم'}</small><b class="n ${m?'c-cash':''}">${m$(a)}</b></span>${b?`<span><small>${m?'لهم عندك':'لك عندهم'}</small><b class="n ${m?'':'c-cash'}">${m$(b)}</b></span>`:''}${m||k=='client'?`<span><small>بكش</small><b class="n bk">${m$(bx0)}</b></span>`:''}`};
const blkPg=()=>`<p class="mu">الاسم والرصيد الافتتاحي. يُحفظ كل سطر تلقائيًا.${S.bl.k=='client'?' تُضاف باقي المزارع من الإعدادات.':S.bl.k=='merch'?' «منه آخر 7 أيام» بدون رقم يُحسب كله قديمًا.':''}</p><div id="blk">${S.bl.R.map(blRow).join('')}</div>`;
const blFt=()=>`<div class="ft blt" id="blt">${blTot()}</div>`;
function blSave(i){const{k,R}=S.bl,r=R[i];if(!r)return;const n=r.name.trim().replace(/\s+/g,' ');r.err='';if(!n){if(r.oa||r.ob)r.err='اكتب الاسم أولًا.';return}
 const base=k=='client'?'client':k,own=r.id&&(k=='client'?X.E[r.id].c:r.id);if(!r.lk&&of(base).some(e=>e.id!=own&&nr0(e.name)==nr0(n))){r.err='الاسم مسجّل من قبل.';return}
 if(k=='ice'&&!(ar(r.sp)&&ar(r.fp))){r.err='اكتب السعرين: شراء وعلى العميل.';return}
 if(!r.id){const e={id:uid(),kind:base,name:n};db.E.push(e);r.id=e.id;if(k=='client'){const f={id:uid(),kind:'farm',name:n,c:e.id,def:1};db.E.push(f);r.id=f.id}}else if(!r.lk){X.E[r.id].name=n;if(k=='client')X.E[X.E[r.id].c].name=n}
 calc();const e=X.E[r.id];if(k=='ice')Object.assign(e,{sp:ar(r.sp),fp:ar(r.fp)});const ov=r.os!='-1'&&ar(r.or||0)>ar(r.oa||0);setOp(r.id,ov?{...r,or:''}:r);calc();bkAuto();store();r.ok=ov?0:1;if(ov)r.err='«آخر 7 أيام» أكبر من المبلغ. صحّح الرقم.'}
const blAct=i=>{const r=S.bl.R[i];blSave(i);const q=$(`.blr[data-r="${i}"]`);if(!q)return;q.querySelector(".bok").innerHTML=r.ok&&!r.err?I('ok'):'';const w=q.querySelector('.wn');if(w)w.remove();if(r.err)q.insertAdjacentHTML('beforeend',`<p class="wn" role="alert">${r.err}</p>`)};
document.addEventListener('input',e=>{const b=e.target.dataset?.b;if(!b||!S.bl)return;const[i,f]=b.split('|'),R=S.bl.R;if(f!='name')blFmt(e.target);R[+i][f]=e.target.value;R[+i].ok=0;R[+i].dt=1;if(+i==R.length-1&&R[+i].name.trim()){R.push(blNew());$('#blk').insertAdjacentHTML('beforeend',blRow(R.at(-1),R.length-1))}$('#blt').innerHTML=blTot()});
document.addEventListener('focusout',e=>{const q=e.target.closest?.('.blr');if(!q||!S.bl||q.contains(e.relatedTarget))return;const i=+q.dataset.r;if(S.bl.R[i]?.dt){S.bl.R[i].dt=0;blAct(i)}});
document.addEventListener('keydown',e=>{if(e.key!='Enter'||!e.target.dataset?.b)return;e.preventDefault();const A=[...document.querySelectorAll('#blk input:not([readonly])')];A[A.indexOf(e.target)+1]?.focus()});
const blFl=()=>S.bl?.R.forEach((r,i)=>r.dt&&(r.dt=0,blSave(i)));
// أندرويد ممكن يقفل البرنامج وهو ورا من غير ما يقول: كل اللي مكتوب يتحفظ أول ما الصفحة تختفي
const hideF=()=>{blFl();keepF()};addEventListener('pagehide',hideF);document.addEventListener('visibilitychange',()=>document.hidden&&hideF());
Object.assign(X2,{blk(k){go('blk');S.bl={k,R:[...blE(k).map(e=>blOf(k,e)),blNew()]};S.foc=0;S.blf=1},bls(i){const r=S.bl.R[+i];r.os=r.os=='-1'?'1':'-1';r.dt=0;if(r.name.trim())blSave(+i)},nwx(){db.nw=0;store()},
 // للتجربة بس: دفتر فاضي، والدفتر اللي قبله بيستنى مكانه
 emp0(){try{localStorage.setItem('samak2-prev',JSON.stringify(db))}catch{}db={...seed(),L:[],nw:1,co:{name:'',phone:'',logo:''}};db.E=db.E.filter(e=>e.kind=='route');fresh0()},
 emp1(){let o;try{o=JSON.parse(localStorage.getItem('samak2-prev'))}catch{}db=o||seed();fresh0()}});
function fresh0(){defs();Object.assign(S,{d:null,fm:{},hold:[],tab:'home',root:'',sec:'',op:'sale',og:'fish',lo:{},bl:null,F:null,flt:'',wd:'',more:0});calc();mark=db.L.length;store();toast=null}
const empS=()=>`<div class="lbl">للتجربة فقط</div>${db.nw||!of('merch').length?B('emp1','','العودة لبيانات التجربة','ad'):B('emp0','','تجربة دفتر فارغ','ad')}<p class="mu">يبقى الدفتر الحالي محفوظًا.</p>`;
// صفحة فاضية: تقول إنها فاضية، ومعاها زرارها
const noK=k=>{const b=k=='farm'?'client':k;return`<div class="emk"><p class="mu">لا يوجد ${KN[k].replace(/^ال(?!ثلج)/,'')}.</p>${B('blk',b,`${I('plus')}إضافة ${BLK[b][0]}`,'p1 g0')}</div>`};
