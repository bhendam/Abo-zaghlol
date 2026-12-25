// The team: tags over heads, the bar that stays in view, the card of one person, moving between them, and the live link to the database (collection "crew").
{
const LABEL = { working: 'شغّال', waiting: 'مستنّي', done: 'خلّص', home: 'خد حقه وروّح', blocked: 'واقف', stopped: 'متوقّف' };
const PLACE = { store: 'المخزن', farm: 'المزرعة', buyer: 'المشتري', office: 'المكتب' };
const STALE = 3600e3, OLD = 20 * 6e4, order = TEAMS.flatMap(r => r.who), ui = {};
const num = n => n.toLocaleString('ar-EG');
const ago = ms => { const m = Math.floor(ms / 6e4); if (m < 1) return 'دلوقتي'; if (m < 60) return m === 1 ? 'من دقيقة' : m === 2 ? 'من دقيقتين' : `من ${num(m)} ${m < 11 ? 'دقايق' : 'دقيقة'}`; const h = Math.floor(m / 60); return h < 24 ? h === 1 ? 'من ساعة' : h === 2 ? 'من ساعتين' : `من ${num(h)} ${h < 11 ? 'ساعات' : 'ساعة'}` : 'من ' + new Date(Date.now() - ms).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); };
const brief = ms => { const m = Math.max(0, Math.floor(ms / 6e4)); return m < 1 ? 'دلوقتي' : m < 60 ? num(m) + ' د' : m < 1440 ? num(Math.floor(m / 60)) + ' س' : num(Math.floor(m / 1440)) + ' يوم'; };
const el = (t, c, p) => { const e = document.createElement(t); if (c) e.className = c; p && p.append(e); return e; };
const text = (e, s) => { if (e.textContent !== s) e.textContent = s; };
let picked = null, link = 'wait'; window.show = () => show();

/* ---------- moving around ---------- */
// Five tabs, one at a time. In the place: the whole of it, one room, or one person; the back button and Escape go one step out.
const TABS = { place: 'whole', fresh: 'gofresh', day: 'goday', write: 'gowrite', props: 'goprops' };
const endReplay = () => { if (T.preview) { T.preview = false; $('demo').className = ''; document.body.classList.remove('show'); window.stopDay?.(); } };
const tab = window.tab = id => { document.body.dataset.tab = id; for (const k in TABS) { $(TABS[k]).classList.toggle('here', k === id); $(TABS[k]).toggleAttribute('aria-current', k === id); } if (id !== 'place') { endReplay(); picked = follow = inRoom = null; window.gameOff?.(); window.closeOptions?.(); } scrollTo(0, 0); show(); view?.size(); };
function pick(id) { endReplay(); window.gameOff?.(); if (id) window.closeOptions?.(); picked = id; follow = id && !crew[id].gone ? id : null; inRoom = null; if (document.body.dataset.tab !== 'place') tab0(); if (follow) view.wave(id); show(); $('who').scrollTop = 0; }
const tab0 = () => { const p = picked; tab('place'); picked = p; follow = p && !crew[p].gone ? p : null; };
function enter(id) { pick(null); inRoom = id; show(); }
const back = () => { if (picked) { const r = view.P[picked].room, id = picked; pick(null); ui[id]?.chip.focus({ preventScroll: true }); if (innerWidth >= 700 || crew[id].gone) return; enter(r); } else pick(null); };
$('out').onclick = back;
const beside = d => { const o = order.filter(id => !!crew[id].gone === !!crew[picked].gone); return o[(o.indexOf(picked) + d + o.length) % o.length]; };
$('whole').onclick = () => { window.closeOptions?.(); pick(null); };
$('wide').onclick = () => { if (T.preview) endReplay(); show(); }; // used by day.js when it changes the day
$('pback').onclick = () => pick(null);
$('pright').onclick = () => pick(beside(1)); $('pleft').onclick = () => pick(beside(-1));
$('gofresh').onclick = () => { tab('fresh'); try { localStorage.setItem('crew-news', newsAt); } catch {} dot(); }; $('goday').onclick = () => tab('day'); $('goprops').onclick = () => tab('props'); $('gowrite').onclick = $('towrite').onclick = () => tab('write');
addEventListener('keydown', e => { if ($('reach').open || $('left').open || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; if (e.key === 'Escape') { if (!$('opts').hidden) return $('oclose').click(); if (picked || inRoom || T.preview) back(); return; } if (!picked) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); e.stopImmediatePropagation(); pick(beside(d)); } }, true);
// A sideways swipe over the scene or the card goes to the neighbour.
function swipe(box, ok) { let from = null; box.addEventListener('pointerdown', e => { from = ok(e) ? [e.clientX, e.clientY] : null; }); box.addEventListener('pointerup', e => { if (!from || !picked) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.abs(x) > 45 && Math.abs(x) > 1.4 * Math.abs(y)) pick(beside(x < 0 ? 1 : -1)); }); box.addEventListener('pointercancel', () => from = null); }
swipe($('scene'), e => picked && e.pointerType !== 'mouse' && !e.target.closest('button')); swipe($('who'), e => e.pointerType !== 'mouse' && !e.target.closest('input'));

