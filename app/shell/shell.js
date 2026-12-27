// هيكل البرنامج: بيفتح الدفتر مرة واحدة، ويشغّل الشاشات جواه، ومعاه النسخ والأسئلة وزرار الرجوع والتحديث.
import { openStore } from '../../src/store.js';
import * as derive from '../../src/derive.js';
import * as feed from '../../src/feed.js';
import * as feedBook from '../../src/feed-book.js';
import * as feedMonths from '../../src/feed-months.js';
import * as money from '../../src/money.js';
import { alerts } from '../../src/alerts.js';
import { exportBook } from '../../src/backup.js';
import { project } from './project.js';
import { confirmSteps, stepsOf } from './writer.js';
import { makeBook } from './book.js';
import { formal } from './words.js';
import * as figures from './figures.js';
import { shareFile, download, pickFile } from './files.js';

const VERSION = '%VERSION%', NAME = '%NAME%';
const $ = s => document.querySelector(s), q = new URLSearchParams(location.search);
const sample = q.has('sample'), DB = sample ? 'daftar2-sample' : 'daftar2', KEY = (sample ? 'shader-sample-' : 'shader-');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('en-US'), num = v => nf.format(v);
const ops = n => n === 1 ? 'حركة واحدة' : n === 2 ? 'حركتين' : `${num(n)} ${n < 11 ? 'حركات' : 'حركة'}`;
const day = at => { const d = new Date(at); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
const box = { get: k => localStorage.getItem(k === 'wal' ? KEY + 'wal' : k), set: (k, v) => { k = k === 'wal' ? KEY + 'wal' : k; v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } };

// آخر حفظة وصلت الدفتر، بره قاعدة البيانات: من غيرها القص من الآخر أو قاعدة فاضية مايبانوش عند الفتح
const TIP = KEY + 'tip', LOST = KEY + 'lost';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { box.set(k, v && JSON.stringify(v)); } catch { /* علامة بس، والدفتر نفسه محفوظ */ } };
let checked = false;
const holds = m => st.ledger.some(r => r.hash === m.hash);
function mark() {
  if (!checked || !st.canWrite || st.broken) return;
  const l = st.ledger.at(-1), lost = read(LOST);
  if (lost && holds(lost)) write(LOST, null);
  if (read(TIP)?.hash !== l?.hash) write(TIP, l ? { n: st.ledger.length, hash: l.hash, at: Date.now() } : null);
}
// عند الفتح: اللي كان محفوظ آخر مرة لسه موجود؟ لو لأ، يتقال قبل أي تسجيل فوقه
async function missing() {
  const m = read(TIP);
  while (m && !st.broken && !holds(m)) {
    const empty = !st.ledger.length;
    const v = await ask({ t: empty ? 'الدفتر غير موجود على الهاتف' : 'حركات ناقصة من الدفتر', x: `آخر حفظ ${day(m.at)} كان فيه ${ops(m.n)}، و${empty ? 'الدفتر الآن فارغ' : `الموجود الآن ${ops(st.ledger.length)}`}.\nاسترجع آخر نسخة محفوظة قبل أي تسجيل جديد.`, b: [['file', 'استرجاع نسخة'], ['go', empty ? 'البدء بدفتر فارغ' : 'المتابعة بدونها', 'no']], no: '' });
    if (v === 'go') { write(LOST, m); break; }
    if (v === 'file') try { const f = await pickFile($('#file')), was = st.ledger.at(-1)?.hash; if (f) { await restoreText(/\.gz$/i.test(f.name) ? f : await f.text()); if (st.ledger.at(-1)?.hash !== was) { if (!holds(m)) write(LOST, m); break; } } } catch (e) { console.error(e); await tellUser('لم تتم العملية', formal(e.message)); }
  }
  checked = true; mark();
}

let st, book, update = null, offline = null, persisted = false, asideN = 0;

