// ---- توصيل التقارير بالبرنامج ----
// الأرقام من figures.js على الدفتر الحقيقي. التقارير بتسجّل أربع حاجات بس: تسليم اليوم، «اتفقنا»، شكل الورقة، وإلغاء واحدة منهم.
const H=parent.HOST,KEEP=H.key+'reports';
let ret='',last=null,noted='';
// علامات المراجعة وتجهيز ورقة اليوم قبل التسليم على الهاتف، مش في السجل
const keep=()=>{const t=JSON.stringify({days:hd().days,ok:Object.fromEntries(Object.entries(db.mrv||{}).map(([k,v])=>[k,v.ok])),dir:S.dir});if(t!=noted){noted=t;try{localStorage.setItem(KEEP,t)}catch{}}};
store=(s=>(...a)=>{const v=s(...a);keep();return v})(store);
const words=e=>{if(!e?.code){console.error(e);return'لم تُحفظ العملية. حاول مرة أخرى.'}return H.words(e)};
const tell=t=>{toast={t,u:0,x:0};clearTimeout(tm);tm=setTimeout(()=>{toast=null;draw()},9000)};
const api={at:(id,day)=>H.figures.figuresAt(H.book.ledger,id,{today:day}),
 run(op,input){const t=H.book.begin().add([{op,input}]);if(!t.recs.length)return;H.book.commit(t,{from:'reports'}).catch(e=>{load();tell(words(e));draw()});load()}};
const load=()=>{last=H.book.ledger;useFigures(H.figures.figures(last,{today:today()}),api)};
const there=(a,v)=>{toast=null;H.show('screens',s=>s.open(a,v,'reports'))};
// اللي بيتسجّل ويتعدّل مكانه شاشات السمك، ولما يخلص يرجع هنا
for(const a of['edit','go','op','ed','cday','tq','iq','okd','fnd'])X2[a]=v=>there(a,v);
// الحركة المحفوظة بتفتح للقراءة، و«تعديل» من جواها. الناقصة بتفتح على خانتها
X2.edit=v=>there('vw',v);
{const t0=X2.tab;X2.tab=v=>{ret='';if(['hand','kk','rp'].includes(v))return t0(v);H.show('screens',s=>s.open('tab',v,''))}}
X2.mode=()=>H.api('screens').run('mode');
// ورقة تصفية من شاشات السمك برقم أصلها: PDF بيفتح المعاينة، وواتساب بيشارك على طول، ولو مش متاح بيفتحها
const stlOf=v=>X.live.find(r=>r.type=='settle'&&X.rt(r)==v);
X2.spdf=v=>{openPdf(setDoc(stlOf(v)))};
const setWa=async v=>{const o=await mkPdf(setDoc(stlOf(v)));if(await H.shareFile(new File([o.blob],pfN(o.doc),{type:'application/pdf'}))=='no')H.show('reports',r=>r.open('spdf',v,'screens'))};
X2.undoS=()=>{toast=null;H.show('reports');H.api('screens').run('undo')};
{const d0=draw;draw=()=>{if(ret&&!S.hs&&S.tab!='st'){const to=ret;ret='';S.tab='hand';H.show(to)}d0()}}
document.addEventListener('click',()=>H.guard(),true);
addEventListener('pagehide',keep);

window.APP={open(a,v,from){ret=from||'';toast=null;if(a=='tab'){S.hs='';S.sd=null}else if(!isSub())S.tab='hand';if((a=='st'||a=='stb')&&S.tab=='st')S.tab='hand';X2[a](v);draw()},
 back(){if(S.hs)X2.hx();else if(isSub())X2.back();else if(S.tab!='hand')S.tab='hand';else return 0;draw();return 1},
 refresh(){if(last!=H.book.ledger||today()!=S.hf0d)load();S.hf0d=today();if(S.sid&&!X.E[S.sid]){S.tab='hand';S.sid=''}draw()},
 mode(m){if(S.mode===m)return;S.mode=m;document.documentElement.dataset.m=m;draw()},toast(t){toast=t.u?{t:t.t,u:0,x:{a:'undoS',v:'',t:'تراجع'}}:{...t,x:0};clearTimeout(tm);tm=setTimeout(()=>{toast=null;draw()},9000);draw()},
 run(a,v){X2[a](v);draw()},view:()=>({S,db,X}),setWa};
db={v:10,E:[],L:[],co:{name:'',phone:'',logo:''},plus:[]};
try{const k=JSON.parse(localStorage.getItem(KEEP));if(k){hd().days=k.days||{};for(const[i,ok]of Object.entries(k.ok||{}))rvO(i).ok=ok||{};if(k.dir)S.dir=k.dir}}catch{}
S.w??='price';S.tab='hand';H.theme();load();draw();
H.ready('reports',window.APP);
