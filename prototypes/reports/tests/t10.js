// كشف السواقين المفصّل: كل رقم في الورقة يتراجع على الحركات نفسها، مش على دوال التقرير
const {chromium}=require('playwright'),fs=require('fs');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:360,height:740}});p.setDefaultTimeout(3000);let bad=0;const ok=(c,m)=>{console.log(c?'ok ':'BAD',m);if(!c)bad++};p.on('pageerror',e=>ok(0,'ERR '+e.message));
const html=fs.readFileSync('rep/index.html','utf8').replace('}</script></body>',';self.T={get db(){return db},S,calc,draw,today,plus,rpM,rpDoc,rpR,paper,nm,of,bal,X:()=>X}}</script></body>');fs.writeFileSync('/tmp/w/th10.html',html);await p.goto('file:///tmp/w/th10.html');await p.waitForTimeout(400);
const run=()=>p.evaluate(()=>{const{S,today,plus,rpM,rpDoc,rpR,paper,of,bal,X}=T,out=[];let n=0,rows=0;S.tab='rp';S.rk='drv';const N=s=>{s=String(s??'');const v=+s.replace(/[^\d]/g,'')||0;return/عليه|عليك|[-−–]/.test(s)?-v:v};
 for(const q of['w','p','m','l','c1','c2','c3']){S.rp=q[0];if(q[0]=='c'){S.rf=plus(today(),-{1:3,2:10,3:0}[q[1]]);S.rt2=plus(today(),-{1:0,2:4,3:0}[q[1]])}T.draw();const[a,z]=rpR(),M=rpM('drv',a,z,q[0]),D=M.secs.filter(s=>s.d),mv=(e,f)=>X().live.filter(r=>r.d==e&&['trip','adv','payD','open'].includes(r.type)&&f(r)),sgn=r=>r.type=='trip'||r.type=='open'?r.amt??r.price??0:-(r.amt||0);
  for(const e of of('driver')){const s=D.find(x=>x.id==e.id);if(!s)continue;n++;const w=q+' '+e.n;
   const L=X().led?.[e.id];
   const R=s.rows.slice(1),op=N(s.rows[0].c[5]);let run=op;for(const r of R){rows++;const t=N(r.c[3]),g=N(r.c[4]);run+=t-g;if(run!=N(r.c[5]))out.push(w+' running '+JSON.stringify(r.c)+' '+run)}
   if(run!=N(s.end))out.push(w+' end '+run+' '+s.end);const f=s.big.map(x=>N(x[1]));if(f[0]+f[1]-f[2]!=f[3])out.push(w+' boxes '+f);if(z==today()&&N(s.end)!=bal(e.id))out.push(w+' balance '+s.end+' '+bal(e.id));
   // أول المدة = رصيد آخر يوم قبلها
   const pre=rpM('drv','2000-01-01',plus(a,-1),'c').secs.find(x=>x.id==e.id);if((pre?N(pre.end):0)!=op)out.push(w+' opening '+op+' '+pre?.end)}
  const s0=M.secs[0],c=s0.rows.reduce((t,r)=>t+N(r.c[6]),0);if(c!=N(s0.foot[6])||c!=N(M.sum[0][1]))out.push(q+' total '+c+' '+s0.foot[6]+' '+M.sum[0][1]);
  if(!paper(rpDoc('drv')).length)out.push(q+' paper');if(document.querySelectorAll('.drh').length!=D.length)out.push(q+' screen')}
 return{n,rows,out}});
let r=await run();ok(!r.out.length&&r.n>15&&r.rows>20,`${r.n} statements ${r.rows} lines `+r.out.slice(0,4).join(' | '));
r=await p.evaluate(()=>{const{db,plus,today,calc,of}=T,d=of('driver'),a=(o)=>db.L.unshift({id:'z'+Math.random(),op:'z'+Math.random(),at:Date.now(),...o});const o=db.L.find(r=>r.type=='payD'),t=db.L.find(r=>r.type=='trip');a({...o,id:'z1',op:'z1',d:d[0].id,amt:900000,date:today()});a({...t,id:'z2',op:'z2',d:d[1].id,date:plus(today(),-60)});calc()});
r=await run();ok(!r.out.length,'overpaid driver and an old trip '+r.out.slice(0,4).join(' | '));
r=await p.evaluate(()=>{const{S,rpM,today,plus,of}=T,d=of('driver')[1].id;const M=rpM('drv',plus(today(),-40),plus(today(),-39),'c').secs.find(x=>x.id==d);return M&&[M.rows.length,M.rows[0].c[5],M.end]});ok(r&&r[0]==1&&r[1]==r[2]&&r[1]!='0','balance with no movement still listed '+JSON.stringify(r));
console.log('bad',bad);await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,500));process.exit(1)})
