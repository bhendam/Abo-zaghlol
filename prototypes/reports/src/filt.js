// ---- الفلاتر والبحث، واحدة في التسليم والكشوف والتقارير. الورقة بتطلع باللي ظاهر بس وبتقول كده في راسها ----
// S.fl[صفحة]={q:كلام أو رقم, p:[أسامي متثبتة], k:نوع الحركة}
// لون «خد بالك» في الورقة. الأحمر للخطر بس
const WC='#7a4b00';
const fK=()=>S.sid&&isSub()?'st':S.tab,fS=(k=fK())=>(S.fl??={})[k]??={q:'',p:[],k:''},rfOn=(k=fK())=>{const F=fS(k);return!!(F.q.trim()||F.p.length||F.k)};
// كل اسم له علاقة بالحركة: الجهتين والسواق والمزرعة والمصنع
const pOf=r=>[...new Set([...ends(r),r.f,r.m,r.d,r.i].filter(isP))];
const FT={merch:[['sale','فواتير',r=>r.type=='sale'],['pay','دفع وخصم',r=>['coll','disc'].includes(r.type)],['box','بكش رجع أو طلع',r=>r.type=='box'],['np','من غير سعر',r=>r.type=='sale'&&!r.amt]],
 farm:[['sale','بيع',r=>r.type=='sale'],['cost','تلج ورحلات ومصاريف',r=>CT.includes(r.type)],['pay','تصفية ومدفوع',r=>['settle','payF'].includes(r.type)],['box','بكش',r=>r.type=='box'],['np','من غير سعر',r=>r.type=='sale'&&!r.amt]],
 driver:[['trip','رحلات',r=>r.type=='trip'],['adv','سلف',r=>r.type=='adv'],['pay','مدفوع',r=>r.type=='payD']],ice:[['ice','سحب',r=>r.type=='ice'],['pay','مدفوع',r=>r.type=='payI']],
 hand:[['sale','فواتير',r=>r.type=='sale'],['coll','تحصيل',r=>['coll','disc'].includes(r.type)],['pay','مدفوع',r=>['payF','payD','payI','adv','settle'].includes(r.type)],['cost','مصاريف',r=>[...CT,'cx'].includes(r.type)],['box','بكش',r=>['box','bfix','audit'].includes(r.type)]]};
