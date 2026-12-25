// ---- العمليات: كل واحدة اتجاهها ثابت، وبتسأل عن خاناتها بس ----
const OPS={
 out:{t:'صادر بكش',v:'خرج',to:['farm','merch'],from:'WH',drv:1,ic:'out'},
 in:{t:'وارد بكش',v:'عاد',from:['merch','farm'],to:'WH',bad:1,drv:1,ic:'in'},
 sale:{t:'فاتورة بيع',v:'اتباع',from:['farm'],to:['merch'],ic:'fish'},
 ice:{t:'ثلج',v:'ثلج',to:['farm'],from:'#ICE',ic:'ice'},
 emp:{t:'فارغ لمبيع',v:'فارغ',from:['farm'],to:['merch'],drv:1,ic:'emp'},
 mf:{t:'فارغ لمزرعة',v:'فارغ',from:['merch'],to:['farm'],drv:1,ic:'emp',x:'من مبيع لمزرعة'},
 mm:{t:'بين مبيعين',v:'نقل',from:['merch'],to:['merch'],drv:1,ic:'emp',x:'من مبيع لمبيع'},
 ff:{t:'بين مزرعتين',v:'نقل',from:['farm'],to:['farm'],drv:1,ic:'emp',x:'من مزرعة لمزرعة'},
 buy:{t:'شراء بكش',v:'شراء',from:'#BUY',to:'WH',ic:'in',x:'جديد يدخل المخزن'},
 rec:{t:'تدوير تالف',v:'تدوير',from:'WH',to:'#REC',only:1,ic:'out',x:'تالف يخرج من المخزن'}};
OPS.coll={t:'تحصيل',v:'دفع',from:['merch'],to:'#CASH',m:1};OPS.fcol={t:'تحصيل من عميل',v:'دفع',from:['farm'],to:'#CASH',m:1,ic:'cash'};OPS.pay={t:'دفع',v:'دفعت',from:'#CASH',to:['farm','driver','ice'],m:1};
Object.assign(OPS,{mv:{t:'نقل بكش',v:'نقل',from:['merch','farm'],to:['merch','farm'],drv:1,ic:'mv'},audit:{t:'جرد المخزن',from:'WH',to:'#AUD',ic:'aud'},exp:{t:'مصاريف مزرعة',from:['farm'],to:'#CASH',m:1,cat:'cats',ic:'tag'},settle:{t:'تصفية مزرعة',from:['farm'],to:'#CASH',m:1,ic:'set2'},disc:{t:'خصم أو سماح',from:['merch'],to:'#CASH',m:1,ic:'pct'},trip:{t:'رحلة سائق',from:'#CASH',to:['driver'],m:1,ic:'truck'},cx:{t:'مصروف شركة',from:'#CASH',to:'#CX',m:1,cat:'ccats',ic:'bld'}});
Object.assign(OPS.coll,{ic:'cash'});Object.assign(OPS.pay,{ic:'pay'});OPS.buy.ic='buy';
// المجموعات: لكل نوع لون واحد في البرنامج كله
// النادر: ورا زرار واحد، عشان اليومي يفضل قدامك
const RARE=['buy','rec','swap','lost','found','fix'],FIXW=['تالف إلى سليم','سليم إلى تالف'];
Object.assign(OPS,{swap:{t:'استبدال بكش',v:'استبدال',from:'WH',to:'#REP',ic:'swap'},
 lost:{t:'مفقود أو مسروق',v:'فاقد',from:['merch','farm'],to:'#LOST',wh:1,ic:'lost'},
 found:{t:'دخل بدون مصدر',v:'دخل',from:'#EXT',to:['merch','farm'],wh:1,ic:'found'},
 fix:{t:'تصحيح سليم وتالف',v:'تصحيح',from:'WH',to:'#FIX',cat:'fix',ic:'okb'},
 dclr:{t:'تصفية تالف سائق',v:'تصفية تالف',from:'#NEG',to:['driver'],ic:'okb'}});
