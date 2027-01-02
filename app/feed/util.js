// أدوات صغيرة. الوزن كيلو صحيح، والفلوس قروش صحيحة، والتحويل عند العرض بس
const p2=n=>String(n).padStart(2,'0'),mk=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const dt=s=>{const[y,m,d]=s.split('-');return new Date(+y,m-1,+d)},plus=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return mk(d)},today=()=>HOST.today?.()||mk(new Date());
const DN=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'],dn=s=>DN[dt(s).getDay()],dm=s=>{const[,m,d]=s.split('-');return`${d}/${m}`},dF=s=>s.split('-').reverse().join('/');
const nf2=new Intl.NumberFormat('en-US',{maximumFractionDigits:2}),nf3=new Intl.NumberFormat('en-US',{maximumFractionDigits:3});
const mo=q=>nf2.format(Math.round(q)/100||0).replace('-','−'),tn=kg=>nf3.format(kg/1000||0).replace('-','−');
// التكلفة المقسومة بتتعرض بالجنيه الصحيح، والحساب نفسه بالقرش
const mr=q=>mo(Math.round(q/100)*100);
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-4);
const AR='٠١٢٣٤٥٦٧٨٩',norm=s=>String(s??'').replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[ط*]/g,'').toLowerCase();
const nW=(n,a,b,c)=>n==1?a:n==2?b:`${n} ${c}`;
// اللي اتكتب على اللوحة: أطنان لكيلو، وجنيه لقرش
const toKg=v=>Math.round((+v||0)*1000),toQ=v=>Math.round((+v||0)*100),frKg=k=>k?String(k/1000):'',frQ=q=>q?String(q/100):'';
// وحدة الصنف: '' طن، kg كيلو، pc وحدة بالعدد. خانة kg في بند التوريد = جزء من ألف من وحدته (الطن بالكيلو، والكيلو بالجرام)، فنفس الحساب ماشي على التلاتة
const UN={'':['طن','الطن'],kg:['كيلو','الكيلو'],pc:['وحدة','الوحدة']},un=l=>UN[l?.u||''],qU=(l,q=l.kg)=>`${tn(q)} ${un(l)[0]}`;
// وزن البند بالكيلو في المجاميع. اللي بالعدد مالوش وزن فيها
const wK=l=>l.kind=='s'||l.u=='pc'?0:l.u=='kg'?Math.round(l.kg/1000):l.kg||0,mixU=L=>L.some(l=>l.u);
const twinT=(k,x)=>k=='item'?`«${x.name}» مسجّل من قبل في ${x.kind=='s'?'الخدمات':'الخامات'}`:'الاسم مسجّل من قبل';
// خامة بتتباع زي ما هي: نوعها مكتوب جوه رقمه، فكل مكان بيعرض النوع بيعرضها من غير حالة خاصة
const rawT=s=>`raw:${s.u||''}:${s.item}`,rawN=id=>typeof id=='string'&&id.startsWith('raw:')?'خامة '+id.split(':').slice(2).join(':'):'';
// بند الخامة كمصدر للتوزيع، بنفس شكل التشغيلة والعلف الجاهز. الكمية بوحدة البند
const matS=s=>({k:'m',id:s.id,date:s.date,type:rawT(s),item:s.item,u:s.u||'',maker:s.sup,made:s.kg,left:Math.max(0,s.left),over:0,per:s.np||!s.kg?0:Math.round(s.amt*1000/s.kg),sale:0,np:s.np,parts:[],extras:[]});
const lineAmt=(kg,price)=>Math.round(kg*price/1000);
// البند داخل في أنهي تشغيلات، وليه مابيتمسحش
const outB=(s,dm)=>s?.outs?.length?`خرج منه هالك بتاريخ ${dm(s.outs[0].date)}`:'';
const inB=(s,src,nm,dm)=>`داخل في ${[...new Set(s.parts.map(p=>p.b))].map(b=>src.get(b)).map(b=>`تشغيلة ${nm(b.type)} بتاريخ ${dm(b.date)}${b.maker?` (${nm(b.maker)})`:''}`).join(' و')}`,noX=(u)=>`${u}. ${u.includes('داخل في')?'أخرجه منها أولًا بتعديل التشغيلة':'ألغِ ذلك أولًا'}.`;
// نقل التوزيعة: سواق أو أكتر، وكل واحد رحلته وأجرته وحمولته لو اتكتبت
const trsOf=r=>r.trs?.length?r.trs:r.drv?[{drv:r.drv,trip:r.trip||'',fr:r.fr||0,kg:0}]:[],trF=L=>({trs:L,drv:L[0]?.drv,trip:L[0]?.trip,fr:sum(L,t=>t.fr)});
// حسابات العلف عند العميل: كل مزرعة لوحدها، والحساب الشخصي هو العميل نفسه (ac = المزرعة أو العميل).
// عميل بمزرعة واحدة حسابه واحد من غير سؤال، إلا لو مزرعته اتسجّل عليها علف قبل كده
// كل إجمالي توزيع بيتكتب مرتين: بدون النقل وبالنقل. الصافي على الأول.
// نقل الخامات جزء من التوريد: أي خدمة في اسمها «نقل». «التوريد بالنقل» هو التوريد كله وهو اللي في الصافي
const isNq=s=>!!s.bat||s.kind=='s'&&B.nq(s.item||''),nqA=L=>sum(L.filter(isNq),s=>s.amt),supT=(a,q)=>[['التوريد بدون النقل',mo(a-q)],['التوريد بالنقل',mo(a)]];
// التوزيع والتوريد في جدول واحد. الغامق هو الداخل في الصافي
const dqT=(a,fr,s,q)=>`<div class="dq"><i></i><small>بدون النقل</small><small>بالنقل</small><small>التوزيع</small><b class="n">${mo(a)}</b><span class="n">${mo(a+(fr||0))}</span><small>التوريد</small><span class="n">${mo(s-q)}</span><b class="n">${mo(s)}</b></div>`;
const dT=(a,fr)=>[['التوزيع بدون النقل',mo(a)],['التوزيع بالنقل',mo(a+(fr||0))]];
const PSN='الحساب الشخصي',accB=B=>{
 const has=a=>{const c=B.acct(a);return c.rows.length||c.cycles.length},KS=['rawA','rawK','kg','feed','fr','back','pay','cut','total','left'],by=(k)=>(a,b)=>a[k]<b[k]?-1:a[k]>b[k]?1:0;
 // المزرعة اللي اتعملت مع العميل بتاخد اسمه: تتكتب «مزرعة باسمه» عشان ماتتلخبطش مع حسابه الشخصي
 const fN=(cl,f)=>norm(f.name)==norm(B.name(cl))?'مزرعة باسمه':f.name;
 // keep: حساب مختار من قبل يفضل ظاهر حتى لو المزرعة اتوقفت
 B.accs=(cl,keep)=>{const F=B.farms(cl),L=F.filter(f=>!f.off||f.id==keep||has(f.id));return[...(F.filter(f=>!f.off).length>1||L.some(f=>f.id==keep||has(f.id))?L.map(f=>({...f,name:fN(cl,f)})):[]),{id:cl,name:PSN}]};
 B.multi=cl=>B.accs(cl).length>1;
 B.accN=r=>{const a=r.ac||r.cl;return a==r.cl?(B.multi(r.cl)?PSN:''):(f=>f?fN(r.cl,f):'مزرعة')(B.farms(r.cl).find(f=>f.id==a))};
 B.who=r=>{const n=B.accN(r);return B.name(r.cl)+(n?` · ${n==PSN?'الشخصي':n}`:'')};
 let oR,oM;const order=()=>{const R=B.recs();if(oR!==R){oR=R;oM=new Map(R.map((r,i)=>[r.id,i]))}return oM};
 // العميل كله: مجموع حساباته، وحركاتها مع بعض بالتاريخ
 B.client=id=>{const A=[{id,name:PSN},...B.farms(id)].filter((f,i)=>!i||has(f.id)).map(f=>B.acct(f.id));if(A.length<2)return{...A[0],id};
  const at=order(),o={id};for(const k of KS)o[k]=sum(A,c=>c[k]||0);o.rows=A.flatMap(c=>c.rows).sort((a,b)=>at.get(a.id)-at.get(b.id));let t=0;o.rows=o.rows.map(r=>({...r,after:t+=r.feed+r.fr}));o.cycles=A.flatMap(c=>c.cycles.map(y=>({...y,ac:c.id}))).sort(by('closed'));return o};
 return B};
