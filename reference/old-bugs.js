// بيعيد إنتاج مشكلات البرنامج القديم في متصفح. التشغيل: node reference/old-bugs.js (محتاج playwright)
// الناتج أرقام للمقارنة، مش pass/fail. كل حالة هنا لازم يبقى لها اختبار في البرنامج الجديد.
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path');
const R=path.join(__dirname,'old-5.0.2');
http.createServer((q,r)=>{const f=path.join(R,q.url.split('?')[0].replace(/\/$/,'/index.html'));
 if(!fs.existsSync(f)){r.writeHead(404);return r.end()}
 r.writeHead(200,{'content-type':f.endsWith('.html')?'text/html':f.endsWith('.js')?'text/javascript':'application/json'});r.end(fs.readFileSync(f))}).listen(8791);
(async()=>{const b=await chromium.launch();
const open=async(ctx)=>{const p=await ctx.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message));
 await p.goto('http://localhost:8791/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>{try{return !!S.D}catch(e){return false}});
 await p.evaluate(()=>{window.__a=setInterval(()=>{const x=document.querySelector('#dlg.on [data-r="1"]');if(x)x.click()},30);
  window.E=(t,id,name,o={})=>putEntity({id,type:t,name,createdAt:'x',...o})});return p};
const fresh=async()=>{const c=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block',acceptDownloads:true});return[c,await open(c)]};
const T=async(n,f)=>{const[c,p]=await fresh();try{console.log('\n## '+n+'\n',JSON.stringify(await f(p,c),null,1))}catch(e){console.log('\n## '+n+' ERR',e.message.slice(0,300))}await c.close()};
const base=`await E('farm','f1','مزرعة');await E('merchant','m1','صالة');await E('driver','d1','سائق');await E('ice','i1','مصنع',{price:50});`;
const ev=(p,s)=>p.evaluate(new Function('return (async()=>{'+s+'})()'));
await T('runTests',p=>ev(p,`const r=runTests();const l=Array.isArray(r)?r:(S.diag&&(S.diag.rows||S.diag.res||S.diag.list))||[];return {n:l.length,fail:l.filter(x=>!(x.ok??x.pass??x[1])).length,diag:S.diag?Object.keys(S.diag):0}`));
await T('1 ice+trip double entry',p=>ev(p,base+`
 await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:0,amount:100000});
 await append({type:'ice_op',date:'2026-12-20',factoryId:'i1',farmId:'f1',qty:100,unitPrice:50});
 const a={factoryOwed:S.D.factories[0].balance,farmExpenses:S.D.farms[0].cycleExpenseTotal};
 await append({type:'farm_cost',date:'2026-12-20',farmId:'f1',cat:'trip',driverId:'d1',amount:700});
 return {...a,driverOwedAfterFarmCharged700:S.D.drivers[0].balance,att:attention().map(x=>x.t)}`));
await T('2 settlement payable not tracked / negative',p=>ev(p,base+`
 await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:0,amount:10000});
 await append({type:'farm_cost',date:'2026-12-20',farmId:'f1',cat:'cash',amount:15000,note:'سحب'});
 S.tab='ops';S.sub.ops='acct';S.sub.fin='settle';render();const f=document.querySelector('form[data-form=settle]');syncSettle();await doSettle(f);
 const s=S.D.settlements[0];return {payable:s&&s.payable,farmBalanceAfter:S.D.farms[0].balance,kpiFarmDue:S.D.kpi.farmDue,types:Object.keys(SCHEMA).filter(t=>/farm/.test(t))}`));
await T('3 delete entity with debt',p=>ev(p,base+`
 await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:10,amount:50000});
 const b4=S.D.kpi.merchantDebt,c4=S.D.custody.all;await delEnt('m1');return {before:b4,after:S.D.kpi.merchantDebt,custodyBefore:c4,custodyAfter:S.D.custody.all}`));
await T('4 edit auto box move then edit invoice',p=>ev(p,base+`
 const inv=await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:10,amount:5000});await syncInvoiceBox(inv,null);
 const sub=async(set)=>{const f=document.querySelector('form[data-sheet]');for(const k in set)f.elements[k].value=set[k];await onSheet({preventDefault(){},currentTarget:f})};
 const o={start:S.D.boxOf('m1').intact};const bx=S.D.boxE[0];await editOp(bx.id);await sub({count:12});
 o.afterBoxEdit=S.D.boxOf('m1').intact;o.invoiceBoxes=S.D.invoices[0].boxes;o.unlinked=S.D.unlinked.length;
 await editOp(S.D.invoices[0].id);await sub({amount:6000});o.afterInvoiceAmountEdit=S.D.boxOf('m1').intact;return o`));
await T('5 edit negative opening box',p=>ev(p,base+`
 await postOpening({id:'m1',type:'merchant'},{openDate:'2026-12-01',openIntact:20,openBoxSign:-1});const a=S.D.boxOf('m1').intact;
 const x=S.D.boxE[0];await editOp(x.id);const f=document.querySelector('form[data-sheet]');f.elements.note.value='تعديل بيان بس';await onSheet({preventDefault(){},currentTarget:f});return {before:a,after:S.D.boxOf('m1').intact}`));
await T('6 lock bypass',p=>ev(p,base+`
 const inv=await append({type:'collection',date:'2026-11-10',merchantId:'m1',amount:9000});
 S.sec={...S.sec,lockedUntil:'2026-11-30'};const o={pin:!!S.sec.pin,before:S.D.merchants[0].balance};
 try{await append({type:'collection',date:'2026-11-11',merchantId:'m1',amount:1});o.add='ACCEPTED'}catch(e){o.add='refused'}
 await delOp(inv.id);o.after=S.D.merchants[0].balance;return o`));
await T('7 wipe then backup counter + debts',p=>ev(p,base+`
 for(let i=0;i<60;i++)await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:0,amount:1000});
 const o={debtBefore:S.D.kpi.merchantDebt};S.bk={...S.bk,last:new Date().toISOString(),count:S.ledger.length};await setMeta('backup',S.bk);
 S.wipe={kind:'ledger',backedUp:true};drawWipe();document.querySelector('#wipeWord').value='امسح';await doWipe();
 o.debtAfter=S.D.kpi.merchantDebt;for(let i=0;i<55;i++)await append({type:'invoice',date:'2026-12-21',farmId:'f1',merchantId:'m1',boxes:0,amount:1000});
 o.opsSinceWipe=S.ledger.length;o.appThinksSince=bkAge().since;o.att=attention().map(x=>x.t);return o`));
await T('8 two tabs',async(p,c)=>{await ev(p,base+`await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:0,amount:1000})`);
 const q=await open(c);await ev(p,`await append({type:'collection',date:'2026-12-20',merchantId:'m1',amount:400})`);
 const stale=await ev(q,`return S.D.merchants[0].balance`);await ev(q,`await append({type:'collection',date:'2026-12-20',merchantId:'m1',amount:100})`);
 return {otherTabSees:stale,real:600,chain:await ev(q,`await refresh();await verifyChain();return {ok:S.diag.ok,bal:S.D.merchants[0].balance}`)}});
await T('9 merge import breaks chain + no validation + overwrites newer name',async p=>{await ev(p,base+`await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:0,amount:1000});
  window.__f=JSON.stringify({ledger:[{seq:1,id:'zz',type:'invoice',date:'bad',farmId:'f1',merchantId:'m1',amount:777,prevHash:'',hash:'q'}],entities:[{id:'m1',type:'merchant',name:'اسم قديم'}]});`);
 const s=await ev(p,'return window.__f');const [fc]=await Promise.all([p.waitForEvent('filechooser'),ev(p,'importJSON()')]);
 await fc.setFiles({name:'b.json',mimeType:'application/json',buffer:Buffer.from(s)});await p.waitForTimeout(800);
 return ev(p,`await verifyChain();return {chainOk:S.diag.ok,balance:S.D.merchants[0].balance,name:S.D.merchants[0].name}`)});
await T('10 backdated audit',p=>ev(p,base+`
 await append({type:'box',op:'issue_merchant',date:'2026-12-01',legs:buildLegs('issue_merchant',{toId:'m1',count:100}),params:{}});
 await append({type:'box',op:'issue_merchant',date:'2026-12-20',legs:buildLegs('issue_merchant',{toId:'m1',count:50}),params:{}});
 await doAudit({locId:'m1',cIntact:100,date:'2026-12-10'},{reset(){}});
 return {countedOn10th:100,bookOn10th:100,auditWroteLoss:S.D.boxOf('m1').loss,balanceNow:S.D.boxOf('m1').intact}`));
await T('11 settlement expense override',p=>ev(p,base+`
 await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:0,amount:100000});
 await append({type:'farm_cost',date:'2026-12-20',farmId:'f1',cat:'labor',amount:5000,note:'عمال'});
 S.tab='ops';S.sub.ops='acct';S.sub.fin='settle';render();const f=document.querySelector('form[data-form=settle]');syncSettle();
 f.querySelector('[data-role=expenses]').value=0;syncSettle();await doSettle(f);const s=S.D.settlements[0];return {itemised:5000,charged:s.expenses,openCostsLeft:S.D.farms[0].openCosts.length}`));
// ---- فاتورة البيع والمسودة: الفاتورة حركة، وبكشها حركة تانية ----
const inv0=base+`await E('merchant','m2','صالة٢');const box=id=>S.D.boxOf(id).intact,due=id=>S.D.merchants.find(m=>m.id===id).balance;
 const sub=async(id,set)=>{await editOp(id);const f=document.querySelector('form[data-sheet]');for(const k in set)f.elements[k].value=set[k];await onSheet({preventDefault(){},currentTarget:f})};
 const price=async(id,v)=>{await amountOnly(id);const f=document.querySelector('form[data-sheet]');f.elements.amount.value=v;await onSheet({preventDefault(){},currentTarget:f})};
 const draft=await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m1',boxes:10,amount:0});await syncInvoiceBox(draft,null);
 const now=()=>({liveInvoice:S.D.allInv[0]&&S.D.allInv[0].boxes,liveMoves:S.D.boxE.length,m1:box('m1'),m2:box('m2'),debt1:due('m1'),noMoveWarning:S.D.unlinked.length});`;
await T('12 one draft = two live records',p=>ev(p,inv0+`return {live:S.D.live.map(e=>e.op||e.type),...now()}`));
await T('13 draft: edit the move, then add the price',p=>ev(p,inv0+`await sub(S.D.boxE[0].id,{count:12});const a=now();await price(draft.id,5000);return {a,afterPrice:now()}`));
await T('14 draft: change the buyer on the move only',p=>ev(p,inv0+`const bx=S.D.boxE[0];await doBox('sale_move',{...bx.params,merchantId:'m2'},null,bx.id);await price(draft.id,5000);return now()`));
await T('15 draft: edit the move, then delete the invoice',p=>ev(p,inv0+`await sub(S.D.boxE[0].id,{count:12});await delOp(draft.id);return now()`));
await T('16 draft: delete the move only',p=>ev(p,inv0+`await delOp(S.D.boxE[0].id);return now()`));
await T('17 draft: auto move switched off, then add the price',p=>ev(p,inv0+`S.autoBox=false;await price(draft.id,5000);return now()`));
await T('18 save cut between the invoice and its move',p=>ev(p,inv0+`await append({type:'invoice',date:'2026-12-20',farmId:'f1',merchantId:'m2',boxes:7,amount:3000});return now()`));
await T('19 settled invoice: its move is still editable',p=>ev(p,inv0+`await price(draft.id,5000);
 await append({type:'settlement',date:'2026-12-20',farmId:'f1',total:5000,coveredIds:[S.D.allInv[0].id],costIds:[],commission:0,expenses:0,payable:5000});
 const o={invoiceGuard:!!guardEdit(S.D.allInv[0]),moveGuard:!!guardEdit(S.D.boxE[0])};await sub(S.D.boxE[0].id,{count:3});return {...o,...now()}`));
await T('20 collection before the price',p=>ev(p,inv0+`await append({type:'collection',date:'2026-12-20',merchantId:'m1',amount:2000});const a=due('m1');await price(draft.id,5000);return {before:a,after:due('m1')}`));
await T('21 delete a buyer who still has a draft',p=>ev(p,inv0+`await append({type:'box',op:'return_in',date:'2026-12-20',legs:buildLegs('return_in',{fromId:'m1',okCount:10}),params:{}});
 await delEnt('m1');await price(draft.id,5000);return {listed:S.D.merchants.map(m=>m.id),totalDebt:S.D.kpi.merchantDebt}`));
for(const n of [5000,20000,50000])await T('perf '+n,p=>ev(p,`
 const E=[],L=[];for(let i=0;i<40;i++)E.push({id:'f'+i,type:'farm',name:'م'+i});for(let i=0;i<60;i++)E.push({id:'m'+i,type:'merchant',name:'ص'+i});for(let i=0;i<10;i++)E.push({id:'d'+i,type:'driver',name:'س'+i});
 for(let i=0;i<${n};i++){const d='2026-'+String(1+i%12).padStart(2,'0')+'-'+String(1+i%28).padStart(2,'0');const k=i%3;
 L.push(k==0?{seq:i,id:'x'+i,type:'invoice',date:d,farmId:'f'+i%40,merchantId:'m'+i%60,amount:1000,boxes:10}:k==1?{seq:i,id:'x'+i,type:'box',op:'sale_move',date:d,invoiceId:'x'+(i-1),legs:[{from:'f'+i%40,to:'m'+i%60,cond:'intact',count:10}]}:{seq:i,id:'x'+i,type:'collection',date:d,merchantId:'m'+i%60,amount:900})}
 const t=performance.now();for(let i=0;i<3;i++)derive(E,L);return Math.round((performance.now()-t)/3)+' ms per save (desktop)'`));
await b.close();process.exit()})();