// What can be done in the open room, as buttons. Tapping the thing itself does the same.
const every = f => () => staff(TEAMS.find(r => r.id === openNow())).forEach(f), openNow = () => picked ? view.P[picked].room : inRoom;
const ACTS = { market: [['زمّر للعربية', () => view.horn()], ['نطّط السمك', () => view.splash()], ['شغّل يوم المجرّب', () => $('start').click()]], rest: [['مين روّح', () => leftOpen()], ['العب بنج بونج', () => window.game()], ['غيّر القناة', () => view.channel()], ['اضرب البلياردو', () => view.breakShot()]],
  office: [['النور', () => view.lights(inRoom)], ['لون الأوضة', () => { const now = PAINT.indexOf(LOOK.wall[inRoom]); LOOK.wall[inRoom] = PAINT[(now + 1) % PAINT.length]; changed(); }], ['شاي للكل', every(id => view.tea(id))]] };
let acted = null; function acts() { const r = picked || T.preview || !$('game').hidden ? null : inRoom; if (acted === r) return; acted = r; $('acts').replaceChildren(...(r ? ACTS[r] || ACTS.office : []).map(([s, f]) => { const b = el('button', 'btn'); b.textContent = s; b.onclick = f; return b; })); }

/* ---------- tags and the bar ---------- */
// The bar: one group per state, its count first, then who is in it. On a phone the names of a state open with a tap on its count.
const GROUPS = { on: 'شغّال', wait: 'مستنّي', fin: 'خلّص', home: 'روّح', off: 'مش معروف' }, grp = {}; let openGrp = '';
for (const g in GROUPS) { const box = el('div', 'grp g-' + g, $('groups')), b = el('button', 'cnt', box); b.id = 'cnt-' + g; b.append(GROUPS[g]); const n = el('span', '', b); grp[g] = { box, b, n, names: el('div', 'names', box) }; b.onclick = () => { openGrp = openGrp === g ? '' : g; show(); }; }
for (const r of [{ id: 'market', name: 'السوق' }, ...TEAMS]) { const s = el('button', 'sign', $('scene')); s.id = 'sign-' + r.id; s.textContent = r.name; s.onclick = () => enter(r.id); }
for (const id of order) { const m = crew[id], tag = el('button', 'tag', $('scene')); tag.id = 'tag-' + id; const b = el('b', '', tag); el('i', '', b); tag.nm = el('span', 'nm', b); const model = el('span', '', tag);
  const chip = el('button', ''); chip.id = 'chip-' + id; chip.nm = el('span', '', chip); chip.age = el('small', '', chip); ui[id] = { tag, model, chip }; tag.onclick = chip.onclick = () => pick(picked === id ? null : id); }
