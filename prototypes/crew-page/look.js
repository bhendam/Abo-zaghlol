// What the owner changed: style, hour, speed, order of the offices, the cat, and each one's shirt, hat and nickname. Kept in this browser and in doc crew/look.
const PAINT = ['#e8663c', '#d94f86', '#8e5bc9', '#34489c', '#2f86c4', '#2fa39a', '#3c8f5c', '#d9a33a', '#f2efe6', '#3a4248'];
// Styles: wall colour of each room, floor, and what hangs from the ceiling (drawn in room units, w = room width).
const STYLES = {
  souq: { name: 'السوق', walls: ['#b8694a', '#4f7596', '#c08a3e', '#6d8a45', '#8a5f95', '#3f8583', '#6b7a3f', '#a84f62'], floor: '#5b3f38',
    deco(c, w, t) { for (let x = 30, i = 0; x < w; x += 120, i++) { line(c, '#0003', 2, x, 0, x, 26 + (i % 2) * 14); c.save(); c.translate(x, 34 + (i % 2) * 14); c.rotate(.12 * Math.sin(t * 1.4 + i)); fish(c, 0, 0, .8, ['#f3d9b5', '#cfe6ea', '#f0b49a'][i % 3]); c.restore(); } } },
  sea: { name: 'البحر', walls: ['#2487a6', '#1f6fae', '#2f9c95', '#3f8fc0', '#27708f', '#3a7ca5', '#4a8f7a', '#157f86'], floor: '#d8b880',
    deco(c, w, t) { for (let i = 0; i < w / 46; i++) { const q = (t * .06 + i * .37) % 1; c.strokeStyle = `rgba(255,255,255,${.55 * (1 - q)})`; c.lineWidth = 2; c.beginPath(); c.arc((i * 97) % w + 8 * Math.sin(t + i), 300 - q * 290, 4 + i % 4 * 2, 0, TAU); c.stroke(); } } },
  lamps: { name: 'فوانيس', walls: ['#7b3b78', '#4b3f94', '#a34a5a', '#3d6b82', '#8a4a86', '#2f6f78', '#8a5a3a', '#5a3a8c'], floor: '#3a2a46',
    deco(c, w, t) { line(c, '#ffd98a88', 2, 0, 8, w, 8); for (let x = 40, i = 0; x < w; x += 105, i++) { c.save(); c.translate(x, 8); c.rotate(.07 * Math.sin(t * 1.2 + i)); const f = ['#ffc93c', '#ff7d6b', '#5fd0c0'][i % 3]; line(c, '#ffd98a', 2, 0, 0, 0, 14); poly(c, '#d9a33a', -8, 20, 0, 12, 8, 20); poly(c, f, -11, 22, 11, 22, 8, 46, -8, 46); box(c, -10, 46, 20, 4, '#d9a33a', 2); oval(c, 0, 34, 5, 8, '#fff6cf'); c.globalAlpha = .16 + .05 * Math.sin(t * 5 + i); oval(c, 0, 36, 34, 34, f); c.restore(); } } },
  match: { name: 'ماتش', walls: ['#c23b34', '#2b5fae', '#2f8a4c', '#d08a2a', '#333c46', '#8a3f6a', '#4f6fa8', '#1f7a50'], floor: '#4d8a3e',
    deco(c, w, t) { line(c, '#fff8', 2, 0, 5, w, 5); for (let x = 6, i = 0; x < w; x += 34, i++) { const k = 3 * Math.sin(t * 4 + i); poly(c, ['#fff', '#d8322a', '#1b1f24'][i % 3], x, 6, x + 28, 6, x + 14 + k, 34); } } },
  garden: { name: 'جنينة', walls: ['#d98b6a', '#7fa35a', '#d3a04a', '#5f9a7c', '#b9788c', '#6f86a8', '#a87f5a', '#4f8f6a'], floor: '#7a5a3c',
    deco(c, w, t) { for (let x = 20, i = 0; x < w; x += 58, i++) { const l = 28 + (i * 37) % 44, k = 4 * Math.sin(t + i); line(c, '#2c5f3a', 3, x, 0, x + k * .5, l * .5, x + k, l); for (let j = 1; j < 4; j++) oval(c, x + k * j / 4 + (j % 2 ? 6 : -6), l * j / 4, 7, 4, '#3f8a4e'); if (i % 3 === 0) oval(c, x + k, l, 7, 7, ['#ff8fa8', '#ffd34d'][i % 2]); } } }
};
const FRESH = () => ({ style: 'souq', hour: 'clock', speed: 1, cat: true, order: ['fish', 'review', 'trial', 'feed', 'install', 'blind', 'eyes'], wall: {}, shirt: {}, hat: {}, name: {}, t: 0 });
let LOOK = FRESH();
{
  const own = Object.fromEntries(Object.entries(crew).map(([id, m]) => [id, { shirt: m.shirt, hat: m.hat, name: m.name, tag: m.tag, chip: m.chip }])), pick1 = a => a[Math.floor(Math.random() * a.length)];
  const clean = v => { const f = FRESH(); if (!v || typeof v !== 'object') return f; const map = (o, ok) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, x]) => ok(k, x)));
    return { style: STYLES[v.style] ? v.style : f.style, hour: ['clock', 'day', 'dusk', 'night'].includes(v.hour) ? v.hour : 'clock', speed: [.6, 1, 2].includes(v.speed) ? v.speed : 1, cat: v.cat !== false,
      order: [...new Set([...(Array.isArray(v.order) ? v.order.filter(o => f.order.includes(o)) : []), ...f.order])], wall: map(v.wall, (k, x) => TEAMS.some(r => r.id === k) && PAINT.includes(x)), shirt: map(v.shirt, (k, x) => crew[k] && PAINT.includes(x)), hat: map(v.hat, (k, x) => crew[k] && HATS[x]), name: map(v.name, (k, x) => crew[k] && typeof x === 'string' && x && x.length <= 14), t: +v.t || 0 }; };
  function wear() { for (const id in crew) { const m = crew[id], o = own[id], n = LOOK.name[id]; m.shirt = LOOK.shirt[id] || o.shirt; m.hat = LOOK.hat[id] || o.hat; m.role = o.name; m.name = n || o.name; m.tag = n || o.tag; m.chip = n || o.tag; } }
  let db = null, wait = 0;
  // Call after any change by the owner.
  window.changed = () => { LOOK.t = Date.now(); wear(); options(); window.show?.(); view?.layout(); try { localStorage.setItem('crew-look', JSON.stringify(LOOK)); } catch {} clearTimeout(wait); wait = setTimeout(() => { try { db?.doc('crew/look').set(JSON.parse(JSON.stringify(LOOK))).catch(() => {}); } catch {} }, 1200); };
  window.lookFrom = (base, v) => { db = base; if (v && +v.t > LOOK.t) { LOOK = clean(v); wear(); options(); view?.layout(); } };
  try { LOOK = clean(JSON.parse(localStorage.getItem('crew-look'))); } catch {}

  /* the panel */
  const mk = (t, c, p, s) => { const e = document.createElement(t); if (c) e.className = c; if (s !== undefined) e.textContent = s; p?.append(e); if (t === 'button') e.type = 'button'; return e; };
  const set = (label, items, now, on) => { const f = mk('div', 'set', $('obody')); mk('h3', '', f, label); const g = mk('div', 'opts', f); g.setAttribute('role', 'group'); g.setAttribute('aria-label', label); for (const [v, s, sw] of items) { const b = mk('button', 'btn', g); b.dataset.k = label + v; if (sw) { const q = mk('span', 'sw', b); for (const x of sw) mk('u', '', q).style.background = x; } b.append(s); b.setAttribute('aria-pressed', v === now); b.onclick = () => { window.sfx?.hit('click'); on(v); }; } return g; };
  let first = null;
  window.options = () => { if ($('opts').hidden) return; const key = document.activeElement?.dataset?.k; $('obody').replaceChildren(); const ch = k => v => { LOOK[k] = v; changed(); };
    set('الستايل', Object.entries(STYLES).map(([k, s]) => [k, s.name, s.walls.slice(0, 4)]), LOOK.style, v => { LOOK.style = v; LOOK.wall = {}; changed(); });
    set('الوقت', [['clock', 'زي الساعة'], ['day', 'نهار'], ['dusk', 'مغرب'], ['night', 'ليل']], LOOK.hour, ch('hour'));
    set('سرعة المشي', [[.6, 'على مهلهم'], [1, 'عادي'], [2, 'بيجروا']], LOOK.speed, ch('speed'));
    set('القطة', [[true, 'موجودة'], [false, 'مشّيها']], LOOK.cat, ch('cat'));
    const g = set(first ? 'دوس على اللي يبدّل معاه' : 'مكان المكاتب: دوس على اتنين يبدّلوا', LOOK.order.filter(id => staff(TEAMS.find(r => r.id === id)).length).map(id => [id, TEAMS.find(r => r.id === id).name]), first, v => { if (!first) { first = v; return options(); } const a = LOOK.order.indexOf(first), b = LOOK.order.indexOf(v); [LOOK.order[a], LOOK.order[b]] = [LOOK.order[b], LOOK.order[a]]; first = null; changed(); });
    g.classList.add('swap'); if (key) [...$('obody').querySelectorAll('button')].find(b => b.dataset.k === key)?.focus({ preventScroll: true }); };
  const open = v => { $('opts').hidden = !v; first = null; view?.layout(); $('change').setAttribute('aria-expanded', v); options(); };
  $('change').onclick = () => { const v = $('opts').hidden; if (v) window.tab?.('place'); open(v); }; $('oclose').onclick = () => { open(false); $('change').focus(); }; window.closeOptions = () => { if (!$('opts').hidden) open(false); };
  $('luck').onclick = () => { LOOK.style = pick1(Object.keys(STYLES).filter(k => k !== LOOK.style)); LOOK.wall = {}; LOOK.hour = pick1(['day', 'dusk', 'night']); LOOK.order.sort(() => Math.random() - .5); for (const id in crew) { LOOK.shirt[id] = pick1(PAINT); LOOK.hat[id] = pick1(Object.keys(HATS)); } window.sfx?.hit('ok'); changed(); };
  $('reset').onclick = () => { LOOK = FRESH(); changed(); };

  /* one person's clothes, in their card */
  window.dress = id => { const box = $('pdress'); if (box.id0 === id && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; const key = document.activeElement?.dataset?.k; box.id0 = id; box.replaceChildren(); const m = crew[id];
    const a = mk('div', 'opts', box); a.setAttribute('role', 'group'); a.setAttribute('aria-label', 'لون القميص'); PAINT.forEach((p, i) => { const b = mk('button', 'dot', a); b.dataset.k = 's' + i; b.style.background = p; b.setAttribute('aria-label', 'قميص لون ' + (i + 1).toLocaleString('ar-EG')); b.setAttribute('aria-pressed', m.shirt === p); b.onclick = () => { LOOK.shirt[id] = p; changed(); }; });
    const h = mk('div', 'opts', box); h.setAttribute('role', 'group'); h.setAttribute('aria-label', 'على راسه'); for (const k in HATS) { const b = mk('button', 'btn', h, HATS[k][0]); b.dataset.k = 'h' + k; b.setAttribute('aria-pressed', m.hat === k); b.onclick = () => { LOOK.hat[id] = k; changed(); }; }
    const l = mk('label', 'nick', box, 'اسم الدلع'), n = mk('input', '', l); n.id = 'nick'; n.maxLength = 14; n.placeholder = m.role; n.value = LOOK.name[id] || ''; n.oninput = () => { const v = n.value.trim(); if (v) LOOK.name[id] = v; else delete LOOK.name[id]; changed(); };
    if (key) [...box.querySelectorAll('button')].find(b => b.dataset.k === key)?.focus({ preventScroll: true }); };
  wear();
}
