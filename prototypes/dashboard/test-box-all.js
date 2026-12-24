// بكش: كل عمليات القديم موجودة، النادر ورا زرار واحد
const vm=require('vm'),fs=require('fs');const calcS=d=>{const c=vm.createContext({JSON,Intl,Date,Math,Map,Set,Object,document:{},localStorage:{},clearTimeout,setTimeout});vm.runInContext(fs.readFileSync('/tmp/dash/core.js','utf8')+fs.readFileSync('/tmp/dash/flow.js','utf8')+';db='+JSON.stringify(d)+';calc();globalThis.R={w:bx("WH"),b:X.bad.WH,m1:bx("m1"),f1:bx("f1"),d:{...X.neg},oth:X.live.filter(r=>opOf(r)=="oth"&&!["open","no","dayok"].includes(r.type)).length}',c);return c.R};
require('./lib2').run('ED',async({p,shot,L,C,K,op,save,ok,last,T,nav,DB})=>{let r;
const S=async()=>calcS(await DB());
const rare=async o=>{await p.waitForTimeout(460);while(await p.locator('.t-ops .pad .kn').count())await L('.kn');await C('العمليات','nav');await L('.og5 [data-v=bk]');await L('.opc [data-a=rr]');await L(`.rrl [data-v=${o}]`)};
await op('out');await L('.opc [data-a=rr]');await shot('rare');ok(await p.locator('.rrl .rw').count()==6,'six rare');ok(await p.locator('#app [data-a=save]').count()==0,'no save on list');
let a=await S();await rare('swap');await shot('swap0');await K(['5']);await L('.kn');await L('.qk .alb');await K(['3','0','0']);await shot('swap');await save();r=(await last(1))[0];let b=await S();ok(r.to=='#REP'&&r.bad==5&&r.ok==5&&r.cost==300,'swap '+JSON.stringify(r));ok(b.w==a.w+5&&b.b==a.b-5,'swap totals');
a=b;await rare('lost');await shot('lostwho');await C(/النورس/,'#ppl');await K(['4']);await shot('lost');await save();b=await S();ok(b.m1==a.m1-4&&b.w==a.w,'lost from buyer');
await rare('lost');await C('المخزن','.whp');await L('.fd[data-v=bad]');await K(['2']);await save();a=b;b=await S();ok(b.w==a.w&&b.b==a.b-2,'lost damaged from store '+JSON.stringify([a,b]));
a=b;await rare('found');await C('المخزن','.whp');await K(['7']);await shot('found');await save();b=await S();ok(b.w==a.w+7,'found in store');
a=b;await rare('fix');await shot('fix0');await C('تالف طلع سليم');await K(['1']);await shot('fix');await save();r=(await last(1))[0];b=await S();ok(r.type=='bfix'&&b.w==a.w+1&&b.b==a.b-1,'fix');
// تعديل من السجل
await nav('الحركة');await p.fill('#fq','تصحيح');await L('#flr .mv');await C('سليم طلع تالف');await save();a=b;b=await S();ok(b.w==a.w-2&&b.b==a.b+2,'fix edited '+JSON.stringify([a,b]));
await nav('الحركة');await p.fill('#fq','استبدال');await shot('log');await L('#flr .mv');await L('.fd[data-v=n]');await K(['6']);await save();a=b;b=await S();ok(b.w==a.w+1&&b.b==a.b,'swap edited');
await rare('buy');await K(['1','0','0']);await L('.kn');await K(['9','0','0','0']);await shot('buy');await save();r=(await last(1))[0];ok(r.from=='#BUY'&&r.ok==100&&r.cost==9000,'buy cost');
// جرد: المخزن جاهز، وأي جهة بالتغيير
await op('audit');await shot('audit');ok((await T('.cho')).includes('المخزن'),'audit store ready');await L('.cho .pl2');await C(/النورس/,'#ppl');await K(['1','0','0']);await shot('auditm');await save();b=await S();ok(b.m1==100,'audit buyer '+b.m1);
await op('out');await nav('الرئيسية');ok(!(await T('#app')).includes('جرد ماخلص'),'x');
// إهمال السواق
await op('in');await C(/النورس/,'#ppl');await K(['2','0']);await L('.kn');await K(['3']);await C('رجب','[data-p=drv]');await C('إهمال السواق');await shot('neg');a=await S();await save();b=await S();ok((b.d.d2||0)==(a.d.d2||0)+3,'negligence on driver '+JSON.stringify(b.d));
await op('dclr');await shot('dclr0');await C(/رجب/,'#ppl');await L('.qk .alb');await shot('dclr');await save();b=await S();ok(!b.d.d2,'cleared');
await nav('الرئيسية');await L('.rwb[data-v=al]');ok((await T('.r-al')).includes('تالف سواق'),'alert');await L('[data-g=dneg] [data-a=go]');await shot('dgo');await save();ok(!(await S()).d.d3,'cleared from alert');
ok(!(await S()).oth,'every row has an op')});
