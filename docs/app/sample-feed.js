const HOST={};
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

// بيانات متخيّلة بالكامل
function seedFeed(){const T=today(),E=[],L=[];let k=0;const e=(id,kind,name,x={})=>E.push({id,k:kind,name,...x}),a=(o,t,x,op)=>{const id='f'+(++k);L.push({id,op:op||id,t,date:plus(T,o),at:Date.now()-(1000-k)*6e4,...x});return id};
 [['c1','شاكر البرلسي'],['c2','نعمان الدهشان'],['c3','مختار زهران'],['c4','عطية الغمراوي'],['c5','المهندس عبد الرحمن أبو سليمان'],['c6','سعيد الطنيخي'],['c7','جلال المرشدي'],['c8','فؤاد البحيري'],['c9','شركة رمضان الدمنهوري وأولاده للاستزراع'],['c10','صابر الشناوي'],['c11','وجيه السنباطي']].forEach(x=>e(x[0],'client',x[1]));
 [['w1','c3','البحرية'],['w2','c3','القبلية'],['w3','c7','الترعة'],['w4','c7','الجسر']].forEach(x=>e(x[0],'farm',x[2],{cl:x[1]}));
 [['d1','فتحي'],['d2','رجب'],['d3','عوض'],['d4','سلامة']].forEach(x=>e(x[0],'driver',x[1]));
 e('s1','supplier','شركة الوادي للحبوب',{open:18500000});e('s2','supplier','مخازن السنبلة',{open:4200000});e('s3','supplier','شكاير النيل الأخضر',{open:0});e('s4','supplier','مصنع النخيل',{open:900000});e('s5','supplier','مصنع الربيع',{open:0});e('s6','supplier','المتحدة للأعلاف الجاهزة',{open:0});
 e('k1','maker','مصنع النخيل',{sup:'s4'});e('k2','maker','مصنع الربيع',{sup:'s5'});
 e('t1','type','تسمين 25%');e('t2','type','تسمين 30%');e('t3','type','بادئ 32%');
 e('r1','trip','داخل المركز',{price:50000});e('r2','trip','خارج المركز',{price:90000});
 [['ذرة','w'],['صويا','w'],['ردة','w'],['مركزات','w'],['شكاير','s'],['أجرة تصنيع','s'],['نقل مكونات','s'],['مواصلات','s'],['مصاريف متنوعة','s']].forEach(([n,q],i)=>e('i'+(i+1),'item',n,{kind:q}));
 const inv=(o,s,lines,op)=>{const id=a(o,'inv',{sup:s,open:!!op});return[id,...lines.map(l=>a(o,'sup',{inv:id,...l},id))]},w=(item,t,p)=>({item,kind:'w',kg:t*1000,price:p*100}),sv=(item,m)=>({item,kind:'s',amt:m*100}),one=(o,s,x)=>a(o,'sup',{sup:s,...x});
 const v1=inv(-24,'s1',[w('ذرة',20,12000),w('صويا',6,25000)]),v2=inv(-24,'s2',[w('ردة',4,8500),w('مركزات',.8,46000)]);
 const n1=one(-23,'OFFICE',sv('نقل مكونات',1800)),g1=one(-22,'s3',sv('شكاير',4800)),m1=one(-22,'s4',sv('أجرة تصنيع',7000));
 a(-23,'haul',{drv:'d4',trip:'r2',amt:180000});
 const b1=a(-22,'batch',{type:'t1',maker:'k1',parts:[{line:v1[1],kg:7000},{line:v1[2],kg:2000},{line:v2[1],kg:1500},{line:v2[2],kg:250},{line:g1,amt:210000},{line:m1},{line:n1,amt:90000}],made:10700,sale:1620000});
 const D=(o,cl,src,t,p,d,r,f,fm)=>a(o,'dist',{cl,...(fm?{fm}:{}),src,kg:t*1000,price:p*100,...(d?{drv:d,trip:r,fr:f*100}:{})});
 D(-20,'c1',b1,3,16200,'d1','r1',500);D(-19,'c2',b1,2.5,16200,'d2','r2',900);D(-17,'c4',b1,2,16300,'d1','r1',500);D(-15,'c3',b1,3.35,16200,'','',0,'w1');
 a(-16,'payS',{sup:'s1',amt:20000000});
 const m2=one(-14,'s5',sv('أجرة تصنيع',5600)),b2=a(-14,'batch',{type:'t2',maker:'k2',parts:[{line:v1[1],kg:4000},{line:v1[2],kg:2600},{line:v2[1],kg:1200},{line:v2[2],kg:300},{line:g1,amt:160000},{line:m2}],made:8000,sale:1840000});
 const x1=D(-12,'c5',b2,2.5,18400,'d3','r2',900);D(-11,'c1',b2,1.5,18400,'d1','r1',500);a(-9,'ret',{dist:x1,kg:500,price:1840000});
 const f1=one(-8,'s6',{item:'علف جاهز',kind:'f',type:'t3',kg:4000,price:2250000,sale:2390000});
 D(-6,'c6',f1,1.25,23900,'d2','r1',500);D(-5,'c4',b2,2,18400);
 inv(-4,'s1',[w('ذرة',15,12200),w('صويا',3,25400)]);one(-4,'OFFICE',sv('نقل مكونات',1500));a(-4,'haul',{drv:'d4',trip:'r2',amt:150000});one(-3,'OFFICE',sv('مواصلات',350));
 a(-3,'payS',{sup:'s4',amt:900000});
 a(-2,'ord',{cl:'c2',type:'t2',kg:2000});a(-2,'ord',{cl:'c7',fm:'w3',type:'t1',kg:3000});a(-1,'ord',{cl:'c6',type:'t3',kg:1500});a(-1,'ord',{cl:'c8',type:'t1',kg:1500});
 D(-1,'c3',f1,.75,23900,'d1','r2',900,'w2');
 inv(0,'s2',[w('ردة',3,8700),w('مركزات',.5,0)],1);
 return{v:1,E,L,set:{over:2}}}

export { seedFeed };
