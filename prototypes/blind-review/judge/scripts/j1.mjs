const L=await import(process.argv[2]);const {B,P,T}=L;
// #4 negative expenses
T('4 negative expenses',()=>{const b=B();b.do('openCycle',{farmId:'f1',date:'2026-03-01'});b.do('sale',{farmId:'f1',merchantId:'m1',boxes:10,amount:P(96000),date:'2026-03-01'});
 const e=b.do('expense',{farmId:'f1',amount:P(1000),category:'x',date:'2026-03-01'});
 b.do('settle',{farmId:'f1',date:'2026-03-05',costTotal:P(400)});
 b.do('cancel',{id:e[0].id});const st=b.s.settlements[0];
 let r;try{b.do('reconfirm',{id:st.id});r='reconfirm ok'}catch(x){r='reconfirm ERR '+x.message}
 return {costsNow:st.costsNow/100,pending:!!st.pending,r}});
// #5 payment fix after closed
T('5 payment fix',()=>{const b=B();b.do('openCycle',{farmId:'f1',date:'2026-03-01'});const s=b.do('sale',{farmId:'f1',merchantId:'m1',boxes:10,amount:P(96000),date:'2026-03-01'});
 b.do('settle',{farmId:'f1',date:'2026-03-05'});const pay=b.do('payFarm',{farmId:'f1',amount:P(92000),date:'2026-03-06'});
 b.do('edit',{id:s.find(x=>x.type=='sale').id,amount:P(86400)});const st=b.s.settlements[0];b.do('reconfirm',{id:st.id});
 const a=b.cash('f1');b.do('edit',{id:pay[0].id,amount:P(50000)});return {afterConfirm:a,afterPayFix:b.cash('f1'),pendingNow:!!b.s.settlements[0].pending}});
// #10 ratio
T('10 ratio',()=>{const b=B();b.do('openCycle',{farmId:'f1',date:'2026-03-01'});b.do('sale',{farmId:'f1',merchantId:'m1',boxes:10,amount:P(96000),date:'2026-03-01'});b.do('settle',{farmId:'f1',date:'2026-03-05'});
 b.do('setSettings',{num:5,den:95});b.do('sale',{farmId:'f1',merchantId:'m1',boxes:10,amount:P(95000),date:'2026-03-10'});
 const m=L; return 'see next'});
// #13 before opening
T('13 opening',()=>{const b=B();b.do('setEntity',{entityId:'m3',kind:'merchant',name:'m3',openingCash:P(1000),date:'2026-03-01'});b.do('collect',{merchantId:'m3',amount:P(100),date:'2026-02-01'});return b.cash('m3')});
