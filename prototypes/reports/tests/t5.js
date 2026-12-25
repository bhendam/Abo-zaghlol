const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:360,height:740},acceptDownloads:true});p.setDefaultTimeout(3000);let bad=0;const ok=(c,m)=>{console.log(c?'ok ':'BAD',m);if(!c)bad++};p.on('pageerror',e=>ok(0,'ERR '+e.message));await p.route(/googleapis|gstatic/,r=>r.abort());await p.goto('file:///tmp/w/rep/index.html');await p.waitForTimeout(400);
const tap=async(a,v,s='')=>{await p.waitForTimeout(470);await p.evaluate(()=>document.querySelector('.hft.off')?.classList.remove('off'));await p.locator(`${s} [data-a="${a}"]${v!=null?`[data-v="${v}"]`:''}`).first().click()},T=s=>p.locator(s).first().innerText(),num=s=>+s.replace(/[^\d−-]/g,'').replace('−','-');
const full=async n=>{const h=await p.evaluate(()=>{const m=document.querySelector('main');return m.scrollHeight+innerHeight-m.clientHeight});await p.setViewportSize({width:360,height:Math.min(5000,h)});await p.waitForTimeout(150);await p.screenshot({path:`/tmp/w/r_${n}.png`});await p.setViewportSize({width:360,height:740})};
const dl=async n=>{await p.waitForFunction(()=>document.querySelectorAll('.pv canvas').length);const[d]=await Promise.all([p.waitForEvent('download'),tap('psv')]);await d.saveAs('/tmp/w/'+n);await tap('hx')};
await tap('tab','rp');for(const k of['late','comm','exp','vol','drv','ice','bx','bal']){await tap('rk',k);await full(k);await tap('rpf');await dl('r_'+k+'.pdf')}
await tap('rk','late');const s=(await p.locator('.hsm b').allInnerTexts()).map(num);ok(s[1]+s[2]==s[0],'late sum '+s);
await tap('rk','drv');const due=num(await T('.hf b.n'));await tap('sx','d1|');ok(await p.locator('.hsm').count()==1,'row opens account');await tap('back');ok(await p.locator('.rpg').count()==1,'back to report');
await tap('rk','comm');await tap('rp','l');await tap('rp','c');await p.fill('#rfr','2026-12-10');await p.waitForTimeout(100);ok((await T('.spn')).includes('10/12/2026'),'custom');
// مراجعة المبيع
await tap('tab','kk');await tap('kk','merch');await tap('st','m2');await tap('rw');const n=await p.locator('.rwc').count();await tap('rwk');ok((await T('.hst2')).includes('تمت مراجعة 1 من '+n),'tick '+n);await full('rw');
const st=p.locator('.rwr .rwm').first();await st.click();await p.waitForTimeout(300);ok(await p.locator('.ov').count()==1,'line opens edit');await p.screenshot({path:'/tmp/w/r_ed.png'});await tap('close');
await tap('spf');await dl('mrev.pdf');await tap('rwg');await tap('rwg');await p.waitForTimeout(100);ok(await p.locator('[data-a=sp][data-v=r].on').count()==1,'next starts from review');
// تعديل حركة قبل المراجعة
console.log('bad',bad);await b.close()})().catch(e=>{console.log('FAIL',e.message.slice(0,300));process.exit(1)})
