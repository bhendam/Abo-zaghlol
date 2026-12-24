// ---- الورق: ترتيب الصفحات ثم ملف PDF حقيقي على الموبايل من غير نت ولا مكتبات ----
// الحروف بتتشكّل هنا من جدول FNT (font.js)، والأرقام واللاتيني من الشمال لليمين جوه سطر يمين لشمال.
const LTRX=/[A-Za-z][A-Za-z0-9 .&'_-]*[A-Za-z0-9]|[+−-]?[0-9٠-٩](?:[0-9٠-٩.,:\/×%-]*[0-9٠-٩%])?|[A-Za-z]/g,MIR={'(':')',')':'(','«':'»','»':'«','[':']',']':'[','<':'>','>':'<'};
const bidi=s=>{const o=[];let i=0;for(const m of s.matchAll(LTRX)){if(m.index>i)o.push([s.slice(i,m.index),0]);o.push([m[0],1]);i=m.index+m[0].length}if(i<s.length)o.push([s.slice(i),0]);return o};
const clean=s=>String(s??'').normalize('NFC').replace(/[\u064B-\u065F\u0670\u200b-\u200f\u2066-\u2069\u202a-\u202e]/g,'').replace(/\s+/g,' ');
// شكل كل حرف حسب جيرانه. بيرجّع [رقم الشكل، الحروف الأصلية]
function shape(s,F){const g=[],J=c=>F.m[c],dual=c=>c=='ـ'||J(c)&&J(c)[2]!=J(c)[0],n=s.length;let prev=false;
 for(let i=0;i<n;i++){const c=s[i];if(!J(c)){g.push([F.ot[MIR[c]||c]??F.ot['?'],c]);prev=false;continue}
  const nx=i+1<n&&!!J(s[i+1])&&s[i+1]!='ء'&&dual(c);g.push([J(c)[prev?(nx?3:1):nx?2:0],c]);prev=nx}
 // التحامات الخط: لا، ين، بر…
 const o=[];for(let i=0;i<g.length;i++){const l=g[i+1]&&F.lg[g[i][0]+','+g[i+1][0]];if(l!=null){o.push([l,g[i][1]+g[i+1][1]]);i++}else o.push(g[i])}return o}
const gC=new Map();
// السطر كله أشكال بترتيبها على الورق من الشمال لليمين
function glyphs(s,w='r',ltr=0){s=clean(s);const k=w+ltr+s;let r=gC.get(k);if(r)return r;const F=FNT[w],one=t=>[...t].map(c=>[F.ot[c]??(F.m[c]?F.m[c][0]:F.ot['?']),c]);let G;
 if(ltr)G=one(s);else{G=[];for(const[t,l]of bidi(s).reverse())G.push(...(l?one(t):shape(t,F).reverse()))}
 r={g:G,w:G.reduce((a,x)=>a+F.W[x[0]],0)/1000};if(gC.size>6e3)gC.clear();gC.set(k,r);return r}
const tw_=(s,z,w,l)=>glyphs(s,w,l).w*z;
// تقسيم على سطور. كلمة أطول من الخانة بتتقسم، ومافيش حرف بيتقص
function wrap(s,z,w,max){const L=[];let c='';for(let t of clean(s).replace(/ ·/g,'\u00a0·').split(' ')){if(c&&tw_(c+' '+t,z,w)<=max){c+=' '+t;continue}if(c)L.push(c);while(tw_(t,z,w)>max&&t.length>1){let n=t.length-1;while(n>1&&tw_(t.slice(0,n),z,w)>max)n--;L.push(t.slice(0,n));t=t.slice(n)}c=t}L.push(c);return L}

const PC={ink:'#10202a',mu:'#52646d',ln:'#c9d3d7',sf:'#eff3f4',fish:['#0e6e7d','#dff0f2'],bk:['#5a3fb0','#ece7fa'],cash:['#38720b','#e7f2dc'],drv:['#7a5000','#fbefd4'],ice:['#15628f','#e0effa'],co:['#a02a73','#fae5f1'],no:['#a51f2a','#fbe4e5'],wa:['#7a4b00','#fdf1d3'],nt:['#3d4f59','#eaeff1']};
/* doc = {co:{name,phone,logo:{d,w,h}|0}, title, sub, tag, stamp, c, blocks}
   بلوكات: {h,c,r} عنوان قسم · {e,r,c} اسم جهة · {s,r} عنوان بند · {t:{cols:[{h,w,n,b}],rows:[{c,v,k}],foot,run,bal}} جدول
   {v:[[اسم,قيمة,تقيل]…]} جدول راسي · {two:[a,b]} اتنين جنب بعض · {p,wa} سطر كلام · {sign:[…]} */
// ورقة A5 لكشف المبيع: نفس حجم الخط على ورقة أصغر، فبيبان أكبر على الموبايل
function paper(doc){const P=[],PW=doc.a5?419.53:595.28,PH=doc.a5?595.28:841.89,PM=doc.a5?18:30;let ops,y,lone=0;const R=PW-PM,W=PW-2*PM,B=PH-44,col=c=>PC[c]||PC.fish;
 const T=(s,x,yy,z,o={})=>{const a=o.a||'r',w=tw_(s,z,o.b?'b':'r',o.l);ops.push({t:'t',s:clean(s),x:a=='r'?x-w:a=='c'?x-w/2:x,y:yy,z,b:o.b?1:0,c:o.c||PC.ink,l:o.l?1:0,w});return w},
  box=(x,yy,w,h,f,s,lw)=>ops.push({t:'r',x,y:yy,w,h,f,s,lw});
 const logo=(x,yy,q)=>{if(doc.co.logo)ops.push({t:'i',x,y:yy,w:q,h:q});else{box(x,yy,q,q,PC.fish[0]);T((doc.co.name.trim()[0]||'؟'),x+q/2,yy+q*.68,q*.52,{a:'c',b:1,c:'#fff'})}};
 const LW=Math.min(210,W*.44),page=()=>{ops=[];ops.W=PW;ops.H=PH;P.push(ops);const c=col(doc.c)[0];if(P.length==1){logo(R-46,PM,46);const lw=Math.min(LW,Math.max(Math.min(130,LW),tw_(doc.title,15,'b'),tw_(doc.sub||'',10))),N=wrap(doc.co.name,14,'b',W-46-12-lw-16);let q=PM+15;N.forEach(l=>{T(l,R-56,q,14,{b:1});q+=18});if(doc.co.phone)T(doc.co.phone,R-56-tw_(doc.co.phone,10,'r',1),q,10,{a:'l',l:1,c:PC.mu});
   let k=PM+15;wrap(doc.title,15,'b',LW).forEach(l=>{T(l,PM,k,15,{a:'l',b:1,c});k+=19});if(doc.sub)wrap(doc.sub,10,'r',LW).forEach(l=>{T(l,PM,k-2,10,{a:'l'});k+=14});if(doc.tag)wrap(doc.tag,10,'b',LW).forEach(l=>{T(l,PM,k-1,10,{a:'l',b:1,c:doc.tagc||PC.mu});k+=14})
   y=Math.max(q+4,k-4,PM+52);box(PM,y,W,2,c);y+=12}
  else{const t=[doc.title,doc.sub].filter(Boolean).join(' · '),A=wrap(doc.co.name,9.5,'b',W*.42),Z=wrap(t,9.5,'r',W*.54);A.forEach((l,i)=>T(l,R,PM+8+i*13,9.5,{b:1}));Z.forEach((l,i)=>T(l,PM,PM+8+i*13,9.5,{a:'l',c:PC.mu}));y=PM+2+13*Math.max(A.length,Z.length);box(PM,y,W,1,c);y+=10}};
 const need=h=>{if(y+h>B)page()};
 // جدول: رأسه بيتكرر في كل صفحة، ومعاه «المجموع لحد هنا» و«من الصفحة اللي قبلها»
 const cellH=(cs,row,cw,z)=>cs.map((c,i)=>{const v=row.c[i]??'';return c.n?[clean(v)]:wrap(v,z,row.k=='t'||c.b?'b':'r',cw[i]-8)});
 const widths=(cs,w,rows,t0={})=>{const fx=cs.map((c,i)=>c.ck?Math.max(20,tw_(c.h,8.5,'b')+8):c.n||c.fit?Math.max(tw_(c.h,8.5,'b'),...rows.map(r=>tw_(r.c[i]??'',t0.z||9.5,'b')))+(t0.pd||12):0),fl=cs.reduce((a,c)=>a+(c.n||c.fit?0:c.w||1),0),left=w-fx.reduce((a,b)=>a+b,0);return cs.map((c,i)=>c.n||c.fit?(fl?fx[i]:fx[i]+left/cs.length):left*(c.w||1)/fl)};
 const table=(t,x0,w,c,dry)=>{const z=t.z||9.5,q5=(t.pd||10)/2,gh=t.grp?16:0,cs=t.cols,foot=t.foot?[{c:t.foot,k:'t'}]:[],cy=t.run||t.bal!=null?[{c:cs.map(()=>''),k:'t'}]:[],cw=widths(cs,w,[...t.rows,...foot,...(t.run?[{c:cs.map((k,i)=>t.run.includes(i)?m$(sum(t.rows,r=>Math.abs(r.v?.[i]||0))):'')}]:[])],t);
  const draw1=(row,z2=0)=>{const L=cellH(cs,row,cw,z),h=Math.max(...L.map(l=>l.length))*13+6,tot=row.k=='t';box(x0,y,w,h,tot?PC.sf:row.k=='x'?PC.wa[1]:row.k=='p'?PC.cash[1]:z2%2?'#f7f9fa':'#ffffff',PC.ln,.5);let x=x0+w;cs.forEach((k,i)=>{L[i].forEach((l,j)=>l&&T(l,k.n?x-cw[i]+q5:x-q5,y+13+j*13,z,{a:k.n?'l':'r',b:tot||k.b||row.k=='b',c:row.k=='x'&&k.n?PC.wa[0]:k.c&&!tot?col(k.c)[0]:undefined}));if(k.ck&&!tot)box(x-cw[i]/2-5,y+h/2-5,10,10,'#fff',PC.mu,.9);if(k.g)box(x-.6,y,1.2,h,PC.mu);x-=cw[i]});if(tot)box(x0,y,w,.9,PC.ink);y+=h};
  const hd=()=>{if(gh){let x=x0+w;const X0=cs.map((_,i)=>{const q=x;x-=cw[i];return q});box(x0,y,w,gh,PC.sf);t.grp.forEach(([l,i,j,cc])=>{const r=X0[i],q=X0[j]-cw[j];box(q,y,r-q,gh,col(cc)[0]);T(l,(r+q)/2,y+11.5,9.5,{a:'c',b:1,c:'#fff'})});y+=gh}box(x0,y,w,17,col(c)[1]);let x=x0+w;cs.forEach((k,i)=>{if(k.c)box(x-cw[i],y,cw[i],17,col(k.c)[1]);T(k.h,k.n?x-cw[i]+q5:x-q5,y+12,8.5,{a:k.n?'l':'r',b:1,c:col(k.c||c)[0]});x-=cw[i]});y+=17};
  const hOf=r=>Math.max(...cellH(cs,r,cw,z).map(l=>l.length))*13+6,fh=foot.length?hOf(foot[0]):0;
  need(gh+17+(t.rows[0]?hOf(t.rows[0]):0)+(t.rows.length<3?t.rows.slice(1).reduce((a,r)=>a+hOf(r),0)+fh:20));hd();const acc=cs.map(()=>0);
  const cry=l=>t.run?{k:'t',c:cs.map((k,i)=>t.run.includes(i)?m$(acc[i]):i==t.lab?l:'')}:t.bal!=null?{k:'t',c:cs.map((k,i)=>t.bal.includes(i)?acc[i]:i==t.lab?l:'')}:0;
  t.rows.forEach((r,i)=>{const last=i==t.rows.length-1;if(i&&y+hOf(r)+(last?fh:cry('')?19:0)>B){const q=P.length;if(cry(''))draw1(cry(t.run?'المجموع لحد هنا':'الرصيد لحد هنا'));page();hd();if(cry(''))draw1(cry(`من صفحة ${q}`))}
   draw1(r,i);if(t.run)t.run.forEach(j=>acc[j]+=r.v?.[j]||0);if(t.bal)t.bal.forEach(j=>acc[j]=r.c[j])});
  if(foot.length)draw1(foot[0])};
 const hOf0=(t,r,w)=>Math.max(...cellH(t.cols,r,widths(t.cols,w,[...t.rows,...(t.foot?[{c:t.foot}]:[])]),9.5).map(l=>l.length))*13+6;
 const vert=(L,x0,w,c)=>L.forEach(([a,b,h])=>{box(x0,y,w,18,h?col(c)[1]:'#fff',PC.ln,.5);T(a,x0+w-6,y+12.5,9.5,{b:h});T(b,x0+6,y+12.5,h?10.5:9.5,{a:'l',b:1,c:h?col(c)[0]:PC.ink});y+=18});
 const hB=b=>!b?0:b.e?24:b.s?18:b.big?52:b.v?b.v.length*18+8:b.two?Math.max(...b.two.filter(Boolean).map(o=>18+(o.v||[]).length*18))+8:b.t?17+2*19+(b.t.foot?19:0):b.pair?80:20;
 page();doc.blocks.forEach((b,i)=>{if(doc.pb===i)page();const nx=doc.blocks[i+1],n2=doc.blocks[i+2];
  if(b.h){need(36+hB(nx)+(nx?.t?.rows.length<3?12:0)+(nx?.e||nx?.s?hB(n2):0)+(nx?.e?hB(doc.blocks[i+3]):0));if(y>PM+80)y+=6;box(PM,y,W,20,col(b.c)[0]);T(b.h,R-8,y+14.5,12,{b:1,c:'#fff'});if(b.r)T(b.r,PM+8,y+14,10.5,{a:'l',b:1,c:'#fff'});y+=26}
  else if(b.e){const L=wrap(b.e,11.5,'b',W-(b.r?tw_(b.r,10,'b')+30:16)),h=L.length*15+6;need(h+hB(nx)+(nx?.s?hB(n2):0));y+=2;box(PM,y,W,h,col(b.c)[1]);L.forEach((l,j)=>T(l,R-8,y+14.5+j*15,11.5,{b:1}));if(b.r)T(b.r,PM+8,y+14.5,10,{a:'l',b:1,c:col(b.c)[0]});y+=h+5}
  else if(b.s){need(18+hB(nx));T(b.s,R-2,y+11,10,{b:1,c:col(b.c)[0]});if(b.r)T(b.r,PM+2,y+11,10,{a:'l',b:1});y+=17}
  else if(b.t){table(b.t,PM,W,b.c);y+=8}
  else if(b.pair){const w=(W-10)/2,H=b.pair.map(o=>17+17+o.t.rows.concat(o.t.foot?[{c:o.t.foot,k:'t'}]:[]).reduce((a,r)=>a+hOf0(o.t,r,w),0));if(Math.max(...H)>330)b.pair.forEach(o=>{need(60);T(o.s,R-2,y+11,10,{b:1,c:col(o.c)[0]});y+=17;table(o.t,PM,W,o.c);y+=8});else{need(Math.max(...H)+4);const y0=y;let mx=y;b.pair.forEach((o,j)=>{y=y0;const x=j?PM:PM+w+10;T(o.s,x+w-2,y+11,10,{b:1,c:col(o.c)[0]});y+=17;table(o.t,x,w,o.c);mx=Math.max(mx,y)});y=mx+8}}
  else if(b.big){need(52);const n=b.big.length,w=(W-(n-1)*8)/n;b.big.forEach(([l,v,x],j)=>{const q=R-(j+1)*w-j*8;box(q,y,w,42,x?PC.wa[1]:PC.sf);T(l,q+w-8,y+14,9,{c:x?PC.wa[0]:PC.mu});T(v,q+w-8,y+33,16,{b:1,c:x?PC.wa[0]:PC.ink})});y+=52}
  else if(b.v){need(hB(b));const w=b.w||W;vert(b.v,R-w,w,b.c);y+=8}
  else if(b.two){need(hB(b));const y0=y,w=(W-10)/2;let m=y;b.two.forEach((o,j)=>{if(!o)return;y=y0;const x=j?PM:PM+w+10;T(o.s,x+w-2,y+11,10,{b:1,c:col(o.c)[0]});y+=17;vert(o.v,x,w,o.c);m=Math.max(m,y)});y=m+8}
  else if(b.p){const L=wrap(b.p,b.z||9.5,b.b?'b':'r',W-(b.wa?16:0)),h=L.length*14+(b.wa?8:2);need(h);if(b.wa)box(PM,y,W,h,PC.wa[1]);L.forEach((l,j)=>T(l,R-(b.wa?8:0),y+(b.wa?14:10)+j*14,b.z||9.5,{b:b.b,c:b.wa?PC.wa[0]:b.b?PC.ink:PC.mu}));y+=h+6}
  else if(b.sign){const n=P.length;need(36);lone=P.length>n;y+=Math.min(38,B-y-14);const w=(W-(b.sign.length-1)*24)/b.sign.length;b.sign.forEach((s,j)=>{const x=R-(j+1)*w-j*24;box(x,y,w,.8,PC.ink);T(s,x+w/2,y+13,9.5,{a:'c'})});y+=20}});
 // التوقيع مايبقاش لوحده في صفحة: آخر قسم بينزل معاه
 if(lone&&doc.pb==null){const k=doc.blocks.findLastIndex(b=>b.h);if(k>0)return paper({...doc,pb:k})}
 P.forEach((o,i)=>{ops=o;const f=PH-30;box(PM,f,W,.6,PC.ln);T(doc.stamp||'',R,f+13,8.5,{c:PC.mu});if(doc.foot)T(doc.foot,PW/2,f+13,8.5,{a:'c',c:PC.mu});T(`صفحة ${i+1} من ${P.length}`,PM,f+13,8.5,{a:'l',b:1})});
 return P}

const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),lat=s=>Uint8Array.from(s,c=>c.charCodeAt(0)&255);
const defl=async u=>{if(!self.CompressionStream)return null;return new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())};
const h4=n=>n.toString(16).padStart(4,'0'),u16=s=>[...Array(s.length)].map((_,i)=>h4(s.charCodeAt(i))).join('');
async function pdf(doc){const P=paper(doc),PW=P[0].W,PH=P[0].H,parts=[],off=[];let len=0;const out=x=>{const u=typeof x=='string'?lat(x):x;parts.push(u);len+=u.length},f2=v=>+v.toFixed(2),rgb=c=>{if(c.length==4)c='#'+[...c.slice(1)].map(x=>x+x).join('');return[1,3,5].map(i=>f2(parseInt(c.slice(i,i+2),16)/255)).join(' ')};
 const obj=(n,s)=>{off[n]=len;out(`${n} 0 obj\n${s}\nendobj\n`)},strm=async(n,d,u)=>{const z=await defl(u);off[n]=len;out(`${n} 0 obj\n<<${d}/Length ${(z||u).length}${z?'/Filter/FlateDecode':''}>>\nstream\n`);out(z||u);out('\nendstream\nendobj\n')};
 out('%PDF-1.7\n%\xe2\xe3\xcf\xd3\n');const L=doc.co.logo,np=P.length,pg=i=>20+i*2,U={r:new Map,b:new Map};
 obj(1,'<</Type/Catalog/Pages 2 0 R/Lang(ar)/ViewerPreferences<</Direction/R2L/DisplayDocTitle true>>>>');obj(2,`<</Type/Pages/Count ${np}/Kids[${P.map((_,i)=>pg(i)+' 0 R').join(' ')}]>>`);obj(3,`<</Title<feff${u16(doc.title+(doc.sub?' · '+doc.sub:''))}>/Creator<feff${u16('دفتر السماكة ٢')}>>>`);
 for(let i=0;i<np;i++){let s='';for(const o of P[i]){if(o.t=='r'){const r=`${f2(o.x)} ${f2(PH-o.y-o.h)} ${f2(o.w)} ${f2(o.h)} re`;s+=o.s?`${rgb(o.f)} rg ${rgb(o.s)} RG ${o.lw||.5} w ${r} B\n`:`${rgb(o.f)} rg ${r} f\n`}else if(o.t=='i')s+=`q ${f2(o.w)} 0 0 ${f2(o.h)} ${f2(o.x)} ${f2(PH-o.y-o.h)} cm /L Do Q\n`;else{const w=o.b?'b':'r',G=glyphs(o.s,w,o.l).g;G.forEach(([g,c])=>U[w].has(g)||U[w].set(g,c));s+=`BT ${rgb(o.c)} rg /${w} ${o.z} Tf ${f2(o.x)} ${f2(PH-o.y)} Td <${G.map(x=>h4(x[0])).join('')}> Tj ET\n`}}
  obj(pg(i),`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${PW} ${PH}]/Resources<</Font<</r 4 0 R/b 9 0 R>>${L?'/XObject<</L 14 0 R>>':''}>>/Contents ${pg(i)+1} 0 R>>`);await strm(pg(i)+1,'',lat(s))}
 let n=4;for(const w of['r','b']){const F=FNT[w],nm='PLEXAR+IBMPlexSansArabic'+(w=='b'?'-Bold':''),fb=b64(F.d);obj(n,`<</Type/Font/Subtype/Type0/BaseFont/${nm}/Encoding/Identity-H/DescendantFonts[${n+1} 0 R]/ToUnicode ${n+4} 0 R>>`);obj(n+1,`<</Type/Font/Subtype/CIDFontType2/BaseFont/${nm}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/CIDToGIDMap/Identity/FontDescriptor ${n+2} 0 R/W[0[${F.W.join(' ')}]]>>`);obj(n+2,`<</Type/FontDescriptor/FontName/${nm}/Flags 4/FontBBox[-500 -500 1500 1200]/ItalicAngle 0/Ascent ${F.asc}/Descent ${F.dsc}/CapHeight 700/StemV ${w=='b'?140:80}/FontFile2 ${n+3} 0 R>>`);await strm(n+3,`/Length1 ${fb.length}`,fb);
  const M=[...U[w]],ch=[];for(let i=0;i<M.length;i+=100)ch.push(M.slice(i,i+100));await strm(n+4,'',lat(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo<</Registry(Adobe)/Ordering(UCS)/Supplement 0>>def /CMapName/Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <0000><ffff> endcodespacerange\n${ch.map(c=>`${c.length} beginbfchar\n${c.map(([g,u])=>`<${h4(g)}><${u16([...u].reverse().join(''))}>`).join('\n')}\nendbfchar`).join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`));n+=5}
 if(L){const u=b64(L.d.split(',')[1]);off[14]=len;out(`14 0 obj\n<</Type/XObject/Subtype/Image/Width ${L.w}/Height ${L.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${u.length}>>\nstream\n`);out(u);out('\nendstream\nendobj\n')}
 const N=pg(np),x=len;out(`xref\n0 ${N}\n0000000000 65535 f \n`);for(let i=1;i<N;i++)out(off[i]==null?'0000000000 00001 f \n':String(off[i]).padStart(10,'0')+' 00000 n \n');out(`trailer\n<</Size ${N}/Root 1 0 R/Info 3 0 R>>\nstartxref\n${x}\n%%EOF`);
 return new Blob(parts,{type:'application/pdf'})}
// المعاينة من نفس الصفحات بالظبط
async function peek(ops,cv,w,co){const PW=ops.W,PH=ops.H,k=w/PW,q=Math.min(3,Math.max(2,self.devicePixelRatio||1));cv.width=w*q;cv.height=w*q*PH/PW;const c=cv.getContext('2d');c.scale(k*q,k*q);c.fillStyle='#fff';c.fillRect(0,0,PW,PH);let im;if(co.logo){im=new Image;im.src=co.logo.d;await im.decode().catch(()=>{})}
 for(const o of ops){if(o.t=='r'){c.fillStyle=o.f;c.fillRect(o.x,o.y,o.w,o.h);if(o.s){c.strokeStyle=o.s;c.lineWidth=o.lw||.5;c.strokeRect(o.x,o.y,o.w,o.h)}}else if(o.t=='i')im&&c.drawImage(im,o.x,o.y,o.w,o.h);else{c.fillStyle=o.c;c.font=`${o.b?700:400} ${o.z}px PX,"IBM Plex Sans Arabic",Tahoma`;c.textAlign='left';c.direction=o.l?'ltr':'rtl';c.fillText(o.l?o.s:bidi(o.s).map(([t,l])=>l?'\u2066'+t+'\u2069':t).join(''),o.x,o.y,o.w+2)}}}
const loadPX=()=>Promise.all([['r',400],['b',700]].map(([k,w])=>{const f=new FontFace('PX',b64(FNT[k].d),{weight:String(w)});document.fonts.add(f);return f.load()})).catch(()=>{});
