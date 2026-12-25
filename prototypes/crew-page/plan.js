// «اكتب السيناريو»: the owner writes the tester's next day. Saving writes the same object twice, to day/request (the newest) and day/request-<id> (kept, so it can be played again).
// {v:2, id, name, savedAt, perDay:true, price, settle: after|daily|none, farms:[{name, days, out, via: here|phone}], drivers:[name], buyers:[{name, took, collect:{kind: all|part|none, amount}, returned:{kind: all|short|damaged, short, damaged}}], note, summary, invented:true}
// All farms start on the same day; out, took, amount, short and damaged are for one day.
{
const NAMES = {
  farms: ['الحاج سيد الغرباوي', 'عم لبيب الشناوي', 'أم كريم', 'المعلم زكي البحر', 'حمدي النجدي', 'شعبان أبو النور'],
  drivers: ['عوض الصغير', 'منصور', 'حربي', 'كمال الدقاق', 'بدوي', 'سعد الأسمر', 'رضا الجمل', 'عيد حمودة'],
  buyers: ['المعلم نوح', 'الحاجة سنية', 'برهام الفران', 'عبده الكاشف', 'المعلم شحتة', 'صفوت النجار', 'أم هاني', 'جابر السقا', 'الحاج مرسي', 'فتحي العطار', 'ربيع الحلو', 'سلامة المنشاوي'] };
const LIMIT = { farms: 6, drivers: 8, buyers: 12 }, MOST = 7, TITLE = { farms: 'مزارع', drivers: 'سواقين', buyers: 'مبايع' };
const ar = n => Number(n).toLocaleString('ar-EG'), num = s => { const n = parseInt(String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? Math.min(n, 9999999) : 0; };
const word = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : `${ar(n)} ${n > 2 && n < 11 ? few : many}`;
const fresh = { farms: k => ({ name: NAMES.farms[k], days: k ? 4 : 3, out: k ? 100 : 120, via: k ? 'phone' : 'here' }), drivers: k => NAMES.drivers[k], buyers: k => ({ name: NAMES.buyers[k], took: 30, collect: { kind: 'part', amount: 20000 }, returned: { kind: 'all', short: 0, damaged: 0 } }) };
// The example is the owner's own third scenario (2 farms for 3 and 4 days from the same start, 6 drivers, 5 buyers, collection always short, one buyer with much damaged, settling after the loading). Names and counts are invented.
const example = () => ({ name: '', price: 1200, settle: 'after', farms: [0, 1].map(fresh.farms), drivers: [0, 1, 2, 3, 4, 5].map(fresh.drivers), buyers: [[50, 40000, 0], [45, 30000, 0], [40, 35000, 0], [35, 25000, 8], [30, 20000, 0]].map(([took, amount, damaged], k) => ({ name: NAMES.buyers[k], took, collect: { kind: 'part', amount }, returned: { kind: damaged ? 'damaged' : 'all', short: 0, damaged } })), note: '' });
// Only well-formed values come in, from a draft or from the database.
function clean(v) { const e = example(); if (!v || typeof v !== 'object') return e; const s = (x, d) => typeof x === 'string' ? x.slice(0, 200) : d, a = (x, k) => Array.isArray(x) && x.length ? x.slice(0, LIMIT[k]) : e[k];
  return { name: s(v.name, ''), settle: ['after', 'daily', 'none'].includes(v.settle) ? v.settle : 'after', price: num(v.price) || e.price, note: s(v.note, ''), farms: a(v.farms, 'farms').map((f, k) => ({ name: s(f?.name, NAMES.farms[k]), days: Math.max(1, Math.min(MOST, num(f?.days) || 1)), out: num(f?.out), via: f?.via === 'phone' ? 'phone' : 'here' })), drivers: a(v.drivers, 'drivers').map((d, k) => s(d, NAMES.drivers[k])),
    buyers: a(v.buyers, 'buyers').map((b, k) => ({ name: s(b?.name, NAMES.buyers[k]), took: num(b?.took), collect: { kind: ['all', 'part', 'none'].includes(b?.collect?.kind) ? b.collect.kind : 'all', amount: num(b?.collect?.amount) }, returned: { kind: ['short', 'damaged'].includes(b?.returned?.kind) ? b.returned.kind : 'all', short: num(b?.returned?.short), damaged: num(b?.returned?.damaged) } })) }; }
let D = example(), db = null, old = [], saving = false; try { const s = localStorage.getItem('crew-plan2'); if (s) D = clean(JSON.parse(s)); } catch {}
const mk = (t, c, p, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; p?.append(e); return e; };
const changed = () => { try { localStorage.setItem('crew-plan2', JSON.stringify(D)); } catch {} $('fdone').hidden = true; sum(); };

/* ---------- small controls ---------- */
function stepper(p, label, get, set, step = 1, min = 0, max = 99999) { // − number + ; the number can also be typed
  const w = mk('div', 'step', p); w.setAttribute('role', 'group'); w.setAttribute('aria-label', label); const less = mk('button', '', w, '−'), n = mk('input', '', w), more = mk('button', '', w, '+'); less.type = more.type = 'button'; less.setAttribute('aria-label', label + ': أقل'); more.setAttribute('aria-label', label + ': أكتر'); n.inputMode = 'numeric'; n.setAttribute('aria-label', label);
  const draw = () => { n.value = ar(get()); less.disabled = get() <= min; more.disabled = get() >= max; }, put = v => { set(Math.max(min, Math.min(max, v))); draw(); changed(); };
  less.onclick = () => put(get() - step); more.onclick = () => put(get() + step); n.onfocus = () => n.select(); n.onchange = () => put(num(n.value)); draw(); return w; }
function choose(p, label, list, get, set) { const w = mk('div', 'pick', p); w.setAttribute('role', 'group'); w.setAttribute('aria-label', label); const all = list.map(([v, t]) => { const b = mk('button', '', w, t); b.type = 'button'; b.onclick = () => { set(v); draw(); changed(); }; return [v, b]; }); const draw = () => all.forEach(([v, b]) => b.setAttribute('aria-pressed', get() === v)); draw(); }
function named(p, label, get, set) { const i = mk('input', 'nm', p); i.value = get(); i.maxLength = 40; i.setAttribute('aria-label', label); i.oninput = () => { set(i.value); changed(); }; return i; }
const line = (p, t) => { const r = mk('div', 'ln', p); mk('span', '', r, t); return r; };

/* ---------- the form ---------- */
function form() {
  const c = $('fcount'); c.replaceChildren(); for (const k of ['farms', 'drivers', 'buyers']) { const r = line(c, TITLE[k]); stepper(r, TITLE[k], () => D[k].length, n => { while (D[k].length > n) D[k].pop(); while (D[k].length < n) { const used = D[k].map(x => x.name || x), at = D[k].length, name = NAMES[k].find(x => !used.includes(x)) || NAMES[k][at], x = fresh[k](at); D[k].push(typeof x === 'string' ? name : { ...x, name }); } LIST[k](); }, 1, 1, LIMIT[k]); }
  stepper(line(c, 'سعر البكشة بالجنيه'), 'سعر البكشة', () => D.price, n => { D.price = n; LIST.buyers(); }, 50, 1);
  const st = line(c, 'التصفية'); choose(st, 'التصفية إمتى', [['after', 'بعد آخر تطليع'], ['daily', 'كل يوم'], ['none', 'من غير']], () => D.settle, v => D.settle = v);
  for (const k in LIST) LIST[k](); $('fnote').value = D.note; $('fname').value = D.name; sum();
}
const LIST = {
  farms() { $('ffarms').replaceChildren(...D.farms.map((f, k) => { const li = mk('li'); named(li, 'اسم المزرعة ' + ar(k + 1), () => f.name, v => f.name = v); stepper(line(li, 'أيام التطليع'), 'أيام التطليع في ' + f.name, () => f.days, n => f.days = n, 1, 1, MOST); stepper(line(li, 'بكش خارج في اليوم'), 'بكش خارج لـ' + f.name, () => f.out, n => f.out = n, 10); choose(li, 'المجرّب فين', [['here', 'المجرّب واقف فيها'], ['phone', 'أخبارها بالتليفون']], () => f.via, v => f.via = v); return li; })); },
  drivers() { $('fdrivers').replaceChildren(...D.drivers.map((d, k) => { const li = mk('li'); named(li, 'اسم السواق ' + ar(k + 1), () => D.drivers[k], v => D.drivers[k] = v); return li; })); },
  buyers() { $('fbuyers').replaceChildren(...D.buyers.map((b, k) => { const li = mk('li'); named(li, 'اسم المبيع ' + ar(k + 1), () => b.name, v => b.name = v);
    const r = line(li, 'أخد بكش في اليوم'), due = mk('em', '', r.firstChild), money = () => { due.textContent = `بـ${ar(b.took * D.price)} جنيه`; }; stepper(r, 'بكش أخده ' + b.name, () => b.took, n => { b.took = n; money(); }, 5); money();
    const part = mk('div', 'ln more'), short = mk('div', 'ln more'), see = () => { part.hidden = b.collect.kind !== 'part'; short.hidden = b.returned.kind === 'all'; };
    choose(line(li, 'التحصيل'), 'تحصيل ' + b.name, [['all', 'كله'], ['part', 'جزء'], ['none', 'ماحصّلش']], () => b.collect.kind, v => { b.collect.kind = v; if (v === 'part' && !b.collect.amount) { b.collect.amount = Math.round(b.took * D.price / 2000) * 1000; LIST.buyers(); } see(); });
    mk('span', '', part, 'حصّل كام'); stepper(part, 'المبلغ من ' + b.name, () => b.collect.amount, n => b.collect.amount = n, 1000); li.append(part);
    choose(line(li, 'البكش الوارد'), 'البكش الوارد من ' + b.name, [['all', 'كامل'], ['short', 'ناقص'], ['damaged', 'فيه تالف']], () => b.returned.kind, v => { b.returned.kind = v; if (v !== 'all' && !b.returned[v]) b.returned[v] = 5; LIST.buyers(); });
    const q = b.returned.kind === 'damaged' ? 'damaged' : 'short'; mk('span', '', short, q === 'short' ? 'ناقص كام' : 'التالف كام'); stepper(short, (q === 'short' ? 'البكش الناقص من ' : 'البكش التالف من ') + b.name, () => b.returned[q], n => b.returned[q] = n, 1); li.append(short); see();
    if (D.buyers.length > 1) { const all = mk('button', 'same', li, 'خلّي الكل زيه'); all.type = 'button'; all.onclick = () => { for (const o of D.buyers) { o.collect = { ...b.collect }; o.returned = { ...b.returned }; } LIST.buyers(); changed(); $('fsaid').textContent = `الكل بقى زي ${b.name}: التحصيل ${{ all: 'كله', part: 'جزء', none: 'ماحصّلش' }[b.collect.kind]}، والبكش ${{ all: 'كامل', short: 'ناقص', damaged: 'فيه تالف' }[b.returned.kind]}.`; }; } return li; })); }
};
const dayWord = n => word(n, 'يوم واحد', 'يومين', 'أيام', 'يوم');
function sentence() {
  const B = D.buyers, F = D.farms, out = F.reduce((a, f) => a + f.out, 0), took = B.reduce((a, b) => a + b.took, 0), who = (l, one) => l.length === B.length ? 'من الكل' : l.length > 3 ? `من ${ar(l.length)} مبايع` : 'من ' + l.map(b => b.name + (one ? ` (${one(b)})` : '')).join(' و');
  const by = k => B.filter(b => b.collect.kind === k), back = k => B.filter(b => b.returned.kind === k), pays = [['all', 'كامل'], ['part', 'ناقص'], ['none', 'مافيش']].filter(([k]) => by(k).length).map(([k, t]) => `${t} ${who(by(k), k === 'part' && by(k).length < B.length ? b => ar(b.collect.amount) : null)}`).join('، و');
  const rets = [['all', 'كامل'], ['short', 'ناقص'], ['damaged', 'فيه تالف']].filter(([k]) => back(k).length).map(([k, t]) => `${t} ${who(back(k), k === 'all' ? null : b => ar(b.returned[k]))}`).join('، و'), same = F.every(f => f.days === F[0].days);
  return `${word(F.length, 'مزرعة واحدة', 'مزرعتين', 'مزارع', 'مزرعة')} يبدأوا في نفس اليوم (${same ? dayWord(F[0].days) : F.map(f => `${f.name} ${dayWord(f.days)}`).join('، ')})، و${word(D.drivers.length, 'سواق واحد', 'سواقين', 'سواقين', 'سواق')}، و${word(B.length, 'مبيع واحد', 'مبيعين', 'مبايع', 'مبيع')}. في اليوم: خارج ${word(out, 'بكشة واحدة', 'بكشتين', 'بكش', 'بكشة')} والمبايع ياخدوا ${ar(took)}. التحصيل ${pays}. البكش الوارد ${rets}. ${{ after: 'كل مزرعة تتصفّى بعد آخر تطليع ليها', daily: 'التصفية كل يوم', none: 'من غير تصفية' }[D.settle]}.${D.note.trim() ? ' وكمان: ' + D.note.trim() + '.' : ''}`.replace('مزرعة واحدة يبدأوا في نفس اليوم', 'مزرعة واحدة');
}
function sum() {
  $('fsum').textContent = sentence(); const out = D.farms.reduce((a, f) => a + f.out, 0), took = D.buyers.reduce((a, b) => a + b.took, 0), w = [];
  if (took > out) w.push(`المبايع واخدين ${word(took - out, 'بكشة واحدة', 'بكشتين', 'بكش', 'بكشة')} في اليوم أكتر من اللي خارج للمزارع.`);
  if (!D.farms.some(f => f.via === 'here')) w.push('المجرّب مش واقف في أي مزرعة.');
  for (const b of D.buyers) { if (b.collect.kind === 'part' && b.collect.amount >= b.took * D.price) w.push(`${b.name}: الجزء اللي هيدفعه قد اللي عليه أو أكتر.`); if (b.returned.kind !== 'all' && b.returned[b.returned.kind] > b.took) w.push(`${b.name}: ${b.returned.kind === 'short' ? 'الناقص' : 'التالف'} أكتر من البكش اللي أخده.`); }
  const names = [...D.farms, ...D.buyers].map(x => x.name.trim()); if (names.some(n => !n) || D.drivers.some(d => !d.trim())) w.push('فيه اسم فاضي.'); if (new Set(names).size < names.length) w.push('فيه اسمين زي بعض.');
  $('fwarn').hidden = !w.length; $('fwarn').textContent = w.length ? 'خد بالك: ' + w.join(' ') + ' تقدر تحفظ برده لو قاصدها.' : ''; $('fsave').disabled = saving || !db;
}
$('fnote').oninput = e => { D.note = e.target.value; changed(); }; $('fname').oninput = e => { D.name = e.target.value; changed(); };
for (const b of document.querySelectorAll('#fadd button')) b.onclick = () => { const t = b.textContent; D.note = D.note.trim() ? D.note.trim() + '، ' + t : t; $('fnote').value = D.note; changed(); };
$('freset').onclick = () => { D = example(); form(); changed(); };
$('fsave').onclick = async () => {
  if (saving || !db) return; saving = true; $('fsave').textContent = 'بيتحفظ…'; sum();
  const at = new Date(), id = at.toISOString().replace(/\D/g, '').slice(0, 14), doc = { v: 2, id, name: D.name.trim() || 'سيناريو ' + ar(old.length + 1), savedAt: at.toISOString(), perDay: true, price: D.price, settle: D.settle, farms: D.farms, drivers: D.drivers, buyers: D.buyers.map(b => ({ ...b, collect: b.collect.kind === 'part' ? b.collect : { kind: b.collect.kind }, returned: b.returned.kind === 'all' ? { kind: 'all' } : { kind: b.returned.kind, [b.returned.kind]: b.returned[b.returned.kind] } })), note: D.note.trim(), summary: sentence(), invented: true };
  const plain = JSON.parse(JSON.stringify(doc)), box = $('fdone');
  try { await db.doc('day/request-' + id).set(plain); await db.doc('day/request').set(plain); D.name = ''; $('fname').value = ''; try { localStorage.setItem('crew-plan2', JSON.stringify(D)); } catch {} box.className = 'ok'; box.textContent = `«${doc.name}» اتحفظ. المجرّب مابيبدأش لوحده: اكتب في شات المشروع «شغّل السيناريو»، وClaude يبدأه.`; }
  catch { box.className = 'no'; box.textContent = 'ماتحفظش. اللي كتبته لسه هنا، جرّب تحفظ تاني.'; }
  saving = false; $('fsave').textContent = 'احفظ السيناريو'; sum(); box.hidden = false; box.scrollIntoView({ block: 'center', behavior: moving ? 'smooth' : 'auto' });
};
// Earlier scenarios, newest first. day.js hands over every snapshot of the collection "day".
window.requests = (docs, base) => { db = base; old = docs.filter(d => /^request-/.test(d.id)).map(d => d.data()).filter(v => v && v.id && Array.isArray(v.buyers)).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt))); $('fold').hidden = !old.length;
  $('foldl').replaceChildren(...old.map(v => { const li = mk('li'), d = mk('div', '', li); mk('b', '', d, String(v.name)); const when = new Date(v.savedAt); mk('small', '', d, Number.isNaN(+when) ? '' : '، ' + when.toLocaleString('ar-EG', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })); mk('p', '', d, String(v.summary || '')); const b = mk('button', 'btn', li, 'هاته تاني'); b.type = 'button'; b.setAttribute('aria-label', 'هات ' + v.name + ' تاني في الفورم'); b.onclick = () => { D = clean(v); if (/^سيناريو [٠-٩]+$/.test(D.name)) D.name = ''; form(); changed(); $('write').scrollIntoView({ behavior: moving ? 'smooth' : 'auto' }); }; return li; })); sum(); };
form();
}
