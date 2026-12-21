/* Rana cruzando. Código propio; la idea parte del «Frogger» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d'), area = $('area'), ov = $('ov');
  var C = 9, R = 11, CS = 40, LW = C * CS, LH = R * CS;
  var SPM = [.65, 1, 1.35];
  var LANES = [
    null,
    { t: 'log', len: 3, dir: -1, v: .8, sp: 6, n: 2 }, { t: 'turtle', len: 2, dir: 1, v: .9, sp: 3.5, n: 4 }, { t: 'log', len: 4, dir: 1, v: 1.2, sp: 7, n: 2 }, { t: 'turtle', len: 3, dir: -1, v: .7, sp: 5, n: 3 },
    null,
    { t: 'car', len: 1, dir: -1, v: 1.2, sp: 4, n: 4 }, { t: 'truck', len: 2, dir: 1, v: .8, sp: 6, n: 3 }, { t: 'car', len: 1, dir: -1, v: 1.8, sp: 5, n: 3 }, { t: 'truck', len: 2, dir: 1, v: 1, sp: 7, n: 2 }, null];
  var HOMES = [0, 2, 4, 6, 8], CARC = ['#ef4444', '#facc15', '#38bdf8', '#f472b6'];
  var sp = +(localStorage.getItem('rana.sp') || 1), best = +(localStorage.getItem('rana.best') || 0);
  var offs, frog, homes, score, lives, level, over = true, started = false, dead = 0, ox = 0, oy = 0, sc = 1, lastT = 0, time = 0, maxRow = 10, msgT = 0;

  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function hud() { $('sc').textContent = score; $('lv').textContent = new Array(lives + 1).join('♥') || '–'; $('lvn').textContent = homes.filter(Boolean).length + '/5'; }
  function resetFrog() { frog = { x: 4, y: 10, face: 'u' }; maxRow = 10; }
  function start(s) { sp = s; localStorage.setItem('rana.sp', s); score = 0; lives = 3; level = 1; homes = [false, false, false, false, false]; offs = LANES.map(function () { return 0; }); resetFrog(); over = false; started = true; dead = 0; ov.hidden = true; hud(); msg('rana.vamos'); msgT = 2; }
  function mod(a, m) { return ((a % m) + m) % m; }
  function items(li) { var L = LANES[li], loop = L.n * L.sp, out = []; for (var i = 0; i < L.n; i++) out.push({ x: mod(i * L.sp + offs[li], loop) - L.len, len: L.len }); return out; }
  function speed(li) { return LANES[li].v * SPM[sp] * (1 + (level - 1) * .12) * LANES[li].dir; }
  function diving(li, x) { var L = LANES[li]; if (L.t !== 'turtle') return false; var ph = mod(time * .55 + li * 1.3 + (x * .13), 4); return ph > 3.1; }
  function die() { if (dead > 0) return; lives--; dead = 1; hud(); msg(''); }
  function hop(d) {
    if (over || dead > 0 || !ov.hidden) return; msg('');
    var f = frog; f.face = d;
    if (d === 'u') f.y = Math.max(0, f.y - 1); else if (d === 'd') f.y = Math.min(R - 1, f.y + 1); else if (d === 'l') f.x = Math.max(-.4, f.x - 1); else f.x = Math.min(C - .6, f.x + 1);
    if (f.x < -.4) f.x = -.4;
    if (f.y < maxRow) { score += 10; maxRow = f.y; if (score > best) { best = score; localStorage.setItem('rana.best', best); } hud(); }
    landing();
  }
  function landing() {
    var f = frog, cx = f.x + .5;
    if (f.y === 0) {
      var h = -1; HOMES.forEach(function (x, i) { if (Math.abs(cx - (x + .5)) < .6) h = i; });
      if (h < 0 || homes[h]) return die();
      homes[h] = true; score += 100; hud();
      if (homes.every(Boolean)) { score += 300; level++; homes = [false, false, false, false, false]; hud(); msg('rana.nivel', { n: level }); msgT = 2; }
      resetFrog(); return;
    }
    if (f.y >= 1 && f.y <= 4) { if (!onLog()) die(); }
  }
  function onLog() { var li = frog.y, cx = frog.x + .5, ok = false; items(li).forEach(function (it) { if (cx > it.x + .1 && cx < it.x + it.len - .1 && !diving(li, it.x)) ok = true; }); return ok; }
  function update(dt) {
    time += dt; if (msgT > 0) { msgT -= dt; if (msgT <= 0) msg(''); }
    LANES.forEach(function (L, i) { if (L) offs[i] += speed(i) * dt; });
    if (dead > 0) { dead -= dt; if (dead <= 0) { if (lives <= 0) { gameOver(); } else resetFrog(); } return; }
    var f = frog;
    if (f.y >= 1 && f.y <= 4) { f.x += speed(f.y) * dt; if (f.x < -.5 || f.x > C - .5) return die(); if (!onLog()) return die(); }
    if (f.y >= 6 && f.y <= 9) { var cx = f.x + .5; items(f.y).forEach(function (it) { if (cx + .25 > it.x && cx - .25 < it.x + it.len) die(); }); }
  }
  function gameOver() { over = true; $('ov-title').textContent = '😕 ' + I18N.t('bub.pierde'); $('ov-text').textContent = I18N.t('pac.fin', { n: score, b: best }); $('btn-close').hidden = true; ov.hidden = false; }

  function size() { var w = area.clientWidth, h = area.clientHeight, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); sc = Math.min(w / LW, h / LH); ox = (w - LW * sc) / 2; oy = (h - LH * sc) / 2; }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function drawFrog(x, y, face, dead_) {
    var cx = x + CS / 2, cy = y + CS / 2; ctx.save(); ctx.translate(cx, cy); ctx.rotate({ u: 0, r: Math.PI / 2, d: Math.PI, l: -Math.PI / 2 }[face] || 0);
    ctx.fillStyle = dead_ ? '#b91c1c' : '#22c55e'; ctx.beginPath(); ctx.ellipse(0, 2, 12, 14, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = dead_ ? '#7f1d1d' : '#16a34a'; [[-12, 9], [12, 9], [-12, -8], [12, -8]].forEach(function (p) { ctx.beginPath(); ctx.ellipse(p[0], p[1], 5, 7, 0, 0, 6.3); ctx.fill(); });
    ctx.fillStyle = '#fff'; [-6, 6].forEach(function (e) { ctx.beginPath(); ctx.arc(e, -9, 5, 0, 6.3); ctx.fill(); }); ctx.fillStyle = '#000'; [-6, 6].forEach(function (e) { ctx.beginPath(); ctx.arc(e, -10, 2.2, 0, 6.3); ctx.fill(); }); ctx.restore();
  }
  function draw() {
    ctx.clearRect(0, 0, area.clientWidth, area.clientHeight); if (!offs) return; ctx.save(); ctx.translate(ox, oy); ctx.scale(sc, sc);
    ctx.fillStyle = '#14532d'; ctx.fillRect(0, 0, LW, CS); ctx.fillStyle = '#1d4ed8'; ctx.fillRect(0, CS, LW, CS * 4); ctx.fillStyle = '#4d7c0f'; ctx.fillRect(0, CS * 5, LW, CS); ctx.fillStyle = '#374151'; ctx.fillRect(0, CS * 6, LW, CS * 4); ctx.fillStyle = '#4d7c0f'; ctx.fillRect(0, CS * 10, LW, CS);
    ctx.fillStyle = '#1e40af'; HOMES.forEach(function (x, i) { ctx.fillRect(x * CS + 2, 4, CS - 4, CS - 8); }); HOMES.forEach(function (x, i) { if (homes[i]) drawFrog(x * CS, 0, 'd'); });
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.setLineDash([14, 14]); ctx.lineWidth = 2; for (var r = 7; r <= 9; r++) { ctx.beginPath(); ctx.moveTo(0, r * CS); ctx.lineTo(LW, r * CS); ctx.stroke(); } ctx.setLineDash([]);
    LANES.forEach(function (L, li) {
      if (!L) return; items(li).forEach(function (it, k) { var x = it.x * CS, y = li * CS;
        if (L.t === 'log') { ctx.fillStyle = '#92400e'; rr(x + 2, y + 6, it.len * CS - 4, CS - 12, 8); ctx.fill(); ctx.fillStyle = '#b45309'; rr(x + 8, y + 12, it.len * CS - 16, 6, 3); ctx.fill(); }
        else if (L.t === 'turtle') { var dv = diving(li, it.x), warn = mod(time * .55 + li * 1.3 + it.x * .13, 4) > 2.6; if (dv) { ctx.fillStyle = 'rgba(15,23,42,.35)'; for (var q = 0; q < it.len; q++) { ctx.beginPath(); ctx.arc(x + q * CS + CS / 2, y + CS / 2, 10, 0, 6.3); ctx.fill(); } } else for (var j = 0; j < it.len; j++) { ctx.fillStyle = warn && Math.floor(time * 8) % 2 ? '#bbf7d0' : '#15803d'; ctx.beginPath(); ctx.arc(x + j * CS + CS / 2, y + CS / 2, 15, 0, 6.3); ctx.fill(); ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(x + j * CS + CS / 2, y + CS / 2, 9, 0, 6.3); ctx.fill(); } }
        else { ctx.fillStyle = L.t === 'truck' ? '#e5e7eb' : CARC[(li + k) % 4]; rr(x + 3, y + 7, it.len * CS - 6, CS - 14, 7); ctx.fill(); ctx.fillStyle = '#0f172a'; var fx = L.dir > 0 ? x + it.len * CS - 14 : x + 6; ctx.fillRect(fx, y + 10, 8, CS - 20); }
      });
    });
    if (frog) drawFrog(frog.x * CS, frog.y * CS, frog.face, dead > 0); ctx.restore();
  }
  function frame(t) { var dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t; if (!over && ov.hidden) update(dt); draw(); requestAnimationFrame(frame); }
  ArcadeInput.attach(cv, $('dpad'), hop);
  [].forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.addEventListener('click', function () { start(+b.dataset.sp); }); });
  $('btn-menu').addEventListener('click', function () { $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  if (window.ResizeObserver) new ResizeObserver(size).observe(area); window.addEventListener('resize', size);
  homes = [false, false, false, false, false]; score = 0; lives = 3; level = 1; offs = LANES.map(function () { return 0; }); resetFrog(); hud(); size(); requestAnimationFrame(frame);
})();
