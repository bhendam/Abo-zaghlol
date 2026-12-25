// التقارير جوه البرنامج: الأرقام من الدفتر، والرجوع لمكانه، والتسليم والملف
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true }); });
const open = async () => { const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); const a = await app(c, s.url, { path: '/Abo-zaghlol/?sample' }); await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.t-hand').waitFor(); a.R = (sel, n = 0) => a.rep.locator(sel).nth(n).click({ timeout: 5000 }); a.on = () => a.page.evaluate(() => document.querySelector('iframe.on').src.match(/(\w+)\.html/)[1]); a.c = c; return a; };
const clean = a => assert.deepEqual(a.errors, []);

test('الكشف بنفس رصيد الدفتر، وتعديل حركة منه بيرجع له، والتراجع شغّال', async () => {
  const a = await open();
  await a.R('[data-a=tab][data-v=kk]');
  const row = a.rep.locator('#krows [data-a=st]').first(), id = await row.getAttribute('data-v'), shown = (await row.locator(':scope > .n').innerText()).replace(/\D/g, '');
  assert.equal(+shown, await a.cash(id));
  await row.click(); await a.R('[data-a=go][data-v^="coll"]');
  await a.f.locator('.fl').waitFor(); assert.equal(await a.on(), 'screens');
  await a.put('n', 500); await a.save();
  await a.rep.locator('.t-st').waitFor(); assert.equal(await a.on(), 'reports');
  assert.equal(await a.cash(id), +shown - 500);
  await a.R('[data-a=undoS]'); await a.quiet(); await a.page.waitForTimeout(300);
  assert.equal(await a.cash(id), +shown);
  await a.page.goBack(); await a.rep.locator('.t-kk').waitFor();
  clean(a); await a.c.close();
});

test('التسليم بيتسجّل، والتعديل بعده بيظهر، والملف بينزل', async () => {
  const a = await open();
  await a.R('[data-a=hdl]'); await a.quiet();
  assert.equal((await a.ledger()).at(-1).type, 'day_delivery');
  await a.run('collect', { merchantId: 'm1', amount: 12300 });
  await a.rep.getByText('تغيّر').first().waitFor({ timeout: 5000 });
  await a.R('[data-a=hpdf]');
  const [d] = await Promise.all([a.page.waitForEvent('download'), (async () => { await a.rep.locator('.pv canvas,#pvs canvas').first().waitFor(); await a.R('[data-a=psv]'); })()]);
  const f = fs.readFileSync(await d.path()); assert.equal(f.subarray(0, 5).toString(), '%PDF-'); assert.ok(f.length > 5000);
  await a.page.goBack(); assert.equal(await a.rep.locator('.pv').count(), 0);
  clean(a); await a.c.close();
});

test('واتساب بياخد ملف PDF من قايمة المشاركة', async () => {
  const a = await open();
  await a.page.evaluate(() => { navigator.canShare = d => !!d.files?.length; navigator.share = async d => { window.sent = [d.files[0].name, d.files[0].type, d.files[0].size]; }; });
  await a.R('[data-a=wa]'); await a.page.waitForFunction(() => window.sent);
  const [n, t, z] = await a.page.evaluate(() => sent); assert.match(n, /\.pdf$/); assert.equal(t, 'application/pdf'); assert.ok(z > 5000);
  clean(a); await a.c.close();
});

test('شكل الورقة من الإعدادات بيتحفظ في الدفتر ويرجع للإعدادات', async () => {
  const a = await open();
  await a.R('nav [data-v=set]'); await a.f.locator('[data-a=sg][data-v=shp]').click(); await a.f.locator('[data-a=shp][data-v="s.merch"]').click();
  await a.rep.locator('.ov').waitFor(); await a.R('[data-a=shz]'); await a.R('[data-a=shs]'); await a.quiet();
  assert.equal((await a.ledger()).at(-1).type, 'report_shape');
  await a.page.waitForTimeout(200); assert.equal(await a.on(), 'screens');
  clean(a); await a.c.close();
});

