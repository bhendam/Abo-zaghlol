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
const twinT=(k,x)=>k=='item'?`«${x.name}» مسجّل من قبل في ${x.kind=='s'?'الخدمات':'الخامات'}`:'الاسم مسجّل من قبل';
const lineAmt=(kg,price)=>Math.round(kg*price/1000);
