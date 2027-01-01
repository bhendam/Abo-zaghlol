// الرئيسية: المزارع اللي دورتها مفتوحة بس، ورقم البكش يفتح كشف البكش، والمصاريف في مجموعة الحسابات
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });

test('المزارع المفتوحة بس، والباقي بضغطة وبالبحث، ورقم البكش على كشف البكش', { timeout: 60000 }, async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url), day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  for (const [i, n] of [[1, 'بحري'], [2, 'قبلي'], [3, 'شرقي']]) await a.run('setEntity', { entityId: 'c' + i, kind: 'client', name: n, farmId: 'f' + i, farmName: n });
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
  await a.run('sale', { farmId: 'f1', merchantId: 'm1', boxes: 70, amount: 9600000, date: day }, { openCycle: true });
  await a.run('sale', { farmId: 'f2', merchantId: 'm1', boxes: 30, amount: 4800000, date: day }, { openCycle: true }); await a.run('settle', { farmId: 'f2', num: 4, den: 96, date: day });
  const rows = async () => (await a.f.locator('#rows .rw3').evaluateAll(l => l.map(x => x.dataset.v))).sort(), T = () => a.f.locator('#rows').innerText();
  await a.f.locator('nav [data-v=home]').click(); await a.tap('.sm[data-v=farm]');
  assert.deepEqual(await rows(), ['f1']); assert.match(await T(), /آخر بيع/); assert.doesNotMatch(await T(), /تحريك لأعلى/); assert.match(await T(), /باقي المزارع\s*2[\s\S]*1 لهم رصيد/);
  // الكشف بيفتح على البكش وآخره هو الرقم اللي اتداس عليه، والكشف العادي بعده من غير فلتر
  const num = t => t.replace(/[^\d]/g, ''), box = async (sel, id) => {
    const n = num(await a.f.locator(`${sel}[data-v=${id}]`).innerText()); await a.tap(`${sel}[data-v=${id}]`); await a.rep.locator('.hsc .hvt .hv').waitFor();
    assert.match(await a.rep.locator('main').innerText(), /أول اليوم|رصيد أول المدة/); assert.equal(num(await a.rep.locator('.hsc .hvt .hv b').innerText()), n); assert.equal(+n, Math.abs(await a.boxes(id))); return n;
  };
  const back = async () => { await a.rep.locator('[data-a=back]').first().click(); await a.f.locator('#rows').waitFor(); };
  assert.equal(await box('#rows [data-a=stb]', 'f1'), '70'); await back(); assert.deepEqual(await rows(), ['f1']);
  await a.tap('#rows .nmx'); await a.tap('#rows [data-a=st]'); await a.rep.locator('.hsc').waitFor(); assert.doesNotMatch(await a.rep.locator('main').innerText(), /أول اليوم|رصيد أول المدة/); await back();
  await a.tap('#rows [data-a=all]'); assert.deepEqual(await rows(), ['f1', 'f2', 'f3']); assert.equal(await box('#rows [data-a=stb]', 'f2'), '30'); await back();
  await a.tap('.sm[data-v=merch]'); assert.equal(await box('#rows [data-a=stb]', 'm1'), '100'); await a.rep.locator('.svw [data-a=sv]').first().click(); await a.page.waitForTimeout(100); assert.match(await a.rep.locator('main').innerText(), /144,000/);
  // المصاريف
  await a.rep.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=fish]'); assert.equal(await a.f.locator('.opc [data-v=exp]').count(), 0);
  await a.tap('.og5 [data-v=cash]'); await a.tap('.opc [data-v=exp]'); assert.deepEqual(await a.f.locator('main [data-a=xfm]').evaluateAll(l => l.map(x => x.dataset.v)), ['f1']);
  assert.deepEqual(a.errors, []); await c.close();
});
