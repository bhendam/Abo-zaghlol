// The place, drawn flat: the market and every room in view at once. A room opens by growing over the rest. People walk through doors.
const cv = $('cv'), cx = cv.getContext('2d'), reduced = matchMedia('(prefers-reduced-motion:reduce)').matches; let moving = !reduced;
let follow = null, inRoom = null, vw = 0, vh = 0, view = null;
{
const FL = 58, team = id => TEAMS.find(r => r.id === id), OFFICE = id => TEAMS.find(r => r.who.includes(id)).id, lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = {}, P = {}, off = {}; for (const id of ['market', ...TEAMS.map(r => r.id)]) R[id] = { cur: null, goal: [0, 0, 1, 1], s: 0, px: 0 };
let dpr = 1, top = null, hits = [], spots = {}, tv = 0, shot = -9, honk = -9, leap = -9, hearts = -9, layers = null, d = .8, first = true;
const cat = { room: 'rest', x: 420, to: 420, dir: 1, rest: 3 };

/* ---------- where everything goes ---------- */
const need = id => id === 'rest' ? 1300 : id === 'market' ? 0 : Math.max(1, staff(team(id)).length) * 212 + 96;
function layout() {
  const slim = vw < 700, weigh = id => id === 'market' ? slim ? 4 : 3.6 : id === 'rest' ? slim ? 4.35 : 3.2 : Math.max(1.35, staff(team(id)).length), rows = slim ? [['market']] : [['market', 'rest']], cap = slim ? 4.35 : vw < 1200 ? 6 : 9;
  const load = r => r.reduce((a, id) => a + weigh(id), 0); for (const id of [...LOOK.order.filter(id => staff(team(id)).length), ...(slim ? ['rest'] : [])]) (rows.slice(1).find(r => load(r) + weigh(id) <= cap + .4) || rows[rows.push([]) - 1]).push(id);
  const pad = !$('opts').hidden && vw >= 700 ? 364 : 0, gap = 4, H0 = rows.length + .12; let y = 0; for (const id in R) R[id].shut = !rows.flat().includes(id); rows.forEach((r, i) => { const h = (vh - gap * (rows.length - 1)) * (i ? 1 : 1.12) / H0, sum = load(r); let x = vw; for (const id of r) { const w = (vw - pad - gap * (r.length - 1)) * weigh(id) / sum; x -= w; R[id].goal = [x, y, w, h]; x -= gap; } y += h + gap; });
  if (!moving) frame(0);
}
function size() { vw = scene.clientWidth; vh = scene.clientHeight; if (!vw || !vh) return; dpr = Math.min(2, devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; layers ||= [paint0(far), paint0(still)]; layout(); }
function paint0(fn) { const k = 1.6, o = document.createElement('canvas'); o.width = 1960 * k; o.height = H * k; const c = o.getContext('2d'); c.scale(k, k); c.translate(80, 0); fn(c); return o; }
const openRoom = () => T.preview ? 'market' : follow ? P[follow].room : inRoom;
function geo(id) { const r = R[id], [x, y, w, h] = r.cur, s = r.s, wu = Math.max(need(id), w / s), hu = h / s, fl = Math.max(FL, hu * (.16 + .14 * clamp((hu - 480) / 400, 0, 1))); return { x, y, w, h, s, wu, hu, f: hu - fl }; }
const seatX = (id, g) => { const w = crew[id].gone ? team(OFFICE(id)).who : staff(team(OFFICE(id))), n = w.length, slot = (g.wu - 80) / n; return slot * (n - 1 - w.indexOf(id) + .5) + 52; };
// Break-room places: T tennis, S sofa, B billiards, W standing.
const SPOTS = { T1: g => rx(g)[1] - 112, T2: g => rx(g)[1] + 112, L1: g => bedX(g) - 4, S1: () => 205, B1: g => rx(g)[2] - 118, S2: () => 268, B2: g => rx(g)[2] + 112, W1: g => rx(g)[2] - 165, W2: g => rx(g)[1] - 40, S3: () => 236, W3: g => rx(g)[1] + 60, W4: g => rx(g)[2] + 20, W5: () => 350, W6: g => rx(g)[1] - 10, W7: () => 140, W8: g => rx(g)[2] - 60, W9: g => rx(g)[1] + 160 };
const bedX = g => rx(g)[1] + 266;
const rx = g => [0, lerp(300, g.wu - 90, .29), g.wu - 230], doorX = g => g.wu - 42;

/* ---------- people going from room to room ---------- */
for (const id in crew) P[id] = { room: OFFICE(id), x: null, path: [], goal: 'seat', ph: 0, dir: -1, walk: false };
const goalOf = id => { const m = crew[id]; return id === 'tester' && (T.preview || working(m)) ? 'market' : m.state === 'done' ? 'rest' : 'seat'; };
const roomOf = (id, goal) => goal === 'seat' ? OFFICE(id) : goal;
const at = (id, g) => P[id].goal === 'rest' ? SPOTS[spots[id] ||= Object.keys(SPOTS).find(k => !Object.values(spots).includes(k)) || 'W1'](g) : seatX(id, g);
const route = (from, to) => from === to ? [] : [...(from === 'market' ? [] : [{ door: 1 }]), { to }];
function people(dt) {
  let known = false;
  for (const id in crew) { const p = P[id], m = crew[id], goal = goalOf(id); if (p.room === 'away') { if (m.gone) continue; p.room = OFFICE(id); p.goal = ''; p.x = null; } if (m.gone && !leave(id, p, dt)) continue; if (!m.state) { if (P[id].room !== 'market') P[id].x = seatX(id, geo(OFFICE(id))); continue; } known = true;
    if (goal !== p.goal) { p.goal = goal; if (errand?.who === id) errand = null, window.walkNote?.('', null); p.carry = ''; if (goal !== 'rest') delete spots[id]; p.path = route(p.room, roomOf(id, goal)); if (goal !== 'market') p.path.push({ home: 1 }); if (first || !dt || T.preview && id === 'tester') { p.room = roomOf(id, goal); p.path = []; p.x = null; } }
    const g = geo(p.room); p.walk = false; const s = p.path[0];
    if (!s) { if (p.room !== 'market') p.x = at(id, g); continue; }
    if (s.to) { const was = p.room; p.room = s.to; p.x = s.to === 'market' ? null : doorX(geo(s.to)); if (was === 'market') { crew.tester.x = HOME; T.route = ''; T.t = 0; } p.path.shift(); continue; }
    if (s.stay) { if ((s.stay -= dt) <= 0) p.path.shift(); continue; }
    if (s.wait) { if ((s.wait -= dt) <= 0) { p.path.shift(); if (!s.keep) p.carry = ''; } continue; }
    p.x = Math.min(p.x, doorX(g)); const x = s.door ? doorX(g) : s.home ? at(id, g) : s.x(g), k = Math.min(Math.abs(x - p.x), 200 * LOOK.speed * dt); p.dir = Math.sign(x - p.x) || p.dir; p.x += p.dir * k; p.ph += k * TAU / 150; p.walk = true; if (Math.abs(x - p.x) < 1) { p.path.shift(); if (errand?.who === id && !p.path.length) errand = null, window.walkNote?.('', null); } }
  if (known) first = false; const key = Object.keys(crew).filter(id => crew[id].gone).join(); if (key !== shutKey) { shutKey = key; layout(); }
}
// Going home: from the break room to the table by the door, takes the envelope, waves, and out. Each is seen off once in this browser.
let shutKey = '', byes = 0, paid = {}; try { paid = JSON.parse(localStorage.getItem('crew-paid')) || {}; } catch {}
const payX = g => g.wu - 104, gone = (id, p) => { p.room = 'away'; p.path = []; p.box = null; p.carry = ''; p.bye = false; delete spots[id]; };
function leave(id, p, dt) { // true while they are still on the way out
  if (p.bye) { const s = p.path[0]; if (s?.pay && !p.carry) { p.carry = '#f2c14e'; window.sfx?.hit('ok'); window.walkNote?.(`${crew[id].name} خد حقه ومروّح بالسلامة`); crew[id].hi = clock + 1.6; } if (s?.out) { gone(id, p); if (--byes <= 0) { byes = 0; window.walkNote?.(''); } return false; } return true; }
  if (paid[id] || !dt || T.preview || openRoom() && openRoom() !== 'rest') { if (paid[id] || T.preview || !dt) gone(id, p); return false; }
  farewell(id); return true;
}
function farewell(id) { const p = P[id], g = geo('rest'); paid[id] = 1; try { localStorage.setItem('crew-paid', JSON.stringify(paid)); } catch {} p.room = 'rest'; p.goal = 'rest'; p.bye = true; p.carry = ''; delete spots[id]; p.x = payX(g) - 70 - byes * 46; p.path = [{ stay: 1 + byes * 2.6 }, { x: payX }, { wait: 1.6, pay: 1, keep: 1 }, { x: doorX }, { out: 1 }]; byes++; }
const again = () => { if (byes) return; for (const id in crew) if (crew[id].gone) farewell(id); };
// Somebody gets up only for a proposal that is really written: new ones go to the full-stack, accepted ones to whoever builds them.
let errand = null, calm = 5, turn = 0;
function errands(dt) {
  if (errand || T.preview || !dt || (calm -= dt) > 0) return; calm = 9 / LOOK.speed;
  const live = (window.PROPS || []).filter(p => p.state === 'accepted' || p.state === 'new'), p = (window.MOVES || []).shift() || live[turn++ % (live.length || 1)]; if (!p) return;
  const who = p.state === 'new' ? p.from : 'fullstack', dest = p.state === 'new' ? 'fullstack' : p.to; if (!crew[who] || !crew[dest] || crew[who].gone || crew[dest].gone || who === dest || !crew[dest].state || P[who].path.length || P[dest].path.length || P[who].room === 'market' || P[dest].room === 'market' || p.state === 'rejected' || p.state === 'done') return;
  errand = { who, dest }; const a = P[who], from = a.room, to = P[dest].room; a.carry = p.state === 'new' ? '#ffd98a' : '#8fe0b0';
  a.path = [...route(from, to), { x: g => clamp(at(dest, g) + 66, 30, g.wu - 40) }, { wait: 2.6 }, ...route(to, from), { home: 1 }];
  window.walkNote?.(`${crew[who].name} بيودّي ${/^ال/.test(crew[dest].name) ? 'لل' + crew[dest].name.slice(2) : 'لـ' + crew[dest].name}: ${p.text}`, errand);
}

/* ---------- things in the rooms ---------- */
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
const hit = (id, g, x, y, w, h, fn) => { if (id === openRoom()) hits.push([g.x + (x - R[id].px) * g.s, g.y + y * g.s, w * g.s, h * g.s, fn]); };
function shell(c, id, g, t) {
  const st = STYLES[LOOK.style], col = LOOK.wall[id] || st.walls[TEAMS.findIndex(r => r.id === id)], { wu, hu, f } = g;
  c.fillStyle = vgrad(c, 0, f, shade(col, -.12), shade(col, .1)); c.fillRect(0, 0, wu, f); poly(c, '#0000001a', 0, 0, wu * .24, 0, 0, f);
  c.fillStyle = vgrad(c, f, hu, shade(st.floor, .12), shade(st.floor, -.2)); c.fillRect(0, f, wu, hu - f); box(c, 0, f - 9, wu, 9, shade(col, -.3));
  for (let x = -40; x < wu; x += 120) line(c, '#0002', 2, x + 40, f, x, hu);
  if (f > 560) for (let i = 0, n = Math.max(1, Math.floor(wu / 380)); i < n; i++) { c.save(); c.translate(wu * (i + .5) / n, (f - 300) * .52); c.scale(1.35, 1.35); window0(c, 0, 0, t); c.restore(); }
  if (hu - f > 110) { oval(c, wu * .45, (f + hu) / 2 + 14, wu * .36, (hu - f) * .24, shade(col, -.25)); oval(c, wu * .45, (f + hu) / 2 + 14, wu * .33, (hu - f) * .2, shade(col, .12)); }
  st.deco(c, wu, t);
  const x = doorX(g); box(c, x - 34, f - 196, 68, 196, shade(col, -.45), 5); box(c, x - 26, f - 188, 52, 188, '#1b1519', 3); poly(c, shade(col, -.2), x - 26, f - 188, x - 6, f - 176, x - 6, f, x - 26, f); oval(c, x - 11, f - 88, 3, 3, '#ffe3ae');
}
function window0(c, x, y, t) { box(c, x - 78, y - 62, 156, 128, '#fdf1e3', 6); c.save(); c.beginPath(); c.rect(x - 70, y - 54, 140, 112); c.clip(); sky(c, x - 70, y - 54, 140, 112); oval(c, x + 30, y - 16, 15, 15, d > .3 ? '#ffe3ae' : '#e9f2f5'); c.fillStyle = '#2d6067'; c.beginPath(); c.moveTo(x - 80, y + 70); for (let i = -80; i <= 80; i += 20) c.lineTo(x + i, y + 34 - 8 * Math.sin(i / 26)); c.lineTo(x + 80, y + 70); c.fill(); c.restore(); box(c, x - 3, y - 54, 6, 112, '#fdf1e3'); box(c, x - 84, y + 60, 168, 9, '#d9c3a6', 3); }
const mix = (a, b, k) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)) + ')';
function sky(c, x, y, w, h) { const g = c.createLinearGradient(0, y, 0, y + h), k = d < .5 ? d * 2 : 1, n = d < .5 ? 0 : d * 2 - 1, m = (a, b, e) => b.map((v, i) => a[i] + (v - a[i]) * k).map((v, i) => v + (e[i] - v) * n); g.addColorStop(0, mix([0, 0, 0], m([9, 34, 48], [70, 74, 118], [92, 176, 206]), 1)); g.addColorStop(1, mix([0, 0, 0], m([44, 84, 98], [250, 158, 112], [214, 236, 226]), 1)); c.fillStyle = g; c.fillRect(x, y, w, h); }
const paper = col => (c, h) => { box(c, h[0] - 4, h[1] - 24, 28, 34, col, 2); for (let j = 0; j < 4; j++) box(c, h[0], h[1] - 18 + j * 6, 19, 2.5, '#0006'); };
function person(c, id, x, f, t, dir, pose) { const m = crew[id], p = P[id]; if (m.hi > t) { pose = { ...pose, arms: [[2.5 + .35 * Math.sin(t * 13), .3], pose.arms[1]], item: null }; f -= Math.abs(Math.sin(t * 9)) * 16; } man(c, x, f, dir, m, pose); p.box = [x, f]; }
function office(c, id, g, t) {
  const r = team(id); c.save(); c.translate(0, g.f - F);
  for (const who of staff(r)) { const p = P[who], here = p.room === id && !p.path.length && p.goal === 'seat', x = seatX(who, g); desk(c, crew[who], who, t, x, here && !!crew[who].state, off[id]); if (here) p.box = [x, g.f]; hit(id, g, x - 142, g.f - 272, 108, 200, () => { shown[who] = t + 6; window.sfx?.hit('click'); say(crew[who].now || crew[who].job); }); }
  c.restore(); hit(id, g, 0, 0, g.wu - 90, g.f - 280, () => lights(id));
}
const shown = {}, say = s => { window.walkNote?.(s); clearTimeout(say.t); say.t = setTimeout(() => errand || window.walkNote?.(''), 6000); }, lights = id => { off[id] = !off[id]; window.sfx?.hit('click'); };
const SHOWS = 4;
function screen(c, x, y, w, h, t) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); const k = tv % SHOWS;
  if (k === 0) { box(c, x, y, w, h, '#2f8a4c'); for (let i = 0; i < 6; i += 2) box(c, x + i * w / 6, y, w / 6, h, '#3a9a57'); line(c, '#fff9', 2, x + w / 2, y, x + w / 2, y + h); for (let i = 0; i < 6; i++) oval(c, x + w * (.15 + .14 * i) + 6 * Math.sin(t * 2 + i * 2), y + h * (.3 + .4 * ((i * 7) % 3) / 2) + 4 * Math.cos(t * 1.7 + i), 4, 5, i % 2 ? '#d84a3a' : '#fdf1e3'); oval(c, x + w * (.5 + .36 * Math.sin(t * .9)), y + h * (.5 + .3 * Math.sin(t * 1.7)), 2.5, 2.5, '#fff'); }
  if (k === 1) { box(c, x, y, w, h, '#176a8c'); for (let i = 0; i < 4; i++) fish(c, x + ((t * (18 + i * 6) + i * 40) % (w + 50)) - 25, y + 12 + i * h / 4.6, .7, ['#ffb27d', '#ffe08a', '#c9dbe0', '#f08fa8'][i]); }
  if (k === 2) { box(c, x, y, w, h, '#2b1c3a'); for (let i = 0; i < 9; i++) { const v = h * (.2 + .7 * Math.abs(Math.sin(t * 3 + i * 1.3))); box(c, x + 6 + i * (w - 8) / 9, y + h - v, (w - 8) / 9 - 4, v, ['#ffc93c', '#ff7d6b', '#5fd0c0'][i % 3], 2); } }
  if (k === 3) { box(c, x, y, w, h, '#101a1e'); for (let i = 0; i < 70; i++) box(c, x + (Math.sin(i * 91 + Math.floor(t * 14)) * .5 + .5) * w, y + (Math.sin(i * 47 + Math.floor(t * 14) * 3) * .5 + .5) * h, 5, 2, '#9fb4b8'); }
  c.restore(); }
