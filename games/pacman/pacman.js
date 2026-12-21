/* Pac-Man. Código propio; la idea parte del «Pac-Man» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d'), area = $('area'), ov = $('ov');
  var MAZE = [
    '###################', '#........#........#', '#o##.###.#.###.##o#', '#.................#', '#.##.#.#####.#.##.#', '#....#...#...#....#',
    '####.### # ###.####', '   #.#       #.#   ', '####.# ##-## #.####', '    .  #   #  .    ', '####.# ##### #.####', '   #.#       #.#   ',
    '####.# ##### #.####', '#........#........#', '#.##.###.#.###.##.#', '#o.#.....P.....#.o#', '##.#.#.#####.#.#.##', '#....#...#...#....#',
    '#.######.#.######.#', '#.................#', '###################'];
  var W = 19, H = 21, DIRS = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
  var SP = [{ pac: 5, gh: .82, fright: 9 }, { pac: 6.4, gh: .88, fright: 7 }, { pac: 7.6, gh: .92, fright: 6 }];
  var COLORS = ['#ef4444', '#f9a8d4', '#22d3ee', '#fb923c'];
  var sp = +(localStorage.getItem('pac.sp') || 1), best = +(localStorage.getItem('pac.best') || 0);
  var maze, pellets, pac, ghosts, score, lives, level, over = true, started = false, paused = false, ready = 0, fright = 0, eatChain = 0, modeT = 0, scatter = true, tmr = 0, ts = 20, ox = 0, oy = 0, flash = 0, queue = null, lastT = 0, dying = 0;

  function wall(x, y) { if (y < 0 || y >= H) return true; if (x < 0 || x >= W) return false; return maze[y][x] === '#'; }
  function door(x, y) { return maze[y] && maze[y][x] === '-'; }
  function newMaze() { maze = MAZE.map(function (r) { return r.split(''); }); pellets = 0; for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) { if (maze[y][x] === '.' || maze[y][x] === 'o') pellets++; if (maze[y][x] === 'P') maze[y][x] = ' '; } }
  function resetPos() {
    pac = { tx: 9, ty: 15, dx: 0, dy: 0, p: 0, mouth: 0 }; queue = null;
    ghosts = [0, 1, 2, 3].map(function (i) { return { i: i, tx: i === 0 ? 9 : 8 + (i - 1), ty: i === 0 ? 7 : 9, dx: 0, dy: 0, p: 0, state: i === 0 ? 'normal' : 'house', timer: i * 3.2, scared: false }; });
    ghosts[0].dx = -1; fright = 0; eatChain = 0; ready = 1.6; scatter = true; modeT = 0;
  }
  function start(s) {
    sp = s; localStorage.setItem('pac.sp', s); score = 0; lives = 3; level = 1; newMaze(); resetPos(); over = false; started = true; ov.hidden = true; paused = false; hud(); msg('pac.listo');
  }
  function hud() { $('sc').textContent = score; $('lv').textContent = new Array(lives + 1).join('♥') || '–'; $('lvn').textContent = level; }
  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function canGo(x, y, ent, door_ok) { if (x < 0 || x >= W) return true; if (wall(x, y)) return false; if (door(x, y) && !door_ok) return false; return true; }
  function wrap(x) { return (x + W) % W; }
  function pos(e) { var x = e.tx + e.dx * e.p, y = e.ty + e.dy * e.p; return [x, y]; }

  function movePac(dt) {
    var sped = SP[sp].pac * (1 + (level - 1) * .03) * (fright > 0 ? 1.05 : 1);
    if (queue && !pac.dx && !pac.dy) { var qd = DIRS[queue]; if (canGo(wrap(pac.tx + qd[0]), pac.ty + qd[1], pac)) { pac.dx = qd[0]; pac.dy = qd[1]; pac.p = 0; } }
    if (queue && (pac.dx || pac.dy)) { var q = DIRS[queue]; if (q[0] === -pac.dx && q[1] === -pac.dy && (pac.dx || pac.dy)) { pac.tx += pac.dx; pac.ty += pac.dy; pac.tx = wrap(pac.tx); pac.dx = q[0]; pac.dy = q[1]; pac.p = 1 - pac.p; } }
    if (!pac.dx && !pac.dy) return;
    pac.p += sped * dt; pac.mouth += dt * 12;
    while (pac.p >= 1) {
      pac.tx = wrap(pac.tx + pac.dx); pac.ty += pac.dy; pac.p -= 1; eat();
      var nd = null;
      if (queue) { var q2 = DIRS[queue]; if (canGo(wrap(pac.tx + q2[0]), pac.ty + q2[1], pac)) nd = q2; }
      if (!nd && canGo(wrap(pac.tx + pac.dx), pac.ty + pac.dy, pac)) nd = [pac.dx, pac.dy];
      if (!nd) { pac.dx = 0; pac.dy = 0; pac.p = 0; break; } pac.dx = nd[0]; pac.dy = nd[1];
    }
  }
  function eat() {
    var c = maze[pac.ty][pac.tx];
    if (c === '.') { score += 10; pellets--; maze[pac.ty][pac.tx] = ' '; }
    else if (c === 'o') { score += 50; pellets--; maze[pac.ty][pac.tx] = ' '; fright = SP[sp].fright; eatChain = 0; ghosts.forEach(function (g) { if (g.state === 'normal' || g.state === 'leave') { g.scared = true; if (g.state === 'normal') { g.dx = -g.dx; g.dy = -g.dy; } } }); }
    else return;
    if (score > best) { best = score; localStorage.setItem('pac.best', best); } hud();
    if (pellets <= 0) { level++; newMaze(); resetPos(); hud(); msg('pac.nivel', { n: level }); }
  }
  function target(g) {
    if (g.state === 'eyes') return [9, 9]; if (g.state === 'leave' || g.state === 'house') return [9, 7];
    if (g.scared) return null;
    if (scatter) return [[17, 0], [1, 0], [17, 20], [1, 20]][g.i];
    var px = pac.tx, py = pac.ty;
    if (g.i === 0) return [px, py]; if (g.i === 1) return [px + pac.dx * 4, py + pac.dy * 4];
    if (g.i === 2) return [px + pac.dy * 3 + 3 * (px < 9 ? 1 : -1), py + pac.dx * 3]; var d = Math.hypot(g.tx - px, g.ty - py); return d > 7 ? [px, py] : [1, 20];
  }
  function moveGhost(g, dt) {
    if (g.state === 'house') { g.timer -= dt; if (g.timer <= 0) { g.state = 'leave'; g.dx = 0; g.dy = 0; g.p = 0; } else return; }
    var base = SP[sp].pac * SP[sp].gh * (1 + (level - 1) * .03), s = g.state === 'eyes' ? 13 : g.scared ? base * .55 : g.state === 'leave' ? base * .6 : base;
    if (g.tx === 0 || g.tx === W - 1) if (g.ty === 9) s *= .6;
    if (!g.dx && !g.dy) { choose(g); }
    g.p += s * dt;
    while (g.p >= 1) {
      g.tx = wrap(g.tx + g.dx); g.ty += g.dy; g.p -= 1;
      if (g.state === 'eyes' && g.tx === 9 && g.ty === 9) { g.state = 'leave'; g.scared = false; }
      else if (g.state === 'leave' && g.tx === 9 && g.ty === 7) { g.state = 'normal'; }
      choose(g);
    }
  }
  function choose(g) {
    var opts = [], dd = [[0, -1], [-1, 0], [0, 1], [1, 0]], doorOK = g.state === 'leave' || g.state === 'eyes', t = target(g);
    dd.forEach(function (d) { if (d[0] === -g.dx && d[1] === -g.dy && (g.dx || g.dy)) return; var nx = wrap(g.tx + d[0]), ny = g.ty + d[1]; if (canGo(nx, ny, g, doorOK)) opts.push(d); });
    if (!opts.length) { opts = [[-g.dx, -g.dy]]; }
    var pick;
    if (!t) pick = opts[(Math.random() * opts.length) | 0];
    else { var bd = 1e9; opts.forEach(function (d) { var dist = Math.pow(g.tx + d[0] - t[0], 2) + Math.pow(g.ty + d[1] - t[1], 2); if (dist < bd) { bd = dist; pick = d; } }); }
    g.dx = pick[0]; g.dy = pick[1];
  }
  function update(dt) {
    if (dying > 0) { dying -= dt; if (dying <= 0) { if (lives <= 0) { gameOver(); } else { resetPos(); msg('pac.listo'); } } return; }
    if (ready > 0) { ready -= dt; if (ready <= 0) msg(''); return; }
    modeT += dt; if (modeT > (scatter ? 6 : 18)) { modeT = 0; scatter = !scatter; ghosts.forEach(function (g) { if (g.state === 'normal') { g.dx = -g.dx; g.dy = -g.dy; } }); }
    if (fright > 0) { fright -= dt; if (fright <= 0) ghosts.forEach(function (g) { g.scared = false; }); }
    movePac(dt); ghosts.forEach(function (g) { moveGhost(g, dt); });
    var pp = pos(pac);
    ghosts.forEach(function (g) {
      if (g.state === 'house' || g.state === 'eyes') return; var gp = pos(g);
      if (Math.abs(gp[0] - pp[0]) < .6 && Math.abs(gp[1] - pp[1]) < .6) {
        if (g.scared) { g.state = 'eyes'; g.scared = false; eatChain++; score += 100 * Math.pow(2, eatChain); hud(); if (score > best) { best = score; localStorage.setItem('pac.best', best); } }
        else { lives--; dying = 1.6; hud(); msg(lives > 0 ? 'pac.vida' : ''); }
      }
    });
  }
  function gameOver() {
    over = true; var rec = score >= best && score > 0;
    $('ov-title').textContent = '😕 ' + I18N.t('bub.pierde'); $('ov-text').textContent = I18N.t('pac.fin', { n: score, b: best }); $('btn-close').hidden = true; ov.hidden = false;
  }

  /* ---------- dibujo ---------- */
  function size() {
    var w = area.clientWidth, h = area.clientHeight, dpr = window.devicePixelRatio || 1; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ts = Math.floor(Math.min(w / W, h / H)); ox = Math.floor((w - ts * W) / 2); oy = Math.floor((h - ts * H) / 2);
  }
  function draw() {
    var w = area.clientWidth, h = area.clientHeight; ctx.clearRect(0, 0, w, h); if (!maze) return;
    ctx.save(); ctx.translate(ox, oy);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, ts * W, ts * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var c = maze[y][x];
      if (c === '#') { ctx.fillStyle = '#1d4ed8'; ctx.fillRect(x * ts, y * ts, ts, ts); ctx.fillStyle = '#0b1b5e'; ctx.fillRect(x * ts + ts * .18, y * ts + ts * .18, ts * .64, ts * .64); }
      else if (c === '-') { ctx.fillStyle = '#f9a8d4'; ctx.fillRect(x * ts, y * ts + ts * .4, ts, ts * .2); }
      else if (c === '.') { ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc((x + .5) * ts, (y + .5) * ts, ts * .11, 0, 6.3); ctx.fill(); }
      else if (c === 'o' && Math.floor(flash * 3) % 2 === 0) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc((x + .5) * ts, (y + .5) * ts, ts * .3, 0, 6.3); ctx.fill(); }
    }
    ghosts.forEach(function (g) { var p = pos(g); drawGhost(g, (p[0] + .5) * ts, (p[1] + .5) * ts); });
    if (dying > 0) { var k = 1 - dying / 1.6, p0 = pos(pac); ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo((p0[0] + .5) * ts, (p0[1] + .5) * ts); ctx.arc((p0[0] + .5) * ts, (p0[1] + .5) * ts, ts * .46, -Math.PI / 2 + k * 3, -Math.PI / 2 - k * 3 + 6.28); ctx.fill(); }
    else { var pp = pos(pac), px = (pp[0] + .5) * ts, py = (pp[1] + .5) * ts, m = (pac.dx || pac.dy) ? Math.abs(Math.sin(pac.mouth)) * .6 : .25, a = Math.atan2(pac.dy || 0, pac.dx || 1);
      ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, ts * .46, a + m, a + 6.28 - m); ctx.closePath(); ctx.fill(); }
    ctx.restore();
  }
  function drawGhost(g, x, y) {
    var r = ts * .46;
    if (g.state !== 'eyes') {
      var fl = g.scared && fright < 2 && Math.floor(flash * 6) % 2 === 0;
      ctx.fillStyle = g.scared ? (fl ? '#fff' : '#2563eb') : (g.state === 'house' ? COLORS[g.i] : COLORS[g.i]);
      ctx.beginPath(); ctx.arc(x, y - ts * .04, r, Math.PI, 0); ctx.lineTo(x + r, y + r * .9);
      for (var i = 0; i < 3; i++) { ctx.lineTo(x + r - (i + .5) * (2 * r / 3), y + r * .6); ctx.lineTo(x + r - (i + 1) * (2 * r / 3), y + r * .9); } ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff'; [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(x + s * r * .38, y - r * .15, r * .27, 0, 6.3); ctx.fill(); });
    ctx.fillStyle = g.scared ? '#f87171' : '#1e3a8a'; [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.arc(x + s * r * .38 + g.dx * r * .12, y - r * .15 + g.dy * r * .12, r * .13, 0, 6.3); ctx.fill(); });
  }
  function frame(t) {
    var dt = Math.min(.05, (t - lastT) / 1000 || 0); lastT = t; flash += dt;
    if (!over && !paused && !ov.hidden === false) update(dt); draw(); requestAnimationFrame(frame);
  }

  ArcadeInput.attach(cv, $('dpad'), function (d) { queue = d; });
  [].forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.addEventListener('click', function () { start(+b.dataset.sp); }); });
  $('btn-menu').addEventListener('click', function () { $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  if (window.ResizeObserver) new ResizeObserver(size).observe(area); window.addEventListener('resize', size);
  newMaze(); resetPos(); score = 0; lives = 3; level = 1; hud(); size(); requestAnimationFrame(frame);
  window.__pac = function () { return { maze: maze, W: W, H: H, MAZE: MAZE }; };
})();
