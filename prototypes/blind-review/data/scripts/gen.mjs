// مولّد دفتر كبير متخيّل: حركات خام سليمة، من غير المرور بـ ops عشان السرعة
import {chain} from '/tmp/app/src/chain.js';import {exportBook} from '/tmp/app/src/backup.js';import {commissionOf} from '/tmp/app/src/money.js';import {checkIntegrity} from '/tmp/app/src/rules.js';import fs from 'fs';
const N=+process.argv[2],out=process.argv[3];let z=5;const R=n=>{z=(z*1664525+1013904223)>>>0;return Math.floor(z/2**32*n)};
let k=0,L=[];const T0=Date.now()-86400e3;const day=i=>new Date(T0-(DAYS-i)*86400e3).toISOString().slice(0,10);
const perDay=22,DAYS=Math.ceil(N/perDay);
const put=(op,type,date,f)=>{const id='g'+(++k);L.push({id,opId:op,type,date,createdAt:date+'T10:00:00.000Z',...f});return id};
const d0=day(0),NF=60,NM=40;
for(let i=0;i<NF;i++){put('e'+i,'entity',d0,{entityId:'c'+i,kind:'client',name:'عميل '+i});put('e'+i,'entity',d0,{entityId:'f'+i,kind:'farm',clientId:'c'+i,name:'عميل '+i,isDefault:true})}
for(let i=0;i<NM;i++)put('em'+i,'entity',d0,{entityId:'m'+i,kind:'merchant',name:'مبيع '+i});for(let i=0;i<8;i++)put('ed'+i,'entity',d0,{entityId:'d'+i,kind:'driver',name:'سواق '+i});
put('ei','entity',d0,{entityId:'i0',kind:'factory',name:'مصنع',price:5000,farmPrice:5500});put('er','entity',d0,{entityId:'r0',kind:'route',name:'سروح',business:'fish',fare:70000,farmFare:80000,isDefault:true});
const cyc={};let n=0;
for(let d=0;d<=DAYS&&L.length<N;d++){const dt=day(d);
 for(let q=0;q<4;q++){const f=(d*3+q*7)%NF,op='o'+(++n),dr='d'+R(8);if(!cyc[f]){cyc[f]={id:put(op,'cycle_open',dt,{farmId:'f'+f}),s:[],t:0,c:[],ct:0,d}}const c=cyc[f];
  for(let j=0;j<2;j++){const a=(100+R(1500))*5000;c.s.push(put(op,'sale',dt,{farmId:'f'+f,merchantId:'m'+R(NM),driverId:dr,boxes:10+R(70),amount:a}));c.t+=a}
  const i1=put(op,'ice',dt,{factoryId:'i0',farmId:'f'+f,qty:60,supplierPrice:5000,farmPrice:5500});const i2='g'+(++k);L.push({id:i2,opId:op+'c',type:'ice',date:dt,createdAt:dt+'T10:00:00.000Z',factoryId:'i0',farmId:'f'+f,qty:60,supplierPrice:5000,farmPrice:5500,confirmed:true,replaces:i1,root:i1});c.c.push(i1);c.ct+=330000;
  c.c.push(put(op,'trip',dt,{driverId:dr,routeId:'r0',farmId:'f'+f,supplierFare:70000,farmFare:80000,suggested:true}));c.ct+=80000;
  if(d-c.d>=14){const cm=commissionOf(c.t,4,96);put(op+'s','settlement',dt,{farmId:'f'+f,cycleId:c.id,num:4,den:96,round:5000,sales:c.s,total:c.t,costs:c.c,costTotal:c.ct,autoCommission:cm,commission:cm});put(op+'p','farm_payment',dt,{farmId:'f'+f,amount:c.t-cm-c.ct});delete cyc[f]}}
 for(let q=0;q<4;q++)put('k'+(++n),'collection',dt,{merchantId:'m'+R(NM),amount:(500+R(2000))*5000});
 put('b'+(++n),'box',dt,{from:'m'+R(NM),to:'WH',intact:50,damaged:1,driverId:'d1'});put('b'+(++n),'box',dt,{from:'WH',to:'f'+R(NF),intact:60,damaged:0});}
checkIntegrity(L);const rows=await chain('',L);fs.writeFileSync(out,exportBook(rows.map((r,i)=>({...r,seq:i+1}))));console.log(out,L.length,(fs.statSync(out).size/1e6).toFixed(1)+'MB',d0);
