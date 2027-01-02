// «تأكيد الكل» في «محتاج تأكيد»: قايمة بالمبالغ، واللي يتشال يفضل، واللي محتاج اختيار مابيدخلش، وتراجع واحد للكل
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const X = '.ovw .ca';
async function start() {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); await c.clock.install({ time: new Date('2027-01-05T12:00:00') });
  const a = await app(c, s.url); a.c = c; a.day = '2027-01-05';
  for (const [i, n] of [[1, 'بحري'], [2, 'قبلي'], [3, 'شرقي']]) await a.run('setEntity', { entityId: 'c' + i, kind: 'client', name: n, farmId: 'f' + i, farmName: n });
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
  await a.run('setEntity', { entityId: 'i1', kind: 'factory', name: 'مصنع', price: 5000, farmPrice: 6000 });
  for (const i of [1, 2]) await a.run('setEntity', { entityId: 'd' + i, kind: 'driver', name: 'سائق ' + i });
  a.load = (f, d, date = a.day) => a.run('sale', { farmId: f, merchantId: 'm1', driverId: d, boxes: 50, amount: 5000000, date }, { openCycle: true });
  a.ice = (f, qty, date = a.day) => a.run('ice', { factoryId: 'i1', farmId: f, qty, date });
  a.route = () => a.run('setEntity', { entityId: 'r1', kind: 'route', business: 'fish', name: 'سروح', fare: 40000, farmFare: 50000, isDefault: true });
  a.all = async () => { await a.f.locator('nav [data-v=home]').click(); if (!await a.f.locator('.r-cf .drop').count()) await a.tap('.r-cf .rwb'); };
  a.sheet = async () => (await a.f.locator(X).innerText()).replace(/\s+/g, ' ');
  a.bal = async () => Object.fromEntries(await Promise.all(['f1', 'f2', 'f3', 'd1', 'd2', 'i1'].map(async k => [k, await a.cash(k)])));
  a.end = async () => { assert.deepEqual(a.errors, []); await c.close(); };
  return a;
}
test('ثلج ورحلات سمك وعلف بحفظة واحدة: المتشال يفضل، والناقص بره بسببه، والتراجع بيرجّع الكل', { timeout: 60000 }, async () => {
  const a = await start(); await a.route();
  await a.load('f1', 'd1'); await a.load('f2', 'd2'); await a.load('f3', 'd1'); await a.ice('f1', 20); await a.ice('f2', 10);
  await a.run('setEntity', { entityId: 's1', kind: 'feed_supplier', name: 'مورد' }); await a.run('setEntity', { entityId: 't1', kind: 'feed_type', name: 'نوع' });
  await a.run('feedLine', { id: 'l1', supplierId: 's1', name: 'علف', kg: 9000, price: 1000000, feedTypeId: 't1', salePrice: 1200000, date: a.day });
  const fd = fr => a.run('feedSale', { clientId: 'c1', source: 'l1', kg: 1000, price: 1200000, date: a.day, trips: fr.map(freight => ({ driverId: 'd2', freight })) });
  await fd([30000, 30000]); const [old] = await fd([20000]);
  await a.run('confirmFeedTrip', { saleId: old.id, driverId: 'd2', freight: 20000 }); await a.run('edit', { id: old.id, trips: [{ driverId: 'd2', freight: 25000 }] }); // اتغيّرت بعد التأكيد: بره
  const before = await a.bal(), n = (await a.ledger()).length;
  await a.all(); await a.tap('.caq [data-a=ca]');
  const t = await a.sheet(); assert.match(t, /ثلج بدون عدد/); assert.match(t, /على المزارع 3,300/); assert.match(t, /للسائقين 1,800/); assert.match(t, /رحلة علف تغيّرت بعد تأكيدها/); if (process.env.SHOT) await a.page.screenshot({ path: process.env.SHOT }); assert.equal(await a.f.locator(`${X} .car[aria-checked=true]`).count(), 7);
  await a.tap(`${X} .car[data-v^="trip"]:has-text("سائق 2")`); assert.match(await a.sheet(), /على المزارع 2,800.*للسائقين 1,400.*تأكيد 6/); assert.equal((await a.ledger()).length, n, 'مافيش حاجة اتحفظت قبل الزرار');
  await a.tap(`${X} [data-a=cago]`);
  const L = (await a.ledger()).slice(n), now = await a.bal(); assert.equal(new Set(L.map(r => r.opId)).size, 1); assert.deepEqual(L.map(r => r.type).sort(), ['feed_sale_trip', 'feed_sale_trip', 'ice', 'ice', 'trip', 'trip']);
  assert.deepEqual(['f1', 'f2', 'f3', 'd1', 'd2', 'i1'].map(k => Math.abs(now[k] - before[k])), [1700, 600, 500, 800, 600, 0]);
  assert.equal(await a.f.locator('.r-cf .cn0').innerText(), '3', 'رحلة السائق 2 وثلج شرقي ورحلة العلف المتغيّرة');
  await a.tap('.tin [data-a=undo]'); assert.deepEqual(await a.bal(), before); assert.equal(await a.f.locator('.r-cf .cn0').innerText(), '9');
  await a.end();
});
test('يوم متأكد دخله ثلج مابيرجعش بعد «تأكيد الكل»، ويوم معدّل مابيتأكدش وثلجه متشال', { timeout: 60000 }, async () => {
  const a = await start(); await a.route();
  await a.run('setEntity', { entityId: 'm2', kind: 'merchant', name: 'تاني' });
  for (const f of ['f1', 'f2']) { await a.load(f, undefined); await a.run('noIce', { farmId: f, date: a.day }); await a.run('expense', { farmId: f, category: 'عمال', amount: 10000, date: a.day }); await a.run('confirmDay', { farmId: f, date: a.day }); await a.load(f, 'd1'); }
  await a.run('expense', { farmId: 'f2', category: 'نقل', amount: 5000, date: a.day });
  await a.all(); await a.tap('.caq [data-a=ca]'); const day = a.f.locator(`${X} .car[data-v^="day|"]`);
  assert.equal(await day.count(), 1); await a.tap(`${X} .car[data-v*="f2"][data-v^="trip"]`); assert.equal(await day.isDisabled(), true); assert.match(await a.sheet(), /تأكيد 1 /);
  await a.tap(`${X} .car[data-v*="f2"][data-v^="trip"]`); assert.match(await a.sheet(), /تأكيد 3/); await a.tap(`${X} [data-a=cago]`);
  assert.equal(await a.f.locator('.r-cf').count(), 0, await a.f.locator('#app').innerText()); await a.tap('.tin [data-a=undo]'); assert.equal(await a.f.locator('.r-cf .cn0').innerText(), '3');
  await a.end();
});
test('من غير أجرة رحلة: الرحلات بره والزرار مابيظهرش لحاجة واحدة', { timeout: 60000 }, async () => {
  const a = await start(); await a.load('f1', 'd1'); await a.ice('f1', 20); await a.all(); assert.equal(await a.f.locator('.caq').count(), 0);
  await a.load('f2', 'd2'); await a.ice('f2', 10); await a.all(); await a.tap('.caq [data-a=ca]'); assert.match(await a.sheet(), /رحلة بدون أجرة في الإعدادات \(2\)/); assert.match(await a.sheet(), /للسائقين 0 تأكيد 2/);
  await a.tap(`${X} [data-a=vwx]`); assert.equal(await a.f.locator(X).count(), 0); await a.end();
});
