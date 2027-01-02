// العلف جوه البرنامج: يتسجّل على نفس الدفتر، ويبان في السمك مكان ما المفروض بس
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PHONE, app, buildTo, launch, serve, tmp } from './app.js';
let s, b, dir;
before(async () => { dir = buildTo(tmp()); s = await serve({ '/Abo-zaghlol/': dir }); b = await launch(); });
after(async () => { await b.close(); await s.close(); fs.rmSync(dir, { recursive: true }); });
const open = async p => { const c = await b.newContext({ ...PHONE, serviceWorkers: 'block' }); const a = await app(c, s.url, { path: p }); a.c = c; a.F = (sel, n = 0) => a.feed.locator(sel).nth(n).click({ timeout: 5000 }); a.T = (t, n = 0) => a.feed.locator('[data-w]:visible', { hasText: t }).nth(n).click({ timeout: 5000 }); a.type = async (k, v) => { await a.F(`[data-n="${k}"]:visible`); await a.page.keyboard.press('Control+A'); await a.page.keyboard.type(String(v)); await a.quiet(); }; return a; };

test('دفعة لمورد من شاشة العلف: تتسجّل وتتلغي بالتراجع، والرجوع للسمك', async () => {
  const a = await open('/Abo-zaghlol/?sample');
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor();
  const n = (await a.ledger()).length, left = await a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds2').closing);
  assert.ok(left > 0);
  const bal = () => a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds2').closing);
  await a.F('nav button', 1); await a.T('الحسابات'); await a.T(/دفع لمورد|دفعة لمورد|دفع مورد/); await a.T(/السنبلة/); await a.type('amt', 100); await a.F('[data-w=save]'); await a.quiet();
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
  await a.f.locator('main .fx').getByRole('button', { name: /زهران/ }).click();
  assert.equal(await a.f.locator('.stt tr', { hasText: /^علف (من السابق|جديد)\s*0$/ }).count(), 0, 'سطر علف بصفر');
  const left = () => a.f.locator('.stt .lft b').innerText().then(t => +t.replace(/,/g, '')), l0 = await left();
  await a.put('fe', 5000); assert.equal(await a.val('fe'), '5000'); assert.equal(await left(), l0 - 5000); await a.save();
  assert.equal(await f(), 500000);
  const id = await a.page.evaluate(() => HOST.book.state.live.findLast(r => r.type === 'settlement').id); await a.f.evaluate(id => APP.open('edit', id, ''), id); await a.put('fe', 3000); await a.save(); assert.equal(await f(), 300000);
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
  await W('grp', 'dis'); await W('op', 'dist'); await W('pick', 'cl|c1'); await W('acc1'); await W('src'); await a.type('lines.0.kg', 1);
  await W('nw', 'drv'); await a.feed.locator('#nwn').fill('سائق التجربة'); await W('nwok');
  assert.equal(await a.feed.locator('[data-w=drv].on').innerText(), 'سائق التجربة');
  const n = (await a.ledger()).length; await a.page.waitForTimeout(400); await W('save'); await a.page.waitForTimeout(100); await a.quiet();
  let L = await a.ledger(); const d = L.slice(n).find(r => r.type === 'feed_sale');
  assert.ok(d, JSON.stringify(L.slice(n)).slice(0, 300)); assert.equal(L.findLast(r => r.type === 'entity' && r.entityId === d.farmId)?.clientId, 'c1', 'على حساب مزرعة العميل'); assert.equal(L.find(r => r.entityId === d.trips[0].driverId).name, 'سائق التجربة');
  await W('grp', 'bat'); await W('op', 'batch'); await W('type', 'fdt1'); await W('maker', 'fds4'); await W('part', 'fdf38'); await a.type('parts.0.v', 3);
  await W('xadd', 'أجرة تصنيع'); await W('xm', '0'); await a.type('xs.0.amt', 700); await W('xfac', '0');
  const m = (await a.ledger()).length, bal = () => a.page.evaluate(() => HOST.engine.feedSupplier(HOST.book.state, 'fds4').closing), b0 = await bal();
  await a.page.waitForTimeout(400); await W('save'); await a.page.waitForTimeout(100); await a.quiet();
  L = (await a.ledger()).slice(m); assert.equal(new Set(L.map(r => r.opId)).size, 1, 'عملية واحدة'); assert.equal(await bal(), b0 + 70000);
  await a.page.reload(); await a.up(); await a.page.waitForFunction(() => document.querySelector('iframe.on').src.includes('feed'));
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('نقل مكونات جوه التشغيلة: على السائق والتوريد مرة واحدة، ومن شاشة السمك مايتعدّلش ولا يتمسحش', { timeout: 60000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); await a.quiet(); };
  const nums = () => a.page.evaluate(() => [(HOST.book.state.cash.get('d1') || 0), HOST.engine.feedNet(HOST.book.state).supply, HOST.engine.feedNet(HOST.book.state).net]), n0 = await nums();
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'ops'); await W('grp', 'bat'); await W('op', 'batch'); await W('type', 'fdt1'); await W('part', 'fdf38'); await a.type('parts.0.v', 3);
  await W('hadd'); await W('hdrv', 'd1'); await a.type('hs.0.amt', 1230); const m = (await a.ledger()).length;
  await a.page.waitForTimeout(400); await W('save'); await a.page.waitForTimeout(100); await a.quiet();
  const L = (await a.ledger()).slice(m), h = L.find(r => r.type === 'feed_trip'); assert.ok(h?.batchId, JSON.stringify(L).slice(0, 300)); assert.equal(new Set(L.map(r => r.opId)).size, 1, 'عملية واحدة');
  const n1 = await nums(); assert.deepEqual([Math.abs(n1[0] - n0[0]), n1[1] - n0[1], n1[2] - n0[2]], [123000, 123000, -123000]);
  await a.page.evaluate(() => HOST.show('screens')); await a.page.waitForTimeout(200);
  const k = (await a.ledger()).length; await a.f.evaluate(id => APP.open('edit', id, ''), h.id); await a.page.waitForTimeout(200);
  const txt = await a.f.evaluate(() => document.body.innerText); assert.match(txt, /1,230/); await a.page.screenshot({ path: '/tmp/fish-haul.png' });
  await a.f.locator('.ov [data-n]').first().click(); await a.page.keyboard.press('Control+A'); await a.page.keyboard.type('999'); await a.save().catch(() => {}); await a.page.waitForTimeout(200); await a.page.screenshot({ path: '/tmp/fish-haul2.png' });
  assert.equal((await a.ledger()).length, k, 'مااتعدّلش من السمك'); assert.match(await a.page.evaluate(() => document.querySelector('#dlg')?.innerText || '') + await a.f.evaluate(() => document.body.innerText), /داخل تشغيلة علف/);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('تعديل تشغيلة فيها نقل: «إلغاء» تغيير السائق بيرجّعه، وضغط اسم ورا اسم مابيضيّعش نقلة، والحذف من السمك بيرد برسالة', { timeout: 90000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { let q = `[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`; if (await a.feed.locator('.ov ' + q).count()) q = '.ov ' + q; await a.feed.locator(q).first().click({ timeout: 5000 }); await a.quiet(); };
  const save = async () => { await a.page.waitForTimeout(470); await W('save'); await a.page.waitForTimeout(150); await a.quiet(); };
  const mine = id => a.page.evaluate(id => HOST.book.state.live.filter(r => r.type === 'feed_trip' && r.batchId === id).map(r => [r.driverId, r.fare]), id);
  const edit = async id => { await W('tab', 'home'); await W('tab', 'ops'); await a.feed.evaluate(id => { const e = document.createElement('button'); e.dataset.w = 'eok'; e.dataset.v = id; document.querySelector('main').append(e); e.click(); }, id); await a.quiet(); await a.page.waitForTimeout(470); };
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'ops'); await W('grp', 'bat'); await W('op', 'batch'); await W('type', 'fdt1'); await W('part', 'fdf38'); await a.type('parts.0.v', 3);
  await W('hadd'); await W('hdrv', 'd1'); await a.type('hs.0.amt', 900); await W('hadd'); await W('hdrv', 'd2'); await a.type('hs.1.amt', 600); await save();
  const id = (await a.ledger()).filter(r => r.type === 'feed_batch').at(-1).id, both = [['d1', 90000], ['d2', 60000]]; assert.deepEqual(await mine(id), both);
  await edit(id); await W('hch', '0'); await a.feed.locator('[data-w=hrm]', { hasText: 'إلغاء' }).last().click(); await a.quiet(); await save(); assert.deepEqual(await mine(id), both, 'إلغاء التغيير');
  await edit(id); await W('hch', '0'); await W('hch', '1'); await W('hdrv', 'd3'); await save(); assert.deepEqual(await mine(id), [['d1', 90000], ['d3', 60000]], 'اسم ورا اسم');
  await a.page.evaluate(() => HOST.show('screens')); await a.page.waitForTimeout(300); const k = (await a.ledger()).length, h = (await a.ledger()).find(r => r.type === 'feed_trip' && r.batchId === id).id;
  await a.f.evaluate(id => APP.open('edit', id, ''), h); await a.page.waitForTimeout(500); await a.f.locator('[data-a=dlq]:visible').last().click(); await a.page.waitForTimeout(600); await a.f.locator('[data-a=void]').click(); await a.page.waitForTimeout(300);
  assert.equal(await a.f.locator('[data-a=void]:visible').count(), 0, 'حوار الحذف اتقفل'); assert.match(await a.page.evaluate(() => document.querySelector('#dlg')?.innerText || '') + await a.f.evaluate(() => document.body.innerText), /داخل تشغيلة علف/); assert.equal((await a.ledger()).length, k);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('حساب المكتب من رئيسية العلف، وزر + في العلف بإعداداته، من غير ما يلمس زر السمك', { timeout: 60000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); await a.quiet(); };
  const num = t => +t.replace(/,/g, ''), office = () => a.page.evaluate(() => HOST.engine.feedNet(HOST.book.state).office / 100);
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('open', 'sp|OFFICE'); await W('ofp', 'a');
  const t = num(await a.feed.locator('.tot .lg').innerText()), g = (await a.feed.locator('.acr > [data-w=ofx] > b.n').allInnerTexts()).map(num).reduce((x, y) => x + y, 0);
  assert.ok(t > 0); assert.equal(t, g); assert.equal(t, await office(), 'نفس مصاريف المكتب اللي جوه الصافي');
  const fish = await a.page.evaluate(() => JSON.stringify(HOST.book.state.settings.plus));
  await W('tab', 'set'); await W('fsg', 'ls'); await W('plus'); await W('plt', 'haul'); await W('plm', '1|-1');
  await a.page.reload(); await a.up(); await a.page.waitForFunction(() => document.querySelector('iframe.on').src.includes('feed')); await W('tab', 'home'); await W('more');
  assert.deepEqual(await a.feed.locator('.dial button').evaluateAll(L => L.map(e => e.dataset.v)), ['haul', 'payS', 'ord', 'batch', 'one', 'dist', 'inv']);
  assert.equal(await a.page.evaluate(() => JSON.stringify(HOST.book.state.settings.plus)), fish);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('تقرير اليوم وتقرير التشغيلة: كل يوم وكل مصدر بيطابق السجل، ومعاهم مرتجع، والـPDF بينزل', { timeout: 90000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); };
  const sold = (await a.ledger()).filter(r => r.type === 'feed_sale' && r.source === 'fdf22');
  await a.run('feedReturn', { date: sold.at(-1).date, saleId: sold.at(-1).id, kg: 250 }); // بيانات التجربة تواريخها ماشية مع اليوم
  // حساب لوحده من السجل: الكمية × سعر البيع، والمرتجع بسعر توزيعته
  const { days, src } = await a.page.evaluate(() => {
    const L = HOST.book.state.live, amt = r => r.amount ?? Math.round((r.kg || 0) * (r.price || 0) / 1000), days = {}, src = {}, sale = new Map(L.filter(r => r.type === 'feed_sale').map(r => [r.id, r]));
    const add = (o, k, f, v) => { (o[k] ??= { dis: 0, sup: 0, kg: 0, n: 0, fr: 0 })[f] += v; };
    for (const r of L) {
      if (r.type === 'feed_sale') { add(days, r.date, 'dis', amt(r)); add(src, r.source, 'dis', amt(r)); add(src, r.source, 'kg', r.kg); add(src, r.source, 'n', 1); add(src, r.source, 'fr', (r.freight || 0) + (r.trips || []).reduce((t, x) => t + x.freight, 0)); }
      if (r.type === 'feed_return') { const s = sale.get(r.saleId), v = Math.round(r.kg * s.price / 1000); add(days, r.date, 'dis', -v); add(src, s.source, 'dis', -v); add(src, s.source, 'kg', -r.kg); add(src, s.source, 'n', 1); }
      if (r.type === 'feed_line') add(days, r.date, 'sup', amt(r));
    }
    return { days, src };
  });
  assert.ok(Object.keys(days).length > 5 && Object.keys(src).length > 1);
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'acc'); await W('ks', 'reps');
  const big = () => a.feed.locator('.nt3 b').evaluateAll(L => L.map(e => +e.innerText.replace('−', '-').replace(/[^\d.-]/g, '')));
  await W('rch', 'day');
  for (const [d, x] of Object.entries(days)) { await a.feed.locator('input[data-r=rd]').fill(d); await a.page.waitForTimeout(30); assert.deepEqual(await big(), [x.dis / 100, x.sup / 100], d); }
  await W('rch', 'one');
  for (const [id, x] of Object.entries(src)) {
    await a.feed.locator('[data-w=rbo]').click(); await W('rb', id); await W('rop', 's');
    const [rev, all, kg] = await big(); assert.deepEqual([rev, all, kg], [x.dis / 100, (x.dis + x.fr) / 100, x.kg / 1000], id); // بدون النقل، وبالنقل، والطن
    // قسم التكاليف: الإجمالي هو تكلفة السجل، وهو مجموع بنوده
    await W('rop', 'c'); const cost = await a.page.evaluate(id => HOST.book.state.feed.sources.get(id).cost / 100, id);
    assert.equal((await big())[0], cost, id);
  }
  await W('rop', '');
  await a.F('[data-w=pdf]:visible'); await a.feed.locator('canvas').first().waitFor();
  const [f] = await Promise.all([a.page.waitForEvent('download'), a.F('[data-w=pds]:visible')]); assert.equal(fs.readFileSync(await f.path()).subarray(0, 5).toString(), '%PDF-');
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('تأكيد كل رحلات العلف: عملية واحدة في السجل، والمشالة تفضل مستنية، والتراجع يرجّع الكل', { timeout: 90000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); await a.quiet(); };
  const x = await a.page.evaluate(() => { const st = HOST.book.state, r = st.live.filter(r => r.type === 'feed_sale').at(-1), d = [...st.idx.entities].filter(([, e]) => e.kind === 'driver' && !e.archived).slice(0, 2).map(([id]) => id); return { source: r.source, clientId: r.clientId, price: r.price, d }; });
  const day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA'));
  await a.run('feedSale', { clientId: x.clientId, source: x.source, kg: 1000000, price: x.price, date: day, trips: [{ driverId: x.d[0], freight: 51700 }, { driverId: x.d[1], freight: 93100 }, { driverId: x.d[1], freight: 93100 }] }, {});
  const pend = () => a.page.evaluate(() => HOST.engine.feedTrips(HOST.book.state, { status: 'pending' }).map(t => [t.driverId, t.freight, t.date])), cash = async () => [await a.cash(x.d[0]), await a.cash(x.d[1])];
  const p0 = await pend(), c0 = await cash(), marks = async () => (await a.ledger()).filter(r => r.type === 'feed_sale_trip').length, m0 = await marks(), n = p0.length; assert.ok(n >= 3);
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'home'); await W('sec', 'tr'); await W('tca');
  const row = a.feed.locator('.tcr'), off = row.filter({ hasText: '517' }).first(); assert.equal(await row.count(), n); await off.click(); await a.page.waitForTimeout(450); await W('tcs'); await a.page.waitForTimeout(200);
  const left = await pend(); assert.equal(left.length, 1); assert.equal(left[0][1], 51700); assert.equal(await marks(), m0 + n - 1);
  const add = d => p0.reduce((t, p, i) => t + (p[0] === d ? p[1] : 0), 0) - (d === x.d[0] ? 51700 : 0); assert.deepEqual((await cash()).map((v, i) => v - c0[i]), x.d.map(d => add(d) / 100), 'كل أجرة مرة واحدة على سائقها');
  await W('undo'); await a.page.waitForTimeout(200); assert.deepEqual(await pend(), p0); assert.deepEqual(await cash(), c0);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('توزيعة علف مع سائقين: كل رحلة بتستنى التأكيد عند سائقها، وتتأكد وتتعدّل وتتلغي', { timeout: 90000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample');
  const x = await a.page.evaluate(() => { const st = HOST.book.state, r = st.live.filter(r => r.type === 'feed_sale').at(-1), dr = [...st.idx.entities].filter(([, e]) => e.kind === 'driver' && !e.archived).slice(0, 2); return { source: r.source, clientId: r.clientId, client: st.idx.entities.get(r.clientId).name, price: r.price, dr: dr.map(([id, e]) => [id, e.name]) }; });
  const day = await a.page.evaluate(() => new Date().toLocaleDateString('en-CA')), [[d1, n1], [d2, n2]] = x.dr, was = [await a.cash(d1), await a.cash(d2)];
  const up = async () => (await Promise.all([a.cash(d1), a.cash(d2)])).map((v, i) => v - was[i]), row = id => a.f.locator(`#rows .rw3[data-v="${id}"]`);
  const home = async () => { await a.page.evaluate(() => HOST.show('screens')); await a.f.locator('nav [data-v=home]').click(); };
  const [sale] = await a.run('feedSale', { clientId: x.clientId, source: x.source, kg: 1000000, price: x.price, date: day, trips: [{ driverId: d1, freight: 51700 }, { driverId: d2, freight: 93100 }] }, {});
  assert.deepEqual(await up(), [0, 0], 'الأجرة ماتدخلش قبل التأكيد');
  // محتاج تأكيد: السائقين الاتنين، ومكتوب علف واسم العميل
  await home(); await a.tap('[data-a=sec][data-v=cf]');
  if (await a.f.locator('[data-g=trip] [data-a=mor]').count()) await a.tap('[data-g=trip] [data-a=mor]');
  const cf = await a.f.locator('[data-g=trip] .ftw').allInnerTexts(), mine = cf.filter(t => /517|931/.test(t));
  assert.equal(mine.length, 2, cf.join(' | ')); for (const [t, n] of [[mine.find(t => /517/.test(t)), n1], [mine.find(t => /931/.test(t)), n2]]) assert.ok(t.includes(n) && t.includes('علف') && t.includes(x.client), t);
  // من صف السائق نفسه
  await a.tap('[data-a=sec][data-v=driver]'); assert.match(await row(d1).innerText(), /بانتظار التأكيد [\d,]*[1-9]/);
  await a.tap(`button.nmx[data-v="${d1}"]`); assert.match(await a.f.locator('.drw').innerText(), new RegExp(x.client));
  await a.tap('.drw [data-a=ftq][data-v*="~51700~"][data-v$="|y"]'); assert.deepEqual(await up(), [517, 0]); assert.match(await row(d1).innerText(), /آخر رحلة اليوم/);
  assert.match(await a.toast(), /تأكيد رحلة العلف/); await a.tap('.tin [data-a=undo]'); assert.deepEqual(await up(), [0, 0]);
  await a.tap('.drw [data-a=ftq][data-v*="~51700~"][data-v$="|y"]'); assert.deepEqual(await up(), [517, 0]);
  // الكشف في التقارير بنصيبه هو
  await a.tap(`#rows [data-a=st][data-v="${d1}"]`); await a.rep.locator('.hsc').waitFor();
  const t = await a.rep.locator('main').innerText(); assert.match(t, /517/); assert.doesNotMatch(t, /\b931\b/); assert.ok(t.includes('علف') && t.includes(x.client), t.slice(0, 700));
  // لا يوجد: مابتزوّدش السائق ومابترجعش تسأل
  await home(); if (!await row(d2).count()) await a.tap('[data-a=sec][data-v=driver]');
  await a.tap(`button.nmx[data-v="${d2}"]`); await a.tap('.drw [data-a=ftq][data-v*="~93100~"][data-v$="|n"]'); assert.deepEqual(await up(), [517, 0]); assert.doesNotMatch(await row(d2).innerText(), /931/);
  // التوزيعة اتعدّلت بعد التأكيد: الرصيد ثابت لحد ما يعتمد التعديل، وبعدها اتلغت
  const rec = async () => (await a.page.evaluate(r => [...HOST.book.state.idx.current.values()].find(x => (x.root || x.id) === r)?.id, sale.id));
  await a.run('edit', { id: await rec(), trips: [{ driverId: d1, freight: 60000 }] }, {}); assert.deepEqual(await up(), [517, 0]);
  await a.page.reload(); await a.up(); await home(); if (!await a.f.locator('[data-g=trip]').count()) await a.tap('[data-a=sec][data-v=cf]');
  if (await a.f.locator('[data-g=trip] [data-a=mor]').count()) await a.tap('[data-g=trip] [data-a=mor]');
  assert.match((await a.f.locator('[data-g=trip] .ftw').allInnerTexts()).join('|'), /اتغيّرت التوزيعة بعد التأكيد: 517 ← 600/);
  await a.f.locator('[data-a=ftq]', { hasText: 'اعتماد التعديل' }).click(); await a.quiet(); assert.deepEqual(await up(), [600, 0]);
  await a.run('cancel', { id: await rec() }, {}); assert.deepEqual(await up(), [600, 0]); await a.page.reload(); await a.up(); await home(); if (!await a.f.locator('[data-g=trip]').count()) await a.tap('[data-a=sec][data-v=cf]');
  if (await a.f.locator('[data-g=trip] [data-a=mor]').count()) await a.tap('[data-g=trip] [data-a=mor]');
  await a.f.locator('[data-a=ftq]', { hasText: 'إلغاء الرحلة' }).click(); await a.quiet(); assert.deepEqual(await up(), [0, 0]);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('تجاهل تنبيه: يختفي ويفضل مختفي بعد الفتح، ويرجع بالإظهار وبالتراجع، والنسخة الاحتياطية من غير تجاهل', { timeout: 60000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), n = async () => +(await a.f.locator('.rwb[data-v=al] .cn0').innerText());
  await a.f.locator('nav [data-v=home]').click(); await a.tap('.rwb[data-v=al]'); const all = await n(), sel = '[data-a=ig]', kinds = await a.f.locator(sel).evaluateAll(l => [...new Set(l.map(b => b.dataset.v.split(':')[0]))]);
  assert.ok(kinds.length > 1, kinds.join());
  for (const k of kinds) {
    await a.tap(`[data-a=ig][data-v^="${k}:"]`); assert.equal(await n(), all - 1, k + ' ' + await a.toast()); await a.tap('.tin [data-a=igu]'); assert.equal(await n(), all, k);
  }
  await a.tap(sel); await a.page.reload(); await a.up(); await a.f.locator('nav [data-v=home]').click(); if (!await a.f.locator('[data-a=igo]').count()) await a.tap('.rwb[data-v=al]'); assert.equal(await n(), all - 1);
  await a.tap('[data-a=igo]'); await a.tap('[data-a=igu]'); assert.equal(await n(), all);
  assert.equal(await a.f.locator('[data-g=bkp] [data-a=ig]').count(), 0);
  assert.equal(await a.page.evaluate(() => localStorage.getItem('samak2-ig')), null, 'مفتاح من غير اسم البرنامج');
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('عمليات العلف بالشكل البسيط: تعديل وحذف بسؤال وتراجع من القايمة، والرجوع بيقفل السؤال الأول', { timeout: 60000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v, n = 0) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`, n); await a.quiet(); };
  const sum = () => a.page.evaluate(() => JSON.stringify([...HOST.book.state.feed.clients].map(([k, v]) => [k, v]).sort()) + JSON.stringify([...HOST.book.state.cash].filter(x => x[1]).sort()));
  const save = async () => { await a.page.waitForTimeout(450); await a.F(await a.feed.locator('.ov [data-w=save]').count() ? '.ov [data-w=save]' : '[data-w=save]:visible'); await a.page.waitForTimeout(100); await a.quiet(); };
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'ops');
  for (const [g, o, prep, key, v, type] of [
    ['dis', 'dist', async () => { await W('pick', 'cl|c1'); await W('acc1'); await W('src'); }, 'lines.0.kg', 1, 'feed_sale'],
    ['sup', 'one', async () => { await W('pick', 'sup|OFFICE'); await W('kd', 's'); await W('item'); }, 'lines.0.amt', 120, 'feed_line'],
  ]) {
    await W('tab', 'ops'); await W('grp', g); await W('op', o); await prep(); await a.type(key, v);
    const b0 = await sum(), n = (await a.ledger()).length; await save();
    const r = (await a.ledger()).slice(n).find(r => r.type === type); assert.ok(r, o + ' ' + await a.feed.locator('main').innerText());
    const live = () => a.page.evaluate(id => HOST.book.state.live.find(r => (r.root || r.id) === id), r.id), val = x => type === 'feed_sale' ? x.kg / 1000 : x.amount / 100;
    assert.equal(val(await live()) % 1000, v, o); const b1 = await sum();
    await a.feed.locator('.rx [data-w=eok]:visible').first().click(); const box = a.feed.locator('.ov [data-n]:visible').first(); await box.waitFor();
    if (o === 'dist') { await box.click(); const q = a.feed.locator('.ov button', { hasText: 'كل المتبقي' }); await q.click(); assert.ok(+(await box.inputValue()) >= v, 'كل المتبقي وهو بيعدّل بيشمل كميته'); }
    const k = await box.getAttribute('data-n'); await a.feed.locator(`.ov [data-n="${k}"]`).click(); await a.page.keyboard.press('Control+A'); await a.page.keyboard.type(String(v + 1)); await save();
    assert.equal(val(await live()) % 1000, v + 1, o + ' التعديل'); if (o === 'dist') assert.notEqual(await sum(), b1);
    await a.feed.locator('.rx [data-w=dlq]:visible').first().click(); await a.feed.locator('[role=alertdialog]').waitFor(); await a.page.goBack(); await a.page.waitForTimeout(250);
    assert.equal(await a.feed.locator('[role=alertdialog]').count(), 0); assert.ok(await live(), 'الرجوع ماحذفش'); assert.ok(await a.page.evaluate(() => document.querySelector('iframe.on').src.includes('feed')));
    await a.feed.locator('.rx [data-w=dlq]:visible').first().click(); await W('askok'); assert.equal(await live(), undefined); assert.equal(await sum(), b0, o + ' بعد الحذف');
    await W('undo'); assert.ok(await live(), 'التراجع');
  }
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('بيع خامة من التوزيع بسائق: يدخل حساب العميل وتصفية السمك وتأكيد السائق، وتعديل ومرتجع وحذف', { timeout: 90000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); await a.quiet(); };
  const look = () => a.page.evaluate(() => { const st = HOST.book.state, E = HOST.engine, l = [...st.feed.lines.values()].find(l => l.name === 'ذرة' && l.sold) || {}, n = E.feedNet(st); return { left: l.left, cl: st.feed.clients.get('c1').left / 100, dist: n.distribution / 100, sup: n.supply / 100, cash: [...st.cash].reduce((t, [, v]) => t + v, 0) / 100 }; });
  const save = async () => { await a.page.waitForTimeout(450); await a.F(await a.feed.locator('.ov [data-w=save]').count() ? '.ov [data-w=save]' : '[data-w=save]:visible'); await a.page.waitForTimeout(150); await a.quiet(); };
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor(); await W('tab', 'ops'); await W('grp', 'dis'); await W('op', 'dist'); await W('pick', 'cl|c1'); await W('acc1');
  const b0 = await look(), n = (await a.ledger()).length; await a.feed.locator('[data-w=srm]:visible').last().click(); await a.quiet();
  await a.feed.locator('[data-w=src]:visible', { hasText: 'ذرة' }).first().click(); await a.quiet(); await a.type('lines.0.kg', 2); await a.type('lines.0.price', 15000); await a.F('[data-w=drv]:visible', 1); await a.F('[data-w=trip]:visible'); await a.quiet();
  const fr = +(await a.feed.locator('[data-n=fr]:visible').inputValue()).replace(/,/g, ''); await save();
  const r = (await a.ledger()).slice(n).find(r => r.type === 'feed_sale'); assert.ok(r, await a.feed.locator('main').innerText()); assert.equal(r.kg, 2000);
  const b1 = await look(); assert.deepEqual([b1.cl - b0.cl, b1.dist - b0.dist, b1.sup, b1.cash], [30000 + fr, 30000, b0.sup, b0.cash], 'النقل على العميل ومش في التوزيع، والسائق بيستنى التأكيد');
  await a.page.evaluate(() => HOST.show('screens')); await a.f.locator('nav [data-v=home]').click(); await a.tap('[data-a=sec][data-v=cf]'); if (await a.f.locator('[data-g=trip] [data-a=mor]').count()) await a.tap('[data-g=trip] [data-a=mor]');
  assert.ok(await a.f.locator(`[data-g=trip] .ftw [data-v^="${r.id}~"]`).count(), 'رحلة الخامة مستنية التأكيد'); await a.f.locator(`[data-g=trip] .ftw [data-v^="${r.id}~"][data-v$="|y"]`).click(); await a.quiet(); assert.equal((await look()).cash, b0.cash + fr);
  const [ret] = await a.run('feedReturn', { saleId: r.id, kg: 500, date: r.date }); const b2 = await look(); assert.equal(b2.left, b1.left + 500); assert.equal(b1.cl - b2.cl, 7500);
  await a.run('cancel', { id: ret.id }); assert.deepEqual((await look()).cl, b1.cl);
  assert.deepEqual(a.errors, []); await a.c.close();
});

test('دفتر العلف والتحليلات: نفس صافي المحرك ومخزنه في كل شاشة، وتعديل سطر من الدفتر، وورقة PDF، والرجوع', { timeout: 120000 }, async () => {
  const a = await open('/Abo-zaghlol/?sample'), W = async (w, v) => { await a.F(`[data-w="${w}"]${v === undefined ? '' : `[data-v="${v}"]`}:visible`); await a.quiet(); await a.page.waitForTimeout(80); };
  const f = v => (v < 0 ? '−' : '') + (Math.abs(v) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }), T = () => a.feed.locator('main').innerText();
  const day = await a.page.evaluate(() => HOST.today?.() || new Date().toLocaleDateString('en-CA')), back30 = new Date(Date.parse(day) - 29 * 864e5).toISOString().slice(0, 10);
  const want = (from, to) => a.page.evaluate(([from, to]) => { const E = HOST.engine, s = HOST.book.state, n = E.feedNet(s, { from, to }); return [n.distribution, n.supply, n.net, Math.round(E.feedStock(s, { to }).total / 100) * 100]; }, [from, to]);
  const same = async (name, from, to) => { const t = await T(); for (const v of await want(from, to)) assert.ok(t.includes(f(v)), `${name}: ${f(v)}\n${t.slice(0, 700)}`); };
  await a.act('dep', 'feed'); await a.feed.locator('nav').waitFor();
  const modes = [['m', day.slice(0, 8) + '01'], ['y', day.slice(0, 5) + '01-01'], ['d', back30]];
  const all = async () => { for (const [m, from] of modes) {
    const to = m === 'd' ? day : '9999';
    await W('tab', 'home'); await W('np', m); await same('الرئيسية ' + m, from, to);
    await W('tab', 'acc'); await W('ks', 'reps'); await W('rch', 'net'); await W('rp', m); await same('التقرير ' + m, from, to);
    await W('rch', 'stat'); await W('stp', m); await same('التحليلات ' + m, from, to);
  } };
  await all();
  // تعديل سطر من صفحة الدفتر: يفتح مقفول، والتعديل يغيّر مجموع اليوم وكل الشاشات
  await W('tab', 'home'); await W('book'); await W('bkk', 'd'); for (let i = 0; i < 9 && !await a.feed.locator('.lf :is(.ben,button.bo,.bgi)').count(); i++) { await W('bkg', '-1'); await a.page.waitForTimeout(400); }
  const iso = async () => (await a.feed.locator('.lf .bd .n').first().innerText()).split('/').reverse().join('-'), total = async () => a.feed.locator('.lf .bsm .sv').first().innerText();
  const d = await iso(), [sold] = await want(d, d); assert.equal(await total(), f(sold));
  await a.feed.locator('.lf :is(.ben,button.bo,.bgi)').first().click(); await a.quiet(); assert.equal((await want(d, d))[0], sold); await W('askok');
  const kg = a.feed.locator('.ov [data-n="lines.0.kg"]'), was = +(await kg.inputValue()).replace(/,/g, ''); await a.feed.locator('.ov [data-n="lines.0.kg"]').click(); await a.page.keyboard.press('Control+A'); await a.page.keyboard.type(String(was + 1));
  await a.page.waitForTimeout(450); await a.F('.ov [data-w=save]'); await a.page.waitForTimeout(200); await a.quiet(); if (await a.feed.locator('[role=alertdialog] [data-w=askok]').count()) await W('askok');
  assert.equal(await iso(), d, 'رجع لنفس الصفحة'); const [now] = await want(d, d); assert.ok(now > sold); assert.equal(await total(), f(now));
  // التقليب والورقة
  const turn = async v => { await W('bkg', v); await a.page.waitForTimeout(400); }; await turn('-1'); assert.ok(await iso() < d); await turn('1'); assert.equal(await iso(), d);
  await W('bkp', ''); await W('bpk'); const [file] = await Promise.all([a.page.waitForEvent('download'), a.feed.locator('[data-w=pds]:visible').click()]); assert.equal(fs.readFileSync(await file.path()).subarray(0, 5).toString(), '%PDF-');
  await a.page.goBack(); await a.page.waitForTimeout(250); assert.equal(await a.feed.locator('.lf').count(), 1, 'الرجوع من الورقة للدفتر');
  await a.page.goBack(); await a.page.waitForTimeout(250); assert.equal(await a.feed.locator('.lf').count(), 0); assert.ok(await a.page.evaluate(() => document.querySelector('iframe.on').src.includes('feed')));
  await all();
  assert.deepEqual(a.errors, []); await a.c.close();
});
