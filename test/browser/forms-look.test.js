// صفحات الإضافة بشكل العمليات: كل خطوة صف ملوّن، والاختياري متقفل تحت سطر، ومفيش «لا تأخذ ثلج». ضغط وكتابة وحفظ وتعديل وإيقاف. الأسامي متخيّلة
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const names = (a, k) => a.f.evaluate(k => APP.run('list', k), k);
const fill = (a, k, v) => a.f.locator(`.ed [data-k="${k}"]`).fill(v);
const steps = a => a.f.evaluate(() => [...document.querySelectorAll('.ed .bd0 .bl b')].map(e => e.innerText.replace(/\s+/g, ' ')));
const ent = (a, name, kind) => a.page.evaluate(([name, kind]) => { const E = [...HOST.book.state.idx.entities.values()], e = E.find(e => e.name === name && e.kind === kind); return e && JSON.parse(JSON.stringify({ ...e, cash: (HOST.book.state.cash.get(e.entityId) || 0) / 100, farms: E.filter(f => f.kind === 'farm' && f.clientId === e.entityId).map(f => [f.name, (HOST.book.state.cash.get(f.entityId) || 0) / 100, HOST.book.state.boxes.get(f.entityId)?.intact || 0]) })); }, [name, kind]);

test('العميل: الاسم والهاتف والمزرعة ظاهرين، ورصيد البداية والمزارع التانية تحت سطر، والتعديل والإيقاف', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url);
  await names(a, 'client'); await a.act('ed', 'client|');
  assert.deepEqual(await steps(a), ['العميل', 'المزرعة']);
  assert.equal(await a.f.locator('.ed [data-k="O|0|oa"]').count(), 0, 'رصيد البداية مقفول');
  assert.equal(await a.f.getByText('تأخذ ثلج').count(), 0, 'مفيش اختيار الثلج');
  await fill(a, 'name', 'عميل تجربة'); await fill(a, 'ph', '01000000001');
  await a.act('opx'); assert.deepEqual(await steps(a), ['العميل', 'المزرعة', 'رصيد البداية']);
  assert.equal(await a.f.locator('.ed [data-k=name]').inputValue(), 'عميل تجربة', 'اللي اتكتب فضل بعد الفتح');
  await fill(a, 'O|0|oa', '1500'); await fill(a, 'O|0|ob', '20'); await a.act('ops', '-1|0'); await a.act('eds');
  let e = await ent(a, 'عميل تجربة', 'client');
  assert.deepEqual([e.phone, e.farms], ['01000000001', [['عميل تجربة', -1500, 20]]]);
  // التعديل: الرصيد متسجّل، فبيفتح لوحده. مزرعة تانية وتعيينها رئيسية
  await a.tap('#lrows [data-a=ed]');
  assert.equal(await a.f.locator('.ed [data-k="O|0|oa"]').inputValue(), '1500');
  await a.act('fadd'); await fill(a, 'F1', 'مزرعة تانية'); await a.act('fdef', 1); await a.act('eds');
  e = await ent(a, 'عميل تجربة', 'client'); assert.deepEqual(e.farms.map(f => f[0]), ['عميل تجربة', 'مزرعة تانية']);
  const def = await a.page.evaluate(() => [...HOST.book.state.idx.entities.values()].find(f => f.name === 'مزرعة تانية').isDefault); assert.equal(def, true);
  await a.tap('#lrows [data-a=ed]'); await a.act('off');
  assert.equal((await ent(a, 'عميل تجربة', 'client')).archived, true, 'الإيقاف بيخفيه وحسابه باقي');
  assert.deepEqual(a.errors, []); await c.close();
});

