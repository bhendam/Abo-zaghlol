// دفتر من غير أي نوع رحلة، ودفتر أنواعه من غير افتراضي: كل الشاشات تفتح، والرحلة ماتتحفظش ناقصة
const {run}=require('./lib2.js');
run('EQ',async({p,L,C,K,op,save,ok,DB,T,nav,shot})=>{
 // التعديل قبل ما البرنامج يفتح، عشان مايكتبش فوقه
 await p.addInitScript(()=>{const m=sessionStorage.m,k='samak2-dash';if(!m||!localStorage[k])return;const o=JSON.parse(localStorage[k]),D=o.db;if(m=='none')D.E=D.E.filter(e=>e.kind!='route');else D.E.forEach(e=>{if(e.kind=='route')e.def=0});D.L=D.L.filter(r=>r.type!='trip');localStorage[k]=JSON.stringify(o);localStorage.removeItem('samak2-form');sessionStorage.m=''});
 const set=async m=>{let R;for(let i=0;i<4;i++){await p.waitForTimeout(300);await p.evaluate(m=>{sessionStorage.m=m},m);await p.reload();await p.waitForTimeout(600);R=(await DB()).E.filter(e=>e.kind=='route');if(m=='none'?!R.length:!R.some(e=>e.def))break}ok(m=='none'?!R.length:R.length&&!R.some(e=>e.def),m+' set')};
 for(const m of['nodef','none']){await set(m);
  await nav('الحسابات');await C(/^المزارع/);await shot(m+'_kk');ok((await T('main')).length>80,m+' farms page');
  await nav('الرئيسية');for(const w of await p.locator('.rwb').all())await w.click();await shot(m+'_home');
  await op('trip');await C(/رجب/,'#ppl');await shot(m+'_trip');
  if(m=='none')ok((await T('#app')).includes('نوع رحلة'),'add type in trip form');
  await op('exp');if(await p.locator('#ppl').count())await C(/شاكر · البحرية/,'#ppl');await shot(m+'_exp')}
 // تأكيد رحلة من غير نوع: يفتح إضافة النوع، ومافيش سجل ناقص
 const n=(await DB()).L.length;await C(/تأكيد الكل/);await p.waitForTimeout(300);
 ok(await p.locator('#app [data-a=save]:not([disabled])').count()==0,'cannot save a trip without a type');
 ok((await DB()).L.length==n,'nothing written');
 await C(/نوع رحلة/);await shot('ed');const F=p.locator('.ed input');await F.nth(0).fill('سروح');const c=await F.count();for(let i=1;i<c;i++)if(await F.nth(i).getAttribute('type')!='checkbox')await F.nth(i).fill(i==1?'500':'600');
 await L('[data-a=saveEd],[data-a=sed],.ed .go').catch(()=>{});await p.waitForTimeout(400);await shot('after');
 await save();const t=(await DB()).L.filter(r=>r.type=='trip');ok(t.length>0&&t.every(r=>r.r&&r.sf>0&&r.ff>0),'trip has its type '+JSON.stringify(t[0]))});
