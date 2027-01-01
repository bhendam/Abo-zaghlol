// ---- ملفات Excel: تختار الدفتر والمدة والورق، والملف بيتعمل في الهيكل (shell) ----
// X0 الاختيار، متخزّن على الهاتف بس. off الورق المقفول، فأي ورقة جديدة بتيجي مفتوحة
const XLK=()=>parent.HOST.key+'xl';
const xl0=()=>{let s={};try{s=JSON.parse(localStorage.getItem(XLK()))||{}}catch{}return{book:'fish',per:'month',from:'',to:'',...s,off:{fish:[],feed:[],...s.off}}};
const xlS=()=>S.xl??=xl0();
const xlKeep=()=>{try{localStorage.setItem(XLK(),JSON.stringify(S.xl))}catch{}};
const xlEnd=m=>{const d=new Date(+m.slice(0,4),+m.slice(5,7),0);return`${m}-${String(d.getDate()).padStart(2,'0')}`};
// حدود المدة: الشهر والسنة بيقفوا عند النهارده
const xlPer=({per,from,to})=>{const T=today(),m=T.slice(0,7);if(per=='month')return{from:m+'-01',to:T};if(per=='last'){const y=+m.slice(0,4),n=+m.slice(5,7),p=n==1?`${y-1}-12`:`${y}-${String(n-1).padStart(2,'0')}`;return{from:p+'-01',to:xlEnd(p)}}if(per=='year')return{from:m.slice(0,4)+'-01-01',to:T};if(per=='cus'){const t=to||T;return from>t?{from:t,to:from}:{from,to:t}}return{from:'',to:''}};
const xlL=()=>{const x=xlS();return parent.HOST.dataInfo(x.book,xlPer(x))};
const xlOn=L=>L.filter(t=>t.n&&!S.xl.off[S.xl.book].includes(t.key));
const XG=[['','ops','k-farm','الحركة'],['sum','acc','k-num','الأرصدة والملخص'],['names','drv','k-fac','الأسماء']];
const xlD=d=>`${+d.slice(8)}/${+d.slice(5,7)}/${d.slice(0,4)}`;
const xlPg=()=>{const x=xlS(),p=xlPer(x),L=xlL(),on=xlOn(L),has=L.filter(t=>t.n),off=x.off[x.book];
 const row=t=>`<button type="button" class="xlr" role="checkbox" aria-checked="${!!t.n&&!off.includes(t.key)}" ${t.n?'':'disabled'} data-a="xlt" data-v="${t.key}"><i class="xlc"></i><span class="tx"><b>${t.name}</b><small>${t.about}</small></span><span class="n">${t.key=='summary'?'':t.n?m$(t.n):'لا يوجد'}</span></button>`;
 return`${seg('xlb',x.book,[['fish','السمك'],['feed','العلف']])}<div class="fpc">${[['month','هذا الشهر'],['last','الشهر الماضي'],['year','هذه السنة'],['all','الكل'],['cus','من - لـ']].map(([v,t])=>B('xlp',v,t,x.per==v?'on':'',`aria-pressed="${x.per==v}"`)).join('')}</div>${x.per=='cus'?`<div class="fdt"><label>من<input type="date" data-x="from" max="${today()}" value="${x.from}"></label><label>لـ<input type="date" data-x="to" max="${today()}" value="${x.to||today()}"></label></div>`:`<p class="mu xlw">${p.from?`من ${xlD(p.from)} إلى ${xlD(p.to)}`:'من أول الدفتر إلى اليوم'}</p>`}
 <div class="xlh"><b>محتوى الملف</b>${has.length?B('xla','',on.length==has.length?'إلغاء الكل':'اختيار الكل','cl'):''}</div>${XG.map(([k,ic,c,t])=>{const R=L.filter(r=>(r.part||'')==k);return R.length?`<div class="bd0 wd xlg ${c}"><div class="bl">${I(ic)}<b>${t}</b></div><div class="xlls">${R.map(row).join('')}</div></div>`:''}).join('')}<p class="mu xlw">للتحليل في Excel: كل حركة في صف. الملغي غير موجود، ${x.book=='fish'?'والمسودة مكتوب أمامها «مسودة»':'والبند بدون سعر مكتوب أمامه ذلك'}. التعديل في الملف لا يغيّر الدفتر.</p>`};
const xlFt=()=>{const L=xlOn(xlL()),n=L.length;return`<div class="ft"><div class="sv">${B('xlo','',S.xlw?'جارٍ التجهيز…':n?`استخراج ملف ${S.xl.book=='fish'?'السمك':'العلف'}<small>${nW(n,'ورقة واحدة','ورقتان',n<11?'أوراق':'ورقة')}</small>`:'اختر ورقة واحدة على الأقل','go',n&&!S.xlw?'':'disabled')}</div></div>`};
Object.assign(X2,{xlx(v){if(v){xlS().book=v;xlKeep()}go('xlx')},xlb(v){S.xl.book=v;xlKeep()},xlp(v){const x=S.xl;x.per=v;if(v=='cus'&&!x.from)x.from=today().slice(0,8)+'01';xlKeep()},
 xlt(k){const o=S.xl.off,b=S.xl.book;o[b]=o[b].includes(k)?o[b].filter(x=>x!=k):[...o[b],k];xlKeep()},
 // «الكل» على اللي فيه بيانات بس، واللي فاضي دلوقتي بيفضل على اختياره
 xla(){const L=xlL().filter(t=>t.n),K=L.map(t=>t.key),o=S.xl.off,b=S.xl.book,all=xlOn(L).length==L.length;o[b]=[...o[b].filter(k=>!K.includes(k)),...(all?K:[])];xlKeep()},
 xlo(){if(S.xlw)return;const x=S.xl,K=xlOn(xlL()).map(t=>t.key);S.xlw=1;setTimeout(()=>parent.HOST.dataFile(x.book,xlPer(x),K).finally(()=>{S.xlw=0;draw()}),30)}});
document.addEventListener('change',e=>{const k=e.target.dataset?.x;if(!k||!e.target.value||!S.xl)return;const x=S.xl;x[k]=e.target.value;xlKeep();draw()});
