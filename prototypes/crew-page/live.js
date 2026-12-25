// The team: tags over heads, the bar that stays in view, the card of one person, moving between them, and the live link to the database (collection "crew").
{
const LABEL = { working: 'شغّال', waiting: 'مستنّي', done: 'خلّص', blocked: 'واقف', stopped: 'متوقّف' };
const PLACE = { store: 'المخزن', farm: 'المزرعة', buyer: 'المشتري', office: 'المكتب' };
const STALE = 3600e3, OLD = 20 * 6e4, order = TEAMS.flatMap(r => r.who), ui = {};
const num = n => n.toLocaleString('ar-EG');
const ago = ms => { const m = Math.floor(ms / 6e4); if (m < 1) return 'دلوقتي'; if (m < 60) return m === 1 ? 'من دقيقة' : m === 2 ? 'من دقيقتين' : `من ${num(m)} ${m < 11 ? 'دقايق' : 'دقيقة'}`; const h = Math.floor(m / 60); return h < 24 ? h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : `من ${num(h)} ${h < 11 ? 'ساعات' : 'ساعة'}` : 'من ' + new Date(Date.now() - ms).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); };
const brief = ms => { const m = Math.max(0, Math.floor(ms / 6e4)); return m < 1 ? 'دلوقتي' : m < 60 ? num(m) + ' د' : m < 1440 ? num(Math.floor(m / 60)) + ' س' : num(Math.floor(m / 1440)) + ' يوم'; };
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; p && p.append(e); return e; };
const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
let picked = null, link = 'wait'; window.show = () => show();

/* ---------- moving around ---------- */
// Four tabs, one at a time. In the place: the whole of it, one room, or one person; the back button and Escape go one step out.
const TABS = { place: 'whole', day: 'goday', write: 'gowrite', props: 'goprops' };
const endReplay = () => { if (T.preview) { T.preview = false; $('demo').className = ''; document.body.classList.remove('show'); window.stopDay?.(); } };
const tab = window.tab = id => { document.body.dataset.tab = id; for (const k in TABS) { $(TABS[k]).classList.toggle('here', k === id); $(TABS[k]).toggleAttribute('aria-current', k === id); } if (id !== 'place') { endReplay(); picked = follow = inRoom = null; window.gameOff?.(); window.closeOptions?.(); } scrollTo(0, 0); show(); view?.size(); };
function pick(id) { endReplay(); window.gameOff?.(); if (id) window.closeOptions?.(); picked = follow = id; inRoom = null; if (document.body.dataset.tab !== 'place') tab0(); if (id) view.wave(id); show(); $('who').scrollTop = 0; }
const tab0 = () => { const p = picked; tab('place'); picked = follow = p; };
function enter(id) { pick(null); inRoom = id; show(); }
const back = () => { if (picked) { const r = view.P[picked].room, id = picked; pick(null); ui[id]?.chip.focus({ preventScroll: true }); if (innerWidth >= 700) return; enter(r); } else pick(null); };
$('out').onclick = back;
const beside = d => order[(order.indexOf(picked) + d + order.length) % order.length];
$('whole').onclick = () => { window.closeOptions?.(); pick(null); };
$('wide').onclick = () => { if (T.preview) endReplay(); show(); }; // used by day.js when it changes the day
$('pback').onclick = () => pick(null);
$('pright').onclick = () => pick(beside(1)); $('pleft').onclick = () => pick(beside(-1));
$('goday').onclick = () => tab('day'); $('goprops').onclick = () => tab('props'); $('gowrite').onclick = $('towrite').onclick = () => tab('write');
addEventListener('keydown', e => { if (e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'Escape') { if (!$('opts').hidden) return $('oclose').click(); if (picked || inRoom || T.preview) back(); return; } if (!picked) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopImmediatePropagation(); pick(beside(d)); } }, true);
// A sideways swipe over the scene or the card goes to the neighbour.
function swipe(box, ok) { let from = null; box.addEventListener('pointerdown', e => { from = ok(e) ? [e.clientX, e.clientY] : null; }); box.addEventListener('pointerup', e => { if (!from || !picked) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 45 && Math.abs(x) > 1.4 * Math.abs(y)) pick(beside(x < 0 ? 1 : -1)); }); box.addEventListener('pointercancel', () => from = null); }
swipe($('scene'), e => picked && e.pointerType !== 'mouse' && !e.target.closest('button')); swipe($('who'), e => e.pointerType !== 'mouse' && !e.target.closest('input'));

