// Table tennis from above: the player's bat follows the finger, the mouse or the arrow keys. First to five.
{
  const box0 = $('game'), g = $('gcv'), c = g.getContext('2d'); let on = false, w = 0, h = 0, k = 1, me = .5, foe = .5, ball, score, rival = 'القطة', msg = '', pause = 0, keys = 0, last = 0;
  const ar = n => n.toLocaleString('ar-EG'), serve = dir => { ball = { x: .5, y: .5, vx: (Math.random() - .5) * .5, vy: .55 * dir }; pause = .8; };
  function start() { score = [0, 0]; msg = ''; const free = Object.keys(crew).filter(id => crew[id].state === 'done' && !crew[id].gone); rival = free.length ? crew[free[Math.floor(Math.random() * free.length)]].name : 'القطة'; me = foe = .5; serve(1); tell(); $('gagain').hidden = true; }
  const tell = () => $('gscore').textContent = msg || `إنت ${ar(score[0])}، ${rival} ${ar(score[1])}`;
  function fit() { const b = g.getBoundingClientRect(); k = Math.min(2, devicePixelRatio || 1); w = b.width; h = b.height; g.width = w * k; g.height = h * k; }
  window.game = () => { inRoom = 'rest'; follow = null; box0.hidden = false; on = true; window.sfx?.start(); fit(); start(); last = 0; requestAnimationFrame(tick); $('gclose').focus({ preventScroll: true }); window.show(); };
  window.gameOff = () => { on = false; box0.hidden = true; };
  $('gclose').onclick = window.gameOff; $('gagain').onclick = start;
  g.addEventListener('pointermove', e => { const b = g.getBoundingClientRect(); me = (e.clientX - b.left) / w; }); g.addEventListener('pointerdown', e => { const b = g.getBoundingClientRect(); me = (e.clientX - b.left) / w; g.setPointerCapture(e.pointerId); });
  addEventListener('keydown', e => { if (!on) return; const q = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (e.key === 'Escape') { e.stopImmediatePropagation(); return window.gameOff(); } if (q) { e.preventDefault(); e.stopImmediatePropagation(); keys = q; } }, true); addEventListener('keyup', e => { if (/^Arrow/.test(e.key)) keys = 0; });
  new ResizeObserver(() => on && fit()).observe(g);
  function move(dt) {
    me = Math.max(.1, Math.min(.9, me + keys * dt * 1.3)); if (msg) return; if ((pause -= dt) > 0) return;
    const aim = ball.vy < 0 ? ball.x + .06 * Math.sin(ball.y * 9 + score[0]) : .5, st = dt * (.42 + .05 * score[0]); foe += Math.max(-st, Math.min(st, aim - foe)); ball.x += ball.vx * dt; ball.y += ball.vy * dt; if (ball.x < .03 || ball.x > .97) { ball.vx = Math.abs(ball.vx) * (ball.x < .5 ? 1 : -1); }
    for (const [bat, y, d] of [[me, .92, -1], [foe, .08, 1]]) if (ball.vy * d < 0 && Math.abs(ball.y - y) < .025 && Math.abs(ball.x - bat) < .13) { ball.vy = d * Math.min(1.25, Math.abs(ball.vy) * 1.06); ball.vx += (ball.x - bat) * 3.2; ball.vx = Math.max(-.9, Math.min(.9, ball.vx)); window.sfx?.hit('ball'); }
    if (ball.y < -.03 || ball.y > 1.03) { const won = ball.y < 0; score[won ? 0 : 1]++; window.sfx?.hit(won ? 'ok' : 'bad'); if (Math.max(...score) >= 5) { msg = won ? `كسبت ${rival} ${ar(score[0])} مقابل ${ar(score[1])}` : `${rival} كسبك ${ar(score[1])} مقابل ${ar(score[0])}`; $('gagain').hidden = false; } else serve(won ? -1 : 1); tell(); }
  }
  function tick(n) { if (!on) return; const dt = Math.min(.03, (n - last) / 1000 || 0); last = n; move(dt); paint(); requestAnimationFrame(tick); }
  function paint() { c.setTransform(k, 0, 0, k, 0, 0); box(c, 0, 0, w, h, '#1f6f8f'); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12); line(c, '#ffffff88', 2, w / 2, 8, w / 2, h - 8); line(c, '#fff', 6, 0, h / 2, w, h / 2);
    for (const [x, y, f] of [[me, .92, '#d8322a'], [foe, .08, '#1b1f24']]) { oval(c, x * w + 3, y * h + 5, w * .115, 12, '#0004'); oval(c, x * w, y * h, w * .115, 12, f); }
    if (!msg) { oval(c, ball.x * w + 4, ball.y * h + 6, 8, 8, '#0004'); oval(c, ball.x * w, ball.y * h, 8, 8, '#fff'); } }
  window.gameTest = { move, state: () => ({ me, foe, ball, score, msg, on }), aim: x => me = x };
}
