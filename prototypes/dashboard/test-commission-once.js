// العمولة مرة واحدة: مافيش عمولة قبل التصفية، والتأكيد مرتين أو التعديل بعدها مايزودش عمولة تانية
require('./lib2').run('EJ',async({p,shot,L,C,K,op,save,ok,DB,T,nav})=>{
const st=async()=>{const D=(await DB()).L,v=new Set(D.filter(r=>r.void).map(r=>r.void)),rp=new Set(D.filter(r=>r.rep).map(r=>r.rep));return D.filter(r=>r.type=='settle'&&r.f=='f3'&&!v.has(r.id)&&!rp.has(r.id))};
const n0=(await st()).length;await op('settle');await C(/الدهشان/,'#ppl');await p.waitForTimeout(460);
await p.locator('#app [data-a=save]').first().dblclick();await p.waitForTimeout(400);const a=await st();ok(a.length==n0+1,'one settlement after double tap '+a.length+'/'+n0);ok(a.at(-1)?.comm>0,'commission');
ok(!(await T('#ppl')).includes('الدهشان'),'cannot settle again');ok(!(await DB()).L.some(r=>r.type=='comm'),'no separate commission');
await nav('الحركة');await C(/تصفية مزرعة/);await C('تفاصيل الدورة','.bd');await C(/بكش/,'.bd');await L('[data-v=pr]');await K(['1','2','0','000']);await save();await p.waitForTimeout(300);await p.locator('#app [data-a=save]:not([disabled])').first().dblclick();await p.waitForTimeout(500);await shot('again');const b=await st();ok(b.length==n0+1,'still one after edit '+b.length);ok(b.at(-1).comm!=a.at(-1).comm,'commission recomputed '+a.at(-1).comm+' '+b.at(-1).comm);
},[['light',390,780]]);