/* ---- الأسئلة: حاجة واحدة قدام المستخدم. b: [قيمة، كلام، شكل]. الإلغاء بيرجّع null ---- */
let closeDlg = null;
function ask({ t, x = '', html = '', b = [], no = 'إلغاء' }) {
  closeDlg?.(null);
  return new Promise(done => {
    const d = $('#dlg');
    d.innerHTML = `<section role="alertdialog" aria-modal="true" aria-label="${esc(t)}"><h2>${esc(t)}</h2>${x ? `<p>${esc(x)}</p>` : ''}${html}<div class="bs">${b.map(([v, l, c], i) => `<button data-v="${esc(v)}" class="${c ?? (i ? '' : 'go')}">${esc(l)}</button>`).join('')}${no ? `<button data-no>${esc(no)}</button>` : ''}</div></section>`;
    d.hidden = false;
    const before = document.activeElement;
    closeDlg = v => { closeDlg = null; d.hidden = true; d.innerHTML = ''; d.onclick = null; before?.focus?.(); done(v); };
    d.onclick = e => { const k = e.target.closest('button'); if (k) closeDlg?.('no' in k.dataset ? null : k.dataset.v); };
    d.querySelector('button')?.focus();
    arm();
  });
}
const tellUser = (t, x = '') => ask({ t, x, b: [['ok', 'تم']], no: '' });

/* ---- الشاشات: كل واحدة في إطار، وبتتفتح مرة وتفضل ---- */
const views = {}, waiting = {};
let now = 'screens';
function load(name) {
  if (!views[name]) {
    const f = document.createElement('iframe');
    f.title = NAME; f.src = name + '.html';
    views[name] = { f, api: null, stale: false };
    waiting[name] = new Promise(ok => { views[name].ok = ok; });
    $('#views').append(f);
  }
  return waiting[name];
}
async function show(name, how) {
  const api = await load(name), v = views[name];
  if (v.stale) { v.stale = false; api.refresh(); }
  how?.(api);
  if (now !== name) views[now]?.f.classList.remove('on');
  now = name;
  if (name !== 'reports') try { localStorage.setItem(KEY + 'last', name); } catch { /* مش مهم */ }
  v.f.classList.add('on');
  v.f.contentWindow.focus();
  theme();
  setTimeout(() => ['reports', 'feed'].forEach(load), 400);
}
const theme = pick => { let m = pick ?? ''; if (pick === undefined) try { m = JSON.parse(localStorage.getItem(KEY + 'ui'))?.mode || ''; } catch { /* أول مرة */ } document.documentElement.dataset.m = m; for (const [n, v] of Object.entries(views)) if (n !== 'screens' && v.api) v.api.mode?.(m); };

/* ---- زرار الرجوع: مدخل واحد في التاريخ بيتجدد. الإطار المفتوح يقفل اللي عنده الأول ---- */
let armed = false;
function arm() { if (!armed) { armed = true; history.pushState({ shader: 1 }, ''); } }
addEventListener('popstate', () => {
  armed = false;
  if (closeDlg) { closeDlg(null); return arm(); }
  const v = views[now];
  if (v?.api?.back()) return arm();
  if (now !== 'screens') { show('screens'); return arm(); }
});