// What can be done in the open room, as buttons. Tapping the thing itself does the same.
const every = f => () => TEAMS.find(r => r.id === openNow()).who.forEach(f), openNow = () => picked ? view.P[picked].room : inRoom;
const ACTS = { market: [['زمّر للعربية', () => view.horn()], ['نطّط السمك', () => view.splash()], ['شغّل يوم المجرّب', () => $('start').click()]], rest: [['العب بنج بونج', () => window.game()], ['غيّر القناة', () => view.channel()], ['اضرب البلياردو', () => view.breakShot()]],
  office: [['النور', () => view.lights(inRoom)], ['لون الأوضة', () => { const now = PAINT.indexOf(LOOK.wall[inRoom]); LOOK.wall[inRoom] = PAINT[(now + 1) % PAINT.length]; changed(); }], ['شاي للكل', every(id => view.tea(id))]] };
let acted = null; function acts() { const r = picked || T.preview || !$('game').hidden ? null : inRoom; if (acted === r) return; acted = r; $('acts').replaceChildren(...(r ? ACTS[r] || ACTS.office : []).map(([s, f]) => { const b = el('button', 'btn'); b.textContent = s; b.onclick = f; return b; })); }

/* ---------- tags and the bar ---------- */
// The bar: one group per state, its count first, then who is in it. On a phone the names of a state open with a tap on its count.
const GROUPS = { on: 'شغّال', wait: 'مستنّي', fin: 'خلّص', off: 'مش معروف' }, grp = {}; let openGrp = '';
for (const g in GROUPS) { const box = el('div', 'grp g-' + g, $('groups')), b = el('button', 'cnt', box); b.id = 'cnt-' + g; b.append(GROUPS[g]); const n = el('span', '', b); grp[g] = { box, b, n, names: el('div', 'names', box) }; b.onclick = () => { openGrp = openGrp === g ? '' : g; show(); }; }
for (const r of [{ id: 'market', name: 'السوق' }, ...TEAMS]) { const s = el('button', 'sign', $('scene')); s.id = 'sign-' + r.id; s.textContent = r.name; s.onclick = () => enter(r.id); }
for (const id of order) { const m = crew[id], tag = el('button', 'tag', $('scene')); tag.id = 'tag-' + id; const b = el('b', '', tag); el('i', '', b); tag.nm = el('span', 'nm', b); const model = el('span', '', tag);
  const chip = el('button', ''); chip.id = 'chip-' + id; chip.nm = el('span', '', chip); chip.age = el('small', '', chip); ui[id] = { tag, model, chip }; tag.onclick = chip.onclick = () => pick(picked === id ? null : id); }
