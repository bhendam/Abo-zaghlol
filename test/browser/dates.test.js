// تاريخ التسجيل: الفورم الفاضي على اليوم دايمًا، واللي اتكتب فيه بيفضل بتاريخه، والتاريخ المختار بإيده بيفضل
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true }); });
async function open(at) {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); await c.clock.install({ time: new Date(at) });
  const a = await app(c, s.url); a.c = c;
  await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مشتري ألف' }); await a.run('setEntity', { entityId: 'm2', kind: 'merchant', name: 'مشتري باء' });
  a.op = async (g, o, o3) => { if (await a.f.locator('.pad .kn').count()) await a.tap('.pad .kn'); await a.f.locator('nav [data-v=ops]').click(); await a.tap(`.og5 [data-v=${g}]`); await a.tap(`.opc [data-v=${o}]`); if (o3) await a.tap(`.op3 [data-v="${o3}"]`); };
  a.go = async to => { await c.clock.setSystemTime(new Date(to)); await c.clock.runFor(21000); await a.quiet(); };
  a.last = async () => (await a.ledger()).at(-1);
  return a;
}
const end = async a => { assert.deepEqual(a.errors, []); await a.c.close(); };

test('فورم فاضي اتساب: بيتسجّل بتاريخ اليوم اللي اتكتب فيه', { timeout: 60000 }, async () => {
  const a = await open('2026-10-05T10:00:00+03:00');
  await a.op('bk', 'in', 'buy'); while (await a.f.locator('.pad .kn').count()) await a.tap('.pad .kn'); // «تم» من غير كتابة
  await a.f.locator('nav [data-v=home]').click(); await a.go('2026-10-08T10:00:00+03:00');
  await a.op('bk', 'in', 'buy'); await a.keys('25'); while (await a.f.locator('.pad .kn').count()) await a.tap('.pad .kn'); await a.save();
  assert.equal((await a.last()).date, '2026-10-08'); await end(a);
});
test('البرنامج مفتوح بعد نص الليل: التحصيل على اليوم الجديد، واللي بعده كمان، والمكتوب من امبارح بيفضل', { timeout: 60000 }, async () => {
  const a = await open('2026-10-05T22:00:00+03:00');
  await a.op('cash', 'coll'); await a.tap('[data-a=party][data-v="a|m1"]');
  await a.go('2026-10-06T08:00:00+03:00');
  await a.keys('500'); await a.save(); assert.equal((await a.last()).date, '2026-10-06');
  // مكتوب بالليل ومحفوظ الصبح: بتاريخه، واللي بعده على اليوم
  await a.go('2026-10-06T22:00:00+03:00');
  if (await a.f.locator('[data-a=party][data-v="a|m1"]').count()) await a.tap('[data-a=party][data-v="a|m1"]');
  await a.keys('700'); await a.go('2026-10-07T08:00:00+03:00'); await a.save(); assert.equal((await a.last()).date, '2026-10-06');
  if (await a.f.locator('[data-a=party][data-v="a|m2"]').count()) await a.tap('[data-a=party][data-v="a|m2"]');
  await a.keys('900'); await a.save(); assert.equal((await a.last()).date, '2026-10-07'); await end(a);
});
test('تاريخ مختار بإيده: بيفضل للعملية اللي بعدها ولو عدّى نص الليل وهو شغّال، ومابيفضلش لتاني يوم', { timeout: 60000 }, async () => {
  const a = await open('2026-10-05T23:40:00+03:00'), F = async v => { if (await a.f.locator('[data-a=party][data-v="a|m1"]').count()) await a.tap('[data-a=party][data-v="a|m1"]'); await a.keys(v); await a.save(); return (await a.last()).date; };
  await a.op('cash', 'coll'); await a.act('sd'); await a.act('dt', '2026-10-04');
  assert.equal(await F('100'), '2026-10-04'); assert.equal(await F('200'), '2026-10-04');
  await a.go('2026-10-06T00:10:00+03:00'); assert.equal(await F('300'), '2026-10-04');
  await a.go('2026-10-06T09:00:00+03:00'); assert.equal(await F('400'), '2026-10-06'); await end(a);
});

