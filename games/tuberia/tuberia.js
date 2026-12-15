/* Tubería: une los números en orden y rellena todas las casillas con un solo trazo.
   Código propio. La idea y el generador de caminos (Warnsdorff + vuelta atrás) se basan en
   «Zip Puzzle Game» de Yasser Harzelli (MIT), https://github.com/ItsYasser/zip-puzzle-game */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $('board'), ov = $('ov');
  var LV = [{ n: 5, cp: 4 }, { n: 6, cp: 6 }, { n: 7, cp: 8 }];
  var lv = 1, N, sol, cps, numAt, path, over = true, hints = 0, drawing = false, started = false;

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- generador de caminos que pasan por todas las casillas ---------- */
  function neigh(p, n) { var x = p % n, y = (p / n) | 0, r = []; if (y > 0) r.push(p - n); if (y < n - 1) r.push(p + n); if (x > 0) r.push(p - 1); if (x < n - 1) r.push(p + 1); return r; }
  function genPath(n) {
    for (var attempt = 0; attempt < 400; attempt++) {
      var seen = new Uint8Array(n * n), out = [], iters = 0;
      var start; do { start = (Math.random() * n * n) | 0; } while (n % 2 === 1 && ((start % n) + ((start / n) | 0)) % 2 === 1);   // en tableros impares hay que salir de una casilla «par»
      var dfs = function (p) {
        if (++iters > 30000) return false;
        out.push(p); seen[p] = 1;
        if (out.length === n * n) return true;
        var ns = shuffle(neigh(p, n).filter(function (q) { return !seen[q]; }));
        ns.sort(function (a, b) { return neigh(a, n).filter(function (q) { return !seen[q]; }).length - neigh(b, n).filter(function (q) { return !seen[q]; }).length; });
        for (var i = 0; i < ns.length; i++) if (dfs(ns[i])) return true;
        out.pop(); seen[p] = 0; return false;
      };
      if (dfs(start)) return out;
    }
    var snake = []; for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) snake.push(r * n + (r % 2 ? n - 1 - c : c)); return snake;
  }
  function pickChecks(len, k) {                // k posiciones a lo largo del camino: la primera, la última y el resto repartidas al azar
    var idx = [0], gap = Math.floor(len / (k + 1));
    for (var i = 1; i < k - 1; i++) { var lo = idx[i - 1] + gap, hi = len - 1 - (k - 1 - i) * gap; idx.push(lo + ((Math.random() * Math.max(1, hi - lo + 1)) | 0)); }
    idx.push(len - 1); return idx;
  }

  /* ---------- partida ---------- */
  function start(level) {
    lv = level; N = LV[level].n; sol = genPath(N);
    cps = pickChecks(sol.length, LV[level].cp).map(function (i) { return sol[i]; });
    numAt = {}; cps.forEach(function (p, i) { numAt[p] = i + 1; });
    path = [cps[0]]; hints = 0; over = false; started = true; ov.hidden = true; build(); render(); msg('tuberia.empieza');
  }
  function build() {
    boardEl.innerHTML = '<div id="cells"></div><svg id="line" viewBox="0 0 ' + N + ' ' + N + '"><polyline points=""/><circle r=".28" cx="0" cy="0"/></svg><div id="nums"></div>';
    var g = $('cells'); g.style.gridTemplateColumns = 'repeat(' + N + ',1fr)'; g.style.gridTemplateRows = 'repeat(' + N + ',1fr)';
    for (var i = 0; i < N * N; i++) { var d = document.createElement('div'); d.className = 'cl'; g.appendChild(d); }
    var nums = $('nums'), size = 100 / N;
    cps.forEach(function (p, i) {
      var e = document.createElement('div'); e.className = 'nm'; e.dataset.n = i + 1; e.textContent = i + 1;
      var w = size * .62; e.style.width = e.style.height = w + '%';
      e.style.left = ((p % N) * size + size * .19) + '%'; e.style.top = (((p / N) | 0) * size + size * .19) + '%';
      e.style.fontSize = 'calc(min(100cqw, 100cqh) / ' + N + ' * .36)';
      nums.appendChild(e);
    });
  }
  function nextNum() { var m = 0; path.forEach(function (p) { if (numAt[p] && numAt[p] > m) m = numAt[p]; }); return m + 1; }
  function msg(k) { $('msg').textContent = k ? I18N.t(k) : ''; }
  function render() {
    var cells = $('cells').children, inP = {}; path.forEach(function (p) { inP[p] = 1; });
    for (var i = 0; i < cells.length; i++) cells[i].className = 'cl' + (inP[i] ? ' v' : '');
    var pts = path.map(function (p) { return ((p % N) + .5) + ',' + (((p / N) | 0) + .5); }).join(' ');
    document.querySelector('#line polyline').setAttribute('points', pts);
    var h = path[path.length - 1], c = document.querySelector('#line circle'); c.setAttribute('cx', (h % N) + .5); c.setAttribute('cy', ((h / N) | 0) + .5);
    var nx = nextNum(), last = cps.length;
    [].forEach.call(document.querySelectorAll('.nm'), function (e) { var n = +e.dataset.n; e.classList.toggle('done', n < nx); e.classList.toggle('next', n === nx); });
    $('nxt').textContent = nx > last ? '✓' : nx; $('cnt').textContent = path.length + '/' + N * N;
    $('t-undo').disabled = over || path.length < 2; $('t-reset').disabled = over || path.length < 2;
  }
  function head() { return path[path.length - 1]; }
  function canEnter(p) {
    if (path.indexOf(p) >= 0) return false;
    var nx = nextNum(); if (numAt[p] && numAt[p] !== nx) return false;           // los números, en orden
    if (nx > cps.length) return false;                                           // ya se llegó al último
    return true;
  }
  function step(p) {                // intenta avanzar o retroceder hasta la casilla p
    if (over) return false;
    var at = path.indexOf(p);
    if (at >= 0) { if (at < path.length - 1) { path.length = at + 1; msg(''); render(); } return true; }
    if (neigh(head(), N).indexOf(p) < 0) return false;
    if (!canEnter(p)) { if (numAt[p]) { msg('tuberia.orden'); flashCell(p); } return false; }
    path.push(p); msg(''); render(); checkEnd(); return true;
  }
  function flashCell(p) { var c = $('cells').children[p]; c.classList.remove('bad'); void c.offsetWidth; c.classList.add('bad'); }
  function checkEnd() {
    if (nextNum() <= cps.length) return;
    if (path.length === N * N) {
      over = true; render(); msg('tuberia.bien');
      setTimeout(function () {
        $('ov-title').textContent = '🎉 ' + I18N.t('tuberia.gana'); $('ov-text').textContent = I18N.t(hints ? 'tuberia.gana_ayudas' : 'tuberia.gana_txt', { n: hints });
        $('btn-close').hidden = true; ov.hidden = false;
      }, 1000);
    } else {
      msg('tuberia.faltan');
      var vis = {}; path.forEach(function (p) { vis[p] = 1; });
      for (var i = 0; i < N * N; i++) if (!vis[i]) flashCell(i);
    }
  }

  /* entrada: arrastrar o tocar */
  function cellAt(e) {
    var r = boardEl.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (x < 0 || y < 0 || x >= 1 || y >= 1) return -1; return ((y * N) | 0) * N + ((x * N) | 0);
  }
  boardEl.addEventListener('pointerdown', function (e) {
    if (over || !started) return; e.preventDefault(); var p = cellAt(e); if (p < 0) return;
    try { boardEl.setPointerCapture(e.pointerId); } catch (x) {}
    drawing = true; step(p);
  });
  boardEl.addEventListener('pointermove', function (e) {
    if (!drawing || over) return; var p = cellAt(e); if (p < 0 || p === head()) return;
    // si el dedo salta varias casillas, se avanza casilla a casilla en línea recta
    var guard = 0; while (p !== head() && guard++ < N) {
      var h = head(), hx = h % N, hy = (h / N) | 0, px = p % N, py = (p / N) | 0, nx = hx, ny = hy;
      if (Math.abs(px - hx) >= Math.abs(py - hy)) nx += Math.sign(px - hx); else ny += Math.sign(py - hy);
      if (!step(ny * N + nx)) break;
    }
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) { boardEl.addEventListener(ev, function () { drawing = false; }); });

  /* botones */
  $('t-undo').addEventListener('click', function () { if (!over && path.length > 1) { path.pop(); msg(''); render(); } });
  $('t-reset').addEventListener('click', function () { if (!over) { path = [cps[0]]; msg(''); render(); } });
  $('t-hint').addEventListener('click', function () {
    if (over) return; var k = 0; while (k < path.length && path[k] === sol[k]) k++;       // parte correcta del camino actual
    path.length = Math.max(1, k); hints++;
    for (var i = 0; i < 3 && path.length < sol.length; i++) path.push(sol[path.length]);
    msg('tuberia.pistaDada'); render(); checkEnd();
  });
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (b) { b.addEventListener('click', function () { start(+b.dataset.lv); }); });
  $('btn-menu').addEventListener('click', function () {
    $('ov-title').textContent = '🔗 Tubería'; $('ov-text').textContent = I18N.t('tuberia.ayuda');
    $('btn-close').hidden = !started || over; ov.hidden = false;
  });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  // tablero de fondo mientras se ve el menú
  N = 5; cps = []; numAt = {}; path = []; build();
})();
