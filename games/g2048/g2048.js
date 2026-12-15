/* 2048 — basado en el juego «2048» de Gabriele Cirulli (MIT), reescrito para esta app. */
(async function () {
  await I18N.ready;
  var N = 4, $ = function (id) { return document.getElementById(id); };
  var board = $('board'), ov = $('ov');
  var tiles, nextId, score, over, won, keepGoing, hist, gap, cs;
  var best = parseInt(localStorage.getItem('g2048.best') || '0', 10);
  $('best').textContent = best;

  for (var i = 0; i < 16; i++) { var c = document.createElement('div'); c.className = 'cell'; board.appendChild(c); }
  var cellEls = board.querySelectorAll('.cell');

  function layout() {
    var s = board.clientWidth; gap = s * 0.028; cs = (s - gap * (N + 1)) / N;
    [].forEach.call(cellEls, function (c, k) { c.style.width = c.style.height = cs + 'px'; c.style.left = (gap + (k % N) * (cs + gap)) + 'px'; c.style.top = (gap + Math.floor(k / N) * (cs + gap)) + 'px'; });
    tiles.forEach(place);
  }
  function place(t) {
    var e = t.el; e.style.width = e.style.height = cs + 'px';
    e.style.transform = 'translate(' + (gap + t.c * (cs + gap)) + 'px,' + (gap + t.r * (cs + gap)) + 'px)';
    e.style.fontSize = cs * (t.v < 100 ? .5 : t.v < 1000 ? .42 : .34) + 'px';
  }
  function mk(r, c, v, cls) {
    var e = document.createElement('div'); e.className = 'tile v' + (v > 2048 ? 'big' : v) + (cls ? ' ' + cls : ''); e.textContent = v;
    board.appendChild(e); var t = { id: nextId++, r: r, c: c, v: v, el: e }; place(t); return t;
  }
  function setVal(t, v) { t.v = v; t.el.textContent = v; t.el.className = 'tile v' + (v > 2048 ? 'big' : v) + ' merged'; place(t); }
  function snapshot() { return { score: score, cells: tiles.map(function (t) { return [t.r, t.c, t.v]; }) }; }
  function restore(s) {
    tiles.forEach(function (t) { t.el.remove(); }); tiles = []; score = s.score;
    s.cells.forEach(function (x) { tiles.push(mk(x[0], x[1], x[2])); }); over = false; show();
  }
  function show() { $('score').textContent = score; $('btn-undo').disabled = !hist.length; }
  function empty() {
    var f = []; for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) if (!at(r, c)) f.push([r, c]); return f;
  }
  function at(r, c) { for (var i = 0; i < tiles.length; i++) if (tiles[i].r === r && tiles[i].c === c) return tiles[i]; return null; }
  function addRandom() {
    var f = empty(); if (!f.length) return; var p = f[(Math.random() * f.length) | 0];
    tiles.push(mk(p[0], p[1], Math.random() < .9 ? 2 : 4, 'new'));
  }
  function newGame() {
    tiles && tiles.forEach(function (t) { t.el.remove(); });
    tiles = []; nextId = 1; score = 0; over = false; won = false; keepGoing = false; hist = [];
    addRandom(); addRandom(); show(); layout();
  }
  function canMove() {
    if (empty().length) return true;
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) { var t = at(r, c); if ((c < N - 1 && at(r, c + 1).v === t.v) || (r < N - 1 && at(r + 1, c).v === t.v)) return true; }
    return false;
  }
  // d: 0 izquierda, 1 arriba, 2 derecha, 3 abajo
  function move(d) {
    if (over || !ov.hidden) return;
    var before = snapshot(), moved = false, gained = 0;
    var dr = [0, -1, 0, 1][d], dc = [-1, 0, 1, 0][d];
    var order = []; for (var k = 0; k < N; k++) order.push(k);
    var rows = dr > 0 ? order.slice().reverse() : order, cols = dc > 0 ? order.slice().reverse() : order;
    var merged = {};
    rows.forEach(function (r) { cols.forEach(function (c) {
      var t = at(r, c); if (!t) return;
      var nr = r, nc = c;
      while (true) {
        var pr = nr + dr, pc = nc + dc;
        if (pr < 0 || pc < 0 || pr >= N || pc >= N) break;
        var o = at(pr, pc);
        if (!o) { nr = pr; nc = pc; continue; }
        if (o.v === t.v && !merged[o.id]) {
          merged[o.id] = true; tiles.splice(tiles.indexOf(t), 1); t.r = pr; t.c = pc; place(t);
          setTimeout(function (el) { el.remove(); }.bind(null, t.el), 120);
          setVal(o, o.v * 2); gained += o.v; moved = true; t = null;
        }
        break;
      }
      if (t && (nr !== r || nc !== c)) { t.r = nr; t.c = nc; place(t); moved = true; }
    }); });
    if (!moved) return;
    hist.push(before); if (hist.length > 10) hist.shift();
    score += gained;
    if (score > best) { best = score; localStorage.setItem('g2048.best', best); $('best').textContent = best; }
    setTimeout(function () { addRandom(); show();
      if (!won && !keepGoing && tiles.some(function (t) { return t.v >= 2048; })) { won = true; end('🎉 ' + I18N.t('g2048.gana'), I18N.t('g2048.gana_txt'), true); }
      else if (!canMove()) { over = true; end('😕 ' + I18N.t('g2048.fin'), I18N.t('g2048.fin_txt', { n: score }), false); }
    }, 130);
    show();
  }
  function end(t, x, canKeep) {
    $('ov-title').textContent = t; $('ov-text').textContent = x; $('btn-keep').hidden = !canKeep;
    $('btn-go').textContent = I18N.t('compartido.jugarOtra'); ov.hidden = false;
  }
  $('btn-go').addEventListener('click', function () { ov.hidden = true; newGame(); });
  $('btn-keep').addEventListener('click', function () { keepGoing = true; ov.hidden = true; });
  $('btn-new').addEventListener('click', function () { newGame(); });
  $('btn-undo').addEventListener('click', function () { if (hist.length && ov.hidden) { restore(hist.pop()); layout(); } });
  document.addEventListener('keydown', function (e) {
    var m = { ArrowLeft: 0, ArrowUp: 1, ArrowRight: 2, ArrowDown: 3, a: 0, w: 1, d: 2, s: 3 };
    if (m[e.key] != null) { e.preventDefault(); move(m[e.key]); }
  });
  var sx, sy;
  board.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
  board.addEventListener('pointerup', function (e) {
    if (sx == null) return; var dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 2 : 0) : (dy > 0 ? 3 : 1));
  });
  board.addEventListener('pointercancel', function () { sx = null; });
  window.addEventListener('resize', layout);
  newGame();
})();
