// البرنامج جوه تطبيق أندرويد: أندرويد وهمي (ShaderNative) بيسجّل اللي اتطلب منه. التطبيق الحقيقي بيتجرّب في android/test
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true, force: true }); });
const P = '/Abo-zaghlol/';
const android = async (tag = '') => {
  const c = await b.newContext(PHONE);
  await c.addInitScript(tag => {
    if (window !== top) return;
    const L = window.asked = [], say = (id, v) => setTimeout(() => window.fromApp(id, v), 20);
    window.ShaderNative = { version: () => '0.1.14', share: (id, name, type, d) => { L.push(['share', name, type, atob(d).slice(0, 4)]); say(id, window.shareSays || 'ok'); }, save: (id, name, type, d) => { L.push(['save', name, type, atob(d).length]); say(id, 'ok'); }, open: u => L.push(['open', u]), quietDone: () => L.push(['quiet']), widgets: j => { window.board = JSON.parse(j); }, newest: id => say(id, tag), take: () => { const w = sessionStorage.go || ''; delete sessionStorage.go; return w; } };
  }, tag);
  return c;
};
// ضغطة على الودجت والتطبيق مفتوح
const press = (a, w) => a.page.evaluate(w => { sessionStorage.go = w; return HOST.wake(); }, w);
const asked = a => a.page.evaluate(() => window.asked), board = a => a.page.evaluate(() => window.board);
async function book(a) {
  for (const [entityId, kind, name, x] of [['c', 'client', 'عميل أ'], ['f', 'farm', 'مزرعة أ', { clientId: 'c' }], ['m1', 'merchant', 'مبيع أ'], ['m2', 'merchant', 'مبيع ب'], ['m3', 'merchant', 'مبيع ج'], ['t', 'feed_type', 'علف 25']]) await a.run('setEntity', { entityId, kind, name, ...x });
  for (const [id, amount] of [['m1', 1250000], ['m2', 300050], ['m3', -5000]]) await a.run('openCash', { entityId: id, amount, date: '2026-11-01' });
}

test('الودجتين: نفس أرقام الشاشات، وبيتحدّثوا مع كل حفظ، والمبالغ بتتخبّى', { timeout: 60000 }, async () => {
  const c = await android(), a = await app(c, s.url + '', {}); await book(a);
  let w = await board(a);
  assert.deepEqual(w.buyers.list.map(x => [x.who, x.num, x.go, x.collect]), [['مبيع أ', '12,500', 'st|m1', 'coll|m1'], ['مبيع ب', '3,000.5', 'st|m2', 'coll|m2'], ['مبيع ج', '−50', 'st|m3', undefined]]);
  assert.equal(w.buyers.total, '15,450.5'); assert.match(w.buyers.list[0].what, /^متأخر \d+ (يوم|أيام|يومًا)/); assert.match(w.at, /آخر تحديث/); assert.equal(w.buyers.list[0].late, true);
  const sum = await a.page.evaluate(() => [...HOST.book.state.idx.entities.values()].filter(e => e.kind === 'merchant').reduce((t, e) => t + (HOST.book.state.cash.get(e.entityId) || 0), 0));
  assert.equal(sum, 1545050);
  assert.deepEqual(w.orders, { total: '', list: [] });
  // رصيد بداية بتاريخ النهارده: متأخر، ومن غير عدد أيام
  await a.run('setEntity', { entityId: 'm9', kind: 'merchant', name: 'مبيع د' }); const day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA')); await a.run('openCash', { entityId: 'm9', amount: 100, date: day });
  const nine = (await board(a)).buyers.list.find(b => b.who === 'مبيع د'); assert.deepEqual([nine.what, nine.late], ['متأخر · رصيد البداية', true]);
  await a.run('feedOrder', { clientId: 'c', feedTypeId: 't', kg: 2500, date: '2026-12-20' });
  w = await board(a); assert.deepEqual(w.orders, { total: '2.5 طن', list: [{ who: 'عميل أ', what: 'الحساب الشخصي · علف 25 · 20/12', num: '2.5', go: 'orders' }] });
  // طلب على مزرعة: الودجت بيقول أنهي مزرعة
  const fm = await a.page.evaluate(() => [...HOST.book.state.idx.entities.values()].find(e => e.kind === 'farm' && e.clientId === 'c')); await a.run('feedOrder', { clientId: 'c', farmId: fm.entityId, feedTypeId: 't', kg: 1000, date: '2026-12-21' });
  assert.deepEqual((await board(a)).orders.list.map(o => o.what), ['الحساب الشخصي · علف 25 · 20/12', `${fm.name === 'عميل أ' ? 'مزرعة باسمه' : fm.name} · علف 25 · 21/12`]);
  await a.page.evaluate(() => HOST.hideMoney(true)); w = await board(a);
  assert.ok(!/12,500|3,000/.test(JSON.stringify(w))); assert.equal(w.buyers.total, '•••');
  await a.page.reload(); await a.up(); assert.equal((await board(a)).buyers.total, '•••');
  assert.deepEqual(a.errors, []); await c.close();
});

