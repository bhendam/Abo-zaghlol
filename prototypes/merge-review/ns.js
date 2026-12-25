const {chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:360,height:740}});await p.goto('file:///tmp/dash/index.html');await p.waitForTimeout(600);
const L=async s=>{const l=p.locator(s).first();await l.click();await p.waitForTimeout(500)};
await p.locator('nav').getByRole('button',{name:'العمليات'}).click();await p.waitForTimeout(500);let n=0;
await p.locator('nav').getByRole('button',{name:'الرئيسية'}).click();n++;await p.waitForTimeout(500);await L('[data-a=sec][data-v=merch]');n++;const q=await p.locator('#q').count();if(q){await L('#q');n++;await p.fill('#q','النورس')}console.log('NEW from ops taps',n,'has search',q);console.log((await p.locator('#rows').innerText().catch(()=>'-')).replace(/\n+/g,' | ').slice(0,150));
await p.locator('nav').getByRole('button',{name:'العمليات'}).click();await p.waitForTimeout(400);
// settlement
await L('.og5 [data-v=fish]');await L('.opc [data-v=settle]');await p.locator('#app').getByRole('button',{name:/نعمان الدهشان/}).first().click();await p.waitForTimeout(400);console.log((await p.locator('main').innerText()).replace(/\n+/g,' | ').slice(0,600));console.log((await p.locator('.ft').innerText()).replace(/\n+/g,' | '));
// price
await L('.opc [data-v=sale]');console.log((await p.locator('main').innerText()).replace(/\n+/g,' | ').slice(0,300));await b.close()})()
