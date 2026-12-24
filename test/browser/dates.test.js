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
