// ---- توصيل التقارير بالمحرك ----
// useFigures(F, api) بعد كل حفظ. F من figures(ledger,{today}). api: { at(id, today) = figuresAt على نفس السجل، run(op, input) = st.run }
let FG=null,FS=null;
// شكل كل ورقة، وأشكال تسليم اليوم المحفوظة، حركات في السجل. المقارنة عند الحفظ، واللي اتغيّر بس بيتسجّل
const shAll=()=>{const h=hd(),o={};Object.keys(RS).forEach(k=>o[k]=shD(k));o['hand-tpls']=h.tpls.length||h.last!='full'?{tpls:h.tpls,last:h.last}:{};return o},shIn=M=>{db.shp={};M.forEach((v,k)=>{if(k!='hand-tpls'&&shN(v))db.shp[k]=cp(v)});const t=M.get('hand-tpls');Object.assign(hd(),{tpls:cp(t?.tpls||[]),last:t?.last||'full'})},
 shOut=()=>{if(!FS)return;const o=shAll(),j=x=>JSON.stringify(x||{}),L=Object.keys(o).filter(k=>j(cp(o[k]))!=j(FS.get(k)));L.forEach(k=>{const was=FS,v=cp(o[k]);FS=new Map(FS).set(k,v);try{FG.run('setShape',{report:k,shape:v})}catch(e){FS=was;throw e}})};
{const s0=store;store=function(...a){const v=s0(...a);shOut();return v}}
function useFigures(F,api){FG=api;db.E=F.E;db.L=F.L;if(F.co.name)db.co=F.co;X=F.X;calc=()=>{};FS=F.state.shapes;shIn(FS);
 const nmA=(id,w)=>w=='damaged'?'المخزن تالف':id=='WH'?'المخزن سليم':w=='cash'?'صافي حساب':'بكش';
 // نفس كلام «اتغيّر بعد التسليم»، والفروق من المحرك
 const delCh=(d,dl)=>{const c=F.changes(dl.rec),R=c.rows.map(x=>{if(x.kind=='settlement')return{id:x.root,k:'صافي التصفية',w:nm(x.r.f),t:`كان ${p$(x.was)} · بقى ${p$(x.now)}`};const n=x.now&&snR(x.now),o=x.was&&snR(x.was),s=x.kind=='removed'?o:n;return{id:x.kind=='removed'?'':x.root,k:s.k,w:s.w,t:x.kind=='added'?`اتضافت: ${n.v}`:x.kind=='changed'?chS(o,n):x.now?`اتنقلت ليوم ${dm(x.now.date)}: ${o.v}`:`اتشالت: ${o.v}`}});
  c.balances.forEach(b=>R.push({id:'',st:b.id=='WH'?'':b.id,k:nmA(b.id,b.what),w:b.id=='WH'?'':nm(b.id),t:`كان ${(b.what=='cash'?p$:m$)(b.was)} · بقى ${(b.what=='cash'?p$:m$)(b.now)}، بسبب تعديل في يوم تاني`}));return R};
 // النسخة المتسلّمة بتتبني من السجل لحد نقطتها وبشكلها وقتها، ومابتتخزّنش
 const delDoc=dl=>{const d=dl.rec.date,at=mk(new Date(dl.at)),K={X,E:db.E,L:db.L,co:db.co,BK:{...BK},day:hd().days[d],FS,shp:db.shp,tp:hd().tpls,la:hd().last,S:{hf:S.hf,ht:S.ht,sd:S.sd,once:S.once,fl:S.fl}};
  try{useFigures(FG.at(dl.rec.id,at),FG);hd().days[d]={hide:[],add:[],rev:{},...dl.shape};Object.assign(S,{hf:d,ht:d,sd:null,once:null,fl:{}});const V=Object.assign(hV(),{same:true}),pv=V.DL.at(-2);V.chP=pv?BK.delCh(d,pv):null;return{...shDoc(handDoc(V)),stamp:`اتعملت ${dF(at)} ${hm(dl.at)}`,fz:1}}
  finally{db.E=K.E;db.L=K.L;db.co=K.co;X=K.X;FS=K.FS;db.shp=K.shp;Object.assign(hd(),{tpls:K.tp,last:K.la});Object.assign(BK,K.BK);K.day?hd().days[d]=K.day:delete hd().days[d];Object.assign(S,K.S)}};
 Object.assign(BK,F.BK,{delCh,delDoc,
  deliver:V=>{const x=V.day;FG.run('deliver',{date:V.a,shape:{hide:x.hide||[],add:x.add||[],secs:V.tpl.secs,sh:hSh(V.a),lk:V.lk}})},undel:d=>FG.run('cancel',{id:BK.dels(d).at(-1).rec.id}),
  agree:(id,x)=>FG.run('agree',{entityId:id,date:x.date,amount:x.am,boxes:x.ab}),unagree:id=>FG.run('cancel',{id:BK.agreed(id).rec.id})})}
