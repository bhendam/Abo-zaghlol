// The drawn world. World units: 4010 x 940. Everything is drawn from `crew` (filled by live.js).
const W = 4010, H = 940, G = 800, F = 772, TAU = Math.PI * 2;
const HOME = 1715, TAG = 78;                       // where the tester sits while waiting
const crew = {                           // x = position, state/now/place/at/model come from the database
  tester:     { name: 'المجرّب',  job: 'بيمشي في السوق ويجرّب البرنامج كتاجر', x: HOME, shirt: '#e8663c', pants: '#31424f', skin: '#a8704a' },
  designer:   { name: 'المصمّم',  job: 'بيرسم شاشات البرنامج', x: 2200, shirt: '#d94f86', pants: '#3a3350', skin: '#c08a62' },
  reviewer:   { name: 'المراجع',  job: 'بيراجع التصميم ويطلّع عيوبه', x: 1960, shirt: '#e0a93a', pants: '#40393a', skin: '#b57d55' },
  accountant: { name: 'المحاسب',  job: 'بيبني الحسابات', x: 2680, shirt: '#4a8fc7', pants: '#2b3a4d', skin: '#b98259' },
  reports:    { name: 'مصمّم التقارير', tag: 'التقارير', job: 'بيرسم التقارير وتسليم اليوم', x: 2440, shirt: '#2fa39a', pants: '#3b3a44', skin: '#c48f68' },
  uiux:       { name: 'خبير الشكل', job: 'بيراجع الشكل وسهولة الاستخدام ويقترح', x: 3010, shirt: '#8e5bc9', pants: '#2f3440', skin: '#bd8760' },
  fullstack:  { name: 'الفل ستاك', job: 'بيحكم: يوافق على المفيد ويردّ على الباقي', x: 3250, shirt: '#34489c', pants: '#2b2b33', skin: '#a9744e' },
  backend:    { name: 'خبير الداتا', job: 'بيراجع الحسابات وقاعدة البيانات ويقترح', x: 3490, shirt: '#3c8f5c', pants: '#3a3330', skin: '#b67f58' },
  saver:      { name: 'أمين الحفظ', job: 'بيحفظ الشغل كله على جيت هاب', x: 3835, shirt: '#b8733a', pants: '#2f3a40', skin: '#b98560' }
};
const $ = id => document.getElementById(id);
const scene = $('scene'), cv = $('cv'), cx = cv.getContext('2d');