test('المبيع والسائق والمصنع والرحلة: صفوف بنفس الترتيب، والرصيد مقفول، والحفظ بيتسجّل', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url);
  await names(a, 'merch'); await a.act('ed', 'merch|'); assert.deepEqual(await steps(a), ['المبيع']);
  await fill(a, 'name', 'مبيع تجربة'); await fill(a, 'mg', 'مسئول تجربة'); await a.act('opx');
  await fill(a, 'O||oa', '700'); await fill(a, 'O||or', '200'); await a.act('eds');
  let e = await ent(a, 'مبيع تجربة', 'merchant'); assert.deepEqual([e.manager, e.cash], ['مسئول تجربة', 700]);
  await names(a, 'driver'); await a.act('ed', 'driver|'); assert.deepEqual(await steps(a), ['السائق']); await fill(a, 'name', 'سائق تجربة'); await a.act('eds');
  assert.ok(await ent(a, 'سائق تجربة', 'driver'));
  await names(a, 'ice'); await a.act('ed', 'ice|'); assert.deepEqual(await steps(a), ['المصنع', 'السعر']);
  await fill(a, 'name', 'مصنع تجربة'); await a.act('eds'); assert.match(await a.f.locator('.ed .wn').innerText(), /السعرين/);
  await fill(a, 'sp', '40'); await fill(a, 'fp', '45'); await a.act('eds');
  e = await ent(a, 'مصنع تجربة', 'factory'); assert.deepEqual([e.price, e.farmPrice], [4000, 4500]);
  await names(a, 'route'); await a.act('ed', 'route|'); assert.deepEqual(await steps(a), ['الرحلة', 'البند', 'الأجرة', 'مع الفاتورة']);
  await a.act('fk', 'feed'); assert.deepEqual(await steps(a), ['الرحلة', 'البند', 'الأجرة']);
  await fill(a, 'name', 'رحلة تجربة'); await fill(a, 'sf', '300'); await a.act('eds');
  e = await ent(a, 'رحلة تجربة', 'route'); assert.deepEqual([e.business, e.fare], ['feed', 30000]);
  // الشركة والعمولة وبكش المخزن بنفس الشكل
  await a.f.evaluate(() => { APP.run('ed', 'cfg|num'); }); assert.deepEqual(await steps(a), ['العمولة']); await a.act('edx');
  await a.f.evaluate(() => { APP.run('ed', 'co|'); }); assert.deepEqual(await steps(a), ['الشركة', 'اللوجو']); await a.act('edx');
  assert.deepEqual(a.errors, []); await c.close();
});

test('مزرعة عليها «لا تأخذ ثلج» قديمة: أيامها القديمة ساكتة، واليوم الجديد بيتسأل، ومفيش عرض «لا تأخذ ثلج» بعد «لا يوجد»', { timeout: 60000 }, async () => {
  const c = await b.newContext({ ...PHONE }), a = await app(c, s.url);
  await a.run('setEntity', { entityId: 'c', kind: 'client', name: 'عميل ثلج', farmId: 'f', farmName: 'مزرعة ثلج' });
  await a.run('setEntity', { entityId: 'm', kind: 'merchant', name: 'مبيع ثلج' }); await a.run('setEntity', { entityId: 'f', noIce: true });
  for (const date of ['2026-12-30', '2027-01-02']) await a.run('sale', { farmId: 'f', merchantId: 'm', boxes: 5, amount: 100000, date }, { openCycle: true });
  const ice = await a.f.evaluate(() => APP.view().X.ice.map(x => x.date)); assert.deepEqual(ice, ['2027-01-02']);
  await a.f.evaluate(() => { APP.run('tab', 'home'); APP.run('sec', 'cf'); });
  await a.tap('[data-a=iq][data-v="0|n"]');
  assert.equal(await a.f.getByText('لا تأخذ ثلج').count(), 0);
  assert.equal(await a.page.evaluate(() => HOST.book.state.idx.entities.get('f').noIce), true, 'العلامة ماتمسحتش من السجل');
  await names(a, 'client'); await a.tap('#lrows [data-a=ed]'); assert.equal(await a.f.getByText('تأخذ ثلج').count(), 0);
  assert.deepEqual(a.errors, []); await c.close();
});

