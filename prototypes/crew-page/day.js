// The tester's day. Database doc day/log = {ops:[...]} is what happened; day/plan = {ops:[...]} shows only while the log is empty.
// Second day: day/log2 and day/plan2, whose ops also carry farm and via ("here" or "phone").
// One op: {n,time,place,operation,entered,balances:[{party,unit,before,after,expected}],match,hesitation,screenshot,image}
{
const AT = { store: 'المخزن', farm: 'المزرعة', buyer: 'المشتري', office: 'المكتب' };
const BASE = [{ log: 'log', plan: 'plan', name: 'اليوم الأول: مزرعة واحدة' }, { log: 'log2', plan: 'plan2', name: 'اليوم التاني: مزرعتين والتليفون' }];
let DAYS = BASE, docs = {}, notes = {}, day = 0, chosen = false, farms = [];
let ops = [], plan = true, i = 0, playing = false, held = 0;
const ar = v => typeof v === 'number' || val(v) !== null ? val(v).toLocaleString('ar-EG') : v === null || v === undefined || v === '' ? '' : String(v);
const flat = v => v === null || v === undefined || v === '' ? [] : Array.isArray(v) ? v.flatMap(flat) : typeof v === 'object' ? Object.entries(v).map(([k, x]) => k + ': ' + flat(x).join('، ')) : [ar(v)];
const val = v => { if (typeof v === 'number') return v; if (typeof v !== 'string' || !v.trim()) return null; const n = Number(v.replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[,٬\s]/g, '')); return Number.isNaN(n) ? null : n; };
const rowOk = b => { const a = val(b.after), e = val(b.expected); return a === null || e === null ? null : a === e; };
const rows = o => Array.isArray(o.balances) ? o.balances.filter(b => b && typeof b === 'object') : [];
// Numbers decide: green needs at least one compared number. The tester's "match: false" always counts.
// A mistake the tester planted on purpose is his, not the app's: it gets its own colour and count.
function result(o) { if (o.match === false && /مقصود/.test(`${o.operation} ${flat(o.hesitation).join(' ')}`)) return 'bait'; const r = rows(o).map(rowOk); if (r.includes(false)) return 'bad'; if (o.match === false) return 'bad'; return r.includes(true) ? 'ok' : ''; }
const doubt = o => { if (typeof o.snag === 'boolean') return o.snag; const h = flat(o.hesitation).join(' ').trim(); return !!h && !/^مافيش\s*([.،]|$)/.test(h); }; // "مافيش." = none
const count = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : ar(n) + ' ' + (n % 100 > 2 && n % 100 < 11 ? few : many);
const opsWord = n => count(n, 'عملية واحدة', 'عمليتين', 'عمليات', 'عملية');
const tel = o => o.via === 'phone';
const lastDay = () => ops.reduce((m, o) => Math.max(m, +o.day || 0), 0), dayOf = o => lastDay() > 1 && +o.day ? `اليوم ${ar(+o.day)} من ${ar(lastDay())}` : ''; // a scenario over several days: ops carry day: 1, 2, …
const chip = (t, c) => { const s = document.createElement('span'); s.className = 'chip ' + c; s.textContent = t; return s; };
const cls = o => (farms.length > 1 && farms.includes(o.farm) ? ` f${farms.indexOf(o.farm)}` : '') + (tel(o) ? ' tel' : '');
// Where each farm stands after operation i: the last figure written for every account that carries the farm's name.
const short = f => String(f).split('·').pop().trim();
// Where each farm stands, one line for boxes and one for money. If an op moved a farm's boxes but its record names only totals, the old number is dropped, not shown as current.
function standing() {
  const last = new Map();
  ops.slice(0, i + 1).forEach(o => {
    const boxes = rows(o).filter(b => /بكش/.test(b.unit || ''));
    farms.forEach(f => { if (o.farm === f && boxes.length && !boxes.some(b => String(b.party || '').includes(short(f)))) last.set(f + '|بكش', [f, f, 'البكش مش مكتوب باسمها هنا']); });
    rows(o).forEach(b => {
      const f = farms.find(f => String(b.party || '').includes(short(f))), v = plan ? b.expected : b.after; if (!f || !ar(v)) return;
      if (/بكش/.test(b.unit || '')) return void last.set(f + '|بكش', [f, f, ar(v) + ' بكش']);
      const n = /عليه/.test(b.unit || '') ? -v : +v; last.set(f + '|فلوس', [f, f, `${ar(Math.abs(n))} جنيه${n > 0 ? ' ليه' : n < 0 ? ' عليه' : ''}`]);
    });
  });
  return [...last.entries()].sort((a, b) => farms.indexOf(a[1][0]) - farms.indexOf(b[1][0]) || (a[0] < b[0] ? -1 : 1)).map(e => e[1]);
}
function draw() {
  const have = DAYS.filter(d => docs[d.log]?.length || docs[d.plan]?.length); $('days').hidden = have.length < 2;
  $('days').replaceChildren(...have.map(d => { const b = document.createElement('button'), k = DAYS.indexOf(d); b.className = 'btn'; b.id = 'day-' + (k + 1); b.textContent = d.name; b.setAttribute('aria-pressed', k === day); b.onclick = () => { chosen = true; day = k; stopDay(); load(true); $('wide').click(); }; return b; }));
  $('start').hidden = $('see').hidden = !ops.length; $('body').hidden = !ops.length; $('kind').className = plan ? 'plan' : '';
  if (!ops.length) { $('kind').textContent = 'المجرّب لسه ماسجّلش أي عملية.'; return; }
  const bad = ops.filter(o => result(o) === 'bad').length, good = ops.filter(o => result(o) === 'ok').length, bait = ops.filter(o => result(o) === 'bait').length, un = ops.length - bad - good - bait, hes = ops.filter(doubt).length;
  $('kind').textContent = plan ? 'دي خطة اليوم، لسه ماحصلتش. الأرقام حساب إيد، والأسامي متخيّلة. لما المجرّب يشتغل، شغله الحقيقي هيظهر هنا مكانها.'
    : `المجرّب سجّل ${opsWord(ops.length)}. مظبوطة: ${ar(good)}، مش مظبوطة: ${ar(bad)}${bait ? `، غلطة مقصودة: ${ar(bait)}` : ''}${un ? `، مالهاش مقارنة: ${ar(un)}` : ''}، اتردد في: ${ar(hes)}. البيانات متخيّلة. ${notes[DAYS[day].log] || ''}`;
  const o = ops[i], res = plan ? '' : result(o);
  const st = farms.length > 1 ? standing() : []; $('both').hidden = !st.length; $('bothh').textContent = plan ? 'كل مزرعة المفروض تبقى فين بعد العملية دي' : 'كل مزرعة واقفة فين بعد العملية دي';
  $('bothb').replaceChildren(...st.map(r => { const tr = document.createElement('tr'), th = document.createElement('th'), td = document.createElement('td'); th.scope = 'row'; th.textContent = r[1]; td.className = 'a'; td.textContent = r[2]; tr.append(th, td); return tr; }));
  $('stops').replaceChildren(...ops.flatMap((p, k) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = ar(k + 1); b.className = (plan ? '' : result(p) + (doubt(p) ? ' doubt' : '')) + cls(p);
    b.setAttribute('aria-label', `عملية ${ar(k + 1)}: ${p.operation || ''}`); if (k === i) b.setAttribute('aria-current', 'step'); b.onclick = () => { stopDay(); i = k; draw(); }; li.append(b); return [li]; }));
  $('dsel').hidden = lastDay() < 2;
  $('dsel').replaceChildren(...Array.from({ length: lastDay() > 1 ? lastDay() : 0 }, (_, k) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.day = k + 1; b.textContent = 'يوم ' + ar(k + 1); b.onclick = () => { stopDay(); i = Math.max(0, ops.findIndex(o => +o.day === k + 1)); draw(); }; return b; }));
  $('prev').disabled = i === 0; $('next').disabled = i === ops.length - 1;
  if (lastDay() > 1) { [...$('stops').children].forEach((li, k) => li.hidden = ops[k].day !== o.day); [...$('dsel').children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.day === +o.day)); }
  $('where').textContent = [dayOf(o), `عملية ${ar(i + 1)} من ${ar(ops.length)}`, AT[o.place] || o.place, ar(o.time)].filter(Boolean).join('، ');
  if (o.farm && farms.length > 1) $('where').append(chip(o.farm, 'f' + farms.indexOf(o.farm))); if (tel(o)) $('where').append(chip('الخبر جه بالتليفون', 'tel'));
  $('name').textContent = o.operation || 'عملية من غير اسم'; $('inh').textContent = plan ? 'هيدخّل إيه' : 'دخّل إيه';
  $('in').replaceChildren(...flat(o.entered).map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
  const h = flat(o.hesitation).join('. '); $('hes').hidden = !h; $('hes').firstElementChild.textContent = plan || doubt(o) ? 'اتردد فين' : 'ملاحظته'; $('hes').lastElementChild.textContent = h;
  const odd = !plan && res === 'bad' && o.match === true, lone = !plan && o.match === false && !rows(o).some(b => rowOk(b) === false);
  $('verdict').className = res; $('verdict').textContent = plan ? 'لسه ماتجرّبتش' : res === 'bait' ? 'غلطة مقصودة من المجرّب، مش غلطة حساب في البرنامج' : odd ? 'مش مظبوطة: المجرّب كتب إنها مظبوطة، والأرقام مختلفة' : lone ? 'المجرّب كتب إنها مش مظبوطة' : res === 'ok' ? rows(o).some(b => rowOk(b) === null) ? 'مظبوطة في اللي اتقاس، وفيه رقم لسه مش مكتوب' : 'مظبوطة: البرنامج زي حساب الإيد' : res === 'bad' ? 'مش مظبوطة: البرنامج غير حساب الإيد' : 'مافيش أرقام تتقارن هنا';
  $('bal').replaceChildren(...rows(o).map(b => { const tr = document.createElement('tr'), ok = plan ? null : rowOk(b); if (ok === false) tr.className = 'bad';
    const th = document.createElement('th'); th.scope = 'row'; th.textContent = b.party || ''; tr.append(th);
    [[b.before, ''], [plan ? null : b.after, 'a'], [b.expected, '']].forEach(([v, c], k) => { const td = document.createElement('td'); td.className = c; td.textContent = ar(v) || (k === 1 && plan ? 'لسه' : 'مش مكتوب'); if (ar(v) && b.unit) { const s = document.createElement('small'); s.textContent = ' ' + b.unit; td.append(s); }
      if (k === 1 && ok === false) { const s = document.createElement('small'), d = val(b.after) - val(b.expected); s.textContent = `${d > 0 ? 'زيادة' : 'ناقص'} ${ar(Math.abs(d))}`; td.append(document.createElement('br'), s); } tr.append(td); }); return tr; }));
  const id = typeof o.image === 'string' ? o.image.replace(/^\/_blob\//, '') : '', has = /^[\w.-]+$/.test(id), img = $('img');
  $('shot').hidden = plan; img.hidden = !has; if (has) { if (!img.src.endsWith('/_blob/' + id)) { img.className = ''; img.src = '/_blob/' + id; } img.alt = 'شاشة البرنامج بعد: ' + (o.operation || ''); }
  const note = $('shot').children[1]; note.hidden = has; note.textContent = o.screenshot ? 'الصورة موجودة عند المجرّب، ولسه ماترفعتش هنا.' : 'المجرّب ماخدش صورة هنا.';
}
// The farm he never stands in: only its news comes from the foreman across the pond.
const remote = () => farms.find(f => !ops.some(o => o.farm === f && o.place === 'farm' && !tel(o)));
function step(k) { i = Math.max(0, Math.min(ops.length - 1, k)); if (!playing) stopDay(); held = 0; draw(); const o = ops[i]; { const d = ops.filter(p => p.day === o.day), k = d.indexOf(o); T.mood = d.length > 1 ? 3 * (k / (d.length - 1)) ** 1.35 : 1; } hud(o); T.remote = !!o.farm && o.farm === remote();
  window.startReplay(AT[o.place] ? o.place : 'office', '', plan ? `خطة، لسه ماحصلتش: ${ar(i + 1)} من ${ar(ops.length)}` : `إعادة عملية ${ar(i + 1)} من ${ar(ops.length)}`, tel(o)); }
// The strip over the scene: what he is recording, and the accounts moving from before to after once he gets there.
let cards = [], shown = 0, pinged = false;
function hud(o) {
  $('htel').textContent = [dayOf(o), tel(o) ? 'خبر بالتليفون' : '', farms.length > 1 ? o.farm : ''].filter(Boolean).join('، '); $('htitle').textContent = o.operation || ''; shown = 0; pinged = false;
  const end = b => plan ? b.expected : b.after, moved = rows(o).filter(b => val(end(b)) !== null && val(b.before) !== val(end(b))), still = rows(o).filter(b => val(end(b)) !== null && !moved.includes(b));
  cards = [...moved, ...still].slice(0, innerWidth < 700 ? 2 : 4).map(b => { const box = document.createElement('div'), dt = document.createElement('dt'), was = document.createElement('dd'), is = document.createElement('dd'); dt.textContent = [b.party, b.unit].filter(Boolean).join('، '); was.className = 'was'; is.className = 'is'; was.textContent = ar(b.before); was.hidden = !ar(b.before); is.textContent = ar(b.before) || ' '; box.append(dt, was, is);
    const from = val(b.before) ?? 0, to = val(end(b)); return { box, is, from, to, cls: !plan && rowOk(b) === false ? 'wrong' : to > from ? 'up' : to < from ? 'down' : '' }; });
  $('rows').replaceChildren(...cards.map(c => c.box));
}
setInterval(() => { if (!T.preview || shown >= 1 || !(T.arrived || !moving)) return; shown = moving ? Math.min(1, shown + .05) : 1; const k = 1 - (1 - shown) ** 3; for (const c of cards) { c.is.textContent = ar(Math.round(c.from + (c.to - c.from) * k)); c.box.className = c.cls; }
  if (shown >= 1 && !pinged) { pinged = true; const v = plan ? '' : result(ops[i] || {}); window.sfx?.hit(v === 'bad' || v === 'bait' ? 'bad' : v === 'ok' ? 'ok' : ''); } }, 50);
window.stopDay = () => { playing = false; $('play').textContent = i === ops.length - 1 ? 'من الأول' : 'كمّل'; };
$('prev').onclick = () => { window.sfx?.start(); stopDay(); step(i - 1); }; $('next').onclick = () => { window.sfx?.start(); stopDay(); step(i + 1); };
const run = k => { if (!ops.length) return; moving = true; $('motion').hidden = true; window.sfx?.start(); step(k); playing = true; $('play').textContent = 'وقّف'; };
$('play').onclick = () => playing ? stopDay() : run(i === ops.length - 1 ? 0 : i);
$('start').onclick = () => run(0); $('see').onclick = () => { stopDay(); moving = true; step(i); };
setInterval(() => { if (T.preview) window.show(); if (!playing || document.hidden) return; held = T.arrived || !moving ? held + 1 : 0; if (held < 11) return; if (i === ops.length - 1) return stopDay(); step(i + 1); }, 500);
addEventListener('keydown', e => { if (!ops.length || !T.preview || e.altKey || e.ctrlKey || e.metaKey) return; const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d) { e.preventDefault(); stopDay(); step(i + d); } });
$('img').onclick = e => e.target.classList.toggle('big');
function load(fresh) {
  const d = DAYS[day], log = docs[d.log] || [], wasPlan = plan, tail = i >= ops.length - 1; plan = !log.length; ops = plan ? docs[d.plan] || [] : log;
  farms = [...new Set(ops.map(o => o.farm).filter(f => typeof f === 'string' && f))].slice(0, 6); T.two = farms.length > 1;
  if (!plan && wasPlan && T.preview) { stopDay(); $('wide').click(); }
  i = plan ? (fresh ? 0 : Math.min(i, Math.max(0, ops.length - 1))) : fresh || wasPlan || tail && !T.preview ? ops.length - 1 : Math.min(i, ops.length - 1); draw();
}
window.dayFrom = db => db.collection('day').onSnapshot(s => {
  window.requests?.(s.docs, db); const extra = {};
  docs = {}; notes = {}; for (const x of s.docs) { const v = x.data(); if (v && Array.isArray(v.ops)) docs[x.id] = v.ops.filter(o => o && typeof o === 'object'), notes[x.id] = typeof v.note === 'string' ? v.note : ''; const k = /^(?:log|plan)(\d+)$/.exec(x.id); if (k && +k[1] > 2 && docs[x.id]) extra[k[1]] = extra[k[1]] || (typeof v.name === 'string' && v.name) || 'سيناريو رقم ' + ar(+k[1]); }
  DAYS = [...BASE, ...Object.keys(extra).sort((a, b) => a - b).map(n => ({ log: 'log' + n, plan: 'plan' + n, name: extra[n] }))]; // day 3 onward: day/log3, day/plan3 = {name, ops}
  const newest = DAYS.reduce((a, d, k) => docs[d.log]?.length || docs[d.plan]?.length ? k : a, 0), move = !chosen && !T.preview && newest !== day; if (move) day = newest; load(move);
}, () => { if (!ops.length) $('kind').textContent = 'مش قادر أجيب عمليات المجرّب دلوقتي. افتح الصفحة تاني.'; });
}