/* ---------- small drawing helpers ---------- */
const box = (c, x, y, w, h, f, r = 0) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const poly = (c, f, ...p) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); };
const line = (c, col, w, ...p) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
const oval = (c, x, y, a, b, f) => { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, a, b, 0, 0, TAU); c.fill(); };
const vgrad = (c, y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const sign = (c, x, y, w, t, bg, fg) => { box(c, x - w / 2 + 5, y + 6, w, 56, '#0005', 8); box(c, x - w / 2, y, w, 56, bg, 8); box(c, x - w / 2, y, w, 5, '#fff4', 4);
  c.fillStyle = fg; c.font = '40px Lalezar, Cairo, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText(t, x, y + 31); };
const fish = (c, x, y, s, col = '#c9dbe0') => { c.save(); c.translate(x, y); c.scale(s, Math.abs(s)); oval(c, 0, 0, 20, 8, col); poly(c, col, -16, 0, -30, -9, -27, 0, -30, 9); oval(c, 2, 3, 15, 4, '#ffffff66'); oval(c, 12, -2, 2, 2, '#14323a'); c.restore(); };
const crate = (c, x, y, full) => { // x = centre, y = bottom
  if (full) { oval(c, x, y - 32, 25, 9, '#eef8fa'); fish(c, x - 5, y - 36, .8); fish(c, x + 6, y - 32, -.8, '#a9c6cf'); }
  box(c, x - 29, y - 32, 58, 32, '#2f86a8', 4); box(c, x - 32, y - 34, 64, 9, '#5cb4cf', 4);
  for (const k of [-18, 0, 18]) box(c, x + k - 6, y - 19, 12, 5, '#17536c', 2); box(c, x + 14, y - 25, 15, 25, '#0a2a3a33'); };

/* ---------- people ---------- */
const limb = (c, x, y, a, l1, b, l2, w, col, col2) => {
  const ex = x + Math.sin(a) * l1, ey = y + Math.cos(a) * l1, hx = ex + Math.sin(a + b) * l2, hy = ey + Math.cos(a + b) * l2;
  line(c, col2 || col, w * .82, ex, ey, hx, hy); line(c, col, w, x, y, ex, ey); return [hx, hy]; };
const drop = (a, b) => Math.cos(a) * 40 + Math.cos(a - b) * 38;
const STAND = { legs: [[.06, .04], [-.06, .04]], arms: [[.05, .2], [-.1, .25]], lean: 0 };
const SIT = { legs: [[1.42, 1.4], [1.3, 1.25]], arms: [[.7, .8], [.6, .9]], lean: .04 };
function man(c, x, y, dir, m, p) {
  c.save(); c.translate(x, y); oval(c, 0, 4, 40, 7, '#0005'); c.scale(dir, 1);
  const hip = -Math.max(...p.legs.map(l => drop(...l))) - 7, dark = '#0002';
  const leg = ([a, b], shade) => { const [fx, fy] = limb(c, 0, hip, a, 40, -b, 38, 19, m.pants); line(c, '#20262b', 13, fx, fy, fx + 11, fy + 2); if (shade) line(c, dark, 19, 0, hip, Math.sin(a) * 40, hip + Math.cos(a) * 40); };
  const up = () => { c.translate(0, hip); c.rotate(p.lean); c.translate(0, -hip); };
  const arm = ([a, b], shade) => { const h = limb(c, 0, hip - 50, a, 30, b, 28, 14, m.shirt, m.shirt); oval(c, h[0], h[1], 8, 8, m.skin); if (shade) line(c, dark, 14, 0, hip - 50, Math.sin(a) * 30, hip - 50 + Math.cos(a) * 30); return h; };
  c.save(); up(); arm(p.arms[1], 1); c.restore(); leg(p.legs[1], 1); leg(p.legs[0]);
  up();
  c.fillStyle = m.shirt; c.beginPath(); c.moveTo(-15, hip + 6); c.quadraticCurveTo(-22, hip - 40, -13, hip - 60); c.quadraticCurveTo(2, hip - 68, 14, hip - 58); c.quadraticCurveTo(22, hip - 30, 16, hip + 6); c.closePath(); c.fill();
  poly(c, '#0001', -15, hip + 6, -19, hip - 30, -13, hip - 58, -4, hip - 40, -3, hip + 6);
  const hy = hip - 86, tilt = p.nod || 0; line(c, m.skin, 13, 0, hip - 60, 3, hip - 72);
  c.save(); c.translate(3, hy); c.rotate(tilt);
  oval(c, 0, 0, 21, 23, m.skin); oval(c, 20, 4, 6, 5, m.skin); oval(c, -4, 3, 4, 6, '#0002'); oval(c, 11, -2, 2.6, 3.2, '#1b1614');
  c.fillStyle = '#231a18'; c.beginPath(); c.arc(-1, -4, 23, 2.5, 5.9); c.quadraticCurveTo(4, -12, -10, -4); c.closePath(); c.fill();
  if (m === crew.tester) { box(c, 12, 8, 13, 4, '#231a18', 2); c.fillStyle = '#f4ead8'; c.beginPath(); c.arc(-1, -7, 24, Math.PI, 0); c.fill(); box(c, 14, -12, 24, 6, '#d9c9ad', 3); }
  if (m === crew.reviewer) { c.strokeStyle = '#1b1614'; c.lineWidth = 2.5; c.beginPath(); c.arc(12, -1, 8, 0, TAU); c.moveTo(4, -2); c.lineTo(-10, -4); c.stroke(); }
  if (m === crew.designer) line(c, '#ffe08a', 4, -14, -8, 6, -14);
  if (m === crew.backend) { c.strokeStyle = '#e9eef0'; c.lineWidth = 4; c.beginPath(); c.arc(-1, -2, 25, 3.5, 5.6); c.stroke(); oval(c, -3, 3, 7, 9, '#e9eef0'); }
  c.restore();
  const hand = [Math.sin(p.arms[0][0]) * 30 + Math.sin(p.arms[0][0] + p.arms[0][1]) * 28, hip - 50 + Math.cos(p.arms[0][0]) * 30 + Math.cos(p.arms[0][0] + p.arms[0][1]) * 28];
  if (p.item) p.item(c, hand); arm(p.arms[0]); c.restore();
}
const walkPose = (ph, carry) => { const l = q => [.52 * Math.sin(q), .06 + .95 * Math.max(0, Math.cos(q))];
  return { legs: [l(ph), l(ph + Math.PI)], lean: carry ? -.05 : .06, nod: .03 * Math.sin(ph * 2),
    arms: carry ? HOLD : [[-.5 * Math.sin(ph), .35], [.5 * Math.sin(ph), .35]], item: carry && holding(carry), hold: carry || '' }; };
const HOLD = [[.35, 1.2], [.3, 1.25]];
const holding = kind => (c, h) => crate(c, h[0] - 2, h[1] + 2, kind === 'full');

/* ---------- the tester's walk: a list of steps he works through ---------- */
const go = (x, carry) => ({ x, carry }), act = (a, t, more) => ({ a, t, ...more });
const ROUTES = {
  store: [go(1650), act('pick', .9), go(1500, 'empty'), act('put', .9), go(1590), act('note', 2.4)],
  farm:  [go(1130), act('net', 4), act('pick', .8), go(830, 'full'), act('put', .9)],
  buyer: [go(590), act('pick', .8), go(400, 'full'), act('put', .9), act('note', 2.6)],
  office: [go(1775), act('note', 4), act('think', 2)],
  round: [go(1650), act('pick', .9), go(1130, 'empty'), act('put', .7), act('net', 4), act('pick', .8), go(830, 'full'), act('put', .9),
          go(1130), act('net', 3.4), act('pick', .8), go(830, 'full'), act('put', .9, { truck: 1 }), act('pick', .8), go(400, 'full'), act('put', .9), act('note', 3),
          act('pick', .8), go(1500, 'empty'), act('put', .8), act('note', 2)]
};
for (const [k, x] of [['store', 1590], ['farm', 1010], ['buyer', 400], ['office', 1775]]) ROUTES['call-' + k] = [go(x), act('call', 6)]; // news of the second farm, by phone
const T = { two: false, remote: false, route: '', i: 0, t: 0, ph: 0, dir: -1, pose: STAND, preview: false, load: 0, truck: 0, away: 0 };
const working = m => m.state === 'working' && !m.stale;
function stepTester(dt) {
  const m = crew.tester, want = T.preview ? T.show : working(m) && !T.up ? (ROUTES[m.place] ? m.place : 'round') : 'home';
  if (want !== T.route) { T.route = want; T.i = 0; T.t = 0; T.arrived = false; if (want === 'buyer' && T.load && !T.away) T.away = 1; }
  if (T.away) { T.truck -= dt * 330 * T.away; if (T.truck < -1150) { T.away = -1; T.load = 0; T.truck = -1150; T.wait = 14; } if (T.away < 0) { if ((T.wait -= dt) > 0) T.truck = -1150; else if (T.truck >= 0) { T.truck = 0; T.away = 0; } } }
  const s = want === 'home' ? go(HOME) : ROUTES[want][T.i];
  if (s.x !== undefined) {
    const d = s.x - m.x, st = Math.min(Math.abs(d), (T.preview ? 250 : 175) * dt);
    if (Math.abs(d) > .5) { T.dir = Math.sign(d); m.x += T.dir * st; const f = Math.floor(T.ph / Math.PI); T.ph += st * TAU / 150; if (Math.floor(T.ph / Math.PI) !== f) window.sfx?.hit('step'); T.pose = walkPose(T.ph, s.carry); T.act = 'walk'; return; }
    T.arrived = true; if (want === 'home') { T.act = 'sit'; T.dir = -1; return; }
  } else {
    if (!T.t) window.sfx?.hit(s.a, s.a === 'call' ? T.remote : 0); T.t += dt; const k = Math.min(1, T.t / s.t), dip = Math.sin(k * Math.PI);
    T.act = s.a;
    if (s.a === 'net') { const q = T.t * 2.6; T.dir = -1; T.pose = { legs: [[.35, .3], [-.35, .15]], lean: .28 + .12 * Math.sin(q), arms: [[1 + .3 * Math.sin(q), .3], [.8 + .3 * Math.sin(q), .5]], item: net(q), hold: 'net' }; }
    else if (s.a === 'call') { T.dir = m.x > 660 ? -1 : 1; T.pose = { ...STAND, nod: .07 * Math.sin(T.t * 4), arms: [[.75 + .02 * Math.sin(T.t * 3), 2.15], [.3 + .25 * Math.sin(T.t * 2.2), 1.2]], item: phone, hold: 'phone' }; }
    else if (s.a === 'think') T.pose = { ...STAND, nod: .08 * Math.sin(T.t * 3), arms: [[.7, 2.1], [.4, 1.5]] };
    else if (s.a === 'note') T.pose = { ...STAND, nod: .25, lean: .03, arms: [[.3, 1.7 + .08 * Math.sin(T.t * 14)], [.35, 1.55]], hold: 'note', item: (c, h) => { box(c, h[0] - 2, h[1] - 26, 20, 32, '#0b1d24', 4); box(c, h[0], h[1] - 23, 16, 25, '#9ff0e0', 2); } };
    else { const held = s.a === 'pick' ? k > .5 : k < .5; T.pose = { legs: [[.75 * dip, 1.4 * dip], [.35 * dip, 1.1 * dip]], lean: .75 * dip, arms: [[.35 + .3 * dip, 1.2 - .7 * dip], [.3 + .3 * dip, 1.25 - .7 * dip]],
      item: held && holding(kindNow()), hold: held ? kindNow() : '' }; }
    if (T.t < s.t) return;
    if (s.a === 'put' && Math.abs(m.x - 830) < 5) T.load = Math.min(4, T.load + 1);
    if (s.truck) T.away = 1;
  }
  T.i++; T.t = 0;
  if (T.i >= ROUTES[want].length) T.i = 0;
}
function kindNow() { const r = ROUTES[T.route] || [], s = r[T.i]; const n = s.a === 'pick' ? r[T.i + 1] : r[T.i - 1]; return (n && n.carry) || 'empty'; }
const net = q => (c, h) => { const a = 1.15 + .12 * Math.sin(q), ex = h[0] + Math.sin(a) * 105, ey = h[1] + Math.cos(a) * 105; line(c, '#c79a5b', 6, h[0] - 22, h[1] - 12, ex, ey);
  c.strokeStyle = '#eaf6f4'; c.lineWidth = 3; c.beginPath(); c.ellipse(ex + 14, ey + 2, 20, 9, 0, 0, TAU); c.stroke(); poly(c, '#eaf6f455', ex - 6, ey + 2, ex + 34, ey + 2, ex + 20, ey + 30, ex + 6, ey + 30); if (Math.sin(q) > .2) fish(c, ex + 14, ey + 14, .7); };

const phone = (c, h) => { c.save(); c.translate(h[0], h[1]); c.rotate(.2); box(c, -5, -17, 10, 26, '#0b1d24', 3); c.restore(); };
// The second farm: far bank, small, with a foreman who phones.
const FAR = [660, 668], foreman = { shirt: '#7a5bc4', pants: '#3a3350', skin: '#a8704a' };
function second(c, t) {
  const [x, y] = FAR; oval(c, x + 40, y - 4, 118, 24, '#6b5a3c'); oval(c, x + 40, y - 6, 110, 19, vgrad(c, y - 26, y + 12, '#7fc3c0', '#1c6a78'));
  for (let i = 0; i < 3; i++) { const u = x + 30 + i * 34 + 10 * Math.sin(t * .6 + i); line(c, '#ffffff66', 2, u - 12, y - 14 + i * 7, u + 12, y - 14 + i * 7); }
  c.save(); c.translate(x + 60, y - 118); c.scale(.62, .62); line(c, '#5a4030', 9, -70, 50, -70, 150); line(c, '#5a4030', 9, 70, 50, 70, 150); sign(c, 0, 0, 270, 'المزرعة التانية', '#6a4fb3', '#fdf1e3'); c.restore();
  const on = T.remote && T.act === 'call'; c.save(); c.translate(x - 50, y + 10); c.scale(.55, .55);
  man(c, 0, 0, 1, foreman, { ...STAND, nod: on ? .08 * Math.sin(t * 5) : 0, arms: on ? [[.75, 2.15], [.5 + .4 * Math.sin(t * 3), .9]] : [[.05, .2], [-.1, .25]], item: on && phone }); c.restore();
}
function callLine(c, t) { // dots run from the foreman's phone to the tester's
  const a = [FAR[0] - 40, FAR[1] - 100], b = [crew.tester.x + T.dir * 14, G - 165], q = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 150];
  for (let i = 0; i < 16; i++) { const k = (i / 16 + t * .22) % 1, u = 1 - k; oval(c, u * u * a[0] + 2 * u * k * q[0] + k * k * b[0], u * u * a[1] + 2 * u * k * q[1] + k * k * b[1], 5, 5, '#ffd9a8'); }
}

/* ---------- fixed scenery, painted once ---------- */
function palm(c, x, y, s, col) { c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = 13; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(14, -120, -4, -230); c.stroke();
  for (const [dx, dy] of [[-95, 10], [-85, -40], [-35, -70], [40, -68], [88, -30], [92, 22], [-60, 48], [58, 52]]) { c.fillStyle = col; c.beginPath(); c.moveTo(-4, -230); c.quadraticCurveTo(dx * .5 - 4, -262 + dy * .5, dx, -230 + dy); c.quadraticCurveTo(dx * .45, -236 + dy * .6, -4, -222); c.fill(); } c.restore(); }
function far(c) {
  c.fillStyle = '#2d6067'; c.beginPath(); c.moveTo(-200, 720); for (let x = -200; x <= 2900; x += 50) c.lineTo(x, 600 - 34 * Math.sin(x / 210) - 18 * Math.sin(x / 83)); c.lineTo(2900, 720); c.fill();
  for (const x of [120, 360, 720, 1010, 1330, 1600, 2050, 2420]) palm(c, x, 630, .62 + (x % 7) * .03, '#22525a');
  for (const [x, w, h] of [[500, 90, 80], [600, 60, 120], [1480, 110, 90], [1800, 70, 130], [2230, 120, 95]]) { box(c, x, 620 - h, w, h + 60, '#275860'); for (let i = 0; i < 4; i++) box(c, x + 12 + (i % 2) * 28, 632 - h + (i >> 1) * 30, 11, 14, i % 3 ? '#1c464e' : '#ffcf8f'); }
}
function still(c) {
  // banks and road
  c.fillStyle = '#2f6a4e'; c.beginPath(); c.moveTo(-50, 690); c.bezierCurveTo(500, 640, 1100, 660, 1500, 676); c.lineTo(W + 50, 690); c.lineTo(W + 50, H); c.lineTo(-50, H); c.fill();
  box(c, -50, 768, W + 100, 200, vgrad(c, 768, 940, '#6d5a4c', '#3b3233')); box(c, -50, 768, W + 100, 5, '#8f7762');
  for (let x = 0; x < W; x += 170) box(c, x + (x * 7) % 60, 868 + (x * 3) % 40, 60, 4, '#5a4a42', 2);
  // farm
  oval(c, 1080, 716, 232, 52, '#6b5a3c'); oval(c, 1080, 711, 222, 46, vgrad(c, 665, 760, '#7fc3c0', '#1c6a78'));
  palm(c, 1318, 720, 1.05, '#1d5a44'); palm(c, 806, 706, .9, '#1f5f48');
  for (const x of [870, 884, 900, 1270, 1288, 1302]) { line(c, '#4f9a5c', 5, x, 745, x + 5, 690 + (x % 9) * 3); oval(c, x + 5, 688 + (x % 9) * 3, 4, 12, '#8a5a36'); }
  line(c, '#5a4030', 10, 990, 668, 990, 560); line(c, '#5a4030', 10, 1150, 668, 1150, 560); sign(c, 1070, 545, 210, 'المزرعة', '#2f8a5b', '#fdf1e3');
  // store
  box(c, 1410, 500, 340, 272, vgrad(c, 500, 772, '#c98d6a', '#9d6550')); box(c, 1398, 486, 364, 24, '#7a4a40', 4); box(c, 1700, 510, 50, 262, '#0002');
  box(c, 1450, 610, 250, 162, '#2a2325', 4); for (let i = 0; i < 4; i++) box(c, 1446, 600 + i * 8, 258, 6, '#b7c2bf'); box(c, 1462, 682, 226, 6, '#6f5546');
  for (let i = 0; i < 3; i++) crate(c, 1500 + i * 74, 682, 0); for (let i = 0; i < 3; i++) crate(c, 1500 + i * 74, 772, 0);
  sign(c, 1580, 524, 210, 'المخزن', '#2f6fa0', '#fdf1e3');
  // buyer's stall
  box(c, 80, 556, 12, 220, '#5a4030'); box(c, 478, 556, 12, 220, '#5a4030'); box(c, 100, 590, 372, 130, '#1b4a52');
  for (let i = 0; i < 8; i++) { const x = 60 + i * 56.5; c.fillStyle = i % 2 ? '#fdf1e3' : '#d84a3a'; c.beginPath(); c.moveTo(x + 14, 520); c.lineTo(x + 62, 520); c.lineTo(x + 56.5, 588); c.arc(x + 28, 588, 28.2, 0, Math.PI); c.fill(); }
  box(c, 74, 512, 440, 12, '#8d2f28', 4); sign(c, 285, 446, 220, 'المشتري', '#b83a2d', '#fdf1e3');
  box(c, 88, 692, 270, 82, vgrad(c, 692, 774, '#8a5f43', '#5b3d30')); for (let i = 1; i < 5; i++) box(c, 88 + i * 54, 700, 3, 74, '#0003'); box(c, 80, 680, 286, 16, '#e6f3f5', 6);
  for (let i = 0; i < 6; i++) fish(c, 118 + i * 40, 676 - (i % 2) * 7, i % 2 ? 1 : -1, i % 3 ? '#c9dbe0' : '#e9a08c');
  box(c, 428, 730, 60, 44, '#77878a', 4); box(c, 420, 722, 76, 9, '#c8d3d3', 3); 
  // office
  const room = (x, w, a, b, t) => { box(c, x, 366, w, 408, '#4b3942', 6); box(c, x + 16, 384, w - 32, 386, vgrad(c, 384, 770, a, b)); box(c, x + 16, 752, w - 32, 22, '#3d2d33');
    poly(c, '#33252c', x - 22, 372, x + 18, 330, x + w - 18, 330, x + w + 22, 372); sign(c, x + w / 2, 326, t.length * 26 + 60, t, '#fdf1e3', '#43303a'); };
  room(1812, 1016, '#8b5f5d', '#6d4a50', 'المكتب'); room(2866, 772, '#5f6f9a', '#454d70', 'مكتب المراجعة'); room(3664, 306, '#7a8a62', '#56633f', 'الأرشيف');
}
// What hangs on the wall over a desk, in a 106 x 116 box.
function panelArt(c, m, id, t) {
  const on = working(m), st = m.state;
  if (on && id === 'designer') { const k = (t / 7) % 1; box(c, 32, 10, 42, 92, '#24313a', 7); box(c, 35, 14, 36, 82, '#fff', 4); [['#1c9c92', 18, 14], ['#d94f86', 36, 20], ['#6f5bc4', 60, 12], ['#e8903c', 76, 14]].forEach(([f, y, h], i) => { const q = Math.max(0, Math.min(1, k * 5 - i)); if (q) box(c, 38, y, 30 * q, h, f, 2); }); }
  else if (on && id === 'accountant') { const n = Math.floor(t * 2.5) % 9; for (let i = 0; i < n; i++) { box(c, 60, 14 + i * 11, 32, 5, '#2f6fa0', 2); box(c, 14, 14 + i * 11, 14 + (i * 13) % 22, 5, '#d84a3a', 2); } }
  else if (on && id === 'reports') { box(c, 26, 8, 54, 100, '#fff', 2); box(c, 32, 15, 42, 7, '#2fa39a', 1); for (let i = 0; i < 4; i++) { const q = .4 + .6 * Math.abs(Math.sin(t * .4 + i)); box(c, 34 + i * 10, 62 - 30 * q, 7, 30 * q, ['#1c9c92', '#6f5bc4', '#e8903c', '#2f6fa0'][i]); } for (let i = 0; i < 4; i++) box(c, 32, 72 + i * 8, i < Math.floor(t) % 5 ? 42 : 0, 4, '#b9aca4', 1); }
  else if (on && id === 'uiux') { for (const [x, f] of [[12, '#b9aca4'], [60, '#8e5bc9']]) { box(c, x, 22, 34, 66, '#24313a', 5); box(c, x + 3, 26, 28, 58, '#fff', 3); for (let i = 0; i < (x < 20 ? 6 : 3); i++) box(c, x + 6, 30 + i * (x < 20 ? 9 : 17), 22, x < 20 ? 5 : 12, f, 2); } oval(c, 77 + 6 * Math.sin(t * 1.7), 55 + 16 * Math.sin(t * 1.1), 5, 5, '#e8663c'); }
  else if (on && id === 'backend') { for (let i = 2; i >= 0; i--) { const y = 26 + i * 26; box(c, 26, y, 54, 20, '#3c8f5c'); oval(c, 53, y + 20, 27, 8, '#3c8f5c'); oval(c, 53, y, 27, 8, Math.floor(t * 1.5) % 3 === i ? '#ffd34d' : '#8fd0a6'); } }
  else if (on && id === 'saver') { const k = (t * .5) % 1; box(c, 18, 60, 70, 40, '#b8733a', 4); box(c, 14, 54, 78, 10, '#d99b5e', 3); box(c, 42, 74, 22, 7, '#fdf6ea', 2); if (k < .8) box(c, 39, 12 + k * 40, 28, 30 - Math.max(0, k * 40 - 12), '#1c9c92', 2); }
  else if (on && id === 'fullstack') { const n = (window.PROPS || []).filter(p => p.state !== 'new'); line(c, '#8a7a76', 2, 53, 12, 53, 104); line(c, '#2f8a5b', 6, 17, 18, 24, 26, 37, 11); line(c, '#d84a3a', 6, 70, 11, 84, 25); line(c, '#d84a3a', 6, 84, 11, 70, 25); let a = 0, b = 0; for (const p of n) { const no = p.state === 'rejected', k = no ? b++ : a++; if (k < 7) box(c, no ? 60 : 12, 36 + k * 10, 34, 6, no ? '#e3aaa0' : '#a9d8bd', 2); } }
  else if (on) { const n = Math.floor(t * .8) % 6; for (let i = 0; i < 5; i++) { box(c, 14, 16 + i * 18, 52, 6, '#b9aca4', 3); if (i < n) line(c, i % 3 == 1 ? '#d84a3a' : '#2f8a5b', 5, 76, 19 + i * 18, 81, 24 + i * 18, 91, 12 + i * 18); } }
  else if (st === 'done') line(c, '#2f6f55', 11, 32, 60, 48, 76, 78, 38);
  else if (st) for (let i = 0; i < 3; i++) oval(c, 30 + i * 23, 58, 7, 7, Math.floor(t * 1.2) % 4 > i ? '#4b3942' : '#8a7a76');
}
function deskPose(m, id, t) {
  const on = working(m), st = m.state, p = { ...SIT, arms: [...SIT.arms] };
  if (on) {
    if (id === 'designer' || id === 'reports') { p.lean = .14; p.nod = .12; p.arms = [[.85 + .16 * Math.sin(t * 5), .75 + .2 * Math.cos(t * 3.3)], [.6, .8]]; p.hold = 'pencil'; p.item = (c, h) => line(c, '#ffd34d', 6, h[0] - 4, h[1] - 10, h[0] + 14, h[1] + 16); }
    else if (id === 'accountant' || id === 'backend' || id === 'saver') { p.lean = .1; p.nod = .14; p.arms = [[.65, .95 + .16 * Math.sin(t * 17)], [.7, .85 + .16 * Math.sin(t * 13 + 1)]]; }
    else { const q = Math.sin(t * 1.5); p.lean = .22; p.nod = .2 + .08 * q; p.arms = [[.75 + .22 * q, .8], [.6, .8]]; p.hold = 'lens'; p.item = (c, h) => { line(c, '#3b2a22', 6, h[0], h[1], h[0] + 12, h[1] - 8); c.strokeStyle = '#f5e2b8'; c.lineWidth = 5; c.fillStyle = '#c9f3f566'; c.beginPath(); c.arc(h[0] + 24, h[1] - 14, 15, 0, TAU); c.fill(); c.stroke(); }; }
  } else if (st === 'done') { p.lean = -.16; p.nod = -.05 + .02 * Math.sin(t); p.arms = [[.5, 1.75], [.1, .4]]; p.hold = 'tea'; p.item = (c, h) => tea(c, h[0] + 6, h[1] + 4, t); }
  else { p.lean = .2 + .012 * Math.sin(t * 1.4); p.nod = .16 + .06 * Math.sin(t * .5); p.arms = [[.85, 2.05], [.8, .7]]; p.legs = [[1.42, 1.4 - .12 * Math.max(0, Math.sin(t * 7)) * (Math.sin(t * .6) > 0)], SIT.legs[1]]; }
  return p;
}
function desk(c, m, id, t) {
  const x = m.x, on = working(m), st = m.state;
  // wall panel: what comes out of this desk
  box(c, x - 137, 500, 106, 116, '#0004', 6); box(c, x - 141, 494, 106, 116, on ? '#fdf6ea' : '#a99a94', 6);
  c.save(); c.translate(x - 141, 494);
  panelArt(c, m, id, t);
  c.restore();
  // lamp
  line(c, '#2c2026', 4, x - 60, 384, x - 60, 420); poly(c, '#2c2026', x - 74, 420, x - 46, 420, x - 30, 446, x - 90, 446);
  if (on) { const g = c.createLinearGradient(0, 446, 0, 760); g.addColorStop(0, '#ffe2a08c'); g.addColorStop(1, '#ffe2a000'); poly(c, g, x - 88, 446, x - 32, 446, x + 62, 752, x - 172, 752); oval(c, x - 60, 447, 26, 6, '#fff3cf'); }
  // chair, person, desk
  box(c, x - 20, F - 46, 48, 9, '#2c2026', 4); box(c, x + 22, F - 108, 9, 66, '#2c2026', 4); box(c, x, F - 40, 7, 38, '#2c2026');
  const p = deskPose(m, id, t);
  man(c, x, F, -1, m, p);
  box(c, x - 140, F - 72, 112, 10, '#d39a68', 3); box(c, x - 134, F - 62, 8, 60, '#8a5a40'); box(c, x - 42, F - 62, 8, 60, '#8a5a40'); box(c, x - 134, F - 62, 100, 14, '#a86f4c');
  if (id === 'accountant') { box(c, x - 126, F - 80, 44, 8, '#2f6fa0', 2); box(c, x - 72, F - 84, 26, 12, '#24313a', 3); if (on) { const u = 14 + (t * 9) % 26; box(c, x - 67, F - 84 - u, 16, u, '#fff8ea', 1); } }
  if (id === 'designer') { poly(c, '#fdf6ea', x - 128, F - 76, x - 66, F - 76, x - 60, F - 72, x - 134, F - 72); box(c, x - 124, F - 92, 13, 20, '#1c9c92', 2); line(c, '#ffd34d', 3, x - 120, F - 92, x - 124, F - 108); line(c, '#e8663c', 3, x - 115, F - 92, x - 112, F - 106); }
  if (id === 'uiux' || id === 'backend' || id === 'fullstack') { box(c, x - 124, F - 118, 54, 36, '#1f272c', 4); box(c, x - 100, F - 84, 8, 12, '#1f272c'); if (on) box(c, x - 120, F - 114, 46, 28, '#9ff0e0', 2); }
  if (id === 'reviewer') { if (on) for (let i = 0; i < 3; i++) box(c, x - 122 + i * 3, F - 76 - i * 4, 56, 4, i % 2 ? '#e8dccb' : '#fdf6ea', 1); else line(c, '#24313a', 4, x - 126, F - 86, x - 126, F - 75, x - 78, F - 75, x - 78, F - 86); }
}
function tea(c, x, y, t) { box(c, x - 7, y - 16, 14, 18, '#f6e3d0aa', 3); box(c, x - 6, y - 11, 12, 12, '#a9431e', 3); for (let i = 0; i < 2; i++) { c.strokeStyle = '#ffffff66'; c.lineWidth = 2.5; c.beginPath(); for (let k = 0; k < 6; k++) c.lineTo(x - 3 + i * 7 + 3 * Math.sin(k + t * 2 + i), y - 20 - k * 5); c.stroke(); } }
function truck(c, x, t) { // x = rear end, faces left
  const mv = T.away && !(T.wait > 0 && T.away < 0), j = mv ? Math.sin(t * 24) * 1.4 : 0; oval(c, x - 120, G - 4, 135, 9, '#0005');
  for (let i = 0; i < T.load; i++) crate(c, x - 40 - (i % 2) * 66, G - 64 - (i >> 1) * 34 + j, 1);
  c.save(); c.translate(0, j); box(c, x - 150, G - 64, 150, 38, '#e9d8bd', 4); box(c, x - 150, G - 48, 150, 7, '#d84a3a'); box(c, x - 156, G - 104, 7, 78, '#c7b395');
  c.fillStyle = '#2b8c98'; c.beginPath(); c.moveTo(x - 154, G - 118); c.lineTo(x - 204, G - 118); c.quadraticCurveTo(x - 222, G - 92, x - 228, G - 70); c.lineTo(x - 244, G - 62); c.lineTo(x - 244, G - 24); c.lineTo(x - 154, G - 24); c.fill();
  poly(c, '#bfe7ea', x - 164, G - 108, x - 200, G - 108, x - 216, G - 74, x - 164, G - 74); oval(c, x - 240, G - 48, 6, 8, '#fff1bd'); c.restore();
  for (const k of [48, 200]) { oval(c, x - k, G - 18, 21, 21, '#1c2124'); oval(c, x - k, G - 18, 9, 9, '#c8d3d3'); const a = -T.truck / 21; line(c, '#59666a', 4, x - k, G - 18, x - k + 8 * Math.cos(a), G - 18 - 8 * Math.sin(a)); }
}

const seatPose = t => ({ ...SIT, legs: [[1.42, 1.35 - .14 * Math.max(0, Math.sin(t * 6)) * (Math.sin(t * .5) > 0)], [1.2, 1.1]], lean: .05 + .012 * Math.sin(t * 1.5), nod: .1 * Math.sin(t * .4), arms: [[.45, 1.6 + .25 * Math.max(0, Math.sin(t * .35))], [.6, .7]], hold: 'tea', item: (c, h) => tea(c, h[0] + 5, h[1] + 3, t) });

/* ---------- camera and frame ---------- */
const cam = { x: 420, z: 1.5 }; let follow = null, dragX = null, rest = false, layers, vw = 0, vh = 0, dpr = 1, base = 1, S = 1, ox = 0, oy = 0;
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches; let moving = !reduced;
function layer(fn, over = 0) { const k = Math.min(4000 / (W + 2 * over), base * dpr * 1.25), o = document.createElement('canvas'); o.width = (W + 2 * over) * k; o.height = H * k; const c = o.getContext('2d'); c.scale(k, k); c.translate(over, 0); fn(c); return o; }
let view = null; // set by world.js when the browser can draw 3D; otherwise this file paints the flat scene
function size() { if (view) { vw = scene.clientWidth; vh = scene.clientHeight; view.size(); return; } vw = scene.clientWidth; vh = scene.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = vw * dpr; cv.height = vh * dpr; base = Math.max(vw / W, vh / H, .5); layers = [layer(far, 200), layer(still)]; if (!moving) frame(0); }
function aim() {
  const narrow = vw / base < 1900;
  if (follow) return [crew[follow].x - (follow === 'tester' ? 0 : 60), narrow ? 1.12 : 1.45];
  if (dragX !== null) return [dragX, 1];
  if (!narrow) return [W / 2, 1];
  return [crew.tester.x, 1];
}
const mix = (a, b, k) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * k)) + ')';
let clock = 0;
function frame(dt) {
  clock += dt; const t = clock; stepTester(dt); if (view) return view.draw(dt, t);
  const [ax, az] = aim(), sp = moving ? 1 - Math.exp(-dt * (t < 6 ? 1.1 : 3.2)) : 1; cam.z += (az - cam.z) * sp; S = base * cam.z;
  const half = vw / S / 2, clampX = v => Math.max(half, Math.min(W - half, v)); cam.x = clampX(cam.x + (clampX(ax) - cam.x) * sp);
  ox = vw / 2 - cam.x * S; oy = vh - H * S - (T.preview ? $('hud').offsetHeight * .72 : 0);
  const c = cx, d = .62 - .38 * Math.cos(t / 28); c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const g = c.createLinearGradient(0, 0, 0, vh * .8); g.addColorStop(0, mix([9, 34, 48], [32, 92, 108], d)); g.addColorStop(.6, mix([24, 72, 84], [226, 138, 112], d)); g.addColorStop(1, mix([64, 110, 112], [255, 204, 150], d)); c.fillStyle = g; c.fillRect(0, 0, vw, vh);
  for (let i = 0; i < 46; i++) { c.globalAlpha = Math.max(0, 1 - d * 1.05) * (.5 + .5 * Math.sin(t * 1.5 + i)); c.fillStyle = '#fdf1e3'; c.fillRect((i * 137.5) % vw, (i * 61) % (vh * .42), 2, 2); } c.globalAlpha = 1;
  const sx = vw * .3, sy = vh * (.72 - .34 * d); oval(c, sx, sy, 74, 74, 'rgba(255,214,150,.22)'); oval(c, sx, sy, 38, 38, '#ffe3ae');
  c.setTransform(dpr * S, 0, 0, dpr * S, dpr * (vw / 2 - (cam.x * .7 + W * .15) * S), dpr * oy); c.drawImage(layers[0], -200, 0, W + 400, H);
  c.setTransform(dpr * S, 0, 0, dpr * S, dpr * ox, dpr * oy); c.drawImage(layers[1], 0, 0, W, H);
  if (T.two) second(c, t);
  // pond life
  c.save(); c.beginPath(); c.ellipse(1080, 711, 220, 44, 0, 0, TAU); c.clip(); for (let i = 0; i < 7; i++) { const y = 678 + i * 11, x = 1080 + Math.sin(t * .5 + i * 2) * 60 + (i % 3 - 1) * 100; line(c, '#ffffff55', 3, x - 34, y, x + 34, y); } c.restore();
  const wx = 1210, a0 = t * 4; line(c, '#5a4030', 6, wx - 26, 708, wx + 26, 708); for (let i = 0; i < 6; i++) line(c, '#eaf6f4', 5, wx, 700, wx + 24 * Math.cos(a0 + i * TAU / 6), 700 + 18 * Math.sin(a0 + i * TAU / 6)); for (let i = 0; i < 6; i++) { const q = (t * 1.3 + i / 6) % 1; oval(c, wx - 20 - q * 34, 700 - Math.sin(q * 3) * 26, 3, 3, '#ffffffaa'); }
  const fj = (t % 6) / 1.1; if (fj < 1) { c.save(); c.translate(980 + fj * 70, 706 - Math.sin(fj * Math.PI) * 62); c.rotate(-.9 + fj * 1.8); fish(c, 0, 0, 1); c.restore(); }
  // night shade, then lights
  { const n = c.createLinearGradient(0, 330, 0, 620), a = .36 * (1 - d); n.addColorStop(0, 'rgba(6,26,40,0)'); n.addColorStop(1, `rgba(6,26,40,${a})`); c.fillStyle = n; c.fillRect(-10, 330, W + 20, H); }
  for (let i = 0; i < 9; i++) { const x = 92 + i * 48, y = 606 + 10 * Math.sin(i * .8); oval(c, x, y, 15, 15, 'rgba(255,214,130,.25)'); oval(c, x, y, 6, 6, '#ffe9b5'); } oval(c, 1575, 652, 90, 40, 'rgba(255,214,130,.13)');
  for (const id in crew) if (id !== 'tester') desk(c, crew[id], id, t);
  sheets(c, t);
  truck(c, 800 + T.truck, t);
  // tester
  const m = crew.tester; if (T.act === 'sit') { crate(c, m.x + 2, G + 8, 0); crate(c, m.x - 74, G + 8, 0); man(c, m.x, G + 10, T.dir, m, seatPose(t)); }
  else { if (T.act === 'net') crate(c, m.x + 62, G + 12, 1); if (T.act === 'walk') for (let i = 0; i < 3; i++) { const q = (t * 1.6 + i / 3) % 1; oval(c, m.x - T.dir * (18 + q * 34), G + 8 - q * 10, 4 + q * 5, 3 + q * 3, `rgba(220,195,165,${.35 * (1 - q)})`); } man(c, m.x, G + 10, T.dir, m, T.pose); }
  if (T.two && T.remote && T.act === 'call') callLine(c, t);
  if (window.place) window.place((x, y) => [ox + x * S, oy + y * S]);
}
// Proposals (doc crew/proposals): "new" goes from the adviser to the full-stack desk, "accepted" goes on to whoever builds it. Nothing flies without a written proposal.
const flights = () => (window.PROPS || []).map(p => p.state === 'new' ? [p.from, 'fullstack', '#ffd98a'] : p.state === 'accepted' ? ['fullstack', p.to, '#8fe0b0'] : null).filter(f => f && crew[f[0]] && crew[f[1]] && f[1] !== 'tester').slice(-8);
const along = (t, i) => { const k = Math.max(0, Math.min(1, ((t * .2 + i * .381) % 1) * 1.5 - .2)); return k * k * (3 - 2 * k); };
function sheets(c, t) { flights().forEach(([a, b, f], i) => { const k = along(t, i), x = crew[a].x - 80 + (crew[b].x - crew[a].x) * k, y = F - 90 - Math.sin(k * Math.PI) * 130; c.save(); c.translate(x, y); c.rotate(.3 * Math.sin(t * 3 + i)); box(c, -13, -17, 26, 34, f, 2); for (let j = 0; j < 4; j++) box(c, -9, -11 + j * 7, 18, 2.5, '#0006'); c.restore(); }); }
function begin() {
  size(); new ResizeObserver(size).observe(scene);
  document.fonts.load('40px Lalezar', 'المزرعة').then(() => { view?.signs(); size(); }, () => {});
  let last = 0, seen = true; new IntersectionObserver(e => seen = e[0].isIntersecting).observe(scene);
  const loop = n => { const dt = Math.min(.05, (n - last) / 1000 || 0); last = n; if (moving && seen) frame(dt); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
}
