// تحديث فوق دفتر كبير، ونسخة بالزرار ترجع على موبايل تاني. node app-update.mjs <الريبو> <docs القديم> <docs الجديد> <book.json>
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const [repo,d1,d2,file]=process.argv.slice(2),I=p=>import(repo+'/'+p),A=await I('test/browser/app.js'),{exportBook}=await I('src/backup.js'),{derive}=await I('src/derive.js');
const L=JSON.parse(fs.readFileSync(file)),dir=fs.mkdtempSync(os.tmpdir()+'/up-');fs.cpSync(d1,dir,{recursive:true});const s=await A.serve({'/Abo-zaghlol/':dir}),b=await A.launch(),errs=[];
const last=new Date(L.map(r=>r.createdAt).sort().at(-1)),ctx=async()=>{const c=await b.newContext(A.PHONE);await c.clock.install({time:last});return c};
const set=async a=>{await a.f.locator('nav [data-v=set]').click();if(!await a.f.locator('.bkf').count())await a.act('sg','lk')};
const put=async(a,buf)=>{await set(a);const[ch]=await Promise.all([a.page.waitForEvent('filechooser'),a.f.locator('[data-a=bkin]').first().click()]);await ch.setFiles({name:'n.txt',mimeType:'text/plain',buffer:buf})};
const c=await ctx();let a=await A.app(c,s.url,{errors:errs});await a.page.waitForFunction(()=>HOST.info().offline);
await put(a,Buffer.from((await exportBook(L)).replace('"format":2','"format":1')));await a.dlg('y');await a.dlg('ok');const raw=()=>a.page.evaluate(()=>JSON.stringify(HOST.store.ledger)),r0=await raw(),v0=await a.page.evaluate(()=>HOST.version);assert.equal(JSON.parse(r0).length,L.length);
// عملية ناقصة قبل التحديث
await a.f.locator('nav [data-v=ops]').click();await a.f.locator('.og5 [data-v=cash]').click();await a.f.locator('.opc [data-v=coll]').click();await a.f.locator('[data-a=party]').first().click();await a.keys('4321');
for(const f of fs.readdirSync(dir))fs.rmSync(path.join(dir,f),{recursive:true});fs.cpSync(d2,dir,{recursive:true});
await a.page.reload();await a.up();await a.page.waitForFunction(()=>HOST.info().update,null,{timeout:20000});const mid=await a.page.evaluate(()=>HOST.version);
await a.f.locator('.t-ops .pad .kn').first().click().catch(()=>{});await set(a);await a.f.locator('[data-a=upd]').click();await a.page.waitForFunction(v=>window.HOST&&HOST.version!==v,v0,{timeout:20000});await a.up();
assert.equal(await raw(),r0,'الدفتر اتغيّر بالتحديث');await a.f.locator('nav [data-v=ops]').click();await a.f.locator('.og5 [data-v=cash]').click();await a.f.locator('.opc [data-v=coll]').click();console.log('التحديث',v0,mid,await a.page.evaluate(()=>HOST.version),'السجلات',L.length,'المسودة فضلت',/4,321/.test(await a.f.locator('main').innerText()));
// نسخة بالزرار وموبايل تاني
for(let i=0;i<4&&await a.f.locator('.t-ops .pad .kn').count();i++)await a.f.locator('.t-ops .pad .kn').first().click();await set(a);await a.f.locator('[data-a=bknow]').first().click();const[d]=await Promise.all([a.page.waitForEvent('download'),a.dlg('save')]);const buf=fs.readFileSync(await d.path());await a.dlg('y');
const z=await A.app(await ctx(),s.url,{errors:errs});
for(const[t,x]of[['نص الملف',buf.subarray(0,buf.length>>1)],['رقم متغيّر',Buffer.from(buf.toString().replace(/"amount":(\d+)/,(m,q)=>`"amount":${+q+1}`))]]){await put(z,x);await z.page.locator('#dlg h2').waitFor();const h=await z.page.locator('#dlg').innerText();const n=(await z.ledger()).length;console.log(t,'→',h.replace(/\n+/g,' | ').slice(0,160),'سجلات',n);await z.page.locator('#dlg button').last().click();await z.page.waitForTimeout(100)}
await put(z,buf);await z.dlg('y');await z.dlg('ok');const r2=await z.page.evaluate(()=>JSON.stringify(HOST.store.ledger));assert.equal(r2,r0);const S=derive(JSON.parse(r2)),S0=derive(L);assert.deepEqual([...S.cash],[...S0.cash]);assert.deepEqual([...S.feed.clients],[...S0.feed.clients]);console.log('النسخة رجعت على موبايل تاني زي ما هي',JSON.parse(r2).length,errs);await b.close();await s.close();process.exit(0);