// A "working" older than STALE moves to the unknown group.
const groupOf = m => m.stale || !m.state ? 'off' : ({ working: 'on', waiting: 'wait', done: 'fin' })[m.state] || 'off';
const word = id => { const m = crew[id]; return m.stale ? 'مش معروف، آخر خبر قديم' : (LABEL[m.state] || 'لسه مافيش خبر') + (id === 'tester' && m.state === 'working' && PLACE[m.place] ? '، ' + PLACE[m.place] : ''); };
function show() {
  const count = { on: 0, wait: 0, fin: 0, off: 0 }; let any = false;
  for (const id of order) { const m = crew[id], u = ui[id], t = Date.parse(m.at) || 0, age = Date.now() - t; any = any || !!t; m.stale = m.state === 'working' && age > STALE; const g = groupOf(m); count[g]++; text(u.tag.nm, m.tag || m.name); text(u.chip.nm, m.chip || m.tag || m.name); if (u.chip.parentNode !== grp[g].names) grp[g].names.append(u.chip);
    
    text(u.chip.age, t ? brief(age) : ''); u.chip.className = 'g-' + g + (m.state === 'working' && age > OLD ? ' old' : ''); u.chip.setAttribute('aria-label', m.name + '، ' + word(id)); u.chip.setAttribute('aria-pressed', picked === id);
    u.tag.className = 'tag ' + (m.stale ? '' : m.state || '') + (picked === id ? ' sel' : ''); u.tag.setAttribute('aria-label', m.name + '، ' + word(id)); text(u.model, (m.model || '').replace('Claude ', '')); }
  for (const g in grp) { text(grp[g].n, num(count[g])); grp[g].box.hidden = !count[g]; grp[g].box.classList.toggle('open', openGrp === g); grp[g].b.setAttribute('aria-expanded', openGrp === g); }
  const news = link === 'off' ? 'مش قادر أوصل للحالة دلوقتي. افتح الصفحة تاني.' : any ? '' : link === 'on' ? 'لسه مافيش أخبار مكتوبة' : 'بجيب آخر خبر…'; text($('news'), news); $('news').hidden = !news;
  $('out').hidden = !inRoom && !picked && !T.preview || !$('game').hidden; text($('out'), 'ارجع للكل'); acts(); document.body.classList.toggle('inroom', !!inRoom); document.body.classList.toggle('far', !picked && !inRoom && !T.preview); card(); noteShown(); if (!moving) frame(0);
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
  text($('pname'), m.name); text($('prole'), m.name !== m.role ? m.role : ''); window.dress(picked); text($('pst'), word(picked)); $('pst').className = m.stale ? '' : m.state || ''; text($('pnow'), m.now || m.job); text($('pago'), [m.model, t ? 'الخبر اتكتب ' + ago(Date.now() - t) : 'لسه مافيش خبر مكتوب'].filter(Boolean).join('، '));
  $('pres').hidden = !f.length; const key = f.join('|'); if ($('plres').key !== key) { $('plres').key = key; $('plres').replaceChildren(...f.map(s => { const li = document.createElement('li'); li.textContent = s; return li; })); }
  $('plink').hidden = !href; if (href) { $('plink').href = href; text($('plink'), m.linkText || 'افتح شغله'); }
  const about = window.PROPS.some(p => p.from === picked || p.to === picked) || picked === 'fullstack' && window.PROPS.length; $('pgo').hidden = !(about || picked === 'tester' && !$('body').hidden); text($('pgo'), picked === 'tester' ? 'شغّل يومه' : 'اقتراحاته بالتفصيل');
  $('pgo').onclick = () => picked === 'tester' ? $('start').click() : (filter = picked, listing(), tab('props')); $('ptea').onclick = () => view.tea(picked); $('phi').onclick = () => { view.wave(picked); window.sfx?.hit('ok'); };
  text($('pright').firstElementChild, crew[beside(1)].tag || crew[beside(1)].name); text($('pleft').lastElementChild, crew[beside(-1)].tag || crew[beside(-1)].name);
}

/* ---------- proposals ---------- */
// doc crew/proposals = {items: {<key>: {from: uiux|backend, text, state: new|accepted|rejected|done, to: designer|accountant|reports, why}}}
const FATE = { new: 'مستني رأي الفل ستاك', accepted: 'اتوافق عليه', rejected: 'مرفوض', done: 'اتنفّذ' };
window.PROPS = []; window.MOVES = []; // MOVES: proposals that changed while the page is open, walked first by world.js
let note = '';
window.walkNote = (s, e) => { note = s ? s : ''; noteShown(); };
// One line under the tabs: who is carrying what right now, else what this room is, else how to get around.
const noteShown = () => { const r = inRoom === 'market' ? { name: 'السوق', line: 'المجرّب بيشتغل هنا' } : TEAMS.find(r => r.id === inRoom); text($('strip'), T.preview ? 'إعادة ليوم المجرّب بأرقامه' : note || (r ? `${r.name}: ${r.line}` : picked ? 'غيّر لبسه واسمه من تحت' : 'دوس على أوضة تدخلها، أو على أي حد تشوف شغله')); };
let filter = '';
function proposals(v) { const was = window.PROPS, n = k => +(k.match(/\d+/) || [0])[0]; window.PROPS = v && v.items && typeof v.items === 'object' ? Object.entries(v.items).sort((a, b) => n(a[0]) - n(b[0])).map(e => e[1]).filter(p => p && crew[p.from] && FATE[p.state] && p.text) : []; if (was.length) for (const p of window.PROPS) { const o = was.find(q => q.text === p.text); if (!o || o.state !== p.state) window.MOVES.push(p); } listing(); }
function listing() {
  const items = window.PROPS, c = s => items.filter(p => p.state === s).length, who = [...new Set(items.flatMap(p => [p.from, p.to]))].filter(id => crew[id]), mine = items.filter(p => !filter || filter === 'fullstack' || p.from === filter || p.to === filter);
  $('psum').textContent = items.length ? `وصل ${num(items.length)}. مستني: ${num(c('new'))}، اتوافق عليه: ${num(c('accepted'))}، اتنفّذ: ${num(c('done'))}، مرفوض: ${num(c('rejected'))}.` : 'لسه ماوصلش أي اقتراح.';
  $('pfil').replaceChildren(...(who.length ? ['', ...who] : []).map(id => { const b = el('button', 'btn'); b.textContent = id ? crew[id].name : 'الكل'; b.setAttribute('aria-pressed', id === (filter === 'fullstack' ? '' : filter)); b.onclick = () => { filter = id; listing(); }; return b; }));
  $('plist').replaceChildren(...mine.slice().reverse().map(p => { const li = document.createElement('li'); li.className = p.state; el('p', 'from', li).textContent = 'من ' + crew[p.from].name; el('p', 'what', li).textContent = String(p.text); const f = el('p', 'fate', li); f.textContent = FATE[p.state] + (/accepted|done/.test(p.state) && crew[p.to] ? '، عند ' + crew[p.to].name : ''); if (p.why) el('small', '', li).textContent = String(p.why); return li; }));
}