test('تصليح فاتورة مزرعة مدفوعة: «اتحاسبنا» ولا «لسه في حسابه»، والإلغاء مابيسجّلش حاجة', { timeout: 60000 }, async () => {
  for (const [pick, left] of [['out', 0], ['keep', 3700]]) {
    const c = await b.newContext(PHONE), a = await app(c, s.url);
    await a.run('setEntity', { entityId: 'c1', kind: 'client', name: 'عميل', farmId: 'f1', farmName: 'بحري' }); await a.run('setEntity', { entityId: 'm1', kind: 'merchant', name: 'مبيع' });
    const day = await a.page.evaluate(() => HOST.book.begin && new Date().toLocaleDateString('en-CA'));
    const [sale] = (await a.run('sale', { farmId: 'f1', merchantId: 'm1', boxes: 70, amount: 9600000, date: day }, { openCycle: true })).filter(r => r.type === 'sale');
    await a.run('settle', { farmId: 'f1', num: 4, den: 96, date: day }); await a.run('payFarm', { farmId: 'f1', amount: 9215000, date: day });
    const e = await a.page.evaluate(id => { const go = o => HOST.book.begin().add([{ op: 'edit', input: { id, amount: 10000000 }, opts: o }]); const t = go({}); return HOST.book.commit(t, { from: 'test' }).then(() => HOST.book.state.settlements[0]); }, sale.id);
    assert.ok(e.pending); assert.equal(await a.cash('f1'), 3700);
    const n = (await a.ledger()).length;
    await a.f.evaluate(id => APP.open('edit', id, ''), e.id); await a.f.locator('.fl [data-a=save],.fl .df').first().waitFor();
    assert.match(await a.f.locator('.kpt').innerText(), /3,700 له/);
    const press = async v => { await a.page.waitForTimeout(470); await a.f.locator(`.kp2 [data-v=${v}]`).click(); await a.quiet(); };
    await press(pick === 'out' ? 's' : 'k');
    await a.page.waitForFunction(() => !HOST.book.state.settlements[0].pending);
    const v = await a.page.evaluate(() => HOST.book.state.settlements[0].confirms.map(x => [x.closed, x.kept]));
    assert.deepEqual([v, await a.cash('f1')], [[pick === 'out' ? [370000, 0] : [0, 370000]], left]); assert.equal((await a.ledger()).length, n + 1);
    assert.equal(await a.page.locator('#dlg button').count(), 0, 'سؤال واحد بس'); assert.deepEqual(a.errors, []);
    // تغيير الرأي من نفس الصفحة، وبعده تعديل العمولة: ضغطة واحدة كل مرة ومن غير سؤال زيادة
    const again = async v => { await a.f.evaluate(id => APP.open('edit', id, ''), e.id); await a.f.locator('.kp2').waitFor(); await press(v); assert.equal(await a.page.locator('#dlg button').count(), 0); };
    await again(pick === 'out' ? 'k' : 's'); assert.equal(await a.cash('f1'), pick === 'out' ? 3700 : 0);
    await a.f.evaluate(id => APP.open('edit', id, ''), e.id); await a.f.locator('.fd[data-v=n]').click(); await a.keys('3000'); await a.f.locator('.ks2').first().click();
    // الباقي له لسه ماتدفعش: الزيادة بتدخل رصيده من غير سؤال. ولو متحاسب: السؤال بيظهر
    if (pick === 'keep') { assert.match(await a.f.locator('.kpt').innerText(), /1,150 له/); await press('s'); }
    assert.equal(await a.page.locator('#dlg button').count(), 0); assert.equal(await a.cash('f1'), pick === 'out' ? 4850 : 0); assert.equal(await a.page.evaluate(() => HOST.book.state.settlements[0].commissionNow), 300000);
    // الدفعة اتلغت بعد «اتحاسبنا»: بيسأل على نفس الفرق، و«اتحاسبنا» مابتحرّكش الرصيد، وتغيير الرأي بيرجّعه
    await a.page.evaluate(() => { const b = HOST.book, p = b.state.live.find(r => r.type === 'farm_payment'); return b.commit(b.begin().add([{ op: 'cancel', input: { id: p.id } }]), { from: 'test' }); });
    if (pick === 'keep') {
      const pend = () => a.page.evaluate(() => !!HOST.book.state.settlements[0].pending), was = await a.cash('f1'); assert.equal(await pend(), true);
      const open = async () => { await a.f.evaluate(id => APP.open('edit', id, ''), e.id); await a.f.locator('.kp2').waitFor(); };
      await open(); await a.page.screenshot({ path: tmp() + '/ask.png' }); assert.match(await a.f.locator('.kpt').innerText(), /4,850 له/); assert.ok((await a.f.locator('.kp2').innerText()).includes('97,000'));
      await press('s'); assert.deepEqual([await pend(), await a.cash('f1'), await a.page.locator('#dlg button').count()], [false, was, 0]);
      const second = await a.page.evaluate(() => HOST.book.state.live.find(r => r.type === 'farm_payment')); assert.equal(second, undefined);
    }
    assert.deepEqual(a.errors, []); await c.close();
  }
});