const fT=k=>k=='hand'?FT.hand:k=='st'?FT[X.E[S.sid].kind]:[];
// الأسامي من نفس النوع «أو»، ومن نوعين «و»: مزرعة ومبيع مع بعض يعني اللي بينهم
const pFit=(p,ids)=>{const g={};p.forEach(i=>(g[X.E[i]?.kind]??=[]).push(i));return Object.values(g).every(a=>a.some(i=>ids.includes(i)))};
const dig=q=>{q=nr0(q).replace(/[,.٬\s]/g,'');return/^\d+$/.test(q)?q:''},qRow=(q,txt,nums)=>{q=q.trim();if(!q)return true;const d=dig(q);return d?nums.some(n=>n&&String(Math.abs(n)).startsWith(d)):nrm(q).split(' ').filter(Boolean).every(w=>nrm(txt).includes(w))};
const rNum=r=>[r.amt,r.boxes,r.q,r.ok,r.bad,r.comm,r.net,r.sf,r.ff,r.n,r.type=='ice'&&!r.wt?r.q*r.fp:0,r.type=='ice'&&S.sid&&X.E[S.sid]?.kind=='ice'?r.q*r.sp:0];
const mFit=(r,k=fK())=>{const F=fS(k),t=F.k&&fT(k).find(x=>x[0]==F.k);return(!t||t[2](r))&&pFit(F.p,pOf(r))&&qRow(F.q,[lbl(r),...pOf(r).map(nm),r.cat,r.why,r.note,r.type=='trip'?nm(r.r):''].filter(Boolean).join(' '),rNum(r))};
const fKinds=k=>k=='hand'?['farm','merch','driver','ice']:k=='st'?{merch:['farm','driver'],farm:['merch','driver','ice'],driver:['farm','merch'],ice:['driver','farm']}[X.E[S.sid].kind]:{late:['merch'],comm:['farm'],exp:['farm','driver','ice'],vol:['farm','merch','driver'],drv:['driver'],ice:['ice'],bx:['merch','farm','driver'],bal:['merch','farm','driver','ice']}[S.rk||'late'];
const fSg=k=>{const F=fS(k),q=F.q.trim();if(!q||dig(q))return'';let E0=fKinds(k).flatMap(t=>fnd(of(t),q)),nr=0;if(!E0.length){nr=1;E0=near(fKinds(k).flatMap(of),q)}const L=E0.map(e=>e.id).filter(i=>!F.p.includes(i)&&i!=(k=='st'?S.sid:'')).slice(0,8);return L.length?`${nr?'<p class="mu nof">مافيش اسم بالشكل ده. قصدك حد من دول؟</p>':''}<div class="ch fsg">${L.map(i=>B('fp',i,`<i class="dot g-${{farm:'fish',merch:'cash',driver:'drv',ice:'ice'}[X.E[i].kind]}"></i>${esc(nm(i))}`)).join('')}</div>`:''};
const fBox=(k,ph='اسم أو مبلغ أو عدد')=>{const F=fS(k),T=fT(k);return`<div class="fbx"><label class="fi big">${I('find')}<input id="rq" value="${esc(F.q)}" placeholder="دوّر: ${ph}" aria-label="دوّر في التقرير" autocomplete="off" enterkeyhint="search"></label><div id="fsg">${fSg(k)}</div>${T.length?`<div class="ch fkn">${T.map(([v,t])=>B('fk',v,t,F.k==v?'on':'',`aria-pressed="${F.k==v}"`)).join('')}</div>`:''}<div id="fac">${fAc(k)}</div></div>`};
const fAc=k=>{const F=fS(k);return F.p.length||F.q?`<div class="ch fac">${F.p.map(i=>B('fp',i,esc(nm(i))+I('x'),'on',`aria-label="شيل ${esc(nm(i))}"`)).join('')}${B('fc','','امسح الكل','fcl')}</div>`:''};
const fTx=k=>{const F=fS(k),t=F.k&&fT(k).find(x=>x[0]==F.k);return[t&&t[1],...F.p.map(nm),F.q.trim()&&`«${F.q.trim()}»`].filter(Boolean).join(' · ')};
const fTag=k=>rfOn(k)?{tag:`معروض بس: ${fTx(k)}`,tagc:WC}:{},fFn=k=>rfOn(k)?' '+fTx(k).replace(/[«»]/g,''):'';
// الحركات المتفلترة: جدول واحد بمجموع كل نوع. الدايس على السطر بيفتح العملية
const mvB=r=>r.type=='sale'?r.boxes||0:r.type=='box'?(r.ok||0)+(r.bad||0):0,mvM=r=>({ice:()=>r.wt?0:r.q*r.fp,trip:()=>r.f?r.ff:r.sf,settle:()=>r.net}[r.type]||(()=>r.amt||0))();
const mvG=L=>{const g=new Map();L.forEach(r=>{const k=lbl(r);if(!g.has(k))g.set(k,[]);g.get(k).push(r)});return[...g]};
// اتجاه الفلوس من ناحية المالك. التلج والرحلة والمصروف لسه ماخرجوش من جيبه، فمايتقالش عليهم «خرج منك»
const mvW=r=>({coll:'دخل لك',payF:'خرج منك',payD:'خرج منك',payI:'خرج منك',adv:'خرج منك',cx:'خرج منك',exp:'على المزرعة',ice:'على المزرعة'})[r.type]||'';
const mvS=L=>`<p class="rft">ظاهر <b class="n">${m$(L.length)}</b> ${L.length==1?'حركة':L.length>2&&L.length<11?'حركات':'حركة'}</p>${mvG(L).map(([t,R])=>`<section class="cd hsec"><div class="hsh"><h2>${esc(t)}</h2><i class="n bdg2">${R.length}</i>${mvW(R[0])?`<small class="mvw">${mvW(R[0])}</small>`:''}</div>${R.slice(0,60).map(r=>B('edit',r.id,`<span class="tx"><b>${esc(who(r))}</b><small>${dm(r.date)} · ${esc(r.type=='sale'?`${m$(r.boxes)} بكش`:val(r))}</small></span><span class="n">${mvM(r)?m$(mvM(r)):r.type=='sale'?'<i class="dr0">من غير سعر</i>':mvB(r)?`<span class="bk">${m$(mvB(r))}</span>`:''}</span>`,'ht',gr([0,0,[0,'m']]))).join('')}${R.length>1?`<div class="ht hf" ${gr([0,0,[0,'m']])}><b>الإجمالي${sum(R,mvB)&&sum(R,mvM)?` <span class="n bk">${m$(sum(R,mvB))} بكش</span>`:''}</b><b class="n ${R[0].type=='coll'?'c-cash':''}">${m$(sum(R,mvM)||sum(R,mvB))}</b></div>`:''}</section>`).join('')||'<p class="mu">مافيش حاجة بالفلتر ده. امسحه أو كبّر المدة.</p>'}`;
// العمود الفاضي في الورقة المتفلترة بيتشال
const slim=t=>{const K=t.cols.map((c,i)=>!c.n||t.rows.some(r=>r.c[i]!==''&&r.c[i]!=null)),at=[];let n=0;K.forEach((k,i)=>{at[i]=k?n++:-1});const f=a=>a&&a.filter((_,i)=>K[i]),g=a=>a&&a.map(i=>at[i]).filter(i=>i>=0);return{...t,cols:f(t.cols),rows:t.rows.map(r=>({...r,c:f(r.c),v:f(r.v)})),foot:f(t.foot),lab:at[t.lab],run:g(t.run)}};
const mvDoc=(L,o,k)=>mkDoc({...o,...fTag(k),file:o.file+fFn(k),blocks:L.length?mvG(L).flatMap(([t,R])=>[{h:`${t} (${R.length})`,c:R[0].type=='box'?'bk':R[0].type=='sale'?'fish':CT.includes(R[0].type)?'drv':'cash'},{t:slim({cols:[{h:'م',fit:1},{h:'اليوم',fit:1},{h:'الجهة',w:2},{h:'بيان',w:1.2},{h:'بكش',n:1},{h:'المبلغ',n:1}],lab:2,run:R.length>12?[4,5]:0,rows:R.map((r,i)=>({k:r.type=='sale'&&!r.amt?'x':'',c:[i+1,dSh(r.date),who(r),r.type=='sale'?'':r.type=='box'?(r.bad?`${m$(r.bad)} تالف`:''):r.type=='ice'?`${m$(r.q)} بلاطة`:r.type=='trip'?nm(r.r):r.why||(r.type=='exp'?r.cat:'')||r.note||'',mvB(r)?m$(mvB(r)):'',r.type=='sale'&&!r.amt?'من غير سعر':mvM(r)?m$(mvM(r)):''],v:[0,0,0,0,mvB(r),mvM(r)]})),foot:['','','الإجمالي','',sum(R,mvB)?m$(sum(R,mvB)):'',sum(R,mvM)?m$(sum(R,mvM)):'']})}]):[{p:'مافيش حاجة بالفلتر ده.'}]});
const dSh=s=>`${DN[dt(s).getDay()]} ${dF(s).slice(0,5)}`;
// الكتابة بتغيّر النتيجة والاقتراحات بس، فالكيبورد مابيقفلش
const fRe=()=>{const k=fK(),t=document.createElement('template');t.innerHTML=isSub()?stPg4():RP[S.tab]();const a=t.content.querySelector('#fres'),b=$('#fres');if(a&&b)b.replaceWith(a);const u=document.createElement('template');u.innerHTML=RF[isSub()?'st':S.tab]();$('.hft')?.replaceWith(u.content);$('#fsg').innerHTML=fSg(k);$('#fac').innerHTML=fAc(k)};
document.addEventListener('input',e=>{if(e.target.id=='rq'){fS().q=e.target.value;fRe()}});
Object.assign(X2,{fk(v){const F=fS();F.k=F.k==v?'':v},fp(i){const F=fS();if(F.p.includes(i))F.p=F.p.filter(x=>x!=i);else{F.p.push(i);F.q=''}},fc(){const F=fS();F.q='';F.p=[];F.k=''}});
// ---- واتساب: ضغطة واحدة تعمل الملف وتفتح قايمة المشاركة والملف جواها ----
const DOC={hand(){const V=hV();return rfOn('hand')?mvDoc(inD(V.a,V.b).filter(r=>mFit(r,'hand')),{title:V.one?`حركة يوم ${dn(V.a)}`:'حركة فترة',sub:V.one?dF(V.a):`من ${dF(V.a)} لحد ${dF(V.b)}`,file:`حركة ${V.a}`},'hand'):V.same?V.dl.doc:handDoc(V)},st(){const[a,b]=spR();return stDoc(S.sid,a,b)},rp:()=>rpDoc(S.rk||'late')};
const wB=(c='go')=>B('wa','',I('wa')+'واتساب',c,'aria-label="ابعته واتساب PDF"');Object.assign(IC,{wa:'M5 27l2-6A11.500 11.500 0 1 1 11 25zM11 12h10M11 17h7'});
const mkPdf=async doc=>{const d=await coLogo(doc),pages=paper(d);return{doc:d,pages,blob:await pdf(d)}};
// المكان الوحيد اللي بيسلّم ملف للموبايل. في ملف أندرويد (APK) يتغيّر جسم shareFile بس بمشاركة أندرويد نفسها
// بترجّع: ok اتفتحت القايمة واتبعت، off المستخدم قفلها، no المشاركة مش متاحة هنا
const shareFile=async f=>{try{if(!navigator.canShare?.({files:[f]}))return'no';await navigator.share({files:[f]});return'ok'}catch(e){return e.name=='AbortError'?'off':'no'}};
X2.wa=async()=>{const o=S.hs=='pdf'&&PD?.blob?PD:await mkPdf(DOC[fK()]());if(await shareFile(new File([o.blob],pfN(o.doc),{type:'application/pdf'}))!='no')return;
 if(S.hs!='pdf'){PD=o;S.hs='pdf';draw();pxFont||=loadPX();await pxFont;pvDraw()}await savePdf();pMsg((PD?.msg=='الملف نزل.'?'الملف نزل على الموبايل. ':'')+'واتساب مش متاح من الصفحة دي. لما البرنامج يتفتح من موقعه على كروم، الزرار ده هيفتح واتساب والملف جواه.')};