Object.assign(OPS.audit,{t:'جرد',from:['merch','farm'],wh:1});Object.assign(OPS.buy,{t:'شراء بكش'});
OPS.px={t:'مسودات',from:'#P',to:'#P',m:1,ic:'fish'};
const GR=[['bk','البكش',['out','in','emp','mv','audit',...RARE]],['fish','السمك والمزارع',['sale','exp','settle']],['cash','المبلغ',['coll','pay','disc','fcol']],['drv','السائقين',['trip','dclr']],['ice','الثلج',['ice']],['co','الشركة',['cx']]];
const OX={sale:'من مزرعة لمبيع أو أكثر',out:'من المخزن',in:'إلى المخزن',emp:'بكش فارغ من مزرعة لمبيع',mv:'من جهة لجهة بدون المخزن',buy:'جديد يدخل المخزن',audit:'العدد الفعلي في المخزن أو عند أي جهة',rec:'تالف يخرج من المخزن نهائي',swap:'تالف يخرج وسليم يدخل مكانه',lost:'يُخصم من العدد دون أثر مالي',found:'زيادة بدون مصدر معروف',fix:'المخزن فقط، والإجمالي ثابت',dclr:'يقل العدد المفتوح عليه، دون أثر مالي',exp:'عمال وغيره، تُخصم في التصفية',settle:'العمولة وإغلاق الحساب',coll:'مبلغ وارد من مبيع',fcol:'مبلغ وارد من عميل عليه رصيد',pay:'لعميل أو سائق أو مصنع',disc:'فرق صغير ينزل من حساب مبيع',trip:'أجرة رحلة، مع مزرعة أو بدون',ice:'سحب من مصنع لمزرعة',cx:'إيجار ومرتبات وغيره'};
const grp=o=>o=='px'?'fish':GR.find(g=>g[2].includes(o))?.[0]||'bk';
const kd=id=>id=='WH'||id?.[0]=='#'?id:X.E[id]?.kind;
// تحصيل من عميل: عكس الدفع له
const isFc=r=>r.type=='colF',pfA=r=>r.type=='payF'?r.amt:isFc(r)?-r.amt:0;
const opOf=r=>isFc(r)?'fcol':r.type=='sale'?'sale':r.type=='ice'?'ice':r.type=='coll'?'coll':/^pay|^adv/.test(r.type)?'pay':['audit','exp','settle','disc','trip','cx'].includes(r.type)?r.type:r.type=='bfix'?'fix':r.type=='dclr'?'dclr':r.type!='box'?'oth':r.to=='#REP'?'swap':r.to=='#LOST'?'lost':r.from=='#EXT'?'found':r.from=='#BUY'?'buy':r.to=='#REC'?'rec':r.from=='WH'?'out':r.to=='WH'?'in':kd(r.from)=='farm'?(kd(r.to)=='farm'?'ff':'emp'):kd(r.to)=='farm'?'mf':'mm';
const ends=r=>isFc(r)?[r.f,'#CASH']:r.type=='sale'?[r.f,r.m]:r.type=='ice'?[r.i,r.f]:r.type=='box'?[r.from,r.to]:r.type=='coll'?[r.m,'#CASH']:/^pay|^adv/.test(r.type)?['#CASH',r.f||r.d||r.i]:['exp','settle'].includes(r.type)?[r.f,'#CASH']:r.type=='disc'?[r.m,'#CASH']:r.type=='trip'?['#CASH',r.d]:r.type=='cx'?['#CASH','#CX']:r.type=='open'?[r.p,r.p]:r.type=='bfix'?['WH','#FIX']:r.type=='dclr'?['#NEG',r.d]:r.type=='audit'?[r.loc,'#AUD']:[r.loc||'WH',r.loc||'WH'];
const cnt=r=>r.type=='sale'?r.boxes:r.type=='ice'?r.q:['bfix','dclr'].includes(r.type)?r.n:r.to=='#REP'?r.ok:r.type=='audit'?r.ok:r.type=='open'?r.boxes:r.type=='trip'?r.sf:r.type=='settle'?r.comm:OPS[opOf(r)]?.m?r.amt:r.ok+r.bad+(r.w||0);
const moves=f=>X.live.filter(r=>(['box','ice','bfix','audit'].includes(r.type)||(r.type=='sale'&&r.boxes))&&(!f||f(r))).reverse();
let S={mode:'',tab:'home',k:'merch',by:'cash',open:null,all:0,q:'',seg:'who',who:'merch',sel:null,flt:'',acc:'merch',d:null,more:0,op:'sale',og:'fish',lo:{},fm:{},hold:[]},toast=null,tm,mark=0;
const num=v=>{const n=parseFloat(v);return n>0?n:0};
const side=(d,k)=>{const c=OPS[d.op][k=='a'?'from':'to'];return Array.isArray(c)?d[k]:c};
const sName=(d,k)=>{const v=side(d,k);return v=='#ICE'?(d.i?nm(d.i):'المصنع'):v?nm(v):''};
// أول خانة لسه فاضية من الأطراف
// قبل وبعد لكل طرف، ومعاها أثر شيل القديمة لو ده تعديل
function prev(d){const o={},add=(L,s)=>L.flatMap(boxEff).forEach(([l,a,b])=>{o[l]??=[0,0];o[l][0]+=s*a;o[l][1]+=s*b});add(recs(d),1);if(d.rep)add([X.live.find(r=>r.id==d.rep)],-1);
 const ids=[side(d,'a'),side(d,'b'),...d.lines.map(l=>l.m),...Object.keys(o)];return[...new Set(ids)].filter(i=>i=='WH'||isP(i)&&X.E[i]).map(i=>{const v=o[i]||[0,0];return{id:i,b:bx(i),a:bx(i)+v[0],bb:X.bad.WH||0,ab:(X.bad.WH||0)+v[1]}})}