/* ---- النسخ ---- */
const backup = () => { const a = st.shared, b = st.backup; return b.at && (!a.at || b.at > a.at) ? b : a; };
let working = false;
const once = f => async (...a) => { if (working) return; working = true; try { return await f(...a); } catch (e) { console.error(e); await tellUser('لم تتم العملية', formal(e.message)); } finally { working = false; refreshAll(); } };
const backupNow = once(async () => {
  if (!st.ledger.length) return tellUser('الدفتر فارغ', 'لا يوجد ما يُحفظ.');
  const { token, damaged } = await st.prepareBackup(), at = new Date(), p = n => String(n).padStart(2, '0');
  // نص عادي بامتداد txt: قايمة المشاركة في أندرويد بترفض gz و json
  const file = new File([exportBook(st.ledger, { damaged: damaged || undefined })], `${sample ? 'تجربة-' : ''}shader-${at.getFullYear()}-${p(at.getMonth() + 1)}-${p(at.getDate())}-${p(at.getHours())}${p(at.getMinutes())}${damaged ? '-damaged' : ''}.txt`, { type: 'text/plain' });
  const how = await ask({ t: 'حفظ نسخة احتياطية', x: `${ops(st.ledger.length)} في ملف واحد. احفظه في مكان غير هذا الهاتف.${damaged ? '\nالدفتر فيه جزء تالف، والملف معلّم بذلك.' : ''}`, b: [['share', 'مشاركة: Drive أو واتساب'], ['save', 'تنزيل على الهاتف']] });
  if (!how) return;
  let sent = how === 'share' ? await shareFile(file) : 'no';
  if (sent === 'off') return;
  if (sent === 'ok' && !await ask({ t: 'هل وصل الملف؟', x: `تأكد من وجود «${file.name}» في Drive أو في محادثة واتساب.`, b: [['y', 'نعم، وصل']], no: 'لا' })) return;
  if (sent === 'no') {
    download(file);
    if (!await ask({ t: 'هل نزل الملف؟', x: `${how === 'share' ? 'المشاركة غير متاحة هنا، فنزل الملف على الهاتف.\n' : ''}تأكد من وجود «${file.name}» في التنزيلات.`, b: [['y', 'نعم، الملف موجود']], no: 'لا' })) return;
  }
  await st.confirmBackup(token, 'share');
});
const TYPE = { sale: 'فاتورة بيع', collection: 'تحصيل', discount: 'خصم', forgive: 'سماح', farm_payment: 'دفع لمزرعة', driver_payment: 'دفع لسائق', driver_advance: 'سلفة سائق', factory_payment: 'دفع لمصنع ثلج', ice: 'ثلج', trip: 'رحلة', expense: 'مصروف مزرعة', company_expense: 'مصروف شركة', box: 'حركة بكش', box_swap: 'استبدال تالف', box_fix: 'تصحيح بكش', audit: 'جرد', settlement: 'تصفية', cycle_open: 'فتح دورة', opening_cash: 'رصيد افتتاحي', opening_box: 'بكش افتتاحي', entity: 'اسم', void: 'إلغاء', day_delivery: 'تسليم يوم', feed_bill: 'فاتورة علف', feed_line: 'بند علف', feed_batch: 'تشغيلة علف', feed_sale: 'توزيع علف', feed_return: 'مرتجع علف', feed_collection: 'دفعة عميل علف', feed_payment: 'دفع لمورد علف', feed_deduct: 'خصم علف', feed_close: 'إغلاق دورة علف', feed_order: 'طلب علف', feed_trip: 'رحلة علف', feed_waste: 'هالك خامات' };
const lostList = L => L.length ? `<ul>${L.slice(0, 20).map(r => `<li>${esc(r.date || '')} ${TYPE[r.type] || 'حركة'}${r.name ? ' ' + esc(r.name) : ''}${r.amount ? ' ' + num(r.amount / 100) : ''}</li>`).join('')}</ul>${L.length > 20 ? `<p>و${num(L.length - 20)} غيرها.</p>` : ''}` : '';
const broken = () => st.broken || st.health?.ok === false;
const restoreText = async text => {
  if (broken()) return recoverWith(text);
  const look = await st.inspectImport(text), f = look.file;
  if (look.mode === 'nothing') return tellUser('لا جديد في الملف', 'كل ما في الملف موجود في الدفتر.');
  const info = `الملف: ${ops(f.count ?? 0)}${f.last ? `، آخرها ${day(f.last)}` : ''}.\nالدفتر الحالي: ${ops(look.mine.count)}${look.mine.last ? `، آخرها ${day(look.mine.last)}` : ''}.`;
  if (look.mode === 'merge') {
    if (!await ask({ t: 'إضافة الناقص من الملف', x: info + '\nيُكمل الملف نفس الدفتر، ولا يُحذف شيء.', b: [['y', 'إضافة']] })) return;
    const n = await st.importText(text);
    await st.checking;
    return tellUser('تم الاسترجاع', `أُضيفت ${ops(n)}.`);
  }
  if (!await ask({ t: st.ledger.length ? 'استبدال الدفتر الحالي' : 'استرجاع الدفتر', x: info + (look.leaving ? `\n${ops(look.leaving)} في الدفتر الحالي غير موجودة في الملف، وستخرج من الحسابات. تبقى محفوظة في «نسخ مستبدلة».` : ''), b: [['y', st.ledger.length ? 'استبدال' : 'استرجاع', look.leaving ? 'no' : 'go']] })) return;
  await st.replaceBook(text, { accept: look.leaving });
  return tellUser('تم الاسترجاع', `الدفتر الآن: ${ops(st.ledger.length)}.`);
};
async function recoverWith(text) {
  const r = await st.inspectRecover(text), lost = r.lost.length + r.missing;
  if (!await ask({ t: 'إصلاح الدفتر', x: `يرجع الدفتر بـ ${ops(r.list.length)}.${lost ? `\nيُفقد ${ops(lost)}، وتُكتب من جديد:` : '\nلا يُفقد شيء.'}`, html: lostList(r.lost.flatMap(l => l.recs)), b: [['y', 'إصلاح']] })) return;
  await st.recover(text, { accept: lost });
  return tellUser('تم الإصلاح', 'الدفتر القديم محفوظ في «نسخ مستبدلة».');
}
const restore = once(async () => {
  if (!st.canWrite) return tellUser('غير متاح', 'البرنامج مفتوح في مكان آخر.');
  const f = await pickFile($('#file'));
  if (f) await restoreText(/\.gz$/i.test(f.name) ? f : await f.text());
});
const asides = once(async () => {
  const L = await st.asides();
  const v = await ask({ t: 'نسخ مستبدلة', x: 'دفاتر خرجت من الحسابات بعد استرجاع أو إصلاح.', html: L.map((a, i) => `<div class="rw"><span>${day(a.at)} · ${ops(a.count)}</span><button data-v="${i}">حفظ في ملف</button></div>`).join(''), b: [], no: 'إغلاق' });
  if (v === null) return;
  const file = new File([L[+v].text], `shader-old-${L[+v].at.slice(0, 10)}.txt`, { type: 'text/plain' });
  if (await shareFile(file) === 'no') download(file);
});

