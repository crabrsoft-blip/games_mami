/* Invasores del espacio. Código propio; la idea parte del «Space Invaders» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d'), area = $('area'), ov = $('ov');
  var LW = 400, LH = 500, SP = [{ cols: 7, rows: 4, speed: 22, shoot: 1.6 }, { cols: 8, rows: 5, speed: 32, shoot: 1.1 }, { cols: 9, rows: 5, speed: 42, shoot: .8 }];
  var EMO = ['👾', '👽', '🐙', '🛸', '🤖'];
  var sp = +(localStorage.getItem('inv.sp') || 1), best = +(localStorage.getItem('inv.best') || 0);
  var aliens, dir, ship, pbul, abul, shields, score, lives, level, over = true, started = false, left = false, right = false, fireHeld = false, cool = 0, tmr = 0, sc = 1, ox = 0, oy = 0, lastT = 0, dead = 0, msgT = 0, total = 0, parts = [];

  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function hud() { $('sc').textContent = score; $('lv').textContent = new Array(lives + 1).join('♥') || '–'; $('lvn').textContent = level; }
  function wave() {
    var c = SP[sp]; aliens = []; dir = 1; pbul = null; abul = []; parts = [];
    for (var r = 0; r < c.rows; r++) for (var i = 0; i < c.cols; i++) aliens.push({ x: 40 + i * 38, y: 50 + r * 34 + Math.min(level - 1, 4) * 8, r: r, alive: true });
    total = aliens.length; ship = ship || { x: LW / 2 }; ship.x = LW / 2;
    shields = []; for (var s = 0; s < 4; s++) { var bx = 40 + s * 100, cells = []; for (var yy = 0; yy < 5; yy++) for (var xx = 0; xx < 9; xx++) { if (yy === 4 && xx > 2 && xx < 6) continue; if (yy === 0 && (xx === 0 || xx === 8)) continue; cells.push({ x: bx + xx * 6, y: 390 + yy * 6, hp: 2 }); } shields.push(cells); }
  }
  function start(s) { sp = s; localStorage.setItem('inv.sp', s); score = 0; lives = 3; level = 1; ship = null; wave(); over = false; started = true; dead = 0; ov.hidden = true; hud(); msg('inv.vamos'); msgT = 2; }
  function hitShield(x, y, w, h) {
    for (var s = 0; s < shields.length; s++) for (var i = 0; i < shields[s].length; i++) { var c = shields[s][i]; if (x < c.x + 6 && x + w > c.x && y < c.y + 6 && y + h > c.y) { c.hp--; if (c.hp <= 0) shields[s].splice(i, 1); return true; } }
    return false;
  }
  function boom(x, y, col) { for (var i = 0; i < 8; i++) { var a = Math.random() * 6.28; parts.push({ x: x, y: y, vx: Math.cos(a) * 60, vy: Math.sin(a) * 60, t: .5, c: col }); } }
  function update(dt) {
    var c = SP[sp], alive = aliens.filter(function (a) { return a.alive; });
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) msg(''); }
    if (dead > 0) { dead -= dt; if (dead <= 0) { if (lives <= 0) return gameOver(); ship.x = LW / 2; abul = []; } return; }
    if (left) ship.x -= 190 * dt; if (right) ship.x += 190 * dt; ship.x = Math.max(18, Math.min(LW - 18, ship.x));
    cool -= dt; if (fireHeld && cool <= 0 && !pbul) { pbul = { x: ship.x, y: 452 }; cool = .25; }
    if (!alive.length) { level++; hud(); wave(); msg('inv.oleada', { n: level }); msgT = 2; return; }
    var v = (c.speed + (level - 1) * 4) * (1 + (total - alive.length) / total * 2.6) * dir, edge = false;
    alive.forEach(function (a) { a.x += v * dt; if (a.x < 16 || a.x > LW - 16) edge = true; });
    if (edge) { dir = -dir; alive.forEach(function (a) { a.x += -v * dt * 1.5; a.y += 14; }); }
    if (alive.some(function (a) { return a.y > 440; })) { lives = 0; hud(); dead = .8; boom(ship.x, 470, '#f87171'); return; }
    if (pbul) {
      pbul.y -= 420 * dt; if (pbul.y < 20) pbul = null;
      else if (hitShield(pbul.x - 1, pbul.y - 5, 3, 10)) pbul = null;
      else for (var i = 0; i < alive.length; i++) { var a = alive[i]; if (Math.abs(a.x - pbul.x) < 15 && Math.abs(a.y - pbul.y) < 14) { a.alive = false; pbul = null; score += 10 * (c.rows - a.r + 1); boom(a.x, a.y, '#facc15'); if (score > best) { best = score; localStorage.setItem('inv.best', best); } hud(); break; } }
    }
    tmr -= dt; if (tmr <= 0) { tmr = c.shoot * (.6 + Math.random() * .8) / (1 + (level - 1) * .15); var cols = {}; alive.forEach(function (a) { var k = Math.round(a.x / 38); if (!cols[k] || cols[k].y < a.y) cols[k] = a; }); var ks = Object.keys(cols); if (ks.length) { var sh = cols[ks[(Math.random() * ks.length) | 0]]; abul.push({ x: sh.x, y: sh.y + 12 }); } }
    abul.forEach(function (b) { b.y += (150 + level * 6) * dt; });
    abul = abul.filter(function (b) {
      if (b.y > LH) return false; if (hitShield(b.x - 1.5, b.y - 5, 3, 10)) return false;
      if (b.y > 445 && b.y < 485 && Math.abs(b.x - ship.x) < 16) { lives--; boom(ship.x, 465, '#60a5fa'); dead = 1.2; hud(); return false; } return true;
    });
    parts.forEach(function (p) { p.x += p.vx * dt; p.y += p.vy * dt; p.t -= dt; }); parts = parts.filter(function (p) { return p.t > 0; });
  }
  function gameOver() { over = true; $('ov-title').textContent = '😕 ' + I18N.t('bub.pierde'); $('ov-text').textContent = I18N.t('pac.fin', { n: score, b: best }); $('btn-close').hidden = true; ov.hidden = false; }

  function size() { var w = area.clientWidth, h = area.clientHeight, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); sc = Math.min(w / LW, h / LH); ox = (w - LW * sc) / 2; oy = (h - LH * sc) / 2; }
  function draw() {
    ctx.clearRect(0, 0, area.clientWidth, area.clientHeight); if (!aliens) return; ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.fillStyle = '#020617'; ctx.fillRect(0, 0, LW, LH); ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 488); ctx.lineTo(LW, 488); ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '26px system-ui, "Segoe UI Emoji", sans-serif';
    aliens.forEach(function (a) { if (a.alive) ctx.fillText(EMO[a.r % 5], a.x, a.y); });
    ctx.fillStyle = '#4ade80'; shields.forEach(function (s) { s.forEach(function (c) { ctx.globalAlpha = c.hp === 2 ? 1 : .55; ctx.fillRect(c.x, c.y, 6, 6); }); }); ctx.globalAlpha = 1;
    if (dead <= 0 || Math.floor(dead * 10) % 2 === 0) if (dead <= 0 || lives > 0) { ctx.fillStyle = '#60a5fa'; ctx.beginPath(); ctx.moveTo(ship.x, 448); ctx.lineTo(ship.x + 17, 480); ctx.lineTo(ship.x - 17, 480); ctx.closePath(); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(ship.x - 3, 458, 6, 12); }
    ctx.fillStyle = '#fde047'; if (pbul) ctx.fillRect(pbul.x - 2, pbul.y - 7, 4, 14);
    ctx.fillStyle = '#f87171'; abul.forEach(function (b) { ctx.fillRect(b.x - 2, b.y - 6, 4, 12); });
    parts.forEach(function (p) { ctx.fillStyle = p.c; ctx.globalAlpha = Math.max(0, p.t * 2); ctx.fillRect(p.x, p.y, 4, 4); }); ctx.globalAlpha = 1; ctx.restore();
  }
  function frame(t) { var dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t; if (!over && ov.hidden) update(dt); draw(); requestAnimationFrame(frame); }

  function hold(el, on, off) { el.addEventListener('pointerdown', function (e) { e.preventDefault(); el.setPointerCapture(e.pointerId); on(); }); ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { el.addEventListener(n, off); }); }
  hold($('b-l'), function () { left = true; }, function () { left = false; }); hold($('b-r'), function () { right = true; }, function () { right = false; }); hold($('b-f'), function () { fireHeld = true; }, function () { fireHeld = false; });
  window.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') left = true; else if (e.key === 'ArrowRight') right = true; else if (e.key === ' ') { fireHeld = true; e.preventDefault(); } });
  window.addEventListener('keyup', function (e) { if (e.key === 'ArrowLeft') left = false; else if (e.key === 'ArrowRight') right = false; else if (e.key === ' ') fireHeld = false; });
  var drag = false; cv.addEventListener('pointerdown', function (e) { drag = true; mv(e); }); cv.addEventListener('pointermove', function (e) { if (drag) mv(e); }); ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = false; }); });
  function mv(e) { if (!ship || dead > 0) return; var b = cv.getBoundingClientRect(); ship.x = Math.max(18, Math.min(LW - 18, (e.clientX - b.left - ox) / sc)); }
  [].forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.addEventListener('click', function () { start(+b.dataset.sp); }); });
  $('btn-menu').addEventListener('click', function () { left = right = fireHeld = false; $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  if (window.ResizeObserver) new ResizeObserver(size).observe(area); window.addEventListener('resize', size);
  score = 0; lives = 3; level = 1; ship = null; wave(); hud(); size(); requestAnimationFrame(frame);
})();
