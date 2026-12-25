// تلف عشوائي في سجل متخيّل: المسترجَع لازم يبقى سليم، ومافيش عملية تسقط في صمت
import {book,EGP} from '/home/user/Abo-zaghlol/test/helpers.js';
import {derive} from '/home/user/Abo-zaghlol/src/derive.js';
import {appendChecked,checkIntegrity} from '/home/user/Abo-zaghlol/src/rules.js';
import {plan} from '/home/user/Abo-zaghlol/src/run.js';
import {chain} from '/home/user/Abo-zaghlol/src/chain.js';
import {exportBook,planReplace} from '/home/user/Abo-zaghlol/src/backup.js';
import {planRecover} from '/home/user/Abo-zaghlol/src/recover.js';
import {settleSuggestion} from '/home/user/Abo-zaghlol/src/settle.js';
let seed=+process.argv[2]||1;const R=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648,P=a=>a[Math.floor(R()*a.length)];
let silent=0,broke=0,lost=0,ok=0,left=0,sug=0,err={};
for(let k=0;k<+process.argv[3];k++){const b=book();let L=b.ledger;
 for(let i=0;i<35;i++){const s=derive(L),any=P(s.live.filter(r=>!['entity','cycle_open'].includes(r.type))),f=P(['f1','f2']),m=P(['m1','m2']),amt=EGP(1+Math.floor(R()*9000));
  const o=P([['sale',{farmId:f,merchantId:m,boxes:5,amount:amt}],['collect',{merchantId:m,amount:amt}],['payFarm',{farmId:f,amount:amt}],['expense',{farmId:f,category:'عمال',amount:amt}],['settle',{farmId:f}],['openCycle',{farmId:f}],any&&['cancel',{id:any.id}],any&&['edit',{id:any.id,amount:amt}],['undo',{opId:s.idx.lastOp}]].filter(Boolean));
  if(o[0]=='settle')try{const g=settleSuggestion(s,{farmId:f,date:b.today});sug++;const c={...b.ctx()};const n=derive(appendChecked(L,plan(L,[{op:'settle',input:o[1]}],c)));if(g.before+g.net-g.paid!==g.left||g.left!==(n.cash.get(f)||0))left++}catch{}
  try{L=appendChecked(L,plan(L,[{op:o[0],input:{date:b.today,...o[1]}}],b.ctx()))}catch{}}
 const rows=(await chain('',L)).map((r,i)=>({...r,seq:i+1}));const cut=10+Math.floor(R()*(rows.length-10)),good=R()<.7?exportBook(await chain('',L.slice(0,opEnd(L,cut)))):undefined,base=good?opEnd(L,cut):0;
 const hit=Math.floor(R()*rows.length),bad=rows.map(r=>({...r}));if(R()<.5&&bad[hit].type!='entity')bad[hit].date='2026-12-01';else if(R()<.5)bad.splice(hit,1);else bad[hit].note='تلف';
 try{const r=await planRecover(bad,good);checkIntegrity(r.list);await planReplace(exportBook(await chain('',r.list)));
  const have=new Set([...r.list,...r.lost.flatMap(l=>l.recs)].map(x=>x.id));const undone=new Set(L.filter(x=>x.type=='undo').map(x=>x.undoOf));
  const gone=L.filter(x=>!have.has(x.id)&&x.type!='undo'&&!undone.has(x.opId)).length;if(gone>r.missing){silent++;}lost+=r.lost.length;ok++}catch(e){err[(e.code||'')+' '+e.message]=(err[(e.code||'')+' '+e.message]||0)+1;if(!e.code||e.code!='NOTHING')broke++}}
function opEnd(L,n){while(n<L.length&&L[n].opId===L[n-1].opId)n++;return n}
console.log({ok,broke,silent,lost,sug,'باقي غلط':left,err});