const mprev=d=>{const p=d.a||d.b,ef=L=>sum(L.flatMap(r=>EFF[r.type]?.(r)||[]).filter(x=>x[0]==p),x=>x[1]);return{b:bal(p),a:bal(p)+ef(recs(d))-(d.rep?ef([X.live.find(r=>r.id==d.rep)]):0)}};
const dupW=d=>{if(!['coll','pay'].includes(d.op)||d.rep||!num(d.n))return'';const R=recs(d)[0],p=d.a||d.b;return R&&X.live.some(r=>r.type==R.type&&r.date==d.date&&r.amt==R.amt&&ends(r).includes(p))?`مسجّل ${d.op=='coll'?'تحصيل':'دفع'} ${m$(R.amt)} ${d.op=='coll'?'من':'لـ'} ${esc(nm(p))} في اليوم نفسه. راجع التكرار.`:''};
function warn(d){if(d.op=='px')return'';const cw=covW(d);if(cw)return cw;const sw=simW(d);if(sw)return sw;const dp=dupW(d);if(dp)return dp;if(d.op=='pay'&&kd(d.b)=='farm'&&!d.rep){const x=payN(d.b);return num(d.n)>x.net&&num(d.n)?`أكبر من الرصيد بـ ${m$(num(d.n)-Math.max(0,x.net))}. راجع المبلغ.`:''}return''}
// مبلغ بعيد عن المعتاد: السطر اللي بيتكتب فيه الأول وباسم المبيع، وبعد ما يسيب الخانة أو يقف ثانية. مابيمنعش حاجة
let KT=0,KTm;
const prL=d=>d?.op=='px'?noPrice().map(r=>['p:'+r.id,num(d.px[r.id]),r.boxes,r.m]):d?.op=='sale'?d.rep?[['pr',num(d.pr),num(d.n),d.b]]:d.lines.map((l,i)=>['lp'+i,num(l.pr),num(l.n),l.m]):[];
const oddL=d=>{const h=k=>k==d.act||k[0]=='l'&&d.act[0]=='l'&&k.slice(2)==d.act.slice(2)||k=='pr'&&d.act=='n',t=Date.now()-KT<950,L=prL(d).filter(x=>!(t&&h(x[0]))&&oddPrice(x[1],x[2]));return L.sort((a,b)=>h(b[0])-h(a[0]))};
const priceF=d=>{const x=oddL(d)[0],v=x&&x[1]>=1e3&&fixPrice(x[1],x[2]);return v?B('pfx',x[0]+'|'+v,`تعديل إلى ${m$(v)}`,'pfx'):''};
const priceW=d=>{const x=oddL(d)[0];return x?`${esc(nm(x[3]))}: ${oddPrice(x[1],x[2])}`:''};
const ftW=d=>{const w=d.pick||d.nc?'':warn(d)||priceW(d);return w?`<p class="wn" role="alert">${w}${warn(d)?'':priceF(d)}</p>`:''};
const oddM=()=>{document.querySelectorAll('.fd.odd').forEach(e=>e.classList.remove('odd'));if(S.d)oddL(S.d).forEach(x=>$(`.fd[data-v="${x[0]}"]`)?.classList.add('odd'))};
const oddU=()=>{const d=S.d,f=d&&!S.ed&&!S.fnd&&(d.inl?$('#body>.ft'):$('.fl>.ft'));if(!f||!['px','sale'].includes(d.op))return;const h=ftW(d),o=f.querySelector('.wn');if(h?!o||!h.includes(o.textContent):o){o?.remove();if(h){f.insertAdjacentHTML('afterbegin',WB(h));$('.fd.on')?.scrollIntoView({block:'nearest'})}}oddM()};
const oddT=()=>{KT=Date.now();clearTimeout(KTm);KTm=setTimeout(oddU,1000)};
// اللي اتحفظ وهو بعيد: سطر في التنبيهات لحد ما يتقال «صحيح» أو يتعدّل
const ODK='samak2-odd';let oddC;const oddS=f=>{if(!oddC)try{oddC=JSON.parse(localStorage.getItem(ODK))||{}}catch{oddC={}}if(f){f(oddC);try{localStorage.setItem(ODK,JSON.stringify(oddC))}catch{}}return oddC};
const oddQ=()=>{const o=oddS();return Object.keys(o).length?X.live.filter(r=>r.type=='sale'&&r.amt&&o[X.rt(r)]===r.amt):[]};
const oddR=()=>oddQ().map(r=>`<div class="wt2"><span class="tx"><b>${esc(nm(r.m))}</b><small>${m$(r.amt)} على ${m$(r.boxes)} بكش · البكشة بـ ${N(Math.round(r.amt/r.boxes))} · ${dm(r.date)}</small></span>${B('oddk',X.rt(r),'صحيح','p1')}${B('edit',r.id,'تعديل')}</div>`).join('');
// بكش المبيع اللي لسه من غير مبلغ
const npB=m=>sum(X.live.filter(r=>r.type=='sale'&&!r.amt&&r.m==m),r=>r.boxes);
function store(){db.L.forEach(r=>r.at??=Date.now());try{localStorage.setItem('samak2-dash',JSON.stringify({db,mode:S.mode}))}catch{}}
function say(t,u=1,x=0){undoL=null;toast={t,u,x};clearTimeout(tm);tm=setTimeout(()=>{toast=null;$('#toast').innerHTML='';$('.tin')?.remove();if(S.tab=='home')fabAt()},x?20000:u?6000:3000)}
// الناقص: بيعات من غير سعر، ورحلات مقترحة من البيع أو التلج
const tripQ=()=>{const s=new Map();X.live.forEach(r=>{if(r.type=='sale'&&r.d&&!has('trip',{date:r.date,f:r.f,d:r.d}))s.set(r.date+r.d+r.f,{date:r.date,f:r.f,d:r.d})});return[...s.values()]};
const noPrice=()=>X.live.filter(r=>r.type=='sale'&&!r.amt);
const todayN=o=>sum(X.live.filter(r=>r.date==today()&&opOf(r)==o),cnt);
const quick=()=>db.quick;
// العمولة بتتحسب من الدفتر كل مرة، إلا لو هو اللي كتبها. عمرها ما تطلع من مزرعة تانية ولا من بيع قديم
const setRf=d=>{if(d?.op!='settle'||!d.a||d.hn)return;const f=d.fresh;if(d.pc)d.n=String(comm(setG(d),num(d.pc),100));else setComm(d);d.fresh=f};
const setComm=d=>{if(d.rep){const s=X.live.find(r=>r.id==d.rep),g=sSales(s);d.n=String(g===s.base?s.comm:comm(g,...rtF(d.a)));d.fresh=1}else if(d.a){d.n=String(comm(sum(open(d.a,['sale']),r=>r.amt),...rtF(d.a)));d.fresh=1}};