/* ---- الشريط اللي فوق: حالات لازم تتشاف ---- */
function strip() {
  const R = [];
  if (st.closed) R.push(['bad', 'فُتحت نسخة أحدث من البرنامج. أغلق هذه وافتحه من جديد.', 'reload', 'فتح']);
  else if (!st.canWrite) R.push(['', 'البرنامج مفتوح في مكان آخر. هذه للقراءة فقط.']);
  if (broken()) R.push(['bad', st.broken ? 'الدفتر تالف ولا يُقرأ. استرجع آخر نسخة.' : 'جزء من الدفتر تالف. التسجيل مستمر.', 'fix', 'إصلاح']);
  if (checked && read(LOST)) R.push(['bad', 'توجد حركات مفقودة من الدفتر.', 'lost', 'استرجاع']);
  if (sample) R.push(['', 'دفتر تجربة، بيانات متخيّلة', 'real', 'خروج']);
  $('#strip').innerHTML = R.map(([c, t, a, l]) => `<div class="${c}" role="status"><span>${t}</span>${a ? `<button data-a="${a}">${l}</button>` : ''}</div>`).join('');
}
$('#strip').onclick = e => ({ reload: () => location.reload(), real: () => openSample(false), lost: once(async () => {
  const m = read(LOST), v = await ask({ t: 'حركات مفقودة من الدفتر', x: `حفظ ${day(m.at)} كان فيه ${ops(m.n)}.`, b: [['file', 'استرجاع نسخة'], ['hide', 'لا توجد نسخة، إخفاء التنبيه', 'no']] });
  if (v === 'hide') { write(LOST, null); strip(); }
  if (v === 'file') { const f = await pickFile($('#file')); if (f) { await restoreText(/\.gz$/i.test(f.name) ? f : await f.text()); strip(); } }
}), fix: once(async () => {
  const how = await ask({ t: 'إصلاح الدفتر', x: 'الأفضل إصلاحه بآخر نسخة محفوظة.', b: [['file', 'اختيار نسخة محفوظة'], ...(st.broken ? [] : [['self', 'إصلاح بدون نسخة']])] });
  if (how === 'self') return recoverWith();
  if (how === 'file') { const f = await pickFile($('#file')); if (f) return recoverWith(/\.gz$/i.test(f.name) ? f : await f.text()); }
}) })[e.target.dataset.a]?.();
function openSample(on) { const u = new URL(location.href); u.search = on ? '?sample' : ''; location.replace(u); }

