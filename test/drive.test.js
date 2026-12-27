// النسخ على Drive: مافيش «تمّت» غير لما Drive يأكد، وكل عطل باسمه، ومافيش نسخة تتشال غلط. كله على Google وهمي.
import test from 'node:test';
import assert from 'node:assert/strict';
import { book, sale, EGP } from './helpers.js';
import { fakeGoogle, bad, res } from './drive-fake.js';
import { chain } from '../src/chain.js';
import { aboutBook, exportBook, pack, planImport, readBook, readDamaged } from '../src/backup.js';
import { planRecover } from '../src/recover.js';
import { SCOPE, extra, makeDrive, readClient } from '../app/shell/drive.js';

const HERE = 'https://example.test/app/', code = c => e => e.code === c;
const rows = async l => (await chain('', l)).map((r, i) => ({ ...r, seq: i + 1 }));
const copy = async (l, damaged) => ({ file: await pack(exportBook(l, { damaged })), name: 'shader.json.gz', about: aboutBook(l, damaged) });
async function setup(o) {
  const g = fakeGoogle(o); let kept = null, t = Date.parse('2026-12-01T08:00:00Z');
  const keys = { get: () => kept && structuredClone(kept), set: v => { kept = v; } }, make = () => makeDrive({ fetch: g.fetch, keys, now: () => t });
  const d = make(), url = await d.start(readClient(g.client(HERE), HERE), HERE);
  assert.equal(await d.finish(new URL(g.allow(url)).searchParams), true);
  const b = book(); b.do('sale', sale());
  return { g, d, b, keys, make, pass: ms => { t += ms; }, ledger: () => rows(b.ledger) };
}

test('الربط: أضيق إذن، والسر مايخرجش في عنوان، والرجوع الغريب مابيتقبلش', async () => {
  const { g, d, keys } = await setup();
  assert.equal(g.asked.get('scope'), SCOPE); assert.equal(g.asked.get('scope').split(' ').length, 1); assert.equal(g.asked.get('access_type'), 'offline');
  assert.ok(!g.asked.toString().includes(g.secret));
  assert.equal(d.linked, true); assert.equal(keys.get().going, undefined);
  assert.equal(await d.finish(new URLSearchParams({ state: 'x', code: 'y' })), false, 'رجوع ماطلبناهوش');
  await d.start({ id: g.id, secret: g.secret }, HERE); const st = keys.get().going.state;
  await assert.rejects(d.finish(new URLSearchParams({ state: st, error: 'access_denied' })), code('DENIED'));
  await d.start({ id: g.id, secret: g.secret }, HERE);
  await assert.rejects(d.finish(new URLSearchParams({ state: keys.get().going.state, error: 'client_user_mismatch' })), code('USER'));
  assert.equal(d.linked, true, 'رفض إعادة الربط مابيفكش القديم');
});

test('ملف الربط: النوع والرابط بيتراجعوا قبل ما نروح لجوجل', () => {
  assert.throws(() => readClient('كلام', HERE), code('FILE')); assert.throws(() => readClient('{}', HERE), code('FILE'));
  assert.throws(() => readClient('{"installed":{"client_id":"a"}}', HERE), code('KIND'));
  assert.throws(() => readClient(JSON.stringify({ web: { client_id: 'a', client_secret: 'b' } }), HERE), code('REDIRECT'));
  assert.throws(() => readClient(JSON.stringify({ web: { client_id: 'a', client_secret: 'b', redirect_uris: ['https://example.test/app'] } }), HERE), code('REDIRECT'));
});

test('المستخدم شال علامة الإذن: مايتقالش مربوط', async () => {
  const { g, d, keys } = await setup(); await d.unlink(); assert.equal(g.refresh.size, 0);
  g.fail = ({ u }) => u.pathname === '/token' ? res(200, { access_token: 'x', refresh_token: 'y', expires_in: 3599, scope: 'openid' }) : undefined;
  const url = await d.start({ id: g.id, secret: g.secret }, HERE);
  await assert.rejects(d.finish(new URL(g.allow(url)).searchParams), code('SCOPE')); assert.equal(d.linked, false); assert.equal(keys.get()?.refresh, undefined);
});