// اسم الجهة المختارة مكتوب في خانة البحث
const who = a => a.f.locator('.ov [data-q]').first().inputValue();
test('تحصيل من الودجت: الشاشة بتفتح على المبيع، والحفظ بينزّل رصيده في الودجت', { timeout: 60000 }, async () => {
  const c = await android(), a = await app(c, s.url); await book(a);
  // التطبيق مفتوح على العلف
  await a.page.evaluate(() => HOST.show('feed')); await press(a, 'coll|m1');
  await a.f.locator('.ov').waitFor(); assert.match(await who(a), /مبيع أ/);
  await a.put('n', 2500); await a.save();
  const L = await a.ledger(), r = L.at(-1); assert.deepEqual([r.type, r.merchantId, r.amount], ['collection', 'm1', 250000]);
  assert.equal((await board(a)).buyers.list[0].num, '10,000');
  // التطبيق كان مقفول
  await a.page.evaluate(() => { sessionStorage.go = 'coll|m2'; }); await a.page.reload(); await a.up(); await a.f.locator('.ov').waitFor(); assert.match(await who(a), /مبيع ب/)
  // مكتوب ولسه مااتحفظش: بيسأل الأول، ولو رجع بيلاقيه زي ما هو
  await a.put('n', 77); const w = press(a, 'coll|m1'); await a.page.locator('#dlg h2', { hasText: 'لم تُحفظ' }).waitFor(); await a.dlg(null); await w; assert.equal(await a.val('n'), '77'); assert.match(await who(a), /مبيع ب/);
  const w2 = press(a, 'coll|m1'); await a.dlg('y'); await w2; assert.equal(await a.val('n'), ''); assert.match(await a.f.locator('.ov').innerText(), /عليه 10,000/);
  assert.equal(await a.page.evaluate(() => HOST.back()), true);
  await press(a, 'orders'); assert.match(await a.feed.locator('main').innerText(), /طلب/);
  await press(a, 'st|m1'); assert.match(await a.rep.locator('#app').innerText(), /مبيع أ/);
  // مبيع مش موجود أو كلام غريب: مافيش حاجة تتفتح
  const n = (await a.ledger()).length; for (const w of ['coll|x', 'coll|f', 'zz', '']) await press(a, w); assert.equal((await a.ledger()).length, n);
  assert.deepEqual(a.errors, []); await c.close();
});

test('زرار الرجوع: أندرويد بيسأل، والبرنامج يقفل اللي مفتوح الأول، ومن الرئيسية بيقول لأ', { timeout: 60000 }, async () => {
  const c = await android(), a = await app(c, s.url), back = () => a.page.evaluate(() => HOST.back());
  assert.equal(await back(), false);
  await a.f.locator('nav [data-v=ops]').click(); assert.equal(await back(), true); assert.equal(await back(), false);
  await a.page.evaluate(() => HOST.show('feed')); assert.equal(await back(), true); await a.page.locator('iframe.on[src="screens.html"]').waitFor(); assert.equal(await back(), false);
  await a.page.evaluate(() => { HOST.ask({ t: 'سؤال', b: [['y', 'نعم']] }).then(v => { window.said = v; }); }); assert.equal(await back(), true); assert.equal(await a.page.evaluate(() => window.said), null);
  await c.close();
});

test('المشاركة والتنزيل من أندرويد، والتحديث من صفحة الإصدارات، ومن غير service worker', { timeout: 60000 }, async () => {
  const c = await android('v0.2.0'), a = await app(c, s.url); await book(a);
  await a.page.evaluate(() => HOST.shareFile(new File(['%PDF-1'], 'كشف.pdf', { type: 'application/pdf' })));
  assert.deepEqual((await asked(a)).at(-1), ['share', 'كشف.pdf', 'application/pdf', '%PDF']);
  a.page.evaluate(() => HOST.backupFile()); await a.dlg('save'); await a.page.locator('#dlg h2', { hasText: 'هل نزل الملف؟' }).waitFor(); await a.dlg('y');
  const f = (await asked(a)).at(-1); assert.equal(f[0], 'save'); assert.match(f[1], /^shader-.*\.txt$/); assert.ok(f[3] > 100);
  assert.equal(await a.page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
  assert.equal(await a.page.evaluate(() => HOST.info().update && HOST.info().persisted), true);
  await a.page.evaluate(() => HOST.update()); assert.deepEqual((await asked(a)).at(-1), ['open', 'https://github.com/bhendam/Abo-zaghlol/releases/download/v0.2.0/shader-0.2.0.apk']);
  await c.close();
  const c2 = await android('v0.1.14'), a2 = await app(c2, s.url); await a2.page.waitForTimeout(100); assert.equal(await a2.page.evaluate(() => HOST.info().update), false); await c2.close();
});

test('مسح كل البيانات بيفضّي الودجتين', { timeout: 30000 }, async () => {
  const c = await android(), a = await app(c, s.url); await book(a); assert.equal((await board(a)).buyers.list.length, 3);
  a.page.evaluate(() => { HOST.wipe(); }); await a.dlg('y'); await a.page.locator('#dlg .nd input').fill('مسح'); await a.page.locator('#dlg [data-v=y]').click();
  await a.page.locator('#dlg h2', { hasText: 'تم المسح' }).waitFor();
  const w = await board(a); assert.deepEqual([w.buyers.list, w.orders.list, w.buyers.total], [[], [], '0']); await c.close();
});
