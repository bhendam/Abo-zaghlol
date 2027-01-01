// هيكل البرنامج: بيفتح الدفتر مرة واحدة، ويشغّل الشاشات جواه، ومعاه النسخ والأسئلة وزرار الرجوع والتحديث.
import { openStore } from '../../src/store.js';
import * as derive from '../../src/derive.js';
import * as feed from '../../src/feed.js';
import * as feedBook from '../../src/feed-book.js';
import * as feedMonths from '../../src/feed-months.js';
import * as money from '../../src/money.js';
import { alerts } from '../../src/alerts.js';
import { exportBook } from '../../src/backup.js';
import { clientsTable } from '../../src/clients.js';
import { xlsx, workbook } from '../../src/xlsx.js';
import { exportSheets } from '../../src/export.js';
import { project } from './project.js';
import { confirmSteps, stepsOf } from './writer.js';
import { makeBook } from './book.js';
import { formal } from './words.js';
import * as figures from './figures.js';
import { shareFile, download, pickFile } from './files.js';
import { makeCloud } from './cloud.js';
import { boards, phone } from './phone.js';

const VERSION = '%VERSION%', NAME = '%NAME%';
const $ = s => document.querySelector(s), q = new URLSearchParams(location.search);
const sample = q.has('sample'), DB = sample ? 'daftar2-sample' : 'daftar2', KEY = (sample ? 'shader-sample-' : 'shader-');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = new Intl.NumberFormat('en-US'), num = v => nf.format(v);
const ops = n => n === 1 ? 'حركة واحدة' : n === 2 ? 'حركتين' : `${num(n)} ${n < 11 ? 'حركات' : 'حركة'}`;
// رجوع من صفحة جوجل: الرد بيتاخد من العنوان وبيتشال منه على طول
const here = new URL('./', location.href).href, reply = q.get('state') && (q.has('code') || q.has('error')) ? q : null;
// ربط Drive من تطبيق أندرويد: جوجل بترجّع على صفحة الموقع في كروم، والرد يتسلّم للتطبيق. الدفتر هنا مابيتفتحش
const handOver = !phone && reply?.get('state').startsWith('apk.') ? `intent://oauth?${reply}#Intent;scheme=shader;package=io.github.bhendam.shader;end` : null;
if (reply) history.replaceState(null, '', here);
const day = at => { const d = new Date(at); return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`; };
const stamp = at => { const d = new Date(at), h = d.getHours(); return `${day(at)} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`; };
const box = { get: k => localStorage.getItem(k === 'wal' ? KEY + 'wal' : k), set: (k, v) => { k = k === 'wal' ? KEY + 'wal' : k; v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } };

// آخر حفظة وصلت الدفتر، بره قاعدة البيانات: من غيرها القص من الآخر أو قاعدة فاضية مايبانوش عند الفتح
const TIP = KEY + 'tip', LOST = KEY + 'lost';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { box.set(k, v && JSON.stringify(v)); } catch { /* علامة بس، والدفتر نفسه محفوظ */ } };
let checked = false;
/* بعد المسح: كل اللي البرنامج ده كتبه على الجهاز للدفتر القديم، من مسودات وعلامات وتجاهل. العنوان مشترك مع البرنامج القديم،
   فمابيتلمسش غير أساميه هو. بيفضل: لون الشاشة، وربط Drive من غير آخر نسخة، لأنها بتاعت الدفتر اللي اتمسح */
const OURS = ['samak2-ig', 'samak2-odd', 'samak2-dash', 'samak2-form', 'samak2-prev'];
function clean() {
  const ui = read(KEY + 'ui'), drive = read(KEY + 'drive');
  for (const k of Object.keys(localStorage)) if (OURS.includes(k) || (k.startsWith(KEY) && !(KEY === 'shader-' && k.startsWith('shader-sample-')) && k !== KEY + 'drive')) localStorage.removeItem(k);
  if (ui?.mode) write(KEY + 'ui', { mode: ui.mode });
  if (drive) { const { last, gone, err, seen, ...link } = drive; if (link.refresh) write(KEY + 'drive', { ...link, linkedAt: Date.now() }); else localStorage.removeItem(KEY + 'drive'); }
}
// الشاشات بتحفظ مسودتها وهي بتتقفل، فبتتقفل كلها الأول
function closeViews() { for (const n of Object.keys(views)) { views[n].f.remove(); delete views[n]; delete waiting[n]; } }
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
    if (v === 'file') try { const was = st.ledger.at(-1)?.hash, f = await getFile(); if (f) await restoreText(f); if (f || st.ledger.at(-1)?.hash !== was) { if (st.ledger.at(-1)?.hash !== was) { if (!holds(m)) write(LOST, m); break; } } } catch (e) { console.error(e); await tellUser('لم تتم العملية', formal(e.message)); }
  }
  checked = true; mark();
}

let st, book, update = null, offline = null, persisted = false, asideN = 0;

/* ---- الأسئلة: حاجة واحدة قدام المستخدم. b: [قيمة، كلام، شكل]. الإلغاء بيرجّع null ---- */
let closeDlg = null;
// need: كلمة لازم تتكتب قبل ما الزرار الأول يشتغل
function ask({ t, x = '', html = '', b = [], no = 'إلغاء', need = '' }) {
  closeDlg?.(null);
  return new Promise(done => {
    const d = $('#dlg');
    d.innerHTML = `<section role="alertdialog" aria-modal="true" aria-label="${esc(t)}"><h2>${esc(t)}</h2>${x ? `<p>${esc(x)}</p>` : ''}${html}${need ? `<label class="nd">اكتب كلمة «${esc(need)}» للتأكيد<input autocomplete="off" autocapitalize="off" spellcheck="false"></label>` : ''}<div class="bs">${b.map(([v, l, c], i) => `<button ${need && !i ? 'disabled ' : ''}data-v="${esc(v)}" class="${c ?? (i ? '' : 'go')}">${esc(l)}</button>`).join('')}${no ? `<button data-no>${esc(no)}</button>` : ''}</div></section>`;
    d.hidden = false;
    const before = document.activeElement;
    closeDlg = v => { closeDlg = null; d.hidden = true; d.innerHTML = ''; d.onclick = null; before?.focus?.(); done(v); };
    d.onclick = e => { const k = e.target.closest('button'); if (k) closeDlg?.('no' in k.dataset ? null : k.dataset.v); };
    const word = need && d.querySelector('.nd input');
    if (word) word.oninput = () => { d.querySelector('.bs button').disabled = word.value.trim() !== need; };
    (word || d.querySelector('button'))?.focus();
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
function arm() { if (!armed && !phone) { // أندرويد بينده back بنفسه
  armed = true; history.pushState({ shader: 1 }, ''); } }
function back() {
  if (closeDlg) closeDlg(null);
  else if (views[now]?.api?.back()) return true;
  else if (now !== 'screens') show('screens');
  else return false;
  return true;
}
addEventListener('popstate', () => { armed = false; if (back()) arm(); });

/* ---- النسخ ---- */
const cloud = makeCloud({ store: () => st, box: localStorage, key: KEY + 'drive', sample, here, tag: phone ? 'apk.' : '', changed: () => soft(), recover: (text, from) => recoverWith(text, from), ui: { ask, tellUser, ops, stamp, esc, words: m => formal(m || '') } });
// النسخة بتترفع والمستخدم بيكتب: الشاشة المفتوحة تترسم تاني بس لو مافيش خانة مفتوحة، عشان الكيبورد مايقفلش
let seen = '';
function soft() {
  strip();
  const s = JSON.stringify([cloud.info(), cloud.status()]);
  if (s === seen) return;
  seen = s;
  for (const [n, v] of Object.entries(views)) if (v.api) {
    if (n !== now) v.stale = true;
    else if (!book.busy && !closeDlg && !/^(INPUT|TEXTAREA|SELECT)$/.test(v.f.contentDocument.activeElement?.tagName)) v.api.refresh();
  }
}
// ملف النسخة: من Drive لو مربوط، أو من الموبايل. بيتقري كله هنا، مضغوط أو لأ مهما كان اسمه
async function getFile() {
  if (cloud.linked) {
    const v = await ask({ t: 'استرجاع نسخة', b: [['drive', 'من Google Drive'], ['file', 'من ملف على الهاتف']] });
    if (!v) return null;
    if (v === 'drive') return cloud.pick();
  }
  const f = await pickFile($('#file'));
  return f && new Blob([await f.arrayBuffer()]);
}
const backup = () => { if (cloud.linked) return cloud.status(); const a = st.shared, b = cloud.status(); return b.at && (!a.at || b.at > a.at) ? b : a; };
let working = false;
const once = f => async (...a) => { if (working) return; working = true; try { return await f(...a); } catch (e) { console.error(e); await tellUser('لم تتم العملية', formal(e.message)); } finally { working = false; refreshAll(); } };
const backupNow = once(() => cloud.linked && st.ledger.length ? cloud.send() : saveFile());
const backupFile = once(() => saveFile());
async function saveFile() {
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
}
// ملفات Excel، بتتعمل على الهاتف نفسه
const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
async function giveXlsx(name, data, t, x) {
  const file = new File([data], `${sample ? 'تجربة-' : ''}${name}.xlsx`, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const how = await ask({ t, x, b: [['share', 'مشاركة'], ['save', 'تنزيل على الهاتف']] });
  if (how && (how === 'save' || await shareFile(file) === 'no')) await download(file);
}
const clientsFile = once(async () => {
  const t = clientsTable(st.state);
  if (!t.rows.length) return tellUser('لا يوجد عملاء');
  await giveXlsx(`عملاء-${isoDay()}`, xlsx({ name: 'العملاء', ...t }), 'ملف Excel بالعملاء', `عدد العملاء: ${num(t.rows.length)}.`);
});
/* ملف بيانات السمك أو العلف للتحليل. book: 'fish' أو 'feed'، و period: { from, to } */
let made = {};
function dataSheets(book, { from, to }) { // نفس الدفتر ونفس المدة = مابتتحسبش تاني
  const key = [book, from, to, isoDay()].join('|');
  if (made.ledger !== st.ledger || made.key !== key) made = { ledger: st.ledger, key, list: exportSheets(st.ledger, book, { from, to, today: isoDay() }) };
  return made.list;
}
const dataInfo = (book, period) => dataSheets(book, period).map(({ key, part, name, about, rows }) => ({ key, part, name, about, n: rows.length }));
const dataFile = once(async (book, period, keys) => {
  const L = dataSheets(book, period).filter(t => keys.includes(t.key) && t.rows.length), { from, to } = period, what = book === 'fish' ? 'السمك' : 'العلف';
  if (!L.length) return tellUser('لا يوجد ما يُستخرج', 'اختر ورقة فيها بيانات، أو مدة أطول.');
  await giveXlsx([what, from && `من-${from}`, `حتى-${to || isoDay()}`].filter(Boolean).join('-'), await workbook(L), `ملف Excel: ${what}`, `${L.length === 1 ? 'ورقة واحدة' : L.length === 2 ? 'ورقتان' : `${num(L.length)} ${L.length < 11 ? 'أوراق' : 'ورقة'}`}: ${L.map(t => t.name).join('، ')}.`);
});
/* رقم من جهات الاتصال: { name, phone } أو null. أندرويد بشاشته، وكروم على أندرويد بشاشته، وغير كده الزرار مابيظهرش */
const canPick = phone ? !!phone.contact : 'ContactsManager' in window && !!navigator.contacts?.select;
async function pickContact() {
  let c;
  if (phone) c = await phone.contact();
  else try {
    const [p] = await navigator.contacts.select(['name', 'tel']), T = [...new Set(p?.tel || [])];
    const i = T.length > 1 ? await ask({ t: 'اختر الرقم', b: T.map((t, i) => [i, t, '']) }) : 0;
    c = p && i !== null ? { name: p.name?.[0] || '', phone: T[i] || '' } : null;
  } catch (e) { console.warn('contacts', e); c = 'no'; }
  if (c === 'no') await tellUser('لم تُفتح جهات الاتصال', 'اكتب الرقم يدويًا.');
  else if (c && !c.phone) await tellUser('لا يوجد رقم لهذا الاسم', 'اكتب الرقم يدويًا.');
  return c?.phone ? c : null;
}
const TYPE = { sale: 'فاتورة بيع', collection: 'تحصيل', discount: 'خصم', forgive: 'سماح', farm_payment: 'دفع لمزرعة', driver_payment: 'دفع لسائق', driver_advance: 'سلفة سائق', factory_payment: 'دفع لمصنع ثلج', ice: 'ثلج', trip: 'رحلة', expense: 'مصروف مزرعة', company_expense: 'مصروف شركة', box: 'حركة بكش', box_swap: 'استبدال تالف', box_fix: 'تصحيح بكش', audit: 'جرد', settlement: 'تصفية', cycle_open: 'فتح دورة', opening_cash: 'رصيد افتتاحي', opening_box: 'بكش افتتاحي', entity: 'اسم', void: 'إلغاء', day_delivery: 'تسليم يوم', feed_bill: 'فاتورة علف', feed_line: 'بند علف', feed_batch: 'تشغيلة علف', feed_sale: 'توزيع علف', feed_return: 'مرتجع علف', feed_collection: 'دفعة عميل علف', feed_payment: 'دفع لمورد علف', feed_deduct: 'خصم علف', feed_close: 'إغلاق دورة علف', feed_order: 'طلب علف', feed_trip: 'رحلة علف', feed_waste: 'هالك خامات' };
const lostList = L => L.length ? `<ul>${L.slice(0, 20).map(r => `<li>${esc(r.date || '')} ${TYPE[r.type] || 'حركة'}${r.name ? ' ' + esc(r.name) : ''}${r.amount ? ' ' + num(r.amount / 100) : ''}</li>`).join('')}</ul>${L.length > 20 ? `<p>و${num(L.length - 20)} غيرها.</p>` : ''}` : '';
const broken = () => st.broken || st.health?.ok === false;
const restoreText = async text => {
  if (broken()) return recoverWith(text);
  const look = await st.inspectImport(text), f = look.file, dead = look.book !== st.ledger[0]?.id && st.wiped.findLast(w => w.book === look.book);
  if (dead && !await ask({ t: 'هذا دفتر ممسوح', x: `الملف من الدفتر الذي مسحته ${stamp(dead.at)}، وليس من الدفتر الحالي.`, b: [['y', 'متابعة الاسترجاع', 'no']], no: 'رجوع' })) return;
  if (look.mode === 'nothing') return tellUser('لا جديد في الملف', 'كل ما في الملف موجود في الدفتر.');
  const info = `الملف: ${ops(f.count ?? 0)}${f.last ? `، آخرها ${day(f.last)}` : ''}.\nالدفتر الحالي: ${ops(look.mine.count)}${look.mine.last ? `، آخرها ${day(look.mine.last)}` : ''}.`;
  if (look.mode === 'merge') {
    if (!await ask(look.mine.count ? { t: 'إضافة الناقص من الملف', x: info + '\nيُكمل الملف نفس الدفتر، ولا يُحذف شيء.', b: [['y', 'إضافة']] } : { t: 'استرجاع الدفتر', x: info.split('\n')[0], b: [['y', 'استرجاع']] })) return;
    const n = await st.importText(text);
    await st.checking;
    return tellUser('تم الاسترجاع', look.mine.count ? `أُضيفت ${ops(n)}.` : `الدفتر الآن: ${ops(n)}.`);
  }
  if (!await ask({ t: st.ledger.length ? 'استبدال الدفتر الحالي' : 'استرجاع الدفتر', x: info + (look.leaving ? `\n${ops(look.leaving)} في الدفتر الحالي غير موجودة في الملف، وستخرج من الحسابات. تبقى محفوظة في «نسخ مستبدلة».` : ''), b: [['y', st.ledger.length ? 'استبدال' : 'استرجاع', look.leaving ? 'no' : 'go']] })) return;
  await st.replaceBook(text, { accept: look.leaving });
  return tellUser('تم الاسترجاع', `الدفتر الآن: ${ops(st.ledger.length)}.`);
};
async function recoverWith(text, from) {
  const r = await st.inspectRecover(text, { from }), lost = r.lost.length + r.missing;
  if (!await ask({ t: 'إصلاح الدفتر', x: `يرجع الدفتر بـ ${ops(r.list.length)}.${lost ? `\nيُفقد ${ops(lost)}، وتُكتب من جديد:` : '\nلا يُفقد شيء.'}`, html: lostList(r.lost.flatMap(l => l.recs)), b: [['y', 'إصلاح']] })) return;
  await st.recover(text, { accept: lost, from });
  return tellUser('تم الإصلاح', from ? `الدفتر الآن: ${ops(st.ledger.length)}.` : 'الدفتر القديم محفوظ في «نسخ مستبدلة».');
}
const restore = once(async () => {
  if (!st.canWrite) return tellUser('غير متاح', 'البرنامج مفتوح في مكان آخر.');
  const f = await getFile();
  if (f) await restoreText(f);
});
// مسح كل البيانات: سؤال بالأعداد، وبعده كلمة تتكتب. القديم بيفضل على الهاتف في «نسخ مستبدلة»
const wipe = once(async () => {
  if (sample || !st.canWrite) return tellUser('غير متاح', sample ? 'هذا دفتر التجربة.' : 'البرنامج مفتوح في مكان آخر.');
  if (!st.ledger.length) return tellUser('الدفتر فارغ', 'لا يوجد ما يُمسح.');
  const L = st.ledger.map(r => r.date).filter(Boolean).sort();
  if (!await ask({ t: 'مسح كل البيانات', x: `يُمسح دفتر السمك ودفتر العلف معًا: الأسماء والعمليات والأرصدة والإعدادات والمسودات.\nالدفتر الحالي: ${ops(st.ledger.length)}، من ${day(L[0])} إلى ${day(L.at(-1))}.\n\nيبدأ البرنامج بعدها بدفتر فارغ.`, b: [['y', 'متابعة', 'no']], no: 'رجوع' })) return;
  const n = st.ledger.length;
  if (!await ask({ t: 'تأكيد المسح', x: `تبقى صورة من الدفتر الممسوح على هذا الهاتف في «نسخ مستبدلة».${cloud.linked ? '\nربط Google Drive يبقى، ونسخ الدفتر الممسوح تبقى هناك باسم «دفتر ممسوح».' : ''}`, need: 'مسح', b: [['y', 'مسح كل البيانات', 'no']], no: 'رجوع' })) return;
  try { if (book.busy) throw Object.assign(new Error('توجد عملية قيد الحفظ. حاول مرة أخرى.'), { code: 'BUSY' }); await st.wipe({ accept: n }); } catch (e) { return tellUser('لم يتم المسح', `${formal(e.message)}\nلم يتغيّر شيء.`); }
  leave();
});
// المسح تمّ هنا أو في تبويب تاني: اقفل الشاشات وافتح من الأول، والفتح هو اللي بينضّف
let leaving = false;
function leave() { if (leaving) return; leaving = true; closeViews(); clean(); location.replace(here); }
const asides = once(async () => {
  const L = await st.asides();
  const v = await ask({ t: 'نسخ مستبدلة', x: 'دفاتر خرجت من الحسابات بعد مسح أو استرجاع أو إصلاح.', html: L.map((a, i) => `<div class="rw"><span>${day(a.at)} · ${ops(a.count)}</span><button data-v="${i}">حفظ في ملف</button></div>`).join(''), b: [], no: 'إغلاق' });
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
  const w = cloud.warn(); if (w) R.push(w);
  if (sample) R.push(['', 'دفتر تجربة، بيانات متخيّلة', 'real', 'خروج']);
  $('#strip').innerHTML = R.map(([c, t, a, l]) => `<div class="${c}" role="status"><span>${t}</span>${a ? `<button data-a="${a}">${l}</button>` : ''}</div>`).join('');
}
$('#strip').onclick = e => ({ drive: once(cloud.fix), reload: () => location.reload(), real: () => openSample(false), lost: once(async () => {
  const m = read(LOST), v = await ask({ t: 'حركات مفقودة من الدفتر', x: `حفظ ${day(m.at)} كان فيه ${ops(m.n)}.`, b: [['file', 'استرجاع نسخة'], ['hide', 'لا توجد نسخة، إخفاء التنبيه', 'no']] });
  if (v === 'hide') { write(LOST, null); strip(); }
  if (v === 'file') { const f = await getFile(); if (f) await restoreText(f); strip(); }
}), fix: once(async () => {
  const how = await ask({ t: 'إصلاح الدفتر', x: 'الأفضل إصلاحه بآخر نسخة محفوظة.', b: [['file', 'اختيار نسخة محفوظة'], ...(st.broken ? [] : [['self', 'إصلاح بدون نسخة']])] });
  if (how === 'self') return recoverWith();
  if (how === 'file') { const f = await getFile(); if (f) return recoverWith(f); }
}) })[e.target.dataset.a]?.();
function openSample(on) { const u = new URL(location.href); u.search = on ? '?sample' : ''; location.replace(u); }

const HOST = window.HOST = {
  version: VERSION, name: NAME, sample, key: KEY, project, stepsOf, confirmSteps, commissionOf: money.commissionOf,
  engine: { ...derive, ...feed, ...feedBook, ...feedMonths, ...money, alerts }, figures, ask, show, backup, backupNow, backupFile, restore, wipe, cloud: { info: cloud.info, connect: once(cloud.connect), unlink: once(cloud.unlink) }, asides, openSample, api: n => views[n]?.api, guard: arm, shareFile, download, theme,
  clientsFile, dataInfo, dataFile, canPick, pickContact,
  loaded: load, // شاشة تجهز من غير ما تظهر
  words: e => formal(e.message),
  run: async (steps, from) => { try { return await book.run(steps, { from }); } catch (e) { if (typeof e.code !== 'string') { console.error(e); throw Object.assign(new Error('لم تُحفظ العملية. حاول مرة أخرى.'), { code: 'WRITE' }); } e.message = formal(e.message || ''); throw e; } },
  get book() { return book; }, get store() { return st; },
  info: () => ({ app: !!phone, hide: hidden(), persisted, update: !!update, offline, asides: asideN }),
  update: () => { if (book.busy) return; if (phone) return phone.update(update); update?.postMessage('update'); },
  pin: once(async key => { if (await phone.pin(key) === 'no') await tellUser('أضف الودجت يدويًا', 'اضغط مطولًا على الشاشة الرئيسية، ثم اختر الأدوات (Widgets)، ثم الشادر.'); }),
  back, wake, hideMoney(on) { box.set(KEY + 'hide', on ? '1' : null); widgets(); },
  // نسخ والتطبيق مقفول، أو مفتوح ورا
  quiet: async () => { try { await cloud.quiet(); } finally { phone.quietDone(); } },
  ready(name, api) { const v = views[name]; v.api = api; theme(); v.ok(api); },
};
const refreshAll = (from) => { for (const [n, v] of Object.entries(views)) if (v.api && n !== from) { if (n === now) v.api.refresh(); else v.stale = true; } };

/* البرنامج مفتوح واليوم اتغيّر: الشاشات تترسم على اليوم الجديد */
let calDay = new Date().toDateString();
const newDay = () => { const d = new Date().toDateString(); if (d === calDay || !book || book.busy) return; calDay = d; refreshAll(); };
setInterval(newDay, 20e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { newDay(); if (st) widgets(); } });

/* ---- تطبيق أندرويد: الودجتين، والفتح منهم، والنسخ وهو مقفول ---- */
const hidden = () => !!box.get(KEY + 'hide');
const daysOf = n => n === 1 ? 'يوم' : n === 2 ? 'يومين' : `${num(n)} ${n < 11 ? 'أيام' : 'يومًا'}`;
function widgets() {
  if (!phone || sample || !checked || st.broken) return;
  const d = new Date();
  phone.widgets(boards({ state: st.state, ages: st.buyerAges(), hide: hidden(), days: daysOf, at: `آخر تحديث ${d.getDate()}/${d.getMonth() + 1} ${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'ص' : 'م'}` }));
}
// coll|رقم المبيع تحصيل · st|رقم المبيع كشفه · buyers المبايع · orders طلبات العلف. الحفظ من نفس شاشة كل يوم
let opened = false;
async function wake() { if (!opened) return; const w = phone.take(); if (w) await go(w); }
async function go(where) {
  if (closeDlg || sample) return;
  const [what, id] = where.split('|');
  if (now === 'screens' && what !== 'orders' && views.screens.api.unsaved()) {
    if (!await ask({ t: 'لديك عملية لم تُحفظ', x: 'الفتح من الودجت يغلقها دون حفظ.', b: [['y', 'إغلاقها والمتابعة', 'no']], no: 'العودة إلى العملية' })) return;
    views.screens.f.contentDocument.activeElement?.blur(); // الخانة المفتوحة بتفضل بكلامها القديم
  }
  if (what === 'orders') return show('feed', a => a.go('ord'));
  if (id && st.state.idx.entities.get(id)?.kind !== 'merchant') return;
  if (what === 'coll' && id) return show('screens', a => a.open('go', 'coll|a|' + id, ''));
  if (what === 'st' && id) return show('reports', a => a.open('st', id, 'screens'));
  if (what === 'buyers') return show('reports', a => a.open('tab', 'kk', ''));
}
async function newest() { const v = await phone.newest(); if (v) { update = v; views[now]?.api?.refresh?.(); } }
// من غير شاشات ولا أسئلة. دفتر ناقص عن آخر حفظة مابيترفعش، المستخدم يشوفه الأول
async function quietly() {
  try {
    st = await openStore({ name: DB });
    await st.checking;
    const m = read(TIP);
    if (st.canWrite && !st.broken && (!m || holds(m))) await cloud.quiet();
  } finally { phone.quietDone(); }
}

/* ---- الفتح ---- */
async function boot() {
  if (!phone) worker();
  st = await openStore({ name: DB });
  const wiped = st.cleaning;
  if (wiped) { clean(); if (st.canWrite) await st.wipeDone(); }
  book = makeBook(st, box);
  if (sample && !st.ledger.length && st.canWrite) { $('#sp').textContent = 'تجهيز دفتر التجربة'; const { fillSample } = await import('./sample.js'); await fillSample(st, stepsOf); }
  if (st.canWrite) await missing();
  const r = await book.recover();
  book.onChange(({ from }) => { strip(); refreshAll(from); widgets(); setTimeout(cloud.tick, 1500); });
  let was = ''; // أي تغيير في حالة الدفتر نفسها، مش حركة
  st.onChange(() => { if (st.cleaning) return leave(); if (st.canWrite && !checked && !closeDlg) missing().then(strip); mark(); const s = [st.canWrite, st.closed, st.broken, st.health?.ok, st.shared.at].join(); if (s !== was) { was = s; strip(); if (!book.busy) refreshAll(); } });
  strip();
  st.persisting.then(v => { persisted = v || !!phone; }); // تخزين التطبيق مابيتمسحش لوحده
  st.asides().then(L => { asideN = L.length; });
  let last = ''; try { last = localStorage.getItem(KEY + 'last'); } catch { /* أول مرة */ }
  await show('screens');
  widgets();
  if (last === 'feed') await show('feed'); // يفتح على آخر قسم: السمك أو العلف
  $('#splash').remove();
  if (wiped) await tellUser('تم المسح', 'الدفتر الآن فارغ. ابدأ من «بدء الدفتر» في الرئيسية: الأسماء والأرصدة الافتتاحية.');
  if (r.lost) await tellUser('عملية لم تُحفظ', 'آخر عملية قبل إغلاق البرنامج لم تُحفظ. راجعها واكتبها من جديد.');
  if (reply && await cloud.back(reply) === 'restore') await once(async () => { const f = await cloud.pick(); if (f) await restoreText(f); })();
  if (phone) { opened = true; await wake(); newest(); setInterval(newest, 12 * 3600e3); }
  cloud.tick();
  addEventListener('online', cloud.online);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) cloud.tick(); });
  setInterval(cloud.tick, 5 * 60e3);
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
if (handOver) {
  $('#sp').textContent = 'تمت الموافقة. ارجع إلى تطبيق الشادر لإكمال الربط.';
  const a = document.createElement('a'); a.className = 'go'; a.href = handOver; a.textContent = 'فتح تطبيق الشادر'; $('#splash').append(a);
} else if (phone && q.has('quiet')) quietly().catch(console.error);
else boot().catch(e => {
  console.error(e);
  $('#sp').textContent = formal(e.message || '') || 'لم يفتح البرنامج.';
  const b = document.createElement('button'); b.textContent = 'فتح من جديد'; b.onclick = () => location.reload(); $('#splash')?.append(b);
});