const HOST = window.HOST = {
  version: VERSION, name: NAME, sample, key: KEY, project, stepsOf, confirmSteps, commissionOf: money.commissionOf,
  engine: { ...derive, ...feed, ...feedBook, ...feedMonths, ...money, alerts }, figures, ask, show, backup, backupNow, restore, asides, openSample, api: n => views[n]?.api, guard: arm, shareFile, download, theme,
  loaded: load, // شاشة تجهز من غير ما تظهر
  words: e => formal(e.message),
  run: async (steps, from) => { try { return await book.run(steps, { from }); } catch (e) { if (typeof e.code !== 'string') { console.error(e); throw Object.assign(new Error('لم تُحفظ العملية. حاول مرة أخرى.'), { code: 'WRITE' }); } e.message = formal(e.message || ''); throw e; } },
  get book() { return book; }, get store() { return st; },
  info: () => ({ persisted, update: !!update, offline, asides: asideN }),
  update: () => { if (book.busy) return; update?.postMessage('update'); },
  ready(name, api) { const v = views[name]; v.api = api; theme(); v.ok(api); },
};
const refreshAll = (from) => { for (const [n, v] of Object.entries(views)) if (v.api && n !== from) { if (n === now) v.api.refresh(); else v.stale = true; } };

/* البرنامج مفتوح واليوم اتغيّر: الشاشات تترسم على اليوم الجديد */
let calDay = new Date().toDateString();
const newDay = () => { const d = new Date().toDateString(); if (d === calDay || !book || book.busy) return; calDay = d; refreshAll(); };
setInterval(newDay, 20e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) newDay(); });

/* ---- الفتح ---- */
async function boot() {
  worker();
  st = await openStore({ name: DB });
  book = makeBook(st, box);
  if (sample && !st.ledger.length && st.canWrite) { $('#sp').textContent = 'تجهيز دفتر التجربة'; const { fillSample } = await import('./sample.js'); await fillSample(st, stepsOf); }
  if (st.canWrite) await missing();
  const r = await book.recover();
  book.onChange(({ from }) => { strip(); refreshAll(from); });
  let was = ''; // أي تغيير في حالة الدفتر نفسها، مش حركة
  st.onChange(() => { if (st.canWrite && !checked && !closeDlg) missing().then(strip); mark(); const s = [st.canWrite, st.closed, st.broken, st.health?.ok, st.backup.at, st.shared.at].join(); if (s !== was) { was = s; strip(); if (!book.busy) refreshAll(); } });
  strip();
  st.persisting.then(v => { persisted = v; });
  st.asides().then(L => { asideN = L.length; });
  let last = ''; try { last = localStorage.getItem(KEY + 'last'); } catch { /* أول مرة */ }
  await show('screens');
  if (last === 'feed') await show('feed'); // يفتح على آخر قسم: السمك أو العلف
  $('#splash').remove();
  if (r.lost) await tellUser('عملية لم تُحفظ', 'آخر عملية قبل إغلاق البرنامج لم تُحفظ. راجعها واكتبها من جديد.');
}
async function worker() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  let going = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if ((had || update) && !going) { going = true; location.reload(); } });
  navigator.serviceWorker.addEventListener('message', e => { if (e.data && 'offline' in e.data) offline = e.data.offline; });
  try {
    const reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
    const seen = w => { if (w && navigator.serviceWorker.controller) { update = w; views[now]?.api?.refresh?.(); } };
    seen(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') seen(w); }); });
    (await navigator.serviceWorker.ready).active.postMessage('check');
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  } catch (e) { console.warn('sw', e); }
}
boot().catch(e => {
  console.error(e);
  $('#sp').textContent = formal(e.message || '') || 'لم يفتح البرنامج.';
  const b = document.createElement('button'); b.textContent = 'فتح من جديد'; b.onclick = () => location.reload(); $('#splash')?.append(b);
});