const beat = t => t * 2.4 * LOOK.speed;
function rest0(c, g, t) {
  const f = g.f, [, tx, bx] = rx(g), on = k => Object.keys(spots).find(id => spots[id] === k && P[id].room === 'rest' && !P[id].path.length && P[id].goal === 'rest'), sit = id => person(c, id, SPOTS[spots[id]](g), f, t, -1, seatPose(t + id.length));
  box(c, 22, f - 232, 138, 92, '#14191c', 6); screen(c, 29, f - 225, 124, 78, t); box(c, 86, f - 140, 10, 26, '#14191c'); box(c, 40, f - 66, 100, 60, '#6b4632', 5); for (let i = 0; i < 2; i++) oval(c, 72 + i * 36, f - 36, 4, 4, '#e8c08a'); hit('rest', g, 22, f - 232, 138, 92, channel);
  // sofa
  box(c, 172, f - 104, 150, 70, '#b8453c', 16); box(c, 306, f - 78, 26, 66, '#9a342e', 10); box(c, 172, f - 48, 150, 34, '#d05a4c', 10); for (const k of ['S1', 'S2', 'S3']) on(k) && sit(on(k)); box(c, 162, f - 70, 22, 58, '#a83c34', 9);
  // tea table under the sofa's lamp, the bed, and the envelopes by the door while somebody is leaving
  { const x = 392; box(c, x - 40, f - 62, 80, 8, '#d39a68', 3); for (const k of [-34, 26]) box(c, x + k, f - 54, 7, 54, '#8a5a40'); box(c, x - 26, f - 98, 26, 36, '#c9962f', 8); box(c, x - 20, f - 106, 14, 9, '#a87a20', 3); line(c, '#a87a20', 5, x, f - 76, x + 8, f - 76); tea(c, x + 20, f - 64, t); }
  { const x = bedX(g), id = on('L1'); box(c, x - 112, f - 92, 10, 92, '#5b3626', 3); box(c, x + 100, f - 62, 10, 62, '#5b3626', 3); box(c, x - 106, f - 38, 210, 14, '#7a4a30', 3); box(c, x - 102, f - 52, 202, 16, '#f2e6d2', 6); box(c, x - 98, f - 66, 52, 17, '#fdf6ea', 8);
    if (id) { c.save(); c.translate(0, 0); man(c, x + 92, f - 66, 1, crew[id], { ...STAND, arms: [[.1, .1], [-.05, .1]], flat: 1 }); P[id].box = [x, f]; c.restore(); const u = 3 * Math.sin(t * 1.3); c.fillStyle = '#2f6f86'; c.beginPath(); c.moveTo(x - 26, f - 38); c.lineTo(x - 26, f - 84 - u); c.quadraticCurveTo(x + 20, f - 96 - u, x + 98, f - 82); c.lineTo(x + 100, f - 38); c.fill(); box(c, x - 30, f - 86 - u, 14, 48 + u, '#cfe6ea', 5); c.fillStyle = '#fdf1e3'; c.textAlign = 'center'; for (let i = 0; i < 3; i++) { const q = (t * .35 + i / 3) % 1; c.globalAlpha = 1 - q; c.font = `800 ${14 + q * 12}px Cairo, sans-serif`; c.fillText('ز', x - 74 + q * 34 + 5 * Math.sin(t + i), f - 104 - q * 56); } c.globalAlpha = 1; }
    else box(c, x - 26, f - 60, 126, 22, '#2f6f86', 6); }
  if (byes) { const x = payX(g) + 6; box(c, x - 26, f - 62, 52, 8, '#d39a68', 3); for (const k of [-21, 15]) box(c, x + k, f - 54, 6, 54, '#8a5a40'); for (let i = 0; i < Math.min(5, byes); i++) box(c, x - 15, f - 68 - i * 5, 30, 4, i % 2 ? '#e0a92f' : '#f2c14e', 1); }
  // table tennis: two play each other, one alone keeps the ball up
  const a = on('T1'), b = on('T2'), q = beat(t) % 2, fly = q < 1 ? q : 2 - q, near = 1 - fly; box(c, tx - 74, f - 66, 148, 9, '#1f6f8f', 2); box(c, tx - 74, f - 66, 148, 3, '#fff'); box(c, tx - 2, f - 82, 4, 17, '#fff'); for (const k of [-56, 50]) box(c, tx + k, f - 57, 6, 57, '#2c3a40');
  const bat = (c, h) => { line(c, '#7a4a30', 6, h[0], h[1], h[0] + 7, h[1] - 10); oval(c, h[0] + 12, h[1] - 19, 10, 12, '#d8322a'); }, hitting = (k, n) => ({ legs: [[.25, .3], [-.25, .3]], lean: .14, nod: .05, arms: [[1.15 + .75 * Math.max(0, 1 - n * 5), .45], [.3, .8]], item: bat });
  if (a) person(c, a, SPOTS.T1(g), f, t, 1, hitting(a, b ? fly : near)); if (b) person(c, b, SPOTS.T2(g), f, t, -1, hitting(b, a ? near : fly));
  if (a && b) oval(c, tx - 82 + 164 * fly, f - 96 - 36 * Math.sin(fly * Math.PI * 2) ** 2, 5, 5, '#fff'); else if (a || b) oval(c, tx + (a ? -74 : 74), f - 118 - 40 * Math.sin((beat(t) % 1) * Math.PI), 5, 5, '#fff'); else oval(c, tx + 20, f - 71, 5, 5, '#fff');
  hit('rest', g, tx - 80, f - 110, 160, 110, () => window.game?.());
  // billiards
  const cue = (c, h) => line(c, '#e0b070', 5, h[0] - 34, h[1] - 14, h[0] + 74, h[1] + 12), stand = (c, h) => line(c, '#e0b070', 5, h[0] + 2, h[1] - 80, h[0] + 6, h[1] + 62), aim = Math.sin(t * .5) > 0, bend = t => ({ legs: [[.3, .15], [-.35, .1]], lean: .8, nod: -.5, arms: [[.7 + .12 * Math.sin(t * 3), .35], [1, .4]], item: cue }), idle = { ...STAND, arms: [[.6, 1.3], [-.1, .25]], item: stand }, u = on('B1'), v = on('B2');
  if (u) person(c, u, SPOTS.B1(g), f, t, 1, aim ? bend(t) : idle); if (v) person(c, v, SPOTS.B2(g), f, t, -1, aim ? idle : bend(t));
  box(c, bx - 88, f - 72, 176, 20, '#7a4a30', 5); box(c, bx - 80, f - 76, 160, 7, '#1f7a50', 2); for (const k of [-74, 60]) box(c, bx + k, f - 53, 14, 53, '#5b3626', 3); const e = clamp((t - shot) / 1.6, 0, 1), o = 1 - (1 - e) ** 3; ['#fff', '#ffc93c', '#d8322a', '#2b5fae', '#1b1f24'].forEach((k, i) => oval(c, bx + lerp(i ? 20 + i * 9 : -56, [-20, 66, -62, 12, 40][i], o), f - 81, 5, 5, k));
  hit('rest', g, bx - 90, f - 100, 180, 100, breakShot);
  for (const k of ['W1', 'W2', 'W3', 'W4', 'W5', 'W6', 'W7', 'W8', 'W9']) if (on(k)) person(c, on(k), SPOTS[k](g), f + 14, t, 1, { ...STAND, arms: [[.5, 1.75], [.1, .4]], item: (c, h) => tea(c, h[0] + 6, h[1] + 4, t) });
}
const channel = () => { tv++; window.sfx?.hit('click'); }, breakShot = () => { shot = clock; window.sfx?.hit('put'); };
function kitty(c, g, t, dt) {
  if (Math.abs(cat.to - cat.x) > 2 && dt) { cat.dir = Math.sign(cat.to - cat.x); cat.x += cat.dir * Math.min(Math.abs(cat.to - cat.x), 75 * dt); cat.rest = 4 + (t * 7) % 7; } else if (dt && (cat.rest -= dt) < 0) { if (cat.leave) { const all = TEAMS.map(r => r.id).filter(k => !R[k].shut); cat.room = all[Math.floor(Math.random() * all.length)]; cat.x = 5000; cat.leave = false; cat.to = 40 + Math.random() * 380; } else if (Math.random() < .3) { cat.leave = true; cat.to = 5000; } else cat.to = 40 + Math.random() * (g.wu - 160); }
  cat.x = Math.min(cat.x, doorX(g)); cat.to = Math.min(cat.to, doorX(g)); const mv = Math.abs(cat.to - cat.x) > 2, y = g.f + 20, w = t * 9, col = '#e39a4a', dk = '#c47a30'; c.save(); c.translate(cat.x, y); c.scale(cat.dir, 1); oval(c, 0, 1, 26, 4, '#0004');
  if (mv) { for (const [x, k] of [[-14, 0], [-9, 2], [10, 1], [15, 3]]) line(c, dk, 5, x, -12, x + 5 * Math.sin(w + k * 1.6), 0); oval(c, 0, -18, 21, 10, col); line(c, col, 5, -19, -22, -30, -32, -28 + 3 * Math.sin(t * 5), -44); } else { oval(c, -2, -13, 15, 14, col); line(c, col, 5, -14, -5, -26, -3, -30, -12 + 4 * Math.sin(t * 2)); }
  c.translate(mv ? 21 : 8, mv ? -28 : -32); oval(c, 0, 0, 11, 10, col); poly(c, col, -9, -5, -8, -17, -1, -9); poly(c, col, 9, -5, 8, -17, 1, -9); const blink = Math.sin(t * 1.3) > .97; for (const k of [0, 6]) oval(c, k, -1, 1.8, blink ? .4 : 2.4, '#1b1614'); oval(c, 5, 4, 1.6, 1.2, '#d86a6a'); c.restore();
  const e = (t - hearts) / 1.6; if (e < 1) for (let i = 0; i < 3; i++) { c.globalAlpha = 1 - e; heart(c, cat.x + (i - 1) * 18, y - 58 - e * 60 - i * 6, 7); c.globalAlpha = 1; }
  hit(cat.room, g, cat.x - 32, y - 52, 64, 56, pet);
}
const heart = (c, x, y, r) => { oval(c, x - r * .5, y, r * .62, r * .62, '#ff5f6d'); oval(c, x + r * .5, y, r * .62, r * .62, '#ff5f6d'); poly(c, '#ff5f6d', x - r * 1.05, y + r * .25, x + r * 1.05, y + r * .25, x, y + r * 1.4); }, pet = () => { hearts = clock; cat.to = cat.x; cat.rest = 4; window.sfx?.hit('meow'); };
function truck(c, x, t) { const j = honk + .5 > t ? 6 * Math.abs(Math.sin((t - honk) * 20)) : 0; c.save(); c.translate(0, -j); lorry(c, x, t); c.restore(); }
function market(c, g, t) {
  const r = R.market, w = g.w / g.s, m = crew.tester, X = r.px, bottom = 884, inside = P.tester.room === 'market'; sky(c, 0, 0, w, g.hu); // market units, x moved by px
  if (d < .5) for (let i = 0; i < 40; i++) { c.globalAlpha = (1 - d * 2) * (.5 + .5 * Math.sin(t * 1.5 + i)); c.fillStyle = '#fdf1e3'; c.fillRect((i * 137.5) % w, (i * 61) % (g.hu * .5), 3, 3); } c.globalAlpha = 1;
  const sy = g.hu - lerp(300, 440, d); oval(c, w * .3, sy, 60, 60, 'rgba(255,224,160,.25)'); oval(c, w * .3, sy, 32, 32, d > .2 ? '#ffe9bd' : '#e9f2f5');
  c.save(); c.translate(-X, g.hu - bottom - r.lift); c.drawImage(layers[0], -80 + X * .3, 0, 1960, H); c.drawImage(layers[1], -80, 0, 1960, H);
  if (T.two) second(c, t);
  c.save(); c.beginPath(); c.ellipse(1080, 711, 220, 44, 0, 0, TAU); c.clip(); for (let i = 0; i < 7; i++) { const y = 678 + i * 11, x = 1080 + Math.sin(t * .5 + i * 2) * 60 + (i % 3 - 1) * 100; line(c, '#ffffff55', 3, x - 34, y, x + 34, y); } c.restore();
  const wx = 1210, a0 = t * 4; line(c, '#5a4030', 6, wx - 26, 708, wx + 26, 708); for (let i = 0; i < 6; i++) line(c, '#eaf6f4', 5, wx, 700, wx + 24 * Math.cos(a0 + i * TAU / 6), 700 + 18 * Math.sin(a0 + i * TAU / 6));
  for (const [z, x0, s, per] of [[(t % 6) / 1.1, 980, 1, 1], ...[0, 1, 2, 3, 4].map(i => [(t - leap - i * .12) / 1.1, 890 + i * 85, 1.2, 1.7])]) if (z > 0 && z < 1) { c.save(); c.translate(x0 + z * 70, 706 - Math.sin(z * Math.PI) * 62 * per); c.rotate(-.9 + z * 1.8); fish(c, 0, 0, s); c.restore(); }
  { c.fillStyle = `rgba(6,26,40,${.42 * (1 - d)})`; c.fillRect(X - 20, 480, w + 40, 700); }
  for (let i = 0; i < 9; i++) { const x = 92 + i * 48, y = 606 + 10 * Math.sin(i * .8); oval(c, x, y, 15, 15, 'rgba(255,214,130,.25)'); oval(c, x, y, 6, 6, '#ffe9b5'); }
  truck(c, 800 + T.truck, t);
  if (inside) { if (T.act === 'net') crate(c, m.x + 62, G + 12, 1); if (T.act === 'walk') for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; oval(c, m.x - T.dir * (18 + q * 34), G + 8 - q * 10, 4 + q * 5, 3 + q * 3, `rgba(220,195,165,${.35 * (1 - q)})`); } man(c, m.x, G + 10, T.dir, m, T.act === 'sit' ? { ...STAND } : T.pose); if (T.two && T.remote && T.act === 'call') callLine(c, t); }
  c.restore(); const y0 = g.hu - bottom - r.lift; P.tester.mbox = [m.x, y0 + G + 10]; hit('market', { ...g }, 550 + T.truck, y0 + G - 130, 250, 130, horn); hit('market', { ...g }, 860, y0 + 660, 440, 110, splash);
}
const horn = () => { honk = clock; window.sfx?.hit('horn'); }, splash = () => { leap = clock; window.sfx?.hit('splash'); };