test('رفع ونزول: نفس الدفتر بالحرف، وبيرجع على موبايل فاضي', async () => {
  const { d, g, ledger } = await setup(), l = await ledger();
  await d.backup(await copy(l));
  const [c, ...more] = await d.list(); assert.equal(more.length, 0);
  assert.deepEqual([c.count, c.tip, c.book, c.damaged], [l.length, l.at(-1).hash, l[0].id, false]);
  assert.equal((await planImport([], await d.download(c))).length, l.length);
  assert.equal([...g.files.values()].filter(f => f.mimeType?.endsWith('folder')).length, 1);
  await d.backup(await copy(l)); assert.equal(g.live().length, 1, 'نفس النسخة مابتترفعش مرتين');
});

test('ملف كبير: رفع على خطوتين وبنفس التأكيد', async () => {
  const { d, g } = await setup(), file = new Uint8Array(6 * 1024 * 1024).map((_, i) => i * 7);
  await d.backup({ file, name: 'x', about: { book: 'b', count: 1, tip: 't', last: '' } });
  assert.equal(+g.live()[0].size, file.length); assert.ok(g.log.includes('PUT www.googleapis.com/session/1'));
});

test('كل عطل باسمه، ومافيش عطل بيرجع نجاح', async () => {
  const up = ({ u }) => u.pathname.startsWith('/upload/');
  for (const [want, fail] of [
    ['NET', x => up(x) && 'net'], ['FULL', x => up(x) && bad(403, 'storageQuotaExceeded')], ['BUSY', x => up(x) && bad(503, 'backendError')], ['BUSY', x => up(x) && bad(429, 'rateLimitExceeded')],
    ['API', () => bad(403, 'accessNotConfigured')], ['AUTH', x => x.u.pathname.endsWith('/files') && bad(403, 'insufficientPermissions')], ['AUTH', x => x.u.host === 'www.googleapis.com' && bad(401, 'authError')],
    ['NET', x => up(x) && { status: 200, headers: {}, body: Buffer.from('<html>واي فاي</html>') }], ['BUSY', x => up(x) && res(200, {})],
  ]) {
    const { d, g, ledger } = await setup(); g.fail = x => fail(x) || undefined;
    await assert.rejects(d.backup(await copy(await ledger())), code(want), want); assert.equal(d.last, null, want); assert.equal(g.live().length, 0, want);
  }
});

test('الإذن اتسحب، أو البيانات اتمسحت من جوجل، أو خلص قبل معاده', async () => {
  const { d, g, ledger, pass, make } = await setup(), l = await copy(await ledger());
  g.tokens.clear(); await d.backup(l); assert.equal(g.live().length, 1, 'إذن ساعة خلص: بيتجدد لوحده');
  pass(3600e3 * 5); await d.list();
  g.refresh.clear(); await assert.rejects(make().backup(l), code('AUTH'));
  const two = await setup(); two.g.secret = 'غيره'; await assert.rejects(two.make().list(), code('CLIENT'));
});

test('الملف وصل ناقص أو متغيّر: مش نجاح، وبيتشال', async () => {
  const { d, g, ledger } = await setup(), l = await copy(await ledger());
  const real = g.handle; g.handle = r => { const x = real(r); if (r.url.includes('/upload/')) { const f = g.live()[0]; f.data = f.data.subarray(0, 50); f.size = '50'; } return x; };
  await assert.rejects(d.backup(l), code('BAD')); assert.equal(g.live().length, 0); assert.equal(d.last, null);
  g.handle = real; await d.backup(l); g.live()[0].data = Buffer.from('تالف'); const [c] = await d.list();
  await assert.rejects(d.download(c), code('BAD'));
});

test('من غير sha256 من Drive: بينزّل الملف ويقارنه', async () => {
  const { d, g, ledger } = await setup(), real = g.handle, seen = [];
  g.handle = r => { seen.push(r.url); const x = real(r); for (const f of g.files.values()) delete f.sha256Checksum; return x; };
  await d.backup(await copy(await ledger())); assert.ok(seen.some(u => u.includes('alt=media')));
  g.handle = r => { const x = real(r); for (const f of g.live()) { delete f.sha256Checksum; f.data = Buffer.alloc(+f.size); } return x; };
  const b = book(); b.do('sale', sale({ amount: EGP(5) })); await assert.rejects(d.backup(await copy(await rows(b.ledger))), code('BAD'));
});

test('الرد ضاع بعد ما الملف وصل: المحاولة التانية بتأكده ومابتكررهوش', async () => {
  const { d, g, ledger } = await setup(), l = await copy(await ledger()), real = g.handle;
  g.handle = r => { const x = real(r); return r.url.includes('/upload/') ? 'net' : x; };
  await assert.rejects(d.backup(l), code('NET')); assert.equal(d.last, null);
  g.handle = real; await d.backup(l); assert.equal(g.live().length, 1); assert.ok(d.last);
});