// A "working" older than STALE moves to the unknown group.
const groupOf = m => m.gone ? 'home' : m.stale || !m.state ? 'off' : ({ working: 'on', waiting: 'wait', done: 'fin' })[m.state] || 'off';
const word = id => { const m = crew[id]; return m.gone ? LABEL.home : m.stale ? 'مش معروف، آخر خبر قديم' : (LABEL[m.state] || 'لسه مافيش خبر') + (id === 'tester' && m.state === 'working' && PLACE[m.place] ? '، ' + PLACE[m.place] : ''); };
function show() {
  const count = { on: 0, wait: 0, fin: 0, home: 0, off: 0 }; let any = false;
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
  const m = crew[picked], t = Date.parse(m.at) || 0, f = facts(picked), href = safe(m.link); $('ptea').hidden = $('phi').hidden = $('pdress').hidden = !!m.gone;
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
const noteShown = () => { const r = inRoom === 'market' ? { name: 'السوق', line: 'المجرّب بيشتغل هنا' } : TEAMS.find(r => r.id === inRoom); text($('strip'), T.preview ? 'إعادة ليوم المجرّب بأرقامه' : note || (r ? `${r.name}: ${r.line}` : picked && !follow ? 'خد حقه وروّح، وشغله محفوظ' : picked ? 'غيّر لبسه واسمه من تحت' : 'دوس على أوضة تدخلها، أو على أي حد تشوف شغله')); };
let filter = '';
function proposals(v) { const was = window.PROPS, n = k => +(k.match(/\d+/) || [0])[0]; window.PROPS = v && v.items && typeof v.items === 'object' ? Object.entries(v.items).sort((a, b) => n(a[0]) - n(b[0])).map(e => e[1]).filter(p => p && crew[p.from] && FATE[p.state] && p.text) : []; if (was.length) for (const p of window.PROPS) { const o = was.find(q => q.text === p.text); if (!o || o.state !== p.state) window.MOVES.push(p); } listing(); }
function listing() {
  const items = window.PROPS, c = s => items.filter(p => p.state === s).length, who = [...new Set(items.flatMap(p => [p.from, p.to]))].filter(id => crew[id]), mine = items.filter(p => !filter || filter === 'fullstack' || p.from === filter || p.to === filter);
  $('psum').textContent = items.length ? `وصل ${num(items.length)}. مستني: ${num(c('new'))}، اتوافق عليه: ${num(c('accepted'))}، اتنفّذ: ${num(c('done'))}، مرفوض: ${num(c('rejected'))}.` : 'لسه ماوصلش أي اقتراح.';
  $('pfil').replaceChildren(...(who.length ? ['', ...who] : []).map(id => { const b = el('button', 'btn'); b.textContent = id ? crew[id].name : 'الكل'; b.setAttribute('aria-pressed', id === (filter === 'fullstack' ? '' : filter)); b.onclick = () => { filter = id; listing(); }; return b; }));
  $('plist').replaceChildren(...mine.slice().reverse().map(p => { const li = document.createElement('li'); li.className = p.state; el('p', 'from', li).textContent = 'من ' + crew[p.from].name; el('p', 'what', li).textContent = String(p.text); const f = el('p', 'fate', li); f.textContent = FATE[p.state] + (/accepted|done/.test(p.state) && crew[p.to] ? '، عند ' + crew[p.to].name : ''); if (p.why) el('small', '', li).textContent = String(p.why); return li; }));
}

/* ---------- what is new ---------- */
// doc crew/news = {at, version, title, text, app, points[], missing[], prs: [{text, link, done}], items: [{at, text}]}: only things that happened.
let newsAt = ''; const list = v => Array.isArray(v) ? v : [];
const dot = () => { let was = ''; try { was = localStorage.getItem('crew-news') || ''; } catch {} $('gofresh').classList.toggle('unread', !!newsAt && newsAt > was && document.body.dataset.tab !== 'fresh'); };
function fresh(v) {
  if (!v || !str(v.title)) { text($('ntitle'), 'الجديد'); text($('ntext'), 'لسه مافيش أخبار مكتوبة.'); return; }
  newsAt = str(v.at); text($('ntitle'), v.title); text($('ntext'), str(v.text)); const app = str(v.app), ok = app.startsWith('https://bhendam.github.io/Abo-zaghlol/'); $('napps').hidden = !ok; if (ok) { $('napp').href = app; $('ntry').href = app + '?sample'; }
  const fill = (id, a, f) => { $(id).replaceChildren(...a.map(x => { const li = document.createElement('li'); f(li, x); return li; })); $(id).parentNode.hidden = !a.length; };
  fill('nadd', list(v.points).filter(str), (li, s) => li.textContent = s); fill('nmiss', list(v.missing).filter(str), (li, s) => li.textContent = s);
  fill('nprs', list(v.prs).filter(p => p && safe(p.link)), (li, p) => { const a = el('a', '', li); a.href = safe(p.link); a.target = '_blank'; a.rel = 'noopener'; a.textContent = str(p.text); li.append(p.done ? '، اتدمج' : '، مستني تدمجه إنت'); });
  fill('nlog', list(v.items).filter(p => p && str(p.text)).sort((a, b) => str(b.at) < str(a.at) ? -1 : 1), (li, p) => { const t = new Date(p.at); el('time', '', li).textContent = isNaN(t) ? '' : t.toLocaleString('ar-EG', { weekday: 'long', hour: 'numeric', minute: '2-digit' }); el('span', '', li).textContent = p.text; });
  dot();
}
// Who is trying the app right now, from their own state.
function trying() { $('nnow').replaceChildren(...TEAMS.filter(r => /^(blind|eyes)$/.test(r.id)).flatMap(staff).map(id => { const m = crew[id], li = document.createElement('li'), b = el('button', '', li), s = el('b', m.stale ? '' : m.state || '', b); el('i', '', s); s.append(m.name); el('span', '', b).textContent = `${word(id)}. ${m.now || m.job}`; el('small', '', b).textContent = (m.model || '').replace('Claude ', ''); b.onclick = () => pick(id); return li; })); $('nnow').parentNode.hidden = !$('nnow').children.length; }

/* ---------- who went home ---------- */
// gone: true in someone's doc = nothing more is needed from them. thanks = one line: what their work gave.
function leftOpen() { const ids = order.filter(id => crew[id].gone); text($('ltitle'), ids.length ? `روّحوا بالسلامة: ${num(ids.length)}` : 'لسه محدش روّح'); $('lagain').hidden = !ids.length || !moving;
  $('llist').replaceChildren(...ids.map(id => { const m = crew[id], li = document.createElement('li'); el('b', '', li).textContent = m.name; el('small', '', li).textContent = m.thanks || m.now; el('em', '', li).textContent = (m.model || '').replace('Claude ', ''); return li; })); $('left').showModal(); }
$('lclose').onclick = () => $('left').close(); $('left').addEventListener('click', e => { if (e.target === $('left')) $('left').close(); }); $('lagain').onclick = () => { $('left').close(); enter('rest'); view.again(); };

/* ---------- the refresh button: how far the work got ---------- */
// doc crew/steps = {title, steps: [{text, state: done|now|next, note}]}. The button reads the database again and says when the last news was written.
const clock12 = t => new Date(t).toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' }), STEP = { done: 'خلص', now: 'شغّالين فيه', next: 'لسه' };
let steps = null, busy = false; const stamps = () => Object.fromEntries(order.filter(id => crew[id].at).map(id => [id, crew[id].at + '|' + crew[id].now + '|' + crew[id].state]));
function reachDraw(ok, seen) {
  const last = Math.max(0, ...order.map(id => Date.parse(crew[id].at) || 0).filter(t => t < Date.now() + 6e4)), age = Date.now() - last, row = (box, title, sub, end, cls) => { const li = el('li', cls || '', box); el('b', '', li).textContent = title; if (sub) el('small', '', li).textContent = sub; el('em', '', li).textContent = end; };
  text($('rwhen'), ok ? last ? `آخر خبر اتكتب الساعة ${clock12(last)}، ${ago(age)}.` : 'لسه مافيش أخبار مكتوبة.' : 'مش قادر أوصل دلوقتي. اللي تحت آخر حالة وصلت للصفحة.');
  const on = order.filter(id => crew[id].state === 'working'), quiet = ok && on.length && age > 30 * 6e4; $('rold').hidden = !quiet; if (quiet) text($('rold'), 'بقالنا أكتر من نص ساعة من غير خبر. يا إما الخطوة طويلة، يا إما الشغل واقف. اسأل في الشات.');
  const now = stamps(), news = seen ? order.filter(id => now[id] && now[id] !== seen.who[id]) : []; $('rdiff').hidden = !seen; $('rnew').replaceChildren(); if (seen) { if (!news.length) row($('rnew'), 'مافيش حاجة جديدة', `من الساعة ${clock12(seen.t)}`, ''); else for (const id of news) row($('rnew'), crew[id].name, crew[id].now, word(id)); }
  const list0 = steps && Array.isArray(steps.steps) ? steps.steps.filter(s => s && str(s.text) && STEP[s.state]) : []; $('rst').hidden = !list0.length; text($('rsth'), `${str(steps && steps.title)}: خلص ${num(list0.filter(s => s.state === 'done').length)} من ${num(list0.length)}`); $('rsteps').replaceChildren(); for (const s of list0) row($('rsteps'), s.text, str(s.note), STEP[s.state], 's-' + s.state);
  $('rno').hidden = !on.length; $('rnow').replaceChildren(); for (const id of on) row($('rnow'), crew[id].name, crew[id].now, brief(Date.now() - (Date.parse(crew[id].at) || Date.now())), '');
}
async function reach() {
  if (busy) return; busy = true; for (const k of ['ref', 'ragain']) { $(k).setAttribute('aria-busy', 'true'); text($(k), 'بيجيب…'); } if (!$('reach').open) $('reach').showModal(); text($('rwhen'), 'بجيب آخر خبر…');
  let ok = false, seen = null; try { seen = JSON.parse(localStorage.getItem('crew-seen')); if (!seen || !seen.who) seen = null; } catch {}
  try { const s = await Promise.race([base.collection('crew').get(), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 10000))]); ok = !(s.metadata && s.metadata.fromCache); if (s.docs.length) take(s.docs); } catch {}
  reachDraw(ok, seen); if (ok) try { localStorage.setItem('crew-seen', JSON.stringify({ t: Date.now(), who: stamps() })); } catch {}
  for (const k of ['ref', 'ragain']) $(k).removeAttribute('aria-busy'); text($('ref'), 'حدّث'); text($('ragain'), 'حدّث تاني'); busy = false;
}
$('ref').onclick = $('ragain').onclick = reach; $('rclose').onclick = () => $('reach').close(); $('reach').addEventListener('click', e => { if (e.target === $('reach')) $('reach').close(); });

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
let base = null; const take = docs => { link = 'on'; steps = (docs.find(d => d.id === 'steps') || { data: () => null }).data(); window.lookFrom?.(base, (docs.find(d => d.id === 'look') || { data: () => null }).data()); proposals((docs.find(d => d.id === 'proposals') || { data: () => 0 }).data()); fresh((docs.find(d => d.id === 'news') || { data: () => null }).data()); for (const d of docs) if (crew[d.id]) { const v = d.data() || {}, m = crew[d.id]; for (const k of ['state', 'now', 'place', 'at', 'model', 'link', 'linkText', 'thanks']) m[k] = str(v[k]); m.gone = v.gone === true; if (m.gone && follow === d.id) follow = null; m.results = Array.isArray(v.results) ? v.results.filter(s => typeof s === 'string' && s).slice(0, 5) : []; } show(); trying(); };
const late = setTimeout(() => { if (link === 'wait') { link = 'off'; show(); } }, 10000);
(async () => { const db = window.claude && await window.claude.use('db'); if (!db) { link = 'off'; return show(); }
  base = db; window.dayFrom?.(db); db.collection('crew').onSnapshot(s => { clearTimeout(late); take(s.docs); }, () => { clearTimeout(late); link = 'off'; show(); }); })().catch(() => { link = 'off'; show(); });
setInterval(show, 30000); trying(); listing(); show(); begin();
}