/* ---------- replay of the tester's day, flat scene, dragging ---------- */
window.startReplay = (place, say, label, call) => { if (call) place = 'call-' + place; if (T.show !== place) T.route = ''; T.arrived = false; T.show = place; T.preview = true; document.body.classList.add('show'); picked = inRoom = null; follow = null; if (document.body.dataset.tab !== 'place') { document.body.dataset.tab = 'place'; for (const k in TABS) $(TABS[k]).classList.toggle('here', k === 'place'); scrollTo(0, 0); view.size(); } window.closeOptions?.(); window.gameOff?.(); $('demo').textContent = label; $('demo').className = 'on'; show(); };
if (reduced) { $('motion').hidden = false; $('motion').onclick = () => { moving = true; $('motion').hidden = true; }; }
let grab = null; const sc = $('scene'), spot = e => { const b = sc.getBoundingClientRect(); return view.tapAt(e.clientX - b.left, e.clientY - b.top); };
sc.addEventListener('pointerdown', e => { if (e.target.id === 'cv' && !T.preview) grab = [e.clientX, e.clientY, e.clientX]; });
sc.addEventListener('pointermove', e => { if (grab) { view.drag(e.clientX - grab[2]); grab[2] = e.clientX; } else if (e.pointerType === 'mouse' && e.target.id === 'cv') { const h = T.preview ? {} : spot(e); sc.style.cursor = h.who || h.act || h.room ? 'pointer' : ''; } });
sc.addEventListener('pointerup', e => { if (grab && Math.hypot(e.clientX - grab[0], e.clientY - grab[1]) < 8) { const h = spot(e); if (h.who) pick(h.who); else if (h.act) h.act(); else if (h.room) enter(h.room); if (!moving) frame(0); } grab = null; });
sc.addEventListener('pointercancel', () => grab = null);

/* ---------- sizes: the scene fills what the header and the bar leave ---------- */
const root = document.documentElement.style, head = document.querySelector('header');
new ResizeObserver(() => { root.setProperty('--dock', $('dock').offsetHeight + 'px'); root.setProperty('--head', head.offsetHeight + 'px'); }).observe($('dock')); new ResizeObserver(() => root.setProperty('--head', head.offsetHeight + 'px')).observe(head);
tab('place');

/* ---------- live data ---------- */
const str = v => typeof v === 'string' ? v : '';
let base = null; const take = docs => { link = 'on'; window.lookFrom?.(base, (docs.find(d => d.id === 'look') || { data: () => null }).data()); proposals((docs.find(d => d.id === 'proposals') || { data: () => 0 }).data()); for (const d of docs) if (crew[d.id]) { const v = d.data() || {}, m = crew[d.id]; for (const k of ['state', 'now', 'place', 'at', 'model', 'link', 'linkText']) m[k] = str(v[k]); m.results = Array.isArray(v.results) ? v.results.filter(s => typeof s === 'string' && s).slice(0, 5) : []; } show(); };
const late = setTimeout(() => { if (link === 'wait') { link = 'off'; show(); } }, 10000);
(async () => { const db = window.claude && await window.claude.use('db'); if (!db) { link = 'off'; return show(); }
  base = db; window.dayFrom?.(db); db.collection('crew').onSnapshot(s => { clearTimeout(late); take(s.docs); }, () => { clearTimeout(late); link = 'off'; show(); }); })().catch(() => { link = 'off'; show(); });
setInterval(show, 30000); listing(); show(); begin();
}
