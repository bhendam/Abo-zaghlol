// العلف جوه البرنامج: يتسجّل على نفس الدفتر، ويبان في السمك مكان ما المفروض بس
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true }); });
const open = async p => { const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); const a = await app(c, s.url, { path: p }); a.c = c; a.F = (sel, n = 0) => a.feed.locator(sel).nth(n).click({ timeout: 5000 }); a.T = (t, n = 0) => a.feed.locator('[data-w]:visible', { hasText: t }).nth(n).click({ timeout: 5000 }); a.type = async v => { for (const k of String(v)) await a.F(`[data-w=key][data-v="${k}"]`); }; return a; };

test('دفعة لمورد من شاشة العلف: تتسجّل وتتلغي بالتراجع، والرجوع للسمك', async () => {
  const a = await open('/Abo-zaghlol/?sample');
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor();
  const n = (await a.ledger()).length, left = await a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds2').closing);
  assert.ok(left > 0);
  const bal = () => a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds2').closing);
  await a.F('nav button', 1); await a.T('الحسابات'); await a.T(/دفع لمورد|دفعة لمورد|دفع مورد/); await a.T(/السنبلة/); await a.type('100'); await a.F('[data-w=save]'); await a.quiet();
  assert.equal(await bal(), left - 10000); assert.equal((await a.ledger()).length, n + 1);
  await a.T('تراجع'); await a.quiet(); assert.equal(await bal(), left);
  await a.F('nav button', 1); assert.equal(await a.feed.evaluate(() => document.querySelector('nav .on')?.innerText), 'العمليات');
  await a.page.goBack(); await a.page.waitForTimeout(200); await a.page.goBack(); await a.page.waitForTimeout(200);
  assert.ok(await a.page.evaluate(() => document.querySelector('iframe.on').src.includes('screens')), 'الرجوع من رئيسية العلف للسمك');
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('خصم علف في تصفية السمك من الشاشة، وتعديل خصمه', async () => {
  const a = await open('/Abo-zaghlol/?sample'), f = () => a.page.evaluate(() => { const s = HOST.book.state.live.findLast(r => r.type === 'feed_deduct'); return s?.amount || 0; });
  await a.f.locator('nav button', { hasText: 'العمليات' }).click(); await a.tap('.opc [data-v=settle]');
  await a.f.locator('#ppl').getByRole('button', { name: /زهران/ }).click();
  assert.equal(await a.f.locator('.stt tr', { hasText: /^علف (من السابق|جديد)\s*0$/ }).count(), 0, 'سطر علف بصفر');
  await a.tap('.fd[data-v=fe]'); await a.keys('5'); await a.tap('.pad [data-v="000"]'); await a.save();
  assert.equal(await f(), 500000);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('الألوان المختارة بتوصل للسمك والتقارير والعلف، ومن زرار التقارير كمان', async () => {
  const a = await open('/Abo-zaghlol/?sample');
  await a.page.waitForFunction(() => HOST.api('feed') && HOST.api('reports'));
  const bg = f => f.evaluate(() => getComputedStyle(document.querySelector('.feed,#app')).backgroundColor), light = await bg(a.feed);
  const lum = c => c.match(/\d+/g).slice(0, 3).reduce((t, x) => t + +x, 0);
  const all = async (want, label) => {
    for (const f of [a.f, a.rep, a.feed]) assert.equal(lum(await bg(f)) < 380, want === 'dark', f.url() + ' ' + want);
    for (const f of [a.f, a.rep]) assert.match(await f.locator('.mdb').first().getAttribute('aria-label'), label);
  };
  await all('light', /تلقائي|حسب الهاتف|زي الموبايل/);
  await a.act('mode'); await a.act('mode'); await all('dark', /غامق/);
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await all('dark', /غامق/);
  await a.page.reload(); await a.up(); await a.page.waitForFunction(() => HOST.api('feed') && HOST.api('reports')); await all('dark', /غامق/);
  await a.page.evaluate(() => HOST.show('screens')); await a.f.locator('nav button', { hasText: 'التقارير' }).click(); await a.rep.locator('.mdb').click(); await a.quiet(); await all('light', /تلقائي|حسب الهاتف|زي الموبايل/);
  assert.equal(await bg(a.feed), light);
  // الموبايل غامق والاختيار فاتح
  await a.page.emulateMedia({ colorScheme: 'dark' }); await all('dark', /تلقائي|حسب الهاتف|زي الموبايل/);
  await a.rep.locator('.mdb').click(); await a.quiet(); await all('light', /فاتح/);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('توزيع بسائق جديد من مكانه، وتشغيلة بأجرتها في حفظة واحدة، والبرنامج يفتح على آخر قسم', { timeout: 60000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); await a.quiet(); };
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'ops');
  await W('grp', 'dis'); await W('op', 'dist'); await W('pick', 'cl|c1'); await W('src'); await a.type('1'); await W('key', 'next');
  await W('nw', 'drv'); await a.feed.locator('#nwn').fill('سائق التجربة'); await W('nwok');
  assert.equal(await a.feed.locator('[data-w=drv].on').innerText(), 'سائق التجربة');
  while (await a.feed.locator('.pad:visible,[data-w=key]:visible').count()) await W('key', 'next').catch(() => {});
  const n = (await a.ledger()).length; await a.page.waitForTimeout(400); await W('save'); await a.page.waitForTimeout(100); await a.quiet();
  let L = await a.ledger(); const d = L.slice(n).find(r => r.type === 'feed_dist' || r.driverId);
  assert.ok(d, JSON.stringify(L.slice(n)).slice(0, 300)); assert.equal(L.find(r => r.entityId === d.driverId).name, 'سائق التجربة');
  await W('grp', 'bat'); await W('op', 'batch'); await W('type', 'fdt1'); await W('maker', 'fds4'); await W('part', 'fdf38'); await a.type('3');
  while (await a.feed.locator('[data-w=key][data-v=next]:visible').count()) await W('key', 'next');
  await W('act', 'fee'); await a.type('700'); await W('key', 'next');
  while (await a.feed.locator('[data-w=key][data-v=next]:visible').count()) await W('key', 'next');
  const m = (await a.ledger()).length, bal = () => a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds4').closing), b0 = await bal();
  await a.page.waitForTimeout(400); await W('save'); await a.page.waitForTimeout(100); await a.quiet();
  L = (await a.ledger()).slice(m); assert.equal(new Set(L.map(r => r.opId)).size, 1, 'عملية واحدة'); assert.equal(await bal(), b0 + 70000);
  await a.page.reload(); await a.up(); await a.page.waitForFunction(() => document.querySelector('iframe.on').src.includes('feed'));
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('تقرير اليوم وتقرير التشغيلة: كل يوم وكل مصدر بيطابق السجل، ومعاهم مرتجع، والـPDF بينزل', { timeout: 90000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); };
  const sold = (await a.ledger()).filter(r => r.type === 'feed_sale' && r.source === 'fdf22');
  await a.run('feedReturn', { date: '2026-12-25', saleId: sold.at(-1).id, kg: 250 });
  // حساب لوحده من السجل: الكمية × سعر البيع، والمرتجع بسعر توزيعته
  const { days, src } = await a.page.evaluate(() => {
    const L = HOST.book.state.live, amt = r => r.amount ?? Math.round((r.kg || 0) * (r.price || 0) / 1000), days = {}, src = {}, sale = new Map(L.filter(r => r.type === 'feed_sale').map(r => [r.id, r]));
    const add = (o, k, f, v) => { (o[k] ??= { dis: 0, sup: 0, kg: 0, n: 0 })[f] += v; };
    for (const r of L) {
      if (r.type === 'feed_sale') { add(days, r.date, 'dis', amt(r)); add(src, r.source, 'dis', amt(r)); add(src, r.source, 'kg', r.kg); add(src, r.source, 'n', 1); }
      if (r.type === 'feed_return') { const s = sale.get(r.saleId), v = Math.round(r.kg * s.price / 1000); add(days, r.date, 'dis', -v); add(src, s.source, 'dis', -v); add(src, s.source, 'kg', -r.kg); add(src, s.source, 'n', 1); }
      if (r.type === 'feed_line') add(days, r.date, 'sup', amt(r));
    }
    return { days, src };
  });
  assert.ok(Object.keys(days).length > 5 && Object.keys(src).length > 1);
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'acc'); await W('ks', 'reps');
  const big = () => a.feed.locator('.nt3 b').evaluateAll(L => L.map(e => +e.innerText.replace('−', '-').replace(/[^\d.-]/g, '')));
  await W('rep', 'r|day');
  for (const [d, x] of Object.entries(days)) { await a.feed.locator('input[data-r=rd]').fill(d); await a.page.waitForTimeout(30); assert.deepEqual(await big(), [x.dis / 100, x.sup / 100], d); }
  await a.page.goBack(); await a.page.waitForTimeout(150); await W('rep', 'r|one');
  for (const [id, x] of Object.entries(src)) {
    await a.feed.locator('[data-w=rbo]').click(); await W('rb', id);
    const [rev, kg] = await big(); assert.deepEqual([rev, kg], [x.dis / 100, x.kg / 1000], id);
  }
  await a.F('[data-w=pdf]:visible'); await a.feed.locator('canvas').first().waitFor();
  const [f] = await Promise.all([a.page.waitForEvent('download'), a.F('[data-w=pds]:visible')]); assert.equal(fs.readFileSync(await f.path()).subarray(0, 5).toString(), '%PDF-');
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('توزيعة علف مع سائقين: كل سائق بنصيبه في الرصيد وصف الرئيسية والكشف، ومع اسم العميل', { timeout: 60000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample');
  const x = await a.page.evaluate(() => { const st = HOST.book.state, r = st.live.filter(r => r.type === 'feed_sale').at(-1), E = [...st.idx.entities].map(([id, e]) => ({ ...e, id })), dr = E.filter(e => e.kind === 'driver' && e.active !== false).slice(0, 2); return { source: r.source, clientId: r.clientId, client: st.idx.entities.get(r.clientId).name, price: r.price, dr: dr.map(d => [d.id, d.name]) }; });
  const day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA')), [d1, d2] = x.dr.map(d => d[0]), was = [await a.cash(d1), await a.cash(d2)];
  await a.run('feedSale', { clientId: x.clientId, source: x.source, kg: 1000000, price: x.price, date: day, trips: [{ driverId: d1, freight: 51700 }, { driverId: d2, freight: 93100 }] }, {}); await a.quiet();
  assert.deepEqual([await a.cash(d1) - was[0], await a.cash(d2) - was[1]].map(Math.abs), [517, 931]);
  for (const [id, name, mine, other] of [[...x.dr[0], '517', '931'], [...x.dr[1], '931', '517']]) {
    await a.page.evaluate(() => HOST.show('screens')); await a.f.locator('nav [data-v=home]').click();
    if (!await a.f.locator(`#rows .rw3[data-v="${id}"]`).count()) await a.tap('[data-a=sec][data-v=driver]');
    assert.match(await a.f.locator('#rows').innerText(), new RegExp(`${name}\\s*آخر رحلة اليوم`), 'رحلة العلف النهارده هي آخر رحلة');
    await a.tap(`#rows [data-a=st][data-v="${id}"]`).catch(async () => { await a.tap(`#rows .nmx[data-v="${id}"]`); await a.tap('#rows [data-a=st]'); }); await a.rep.locator('.hsc').waitFor();
    const t = await a.rep.locator('main').innerText(); assert.ok(t.includes('نقل علف · ' + x.client));
    assert.match(t, new RegExp(mine)); assert.doesNotMatch(t, new RegExp('\\b' + other + '\\b'));
  }
  assert.deepEqual(a.errors, []); await a.c.close();
});
