// The team: tags over heads, the bar that stays in view, the card of one person, moving between them, and the live link to the database (collection "crew").
{
const LABEL = { working: 'شغّال', waiting: 'مستنّي', done: 'خلّص', blocked: 'واقف', stopped: 'متوقّف' };
const PLACE = { store: 'المخزن', farm: 'المزرعة', buyer: 'المشتري', office: 'المكتب' };
// order = left to right in the scene, ground floor first; "next" always means the neighbour on the right
const STALE = 3600e3, OLD = 20 * 6e4, order = ['tester', 'reviewer', 'designer', 'reports', 'accountant', 'uiux', 'fullstack', 'backend', 'saver'], ui = {};
const num = n => n.toLocaleString('ar-EG');
const ago = ms => { const m = Math.floor(ms / 6e4); if (m < 1) return 'دلوقتي'; if (m < 60) return m === 1 ? 'من دقيقة' : m === 2 ? 'من دقيقتين' : `من ${num(m)} ${m < 11 ? 'دقايق' : 'دقيقة'}`; const h = Math.floor(m / 60); return h < 24 ? h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : `من ${num(h)} ${h < 11 ? 'ساعات' : 'ساعة'}` : 'من ' + new Date(Date.now() - ms).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); };
const brief = ms => { const m = Math.max(0, Math.floor(ms / 6e4)); return m < 1 ? 'دلوقتي' : m < 60 ? num(m) + ' د' : m < 1440 ? num(Math.floor(m / 60)) + ' س' : num(Math.floor(m / 1440)) + ' يوم'; };
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; p && p.append(e); return e; };
const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
let picked = null, link = 'wait';