/* ---------- one frame ---------- */
function draw(dt, t) {
  if (!vw || !layers) return; const h = new Date(), hr = h.getHours() + h.getMinutes() / 60, want = T.preview && T.mood !== undefined ? clamp([.75, 1, .55, .05][Math.round(clamp(T.mood, 0, 3))], 0, 1) : { day: 1, dusk: .5, night: 0 }[LOOK.hour] ?? clamp(Math.min((hr - 4.5) / 3, (19 - hr) / 3), 0, 1), k = dt ? 1 - Math.exp(-dt * 7) : 1; d += (want - d) * (dt ? 1 - Math.exp(-dt * 1.5) : 1);
  const open = openRoom(); if (open) top = open;
  for (const id in R) { const r = R[id], b = id === open ? [0, 0, vw, vh] : r.goal; r.cur = r.cur ? r.cur.map((v, i) => Math.abs(b[i] - v) < .4 ? b[i] : lerp(v, b[i], k)) : [...b]; const [, , w, hh] = r.cur, close = id === open && (follow || T.preview);
    const s = id === 'market' ? (close || id === open ? clamp(hh / 620, .62, 1.25) : Math.max(hh / 470, w / 1800)) : close ? Math.max(Math.min(hh / 430, w / 330), Math.min(hh / 360, w / need(id))) : Math.min(hh / 360, w / need(id)); r.s = r.s ? lerp(r.s, s, dt ? k : 1) : s;
    const wide = w / r.s, full = id === 'market' ? 1800 : Math.max(need(id), wide), focus = id === 'market' ? P.tester.room === 'market' ? crew.tester.x : r.look ?? 900 : follow && id === open ? (P[follow].x ?? 0) - 40 : full - wide / 2, px = clamp(focus - wide / 2, 0, Math.max(0, full - wide)); r.px = lerp(r.px, px, dt ? k * .7 : 1); r.lift = id === 'market' && T.preview ? $('hud').offsetHeight * .8 / r.s : 0; }
  people(dt); errands(dt); if (R[cat.room].shut) cat.room = 'rest'; hits = []; const c = cx; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#08202a'; c.fillRect(0, 0, vw, vh);
  for (const id of Object.keys(R).filter(i => i !== top && !R[i].shut).concat(top || [])) { const g = geo(id), full = id === open && g.w > vw - 1 && g.h > vh - 1; g.full = full; if (!full && open && R[open].cur[2] > vw - 1 && R[open].cur[3] > vh - 1) continue;
    c.save(); c.beginPath(); c.roundRect(g.x, g.y, g.w, g.h, full ? 0 : 10); c.clip(); c.translate(g.x, g.y); c.scale(g.s, g.s);
    if (id === 'market') market(c, g, t); else { c.translate(-R[id].px, 0); shell(c, id, g, t); id === 'rest' ? rest0(c, g, t) : office(c, id, g, t);
      for (const who in P) { const p = P[who]; if (p.room !== id || !p.path.length || p.x === null) continue; p.box = [p.x, g.f]; const pose = p.walk ? walkPose(p.ph) : { ...STAND, arms: [[.8, 1], [-.1, .25]] }; if (p.carry) { pose.arms = [[.7, 1.1], pose.arms[1]]; pose.item = p.bye ? (c, h) => { box(c, h[0] - 6, h[1] - 14, 34, 22, '#f2c14e', 3); poly(c, '#d99f2a', h[0] - 6, h[1] - 14, h[0] + 28, h[1] - 14, h[0] + 11, h[1] - 2); } : paper(p.carry); } person(c, who, p.x, g.f + 10, t, p.walk ? p.dir : -1, pose); }
      if (LOOK.cat && cat.room === id) kitty(c, g, t, dt);
      if (off[id] || d < .5) { c.fillStyle = `rgba(4,14,24,${off[id] ? .55 : .2 * (1 - d * 2)})`; c.fillRect(0, 0, g.wu, g.hu); } }
    c.restore(); }
  if (!open && top && R[top].cur.every((v, i) => v === R[top].goal[i])) top = null;
  names(open); window.sfx?.air(T.preview ? T.mood ?? 1 : d > .3 ? 1 : 3, .3, .4, T.away);
}
// The tags stand on the floor under each one. Two that would touch go one above the other.
function names(open) {
  const far = !open, th = far ? 21 : 42, by = {}, crowd = Object.values(P).filter(p => p.room === 'rest').length, full = far && crowd > 4; // too many names to fit: the sign gives the count
  { const e = $('sign-rest'), s = 'أوضة الراحة' + (full ? `: ${crowd.toLocaleString('ar-EG')}` : ''); if (e && e.textContent !== s) e.textContent = s; } for (const id in P) { const p = P[id], e = $('tag-' + id); if (!e) continue; if (p.room === 'away') { e.style.visibility = 'hidden'; continue; } const g = geo(p.room), market = p.room === 'market', b = market ? p.mbox : p.box, vis = !!b && (!open || p.room === open) && !(full && p.room === 'rest') && !(T.preview && id === 'tester'); e.style.visibility = vis ? '' : 'hidden'; if (vis) (by[p.room] ||= []).push([id, e, g.x + (b[0] - R[p.room].px) * g.s, g, b[1]]); }
  for (const room in by) { const rows = []; for (const [id, e, x0, g, by0] of by[room].sort((a, b) => a[2] - b[2])) { const w = e.w0 && e.t0 === e.textContent + far ? e.w0 : (e.t0 = e.textContent + far, e.w0 = e.offsetWidth), x = clamp(x0 - w / 2, g.x + 2, g.x + g.w - w - 2); let r = 0; while (rows[r] > x - 2 && r < 7) r++; rows[r] = x + w; const floor = room === 'market' ? g.y + by0 * g.s + 4 : g.y + g.h - th - 2; e.style.transform = `translate(${Math.round(x)}px,${Math.round(Math.min(floor, g.y + g.h - th - 2) - r * (th + 1))}px)`; e.style.zIndex = 1; } }
  for (const id in R) { const e = $('sign-' + id), r = R[id].goal; if (!e) continue; e.hidden = !!open || R[id].shut; if (!open) e.style.transform = `translate(${Math.round(r[0] + r[2] - e.offsetWidth - 4)}px,${Math.round(r[1] + 4)}px)`; }
}
function tapAt(x, y) { // people first, then the top-most thing, then the room itself
  const open = openRoom(); let best = null; for (const id in P) { const p = P[id], b = p.room === 'market' ? p.mbox : p.box; if (!b || p.room === 'away' || open && p.room !== open) continue; const g = geo(p.room), X = g.x + (b[0] - R[p.room].px) * g.s, Y = g.y + b[1] * g.s, dx = Math.abs(x - X), hh = 185 * g.s; if (dx < Math.max(18, 38 * g.s) && y < Y + 6 && y > Y - hh && (!best || dx < best[1])) best = [id, dx]; }
  if (best) return { who: best[0] }; const o = hits.filter(q => x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]).pop(); if (o) return { act: o[4] };
  const r = Object.keys(R).find(i => { if (R[i].shut) return false; const q = R[i].goal; return x >= q[0] && x <= q[0] + q[2] && y >= q[1] && y <= q[1] + q[3]; }); return open ? {} : { room: r };
}
view = { draw, size, layout: () => layout(), signs: () => { layers = null; size(); }, straight() {}, tapAt, lights, channel, breakShot, horn, splash, pet, again, P, R, cat,
  tea(id) { crew[id].tea = clock + 90; crew[id].hi = clock + 2; window.sfx?.hit('put'); }, wave(id) { crew[id].hi = clock + 1.8; },
  drag(dx) { const r = R.market; if (openRoom() === 'market' && P.tester.room !== 'market') r.look = clamp((r.look ?? 900) - dx / r.s, 300, 1500); } };
}
function frame(dt) { clock += dt; stepTester(dt * LOOK.speed ** .5); view.draw(dt, clock); }
function begin() {
  view.size(); new ResizeObserver(() => view.size()).observe(scene);
  document.fonts.load('40px Lalezar', 'المزرعة').then(() => view.signs(), () => {});
  let last = 0; const loop = n => { const dt = Math.min(.05, (n - last) / 1000 || 0); last = n; if (moving && scene.clientHeight) frame(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
