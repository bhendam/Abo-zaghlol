// ورقة التصفية: من قبل الدورة + الصافي - المدفوع = الباقي، قبل الدفع وبعده، والورقة القديمة بتقفل على صفر
require('./lib2').run('EN',async({p,shot,L,C,K,op,save,ok,DB})=>{
const sheet=async i=>{await op('settle');await L('.op3 [data-v=arc]');await p.locator('[data-a=arcv]',{hasText:'زهران'}).nth(i).click();await p.waitForTimeout(300);const R=await p.locator('.stt').last().locator('tr').evaluateAll(a=>a.map(r=>[r.cells[0].innerText,+r.cells[1].innerText.replace(/[,\s]/g,'').replace('−','-')]));const k=R.findIndex(r=>r[0]=='صافي التصفية'),l=R.at(-1),s=R.slice(k,-1).reduce((a,r)=>a+r[1],0);ok(s==(l[0]=='باقي عليه'?-l[1]:l[1]),'adds up '+JSON.stringify(R));return R};
await op('settle');await C(/زهران/,'#ppl');await save();let R=await sheet(0);const l0=R.at(-1)[1];await shot('before');
await op('pay:farm');await C(/زهران/,'#ppl');await K(['5','000']);await save();R=await sheet(0);await shot('after');ok(R.some(r=>r[0]=='مدفوع بعد التصفية'&&r[1]==-5000)&&R.at(-1)[1]==l0-5000,'paid after '+JSON.stringify(R));
R=await sheet(1);await shot('older');ok(R.at(-1)[1]==0&&R.some(r=>r[0].startsWith('انتقل')),'older closed '+JSON.stringify(R));
const n=await p.evaluate(()=>1);});
