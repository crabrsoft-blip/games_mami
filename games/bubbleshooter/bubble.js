/* Bubble shooter. Código propio, inspirado en el «Bubble shooter» de Akuli (MIT), https://github.com/Akuli/html-games */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var area = $('area'), cv = $('cv'), ctx = cv.getContext('2d'), ov = $('ov');
  var COLS = 10, ROWS = 12, COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#fb923c'];
  var LV = [{ n: 4, shots: 6 }, { n: 5, shots: 5 }, { n: 6, shots: 4 }];
  var lv = 1, grid, par, score, shots, cur, next, flying = null, parts = [], over = true, started = false, aim = null, drag = false, W, H, d, rh, ox, oy, sx, sy;

  function rnd(n) { return (Math.random() * n) | 0; }
  function colorsIn() { var s = {}; grid.forEach(function (r) { r.forEach(function (c) { if (c >= 0) s[c] = 1; }); }); var k = Object.keys(s).map(Number); return k.length ? k : [0]; }
  function pick() { var k = colorsIn().filter(function (c) { return c < LV[lv].n; }); return k[rnd(k.length)]; }
  function newRow() { var r = []; for (var i = 0; i < COLS; i++) r.push(rnd(LV[lv].n)); return r; }
  function start(l) {
    lv = l; grid = []; par = 0; for (var r = 0; r < 6; r++) grid.push(newRow());
    score = 0; shots = LV[lv].shots; flying = null; parts = []; over = false; started = true; ov.hidden = true;
    cur = pick(); next = pick(); aim = null; hud(); size();
  }
  function shifted(r) { return ((r + par) & 1) === 1; }
  function cellXY(r, c) { return { x: ox + d / 2 + c * d + (shifted(r) ? d / 2 : 0), y: oy + d / 2 + r * rh }; }
  function size() {
    var w = area.clientWidth, h = area.clientHeight, dpr = window.devicePixelRatio || 1;
    cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); W = w; H = h;
    d = Math.min(w / (COLS + .5), h / (ROWS * .866 + 3.2)); rh = d * .866; ox = (w - (COLS + .5) * d) / 2; oy = 0;
    sx = w / 2; sy = oy + ROWS * rh + d * 1.7; draw();
  }
  function nbrs(r, c) {
    var o = shifted(r) ? [[-1, 0], [-1, 1], [1, 0], [1, 1]] : [[-1, -1], [-1, 0], [1, -1], [1, 0]], a = [[r, c - 1], [r, c + 1]];
    o.forEach(function (p) { a.push([r + p[0], c + p[1]]); });
    return a.filter(function (p) { return p[0] >= 0 && p[1] >= 0 && p[1] < COLS && p[0] < grid.length; });
  }
  function hud() { $('sc').textContent = score; $('nx').textContent = shots; }

  /* ---------- lanzar ---------- */
  function fire() {
    if (over || flying || !aim) return;
    var sp = d * 0.55; flying = { x: sx, y: sy, vx: Math.cos(aim) * sp, vy: -Math.sin(aim) * sp, c: cur };
    cur = next; next = pick();
  }
  function step() {
    if (!flying) return; var f = flying;
    for (var i = 0; i < 2; i++) {
      f.x += f.vx / 2; f.y += f.vy / 2;
      if (f.x < ox + d / 2) { f.x = ox + d / 2; f.vx = -f.vx; } if (f.x > ox + (COLS + .5) * d - d / 2) { f.x = ox + (COLS + .5) * d - d / 2; f.vx = -f.vx; }
      var hit = f.y <= oy + d / 2;
      if (!hit) for (var r = 0; r < grid.length && !hit; r++) for (var c = 0; c < COLS; c++) if (grid[r][c] >= 0) { var p = cellXY(r, c), dx = p.x - f.x, dy = p.y - f.y; if (dx * dx + dy * dy < d * d * .8) { hit = true; break; } }
      if (hit) { land(f); return; }
    }
  }
  function land(f) {
    flying = null; var best = null, bd = 1e9, r0 = Math.round((f.y - oy - d / 2) / rh);
    for (var r = Math.max(0, r0 - 1); r <= r0 + 1; r++) for (var c = 0; c < COLS; c++) {
      if (grid[r] && grid[r][c] >= 0) continue; var p = cellXY(r, c), dd = (p.x - f.x) * (p.x - f.x) + (p.y - f.y) * (p.y - f.y);
      if (dd < bd) { bd = dd; best = [r, c]; }
    }
    if (!best) best = [0, 0];
    while (grid.length <= best[0]) { var e = []; for (var i = 0; i < COLS; i++) e.push(-1); grid.push(e); }
    grid[best[0]][best[1]] = f.c;
    var grp = cluster(best[0], best[1]);
    if (grp.length >= 3) { grp.forEach(function (p) { burst(p[0], p[1]); grid[p[0]][p[1]] = -1; }); score += grp.length * 10; var fl = floating(); fl.forEach(function (p) { fall(p[0], p[1]); grid[p[0]][p[1]] = -1; }); score += fl.length * 20; if (fl.length) shake = 0; }
    else { shots--; if (shots <= 0) { addRow(); shots = LV[lv].shots; } }
    trim(); hud();
    if (!grid.some(function (r) { return r.some(function (c) { return c >= 0; }); })) return finish(true);
    if (lowest() >= ROWS) return finish(false);
    if (!colorsIn().indexOf(cur) < 0) cur = pick();
    if (colorsIn().indexOf(cur) < 0) cur = pick(); if (colorsIn().indexOf(next) < 0) next = pick();
  }
  function cluster(r, c) {
    var col = grid[r][c], seen = {}, q = [[r, c]], out = []; seen[r + ',' + c] = 1;
    while (q.length) { var p = q.pop(); out.push(p); nbrs(p[0], p[1]).forEach(function (n) { var k = n[0] + ',' + n[1]; if (!seen[k] && grid[n[0]][n[1]] === col) { seen[k] = 1; q.push(n); } }); }
    return out;
  }
  function floating() {
    var seen = {}, q = []; for (var c = 0; c < COLS; c++) if (grid[0][c] >= 0) { q.push([0, c]); seen['0,' + c] = 1; }
    while (q.length) { var p = q.pop(); nbrs(p[0], p[1]).forEach(function (n) { var k = n[0] + ',' + n[1]; if (!seen[k] && grid[n[0]][n[1]] >= 0) { seen[k] = 1; q.push(n); } }); }
    var out = []; grid.forEach(function (row, r) { row.forEach(function (v, c) { if (v >= 0 && !seen[r + ',' + c]) out.push([r, c]); }); }); return out;
  }
  function addRow() { grid.unshift(newRow()); par ^= 1; }
  function trim() { while (grid.length > 1 && grid[grid.length - 1].every(function (c) { return c < 0; })) grid.pop(); }
  function lowest() { var m = -1; grid.forEach(function (r, i) { if (r.some(function (c) { return c >= 0; })) m = i; }); return m; }
  var shake = 0;
  function burst(r, c) { var p = cellXY(r, c); for (var i = 0; i < 6; i++) { var a = Math.random() * 6.28; parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * d * .12, vy: Math.sin(a) * d * .12, c: grid[r][c], life: 14, r: d * .12 }); } }
  function fall(r, c) { var p = cellXY(r, c); parts.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * d * .05, vy: 0, c: grid[r][c], life: 60, g: true, r: d / 2 - 1 }); }
  function finish(win) {
    over = true; if (win) score += 200 + shots * 10; hud();
    setTimeout(function () {
      $('ov-title').textContent = win ? '🎉 ' + I18N.t('bub.gana') : '😕 ' + I18N.t('bub.pierde'); $('ov-text').textContent = I18N.t(win ? 'bub.gana_txt' : 'bub.pierde_txt', { n: score }); $('btn-close').hidden = true; ov.hidden = false;
    }, win ? 600 : 900);
  }

  /* ---------- dibujo ---------- */
  function ball(x, y, c, r, a) {
    ctx.globalAlpha = a == null ? 1 : a; var g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
    g.addColorStop(0, '#fff'); g.addColorStop(.25, COLORS[c]); g.addColorStop(1, COLORS[c]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke(); ctx.globalAlpha = 1;
  }
  function draw() {
    if (!ctx || !d) return; ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(ox, oy, (COLS + .5) * d, H - oy);
    var ly = oy + ROWS * rh + d * .15; ctx.strokeStyle = '#f87171'; ctx.lineWidth = 3; ctx.setLineDash([10, 8]); ctx.beginPath(); ctx.moveTo(ox, ly); ctx.lineTo(ox + (COLS + .5) * d, ly); ctx.stroke(); ctx.setLineDash([]);
    if (!grid) return;
    grid.forEach(function (row, r) { row.forEach(function (c, i) { if (c >= 0) { var p = cellXY(r, i); ball(p.x, p.y, c, d / 2 - 1); } }); });
    if (aim != null && !flying && !over) {                                   // línea de puntería con un rebote
      var x = sx, y = sy, vx = Math.cos(aim), vy = -Math.sin(aim), L = ox + d / 2, Rr = ox + (COLS + .5) * d - d / 2;
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      for (var i = 0; i < 60; i++) { x += vx * d * .5; y += vy * d * .5; if (x < L || x > Rr) { vx = -vx; x = Math.max(L, Math.min(Rr, x)); } if (y < oy + d / 2) break; if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 3.5, 0, 6.28); ctx.fill(); } }
    }
    if (!over || flying) { ball(sx, sy, cur, d / 2 - 1); }
    ball(sx - d * 2.1, sy + d * .35, next, d * .32); ctx.fillStyle = '#fff'; ctx.font = '700 ' + Math.max(12, d * .26) + 'px system-ui'; ctx.textAlign = 'center'; ctx.fillText('⇄', sx - d * 2.1, sy + d * 1.05);
    if (flying) ball(flying.x, flying.y, flying.c, d / 2 - 1);
    parts.forEach(function (p) { ball(p.x, p.y, p.c, p.r, Math.min(1, p.life / 14)); });
  }
  function tick() {
    step(); parts.forEach(function (p) { p.x += p.vx; p.y += p.vy; if (p.g) p.vy += d * .02; p.life--; }); parts = parts.filter(function (p) { return p.life > 0 && p.y < H + d; });
    draw(); requestAnimationFrame(tick);
  }

  /* ---------- puntero ---------- */
  function pos(e) { var b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
  var swapTap = false;
  function setAim(p) { var a = Math.atan2(sy - p.y, p.x - sx); a = Math.max(.16, Math.min(Math.PI - .16, a)); aim = a; }
  cv.addEventListener('pointerdown', function (e) {
    if (over || flying) return; var p = pos(e); cv.setPointerCapture(e.pointerId);
    var dx = p.x - (sx - d * 2.1), dy = p.y - (sy + d * .35); swapTap = dx * dx + dy * dy < d * d * 1.2;
    if (!swapTap) { drag = true; setAim(p); }
  });
  cv.addEventListener('pointermove', function (e) { if (drag) setAim(pos(e)); });
  cv.addEventListener('pointerup', function () {
    if (swapTap) { var t = cur; cur = next; next = t; swapTap = false; return; }
    if (drag) { drag = false; fire(); }
  });
  cv.addEventListener('pointercancel', function () { drag = false; swapTap = false; });

  [].forEach.call(document.querySelectorAll('[data-lv]'), function (b) { b.addEventListener('click', function () { start(+b.dataset.lv); }); });
  $('btn-menu').addEventListener('click', function () { $('ov-title').textContent = '🫧 Bubble shooter'; $('ov-text').textContent = I18N.t('bub.ayuda'); $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  if (window.ResizeObserver) new ResizeObserver(size).observe(area); window.addEventListener('resize', size);
  size(); tick();
})();
