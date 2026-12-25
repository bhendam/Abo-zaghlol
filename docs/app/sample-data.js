// بيانات متخيّلة وحساب مبسّط للنموذج. الحساب الحقيقي في محرك المرحلة 1.
const p2=n=>String(n).padStart(2,'0');
const mk=d=>`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;
const dt=s=>{const[y,m,d]=s.split('-');return new Date(+y,m-1,+d)};
const plus=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return mk(d)};
const today=()=>mk(new Date());
const DN=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
// تاريخ أقدم من 60 يوم في سنة تانية: السنة تبان. أول يناير مايزحمش القوايم بسنة امبارح
let yrM='';const yrX=()=>{const t=today();if(yrM[0]!=t)yrM=[t,(x=>x<t.slice(0,4)+'-01-01'?x:t.slice(0,4)+'-01-01')(plus(t,-60))];return yrM[1]};
const dn=s=>DN[dt(s).getDay()],dm=s=>{const[,m,d]=s.split('-');return`${d}/${m}${s<yrX()?'/'+s.slice(0,4):''}`};
const friday=s=>plus(s,-((dt(s).getDay()+2)%7));
const nf=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const m$=v=>nf.format(v),N=v=>`<span class="n">${v<0?'−'+nf.format(-v):nf.format(v)}</span>`;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36).slice(-3);
const sum=(a,f)=>a.reduce((t,x)=>t+f(x),0);
const round50=v=>Math.round(v/50)*50;

function seed(){
 const T=today(),E=[],L=[];let k=0;
 const e=(id,kind,name,x={})=>E.push({id,kind,name,...x});
 const add=(o,type,f,op)=>{const id='s'+(++k);L.push({id,op:op||id,type,date:plus(T,o),...f});return id};
 e('c1','client','شاكر البرلسي');e('f1','farm','البحرية',{c:'c1',def:1});e('f2','farm','القبلية',{c:'c1'});
 e('c2','client','نعمان الدهشان');e('f3','farm','نعمان الدهشان',{c:'c2',def:1});
 e('c3','client','مختار زهران');e('f4','farm','مختار زهران',{c:'c3',def:1});
 e('c4','client','عطية الغمراوي');e('f5','farm','الكبيرة',{c:'c4',def:1});e('f6','farm','الجديدة',{c:'c4'});
 [['m1','صالة النورس'],['m2','حمدان السويفي'],['m3','صالة اللؤلؤة'],['m4','بدير المنسي'],['m5','رشوان الدالي'],['m6','صالة المرسى']].forEach(x=>e(x[0],'merch',x[1]));
 [['d1','فتحي'],['d2','رجب'],['d3','عوض'],['d4','سلامة']].forEach(x=>e(x[0],'driver',x[1]));
 e('i1','ice','مصنع القطب',{sp:50,fp:55});e('i2','ice','مصنع الندى',{sp:52,fp:55});
 e('r1','route','سروح',{sf:700,ff:800,def:1});e('r2','route','رحلة ورشة',{sf:300,ff:0});e('r3','route','نقل فارغ',{sf:450,ff:0});e('r4','route','توزيع قريب',{sf:350,ff:0,fk:'feed'});e('r5','route','توزيع بعيد',{sf:600,ff:0,fk:'feed'});
 add(-12,'box',{from:'#BUY',to:'WH',ok:2000,bad:0});
 [['f1',420],['f2',260],['f3',260],['f4',230],['f5',300],['f6',70]].forEach(([f,n])=>add(-10,'box',{from:'WH',to:f,ok:n,bad:0}));
 const load=(o,f,d,lines,ice,trip,lab)=>{const op='L'+(++k);lines.forEach(([m,b,a])=>add(o,'sale',{f,d,m,boxes:b,amt:a},op));
  if(ice)add(o,'ice',{i:ice[0],f,q:ice[1],sp:ice[0]=='i1'?50:52,fp:55,load:op},op);
  if(trip)add(o,'trip',{d,f,r:'r1',sf:700,ff:800,load:op},op);if(lab)add(o,'exp',{f,cat:'عمال',amt:lab,load:op},op);return op};
 load(-8,'f3','d1',[['m1',70,108500],['m3',42,63000]],['i1',90],1,600);
 load(-7,'f1','d2',[['m2',84,126000]],['i1',70],1,450);
 add(-7,'coll',{m:'m1',amt:60000});add(-6,'coll',{m:'m2',amt:50000});
 load(-6,'f5','d3',[['m4',70,101500],['m5',60,90000]],['i2',100],1,700);
 add(-6,'trip',{d:'d2',r:'r2',sf:300,ff:0});add(-6,'adv',{d:'d1',amt:200});
 load(-5,'f4','d4',[['m6',84,130200]],['i2',65],1,400);
 add(-5,'box',{from:'m1',to:'WH',ok:58,bad:4,d:'d1'});add(-5,'coll',{m:'m3',amt:63000});
 load(-4,'f2','d1',[['m1',46,69000],['m5',38,55100]],['i1',70],1,450);
 add(-3,'payF',{f:'f3',amt:50000});add(-3,'coll',{m:'m4',amt:70000});
 load(-3,'f3','d2',[['m2',70,107800]],['i1',60],1,350);
 load(-2,'f1','d3',[['m3',70,105000],['m4',35,50750]],['i1',85],1,500);
 add(-2,'payD',{d:'d3',amt:700});add(-2,'payI',{i:'i1',amt:9000});add(-2,'coll',{m:'m5',amt:40000});
 load(-1,'f5','d1',[['m1',70,107100],['m6',30,0]],['i2',80],1,500);
 load(-1,'f6','d4',[['m2',42,63000]],null,0,0);
 add(-1,'coll',{m:'m6',amt:90000});add(-1,'adv',{d:'d2',amt:300});
 load(0,'f1','d1',[['m1',70,0],['m2',42,63800],['m3',19,0]],null,0,0);
 load(0,'f4','d2',[['m4',46,69900],['m5',28,42000]],['i1',60],1,400);
 add(0,'coll',{m:'m1',amt:50000});add(0,'box',{from:'m2',to:'WH',ok:80,bad:3,d:'d2'});
 add(-3,'box',{from:'m4',to:'m6',ok:20,bad:0,d:'d4'});add(-3,'box',{from:'m2',to:'f1',ok:30,bad:0,d:'d2'});add(-1,'box',{from:'WH',to:'#REC',ok:0,bad:4});add(-1,'audit',{loc:'WH',ok:645,bad:2});add(-1,'box',{from:'m5',to:'WH',ok:40,bad:3,d:'d3',neg:1});
 [['m7','شركة أولاد أبو المعاطي لتجارة الأسماك',412,2486300],['m8','صالة الشروق الجديدة',366,1204750],['m9','مؤسسة نجم الساحل للأسماك الطازة',205,861400],['m10','حلقة الدلتا',96,318900],['m11','معلم زكريا السقعان',0,42650],['m12','صالة الجزيرة',58,0],['m13','عبد الستار الهواري وشركاه',121,539200]].forEach(([i,n,b,a],q)=>{e(i,'merch',n);add(-14,'open',{p:i,boxes:b,amt:a});if(q%2==0)add(-2-q,'coll',{m:i,amt:20000+q*7500});if(q%3==1)add(-1-q,'box',{from:i,to:'WH',ok:18+q*4,bad:q%2})});
 add(-14,'open',{p:'WH',boxes:1240,amt:0});
 e('c5','client','المهندس عبد الرحمن أبو سليمان');e('f7','farm','حوض ١٢ البحري',{c:'c5',def:1});e('f8','farm','حوض ٩ القبلي',{c:'c5'});add(-14,'open',{p:'f7',boxes:338,amt:742500});add(-14,'open',{p:'f8',boxes:145,amt:0});
 const cv=L.filter(r=>r.f=='f4'&&r.date<plus(T,-4));add(-3,'settle',{f:'f4',ids:cv.map(r=>r.id),comm:round50(sum(cv.filter(r=>r.type=='sale'),r=>r.amt)*4/96)});
 // ١١٠ عميل متخيّلين: الأغلب من غير دورة مفتوحة، وبعضهم لسه عنده بكش
 {const A='سعيد منصور جلال فؤاد حمدي رمضان عادل صابر شوقي وجيه'.split(' '),Z='الطنيخي أبو شوشة المرشدي البحيري العسقلاني زقزوق الدمنهوري الشناوي أبو طبيخ الفيشاوي السنباطي'.replace(/أبو /g,'أبو_').split(' ').map(x=>x.replace('_',' '));
 for(let i=0;i<110;i++){const c='q'+i,n=i%22==7?`شركة ${A[i%10]} ${Z[i%11]} وأولاده للاستزراع السمكي والأعلاف`:`${A[i%10]} ${Z[i%11]}`;e(c,'client',n);const M=i%12==5?['الشرقية','الغربية','حوض الترعة']:[n];M.forEach((x,j)=>{const f=`g${i}_${j}`;e(f,'farm',x,{c,...(j?{}:{def:1})});if(i%9==2&&!j)add(-13,'open',{p:f,boxes:20+i%5*14,amt:i%2?0:12500+i*50})})}}
 {const s=L.find(r=>r.type=='settle'),I=L.filter(r=>s.ids.includes(r.id));s.base=sum(I.filter(r=>r.type=='sale'),r=>r.amt);s.net=sum(I,r=>sum((EFF[r.type]?.(r)||[]).filter(x=>x[0]=='f4'),x=>x[1]))-s.comm}add(0,'ice',{i:'i1',f:'f1',q:85,sp:50,fp:55,d:'d1',wt:1});L.push({...L.filter(r=>r.f=='f5'&&r.type=='exp').pop(),id:'sx',rep:L.filter(r=>r.f=='f5'&&r.type=='exp').pop().id,amt:600});L.forEach((r,i)=>r.at=Math.min(Date.now()-6e4*(L.length-i),+dt(r.date)+504e5+i*6e4));return{v:11,plus:['sale','out','in','emp','coll'],cats:['عمال','نثريات'],ccats:['إيجار','مرتبات','كهربا','بنزين','أخرى'],co:{name:'شط النوّة لتجارة الأسماك',phone:'010 0000 0000',logo:''},E,L,num:4,den:96,quick:[70,84,60],iceq:[60,70,90],why:['سماح','خصم بضاعة','فرق حساب']};
}

// ---- الحساب: كل الأرصدة من السجل ----
let db,X;
const EFF={open:r=>r.p=='WH'?[]:[[r.p,r.amt]],sale:r=>r.amt?[[r.m,r.amt],[r.f,r.amt]]:[],coll:r=>[[r.m,-r.amt]],disc:r=>[[r.m,-r.amt]],payF:r=>[[r.f,-r.amt]],colF:r=>[[r.f,r.amt]],adv:r=>[[r.d,-r.amt]],payD:r=>[[r.d,-r.amt]],payI:r=>[[r.i,-r.amt]],
 ice:r=>[[r.i,r.q*r.sp],...(r.wt?[]:[[r.f,-r.q*r.fp]])],trip:r=>[[r.d,r.sf],...(r.f?[[r.f,-r.ff]]:[])],exp:r=>[[r.f,-r.amt]],settle:r=>[[r.f,-r.comm-(r.xd||0)-(r.adj||0)]]};

export { seed };