test('الفولدر أو النسخة اتمسحوا من Drive', async () => {
  const { d, g, b, ledger, pass } = await setup(); await d.backup(await copy(await ledger())); assert.equal(await d.still(), true);
  const dir = [...g.files.values()].find(f => f.mimeType?.endsWith('folder')); for (const f of g.files.values()) f.trashed = true;
  assert.equal(await d.still(), false);
  b.do('collect', { merchantId: 'm1', amount: 100 });
  await assert.rejects(d.backup(await copy(await ledger())), code('BAD'), 'راح في فولدر في المهملات'); await d.backup(await copy(await ledger())); assert.equal(g.live().length, 1);
  g.files.clear(); assert.equal(await d.still(), false); assert.ok(dir);
  await d.backup(await copy(await ledger())); assert.equal(g.live().length, 1, 'الفولدر المحفوظ مش موجود: واحد جديد'); pass(1);
});

test('اللي بيفضل: 10 وواحدة كل شهر والأكبر، ودفتر تاني مابيتلمسش', () => {
  const at = (m, d) => `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T12:00:00Z`, L = [];
  for (let m = 1; m <= 6; m++) for (let d = 1; d <= 20; d++) L.push({ id: `${m}-${d}`, at: at(m, d), count: m * 100 + d, book: 'a', damaged: false });
  L.push({ id: 'big', at: at(3, 3), count: 9999, book: 'a', damaged: false }, { id: 'other', at: at(1, 1), count: 1, book: 'b', damaged: false });
  for (let d = 1; d <= 7; d++) L.push({ id: 'x' + d, at: at(7, d), count: 5, book: 'a', damaged: true });
  const gone = new Set(extra(L, 'a').map(c => c.id)), stay = L.filter(c => !gone.has(c.id)).map(c => c.id);
  assert.deepEqual(stay.sort(), ['1-20', '2-20', '3-20', '4-20', '5-20', ...Array.from({ length: 10 }, (_, i) => `6-${i + 11}`), 'big', 'other', 'x3', 'x4', 'x5', 'x6', 'x7'].sort());
});

test('25 نسخة ورا بعض على صفحات: بيفضل 10، وفشل التنضيف مابيفشّلش النسخة', async () => {
  const { d, g, b, ledger } = await setup(); g.page = 3;
  for (let i = 0; i < 25; i++) { b.do('collect', { merchantId: 'm1', amount: 100 }); await d.backup(await copy(await ledger())); }
  assert.equal(g.live().length, 10); assert.equal((await d.list())[0].count, (await ledger()).length);
  g.fail = ({ method }) => method === 'PATCH' ? bad(503, 'x') : undefined;
  b.do('collect', { merchantId: 'm1', amount: 100 }); await d.backup(await copy(await ledger())); assert.equal(d.last.tip, (await ledger()).at(-1).hash);
});

test('التالفة لوحدها: مابتتحسبش آخر نسخة، ومابتشيلش سليمة، وبترجع مع السليمة على موبايل جديد', async () => {
  const { d, g, b, ledger } = await setup(), good = await ledger(); await d.backup(await copy(good)); const last = d.last;
  const lostOne = b.do('collect', { merchantId: 'm1', amount: EGP(200) }); b.do('collect', { merchantId: 'm1', amount: EGP(50) });
  const hurt = (await ledger()).map(r => r.id === lostOne.id ? { ...r, amount: 1 } : r);
  await d.backup(await copy(hurt, true)); assert.deepEqual(d.last, last); assert.equal(g.live().length, 2);
  const L = await d.list(), f = await d.download(L.find(c => c.damaged)), ok = await d.download(L.find(c => !c.damaged));
  await assert.rejects(readBook(f), code('CHAIN')); await assert.rejects(readDamaged(ok), code('FILE'));
  const r = await planRecover(await readDamaged(f), ok); assert.equal(r.list.length, b.ledger.length - 1); assert.deepEqual(r.lost.map(x => x.why), ['damaged']);
});

test('وضع Testing في جوجل: معاد انتهاء الإذن معروف', async () => {
  const { d } = await setup({ testing: true }); assert.equal(new Date(d.until).toISOString().slice(0, 10), '2026-12-08');
  assert.equal((await setup()).d.until, null);
});