/* ---------- moving between people ---------- */
const endReplay = () => { T.preview = false; $('demo').className = ''; document.body.classList.remove('show'); window.stopDay?.(); };
const toTop = () => scrollTo({ top: 0, behavior: moving ? 'smooth' : 'auto' });
function pick(id, keep) { endReplay(); picked = follow = id; dragX = null; view?.straight(); if (!keep) toTop(); show(); $('who').scrollTop = 0; }
const beside = d => order[(order.indexOf(picked) + d + order.length) % order.length];
$('whole').onclick = () => pick(null);
$('wide').onclick = () => pick(null, true); // used by day.js when it changes the day
$('pback').onclick = () => { const id = picked; pick(null); ui[id]?.chip.focus({ preventScroll: true }); };
$('pright').onclick = () => pick(beside(1)); $('pleft').onclick = () => pick(beside(-1));
const jump = id => { if (picked) pick(null, true); const y = $(id).getBoundingClientRect().top + scrollY - document.querySelector('header').offsetHeight; scrollTo({ top: y, behavior: moving ? 'smooth' : 'auto' }); };
$('goday').onclick = () => jump('day'); $('goprops').onclick = () => jump('props'); $('gowrite').onclick = $('towrite').onclick = () => jump('write');
addEventListener('keydown', e => { if (!picked || e.altKey || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape') return $('pback').click(); const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopImmediatePropagation(); pick(beside(d)); } }, true);
// A sideways swipe over the scene or the card goes to the neighbour, the way the scene itself would slide.
function swipe(box, ok) { let from = null; box.addEventListener('pointerdown', e => { from = ok(e) ? [e.clientX, e.clientY] : null; }); box.addEventListener('pointerup', e => { if (!from || !picked) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 45 && Math.abs(x) > 1.4 * Math.abs(y)) pick(beside(x < 0 ? 1 : -1)); }); box.addEventListener('pointercancel', () => from = null); }
swipe($('scene'), e => picked && e.pointerType !== 'mouse' && !e.target.closest('button')); swipe($('who'), e => e.pointerType !== 'mouse');

/* ---------- tags and the bar ---------- */
const GROUPS = { on: 'شغّال', wait: 'مستنّي', fin: 'خلّص', off: 'مش معروف' }, grp = {};
for (const g in GROUPS) { const box = el('div', 'grp g-' + g, $('groups')), b = el('b', '', box); b.append(GROUPS[g]); grp[g] = { box, n: el('span', '', b), names: el('div', 'names', box) }; }
for (const id of order) { const m = crew[id], tag = el('button', 'tag', $('scene')); tag.id = 'tag-' + id; const b = el('b', '', tag); el('i', '', b); b.append(m.tag || m.name); const model = el('span', '', tag);
  const chip = el('button'); chip.id = 'chip-' + id; chip.append(m.tag || m.name); chip.age = el('small', '', chip); ui[id] = { tag, model, chip }; tag.onclick = chip.onclick = () => pick(picked === id ? null : id); }
// A "working" older than STALE moves to the unknown group.
const groupOf = m => m.stale || !m.state ? 'off' : ({ working: 'on', waiting: 'wait', done: 'fin' })[m.state] || 'off';
const word = id => { const m = crew[id]; return m.stale ? 'مش معروف، آخر خبر قديم' : (LABEL[m.state] || 'لسه مافيش خبر') + (id === 'tester' && m.state === 'working' && PLACE[m.place] ? '، ' + PLACE[m.place] : ''); };
function show() {
  const count = { on: 0, wait: 0, fin: 0, off: 0 }; let any = false;
  for (const id of order) { const m = crew[id], u = ui[id], t = Date.parse(m.at) || 0, age = Date.now() - t; any = any || !!t; m.stale = m.state === 'working' && age > STALE; const g = groupOf(m); count[g]++;
    if (u.chip.parentNode !== grp[g].names) grp[g].names.append(u.chip);
    text(u.chip.age, t ? brief(age) : ''); u.chip.className = m.state === 'working' && age > OLD ? 'old' : ''; u.chip.setAttribute('aria-pressed', picked === id);
    u.tag.className = 'tag ' + (m.stale ? '' : m.state || '') + (picked === id ? ' sel' : ''); u.tag.setAttribute('aria-label', m.name + '، ' + word(id)); text(u.model, (m.model || '').replace('Claude ', '')); }
  for (const g in grp) text(grp[g].n, num(count[g])); grp.off.box.hidden = !count.off;
  const news = link === 'off' ? 'مش قادر أوصل للحالة دلوقتي. افتح الصفحة تاني.' : any ? '' : link === 'on' ? 'لسه مافيش أخبار مكتوبة' : 'بجيب آخر خبر…'; text($('news'), news); $('news').hidden = !news;
  $('whole').setAttribute('aria-pressed', !picked && !T.preview); card(); noteShown(); if (!moving) frame(0);
}

/* ---------- the card of one person ---------- */
// Their latest results: what they wrote themselves (results in their doc), then what the proposals and the tester's day say about them.
function facts(id) {
  const P = window.PROPS, n = f => P.filter(f).length, own = crew[id].results || [], out = [...own];
  if (id === 'tester' && !$('body').hidden) out.push($('kind').textContent);
  const mine = p => p.from === id, to = p => p.to === id;
  if (n(mine)) out.push(`بعت ${num(n(mine))} اقتراح: اتوافق على ${num(n(p => mine(p) && /accepted|done/.test(p.state)))}، واترفض ${num(n(p => mine(p) && p.state === 'rejected'))}، ومستني ${num(n(p => mine(p) && p.state === 'new'))}`);
  if (id === 'fullstack' && P.length) out.push(`حكم في ${num(n(p => p.state !== 'new'))} من ${num(P.length)}، واترفض منهم ${num(n(p => p.state === 'rejected'))}`);
  if (n(to)) { out.push(`عنده ${num(n(to))} اقتراح مقبول، اتنفّذ منهم ${num(n(p => to(p) && p.state === 'done'))}`); const first = P.find(p => to(p) && p.state === 'accepted'); if (first) out.push('أول واحد مستني التنفيذ: ' + first.text); }
  return out;
}
const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' && /^(claude\.ai|github\.com)$/.test(x.hostname) ? x.href : ''; } catch { return ''; } };
function card() {
  const open = !!picked; $('who').hidden = !open; document.body.classList.toggle('one', open); if (!open) return;
  const m = crew[picked], t = Date.parse(m.at) || 0, f = facts(picked), href = safe(m.link);
  text($('pname'), m.name); text($('pst'), word(picked)); $('pst').className = m.stale ? '' : m.state || ''; text($('pnow'), m.now || m.job); text($('pago'), [m.model, t ? 'الخبر اتكتب ' + ago(Date.now() - t) : 'لسه مافيش خبر مكتوب'].filter(Boolean).join('، '));
  $('pres').hidden = !f.length; const key = f.join('|'); if ($('plres').key !== key) { $('plres').key = key; $('plres').replaceChildren(...f.map(s => { const li = document.createElement('li'); li.textContent = s; return li; })); }
  $('plink').hidden = !href; if (href) { $('plink').href = href; text($('plink'), m.linkText || 'افتح شغله'); }
  const about = window.PROPS.some(p => p.from === picked || p.to === picked) || picked === 'fullstack' && window.PROPS.length; $('pgo').hidden = !(about || picked === 'tester' && !$('body').hidden); text($('pgo'), picked === 'tester' ? 'شغّل يومه' : 'اقتراحاته بالتفصيل');
  $('pgo').onclick = () => picked === 'tester' ? $('start').click() : (filter = picked, listing(), jump('props'));
  text($('pright').firstElementChild, crew[beside(1)].tag || crew[beside(1)].name); text($('pleft').lastElementChild, crew[beside(-1)].tag || crew[beside(-1)].name);
}

/* ---------- proposals ---------- */
// doc crew/proposals = {items: {<key>: {from: uiux|backend, text, state: new|accepted|rejected|done, to: designer|accountant|reports, why}}}
const FATE = { new: 'مستني رأي الفل ستاك', accepted: 'اتوافق عليه', rejected: 'مرفوض', done: 'اتنفّذ' };
window.PROPS = []; window.MOVES = []; // MOVES: proposals that changed while the page is open, walked first by world.js
window.walkNote = (s, e) => { $('walk').e = s ? e : null; text($('walk'), s); noteShown(); };
const noteShown = () => { const e = $('walk').e; $('walk').hidden = !e || T.preview || !!picked && picked !== e.who && picked !== e.dest; };
let filter = '';
function proposals(v) { const was = window.PROPS, n = k => +(k.match(/\d+/) || [0])[0]; window.PROPS = v && v.items && typeof v.items === 'object' ? Object.entries(v.items).sort((a, b) => n(a[0]) - n(b[0])).map(e => e[1]).filter(p => p && crew[p.from] && FATE[p.state] && p.text) : []; if (was.length) for (const p of window.PROPS) { const o = was.find(q => q.text === p.text); if (!o || o.state !== p.state) window.MOVES.push(p); } listing(); }
function listing() {
  const items = window.PROPS, c = s => items.filter(p => p.state === s).length, who = [...new Set(items.flatMap(p => [p.from, p.to]))].filter(id => crew[id]), mine = items.filter(p => !filter || filter === 'fullstack' || p.from === filter || p.to === filter);
  $('psum').textContent = items.length ? `وصل ${num(items.length)}. مستني: ${num(c('new'))}، اتوافق عليه: ${num(c('accepted'))}، اتنفّذ: ${num(c('done'))}، مرفوض: ${num(c('rejected'))}.` : 'لسه ماوصلش أي اقتراح.';
  $('pfil').replaceChildren(...(who.length ? ['', ...who] : []).map(id => { const b = el('button', 'btn'); b.textContent = id ? crew[id].name : 'الكل'; b.setAttribute('aria-pressed', id === (filter === 'fullstack' ? '' : filter)); b.onclick = () => { filter = id; listing(); }; return b; }));
  $('plist').replaceChildren(...mine.slice().reverse().map(p => { const li = document.createElement('li'); li.className = p.state; el('p', 'from', li).textContent = 'من ' + crew[p.from].name; el('p', 'what', li).textContent = String(p.text); const f = el('p', 'fate', li); f.textContent = FATE[p.state] + (/accepted|done/.test(p.state) && crew[p.to] ? '، عند ' + crew[p.to].name : ''); if (p.why) el('small', '', li).textContent = String(p.why); return li; }));
}

/* ---------- replay of the tester's day, flat scene, dragging ---------- */
window.startReplay = (place, say, label, call) => { if (call) place = 'call-' + place; if (T.show !== place) T.route = ''; T.arrived = false; T.show = place; T.preview = true; document.body.classList.add('show'); picked = dragX = null; follow = 'tester'; $('demo').textContent = label; $('demo').className = 'on'; show(); };
window.place = at => { for (const id of order) { const m = crew[id], [x, y] = at(m.x - (id === 'tester' ? 0 : 45), id === 'tester' ? G + 24 : F + 10); ui[id].tag.style.transform = `translate(${Math.round(x - TAG / 2)}px,${Math.round(y)}px)`; } };
if (reduced) { $('motion').hidden = false; $('motion').onclick = () => { moving = true; $('motion').hidden = true; }; }
let grab = null; const sc = $('scene');
sc.addEventListener('pointerdown', e => { if (!e.target.closest('button') && !(picked && e.pointerType !== 'mouse')) { grab = [e.clientX, cam.x, e.clientY]; sc.setPointerCapture(e.pointerId); } });
sc.addEventListener('pointermove', e => { if (grab && view) { view.turn(e.clientX - grab[0], e.pointerType === 'mouse' ? e.clientY - grab[2] : 0); grab = [e.clientX, 0, e.clientY]; if (!moving) frame(0); } else if (grab && Math.abs(e.clientX - grab[0]) > 6) { follow = picked = null; dragX = cam.x = grab[1] - (e.clientX - grab[0]) / S; show(); } });
for (const n of ['pointerup', 'pointercancel']) sc.addEventListener(n, () => grab = null);

/* ---------- sizes: the scene fills what the header and the bar leave ---------- */
const root = document.documentElement.style, head = document.querySelector('header');
new ResizeObserver(() => { root.setProperty('--dock', $('dock').offsetHeight + 'px'); root.setProperty('--head', head.offsetHeight + 'px'); }).observe($('dock')); new ResizeObserver(() => root.setProperty('--head', head.offsetHeight + 'px')).observe(head);
const here = () => { const y = scrollY + head.offsetHeight + 60, at = y >= $('props').offsetTop || innerHeight + scrollY >= document.body.scrollHeight - 4 && scrollY > 0 ? 'goprops' : y >= $('write').offsetTop ? 'gowrite' : y >= $('day').offsetTop ? 'goday' : 'whole'; for (const id of ['whole', 'goday', 'gowrite', 'goprops']) $(id).classList.toggle('here', id === at); };
addEventListener('scroll', here, { passive: true }); here();

/* ---------- live data ---------- */
const str = v => typeof v === 'string' ? v : '';
const take = docs => { link = 'on'; proposals((docs.find(d => d.id === 'proposals') || { data: () => 0 }).data()); for (const d of docs) if (crew[d.id]) { const v = d.data() || {}, m = crew[d.id]; for (const k of ['state', 'now', 'place', 'at', 'model', 'link', 'linkText']) m[k] = str(v[k]); m.results = Array.isArray(v.results) ? v.results.filter(s => typeof s === 'string' && s).slice(0, 5) : []; } show(); };
const late = setTimeout(() => { if (link === 'wait') { link = 'off'; show(); } }, 10000);
(async () => { const db = window.claude && await window.claude.use('db'); if (!db) { link = 'off'; return show(); }
  window.dayFrom?.(db); db.collection('crew').onSnapshot(s => { clearTimeout(late); take(s.docs); }, () => { clearTimeout(late); link = 'off'; show(); }); })().catch(() => { link = 'off'; show(); });
window.show = show; setInterval(show, 30000); listing(); show();
}