test('ورقة التصفية من صفحة المصفّاة: PDF بيفتح ويرجع، وواتساب بياخد الملف', async () => {
  const a = await open();
  const id = await a.page.evaluate(() => { const s = HOST.book.state.settlements.at(-1); return HOST.book.state.idx.recs.get(s.id).root || s.id; });
  await a.page.evaluate(v => HOST.show('screens', f => f.open('arcv', v, '')), id);
  // سطور الشاشة بعد الصافي بتجمع على الباقي، والباقي من نفس حساب الورقة، لكل التصفيات
  const all = await a.page.evaluate(() => HOST.book.state.settlements.map(s => HOST.book.state.idx.recs.get(s.id).root || s.id));
  for (const v of all) {
    await a.page.evaluate(v => HOST.show('screens', f => f.open('arcv', v, '')), v);
    const R = (await a.f.locator('.stt:not(.arct) tr').evaluateAll(L => L.map(r => [r.cells[0].innerText, +r.cells[1].innerText.replace(/[^\d.−-]/g, '').replace('−', '-')]))), i = R.findIndex(r => r[0] === 'صافي التصفية'), end = R.at(-1);
    const total = Math.round(R.slice(i, -1).reduce((t, r) => t + r[1], 0) * 100) / 100;
    assert.equal(total, end[0] === 'باقي عليه' ? -end[1] : end[1], JSON.stringify(R));
  }
  await a.page.evaluate(v => HOST.show('screens', f => f.open('arcv', v, '')), id);
  await a.f.locator('[data-a=spdf]').click(); await a.rep.locator('.pv canvas,#pvs canvas').first().waitFor();
  await a.page.goBack(); await a.page.waitForTimeout(200); assert.equal(await a.on(), 'screens'); assert.equal(await a.f.locator('[data-a=swa]').count(), 1);
  await a.page.evaluate(() => { navigator.canShare = d => !!d.files?.length; navigator.share = async d => { window.sent = [d.files[0].name, d.files[0].type, d.files[0].size]; }; });
  await a.f.locator('[data-a=swa]').click(); await a.page.waitForFunction(() => window.sent);
  const [n, t, z] = await a.page.evaluate(() => sent); assert.match(n, /^تصفية .*\.pdf$/); assert.equal(t, 'application/pdf'); assert.ok(z > 5000); assert.equal(await a.on(), 'screens');
  clean(a); await a.c.close();
});

test('دفتر من غير رحلات، ومزرعة وردت بكش أكتر من اللي عندها: كل تبويبات الحسابات بتفتح، والبكش «له» على الشاشة والورقة', async () => {
  const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }), a = await app(c, s.url), R = async (sel, n = 0) => a.rep.locator(sel).nth(n).click({ timeout: 5000 });
  for (const [entityId, kind, name, x] of [['c1', 'client', 'عميل ألف', { farmId: 'f1', farmName: 'بحري' }], ['m1', 'merchant', 'مبيع ألف'], ['m2', 'merchant', 'مبيع باء']]) await a.run('setEntity', { entityId, kind, name, ...x });
  await a.run('openBox', { loc: 'f1', intact: 20 }); await a.run('sale', { farmId: 'f1', merchantId: 'm1', boxes: 70, amount: 9600000 }, { openCycle: true });
  await a.run('box', { from: 'm2', to: 'WH', intact: 5, damaged: 0 });
  assert.deepEqual([await a.boxes('f1'), await a.boxes('m1'), await a.boxes('m2')], [-50, 70, -5]);
  await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.t-hand').waitFor(); await R('[data-a=tab][data-v=kk]');
  for (const t of await a.rep.locator('.tabs [data-a=kk]').evaluateAll(l => l.map(x => x.dataset.v))) { await R(`.tabs [data-a=kk][data-v="${t}"]`); await a.page.waitForTimeout(40); assert.equal(await a.rep.locator(`.tabs [data-v="${t}"].on`).count(), 1, t); }
  assert.deepEqual(a.errors, []);
  for (const [id, n] of [['f1', 50], ['m2', 5]]) {
    await a.page.evaluate(id => HOST.show('reports', r => r.open('st', id, '')), id); await a.rep.locator('.t-st').waitFor(); await a.page.waitForTimeout(80);
    const text = (await a.rep.locator('main').innerText()).replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\s+/g, ' ');
    assert.match(text, new RegExp(`ل[هك]( عندنا)? ${n}(?!\\d)`), id); assert.doesNotMatch(text, new RegExp(`علي[هك] ${n}(?!\\d)`), id);
    await a.rep.locator('[data-a=spf]').first().click(); await a.rep.locator('#pvs canvas').first().waitFor();
    const [d] = await Promise.all([a.page.waitForEvent('download'), R('[data-a=psv]')]);
    const paper = execFileSync('pdftotext', ['-layout', await d.path(), '-']).toString().replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
    assert.match(paper, /لك/, id); assert.ok(!paper.split('\n').some(l => new RegExp(`عليك\\s+${n}(?!\\d)|(?<!\\d)${n}\\s+عليك`).test(l)), id + paper);
    await a.page.goBack(); await a.page.waitForTimeout(100);
  }
  assert.deepEqual(a.errors, []); await c.close();
});