test('إعدادات العلف بنفس الصفوف، وإضافة العميل السريعة بتاخد رقم الهاتف', { timeout: 60000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' });
  const W = async (w, v) => { await a.feed.locator(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`).first().click({ timeout: 5000 }); await a.quiet(); };
  const fs0 = () => a.feed.evaluate(() => [...document.querySelectorAll('.nmf .bd0 .bl b')].map(e => e.innerText.replace(/\s+/g, ' ')));
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'set'); if (await a.feed.locator('[data-w=fsg][data-v=nm]:visible').count()) await W('fsg', 'nm'); await W('set', 'supplier'); await W('se', 'new');
  assert.deepEqual(await fs0(), ['المورد', 'رصيد البداية']);
  await a.feed.locator('#sn').fill('مورد تجربة'); await a.feed.locator('#sx').fill('2500'); await W('sok');
  assert.match(await a.feed.locator('main').innerText(), /مورد تجربة[\s\S]*2,500/);
  await W('tab', 'set'); if (await a.feed.locator('[data-w=fsg][data-v=ls][aria-expanded=false]:visible').count()) await W('fsg', 'ls'); await W('set', 'item'); await W('se', 'new'); assert.deepEqual(await fs0(), ['البند', 'الوحدة']);
  await a.feed.locator('#sn').fill('بند تجربة'); await W('sk', 'pc'); await a.feed.locator('#sg').fill('50'); await W('sok');
  assert.match(await a.feed.locator('main').innerText(), /بند تجربة\s*بالوحدة · الوحدة حوالي 50 كيلو/);
  // العميل الجديد من جوه طلب علف
  await W('tab', 'ops'); await W('grp', 'dis'); await W('op', 'ord'); await W('nw', 'cl');
  await a.feed.locator('#nwn').fill('عميل علف تجربة'); await a.feed.locator('#nwph').fill('+201000000009'); await W('nwok');
  const e = await a.page.evaluate(() => [...HOST.book.state.idx.entities.values()].find(e => e.name === 'عميل علف تجربة'));
  assert.deepEqual([e.kind, e.phone], ['client', '01000000009']);
  assert.deepEqual(a.errors, []); await c.close();
});

test('تصليحات المراجع: أول ثلج مابيصحّيش أيام «لا تأخذ ثلج» القديمة، وعميل مزرعته التانية باسمه بيتحفظ، ورقم العلف الغلط بيتقال', { timeout: 90000 }, async () => {
  const c = await b.newContext(PHONE), a = await app(c, s.url);
  await a.run('setEntity', { entityId: 'c', kind: 'client', name: 'عميل ثلج', farmId: 'f', farmName: 'مزرعة ثلج' });
  await a.run('setEntity', { entityId: 'm', kind: 'merchant', name: 'مبيع ثلج' }); await a.run('setEntity', { entityId: 'i', kind: 'factory', name: 'مصنع ثلج', price: 4000, farmPrice: 4500 });
  await a.run('setEntity', { entityId: 'f', noIce: true });
  await a.run('sale', { farmId: 'f', merchantId: 'm', boxes: 5, amount: 100000, date: '2026-12-30' }, { openCycle: true });
  // ثلج بالضغط من شاشة الثلج لمزرعة عليها العلامة
  await a.f.locator('nav [data-v=ops]').click(); await a.tap('.og5 [data-v=ice]'); await a.page.waitForTimeout(460); await a.tap('.opc [data-v=ice]'); await a.page.waitForTimeout(460);
  if (await a.f.locator('main [data-a=fac][data-v=i]').count()) await a.tap('main [data-a=fac][data-v=i]');
  await a.tap('main [data-a=party][data-v$="|f"]'); await a.put('n', 10); await a.save();
  assert.equal((await a.ledger()).filter(r => r.type === 'ice').length, 1, 'الثلج اتسجّل');
  assert.ok(!(await a.f.evaluate(() => APP.view().X.ice.map(x => x.date))).includes('2026-12-30'), 'اليوم القديم ماطلعش');
  assert.equal(await a.page.evaluate(() => HOST.book.state.idx.entities.get('f').noIce), true);
  // عميل أول مزرعة اسمها غير اسمه، والتانية باسمه
  await a.run('setEntity', { entityId: 'c2', kind: 'client', name: 'عميل اتنين', farmId: 'f2', farmName: 'مزرعة أولى' });
  await a.run('setEntity', { entityId: 'f3', kind: 'farm', clientId: 'c2', name: 'عميل اتنين' });
  await a.f.evaluate(() => APP.run('ed', 'client|c2'));
  assert.deepEqual([await a.f.locator('.ed [data-k=F0]').inputValue(), await a.f.locator('.ed [data-k=F1]').inputValue()], ['مزرعة أولى', 'عميل اتنين']);
  await fill(a, 'ph', '01000000007'); await a.act('eds');
  assert.equal(await a.f.locator('.ed').count(), 0, 'اتحفظ من غير «اكتب اسمًا لكل مزرعة»');
  assert.equal(await a.page.evaluate(() => HOST.book.state.idx.entities.get('c2').phone), '01000000007');
  assert.deepEqual(await a.page.evaluate(() => ['f2', 'f3'].map(id => HOST.book.state.idx.entities.get(id).name)), ['مزرعة أولى', 'عميل اتنين']);
  assert.deepEqual(a.errors, []); await c.close();
  // العلف: رقم بحروف
  const c2 = await b.newContext(PHONE), a2 = await app(c2, s.url, { path: '/Abo-zaghlol/?sample' });
  const W = async (w, v) => { await a2.feed.locator(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`).first().click({ timeout: 5000 }); await a2.quiet(); };
  await a2.act('dep', 'feed'); await a2.feed.locator('nav').waitFor(); await W('tab', 'ops'); await W('grp', 'dis'); await W('op', 'ord'); await W('nw', 'cl');
  await a2.feed.locator('#nwn').fill('عميل رقم غلط'); await a2.feed.locator('#nwph').fill('مش رقم'); await W('nwok');
  assert.match(await a2.page.evaluate(() => [...document.querySelectorAll('iframe')].map(f => f.contentDocument?.body?.innerText || '').join(' ')), /رقم الهاتف غير صحيح/);
  assert.equal(await a2.page.evaluate(() => [...HOST.book.state.idx.entities.values()].some(e => e.name === 'عميل رقم غلط')), false, 'ماتحفظش');
  assert.equal(await a2.feed.locator('#nwn').inputValue(), 'عميل رقم غلط', 'الاسم فضل مكتوب');
  assert.deepEqual(a2.errors, []); await c2.close();
});
