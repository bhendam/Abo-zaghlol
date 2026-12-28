// ---- رقم بعيد عن المعتاد: تنبيه من غير منع ----
// السعر: أقل من نص المعتاد أو أكتر من 1.8 مرة. المعتاد وسط آخر 10 أسعار قبله. الكمية: أكتر من 5 مرات أكبر كمية فاتت، وأول مرة فوق 200 طن
const FAR={lo:.5,hi:1.8,kg:5,first:2e5};let FG=null;
const farG=()=>{const R=B.recs();if(FG?.B==B&&FG.R==R&&FG.n==R.length)return FG.m;const m=new Map(),add=(g,r,price,kg)=>(m.get(g)||m.set(g,[]).get(g)).push({id:r.id,date:r.date,price:price||0,kg:kg||0});
 B.supply().forEach(s=>s.kind!='s'&&add(`s${s.kind}${s.u||''}|${s.kind=='f'?s.type:s.item}`,s,s.price,s.kg));B.dists().forEach(d=>add('d'+d.type,d,d.price,d.kg));B.sources().forEach(s=>{if(s.sale)add('d'+s.type,s,s.sale,0);if(s.k=='b')add('m'+s.type,s,0,s.made)});
 m.forEach(L=>L.sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0));FG={B,R,n:R.length,m};return m};
const farRef=(g,id,date,k)=>{const L=(farG().get(g)||[]).filter(x=>x[k]&&x.id!=id),i=id?(farG().get(g)||[]).findIndex(x=>x.id==id):-1,P=i<0?L.filter(x=>x.date<=date):(farG().get(g)||[]).slice(0,i).filter(x=>x[k]);return(P.length?P:L).map(x=>x[k])};
const mid=L=>{const a=L.slice(-10).sort((x,y)=>x-y),h=a.length>>1;return a.length%2?a[h]:(a[h-1]+a[h])/2};
const farP=(g,id,date,v,n,l='الطن')=>{if(!v)return'';const L=farRef(g,id,date,'price'),u=L.length&&mid(L);return u&&(v<u*FAR.lo||v>u*FAR.hi)?`${n}: ${l} بـ <b class="n">${mo(v)}</b>، والمعتاد <b class="n">${mo(u)}</b>`:''};
const farK=(g,id,date,v,n,l)=>{const U=un(l)[0];if(!v)return'';const L=farRef(g,id,date,'kg'),u=L.length&&L.reduce((a,b)=>Math.max(a,b),0);return u?v>u*FAR.kg?`${n}: <b class="n">${tn(v)}</b> ${U}، وأكبر كمية سابقة <b class="n">${tn(u)}</b>`:'':l?.u!='pc'&&v>FAR.first*(l?.u?1000:1)?`${n}: <b class="n">${tn(v)}</b> ${U}. راجع الكمية`:''};
const farL=d=>{const o=[],put=(p,t,k)=>t&&o.push({p,t,k}),T=d.type&&esc(B.name(d.type)),ln=(l,p,id)=>{if(l.kind=='s')return;const g=`s${l.kind}${l.u||''}|${l.kind=='f'?l.type:l.item}`,n=esc(itN(l));put(p+'kg',farK(g,id,d.date,toKg(l.kg),n,l),'kg');put(p+'price',farP(g,id,d.date,toQ(l.price),n,un(l)[1]),'pr');if(l.kind=='f')put(p+'sale',farP('d'+l.type,id,d.date,toQ(l.sale),n,'سعر البيع'),'pr')};
 if(d.op=='inv'||d.op=='one')d.lines.forEach((l,i)=>ln(l,`lines.${i}.`,l.id));else if(d.op=='line')ln(d,'',d.id);
 else if(d.op=='batch'&&T){const dup=dupX(d);if(dup)put('xs',`${esc(dup)}: موجودة ضمن بنود التوريد أيضًا. قد تُحسب مرتين`,'dt');put('made',farK('m'+d.type,d.id,d.date,toKg(d.made),T),'kg');put('sale',farP('d'+d.type,d.id,d.date,toQ(d.sale),T,'سعر البيع'),'pr')}
 else if(d.op=='dist')d.lines.forEach((l,i)=>{if(!l.src)return;const s=B.source(l.src),n=esc(B.name(s.type));put(`lines.${i}.kg`,farK('d'+s.type,l.id,d.date,toKg(l.kg),n,s),'kg');put(`lines.${i}.price`,farP('d'+s.type,l.id,d.date,toQ(l.price),n,un(s)[1]),'pr');if(s.date>d.date)put(`lines.${i}.src`,`${n}: ${s.k=='b'?'التشغيلة':'التوريد'} بتاريخ <b class="n">${dm(s.date)}</b>، بعد تاريخ التوزيع`,'dt')});
 else if(d.op=='ord'&&T&&d.kg)put('kg',farK('d'+d.type,'',d.date,toKg(d.kg),T),'kg');
 return d.ty?o.filter(x=>x.p!=d.act):o};
// الشريط: الخانة اللي بتتكتب، وبعدها سطرها، وبعدها أول واحد
const farB=d=>{const L=farNow(d);if(!L.length)return'';const r=d.act?.replace(/[^.]*$/,''),x=L.find(x=>x.p==d.act)||r&&L.find(x=>x.p.startsWith(r))||L[0];return`<div class="far" role="status">${I('warn')}<span>${x.t}</span></div>`};
const farNow=d=>d==cur()?farNow.L:[];farNow.L=[];
// اللي اتحفظ بعيد عن المعتاد في آخر 30 يوم، لحد ما يتقال عليه صحيح أو يتعدّل
const okK=()=>(HOST.key||'feed-')+'far-ok',okS=()=>{try{return new Set(JSON.parse(localStorage.getItem(okK()))||[])}catch{return new Set()}};
const farA=()=>{const f=plus(today(),-30),ok=okS(),o=[],one=(r,x)=>{const L=farL({date:r.date,...x}).filter(y=>y.k!='dt');if(!L.length)return;const k=r.id+':'+L.map(y=>get(x,y.p)).join(':');if(!ok.has(k))o.push({k:'far',id:r.id,ok:k,t:L.map(y=>y.t).join('<br>'),x:r.cl?B.who(r):r.sup?B.name(r.sup):'تشغيلة',d:r.date})};
 B.supply().forEach(s=>s.date>=f&&s.kind!='s'&&one(s,{op:'line',...lnT(s)}));B.dists().forEach(r=>r.date>=f&&one(r,{op:'dist',lines:[{id:r.id,src:r.src,kg:frKg(r.kg),price:frQ(r.price)}]}));B.sources().forEach(s=>s.k=='b'&&s.date>=f&&one(s,{op:'batch',id:s.id,type:s.type,made:frKg(s.made),sale:frQ(s.sale)}));return o};
ACT.farok=k=>{const s=okS();s.add(k);try{localStorage.setItem(okK(),JSON.stringify([...s].slice(-300)))}catch{}};
