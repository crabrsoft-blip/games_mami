/* Nonogramas. Código propio; la idea parte del «Nonogram» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var ng = $('ng'), area = $('area'), ov = $('ov');
  var n = 5, sol, grid, tool = 'f', over = true, started = false, rowC, colC, cells = [], paintVal = null, dragging = false, cellsFilled = 0, total = 0;

  function clue(line) { var out = [], k = 0; line.forEach(function (v) { if (v) k++; else if (k) { out.push(k); k = 0; } }); if (k) out.push(k); return out.length ? out : [0]; }
  /* resolutor de líneas para garantizar que el dibujo tiene una única solución lógica */
  function lineSolve(cl, known) {
    var len = known.length, res = new Array(len).fill(null), cnt = 0;
    function go(ci, pos, cur) {
      if (ci === cl.length) { for (var i = pos; i < len; i++) if (known[i] === 1) return; var full = cur.concat(new Array(len - cur.length).fill(0)); cnt++; for (var j = 0; j < len; j++) res[j] = res[j] === null ? full[j] : (res[j] === full[j] ? res[j] : -1); return; }
      var need = cl[ci];
      for (var s = pos; s + need <= len; s++) {
        var ok = true, k;
        for (k = pos; k < s; k++) if (known[k] === 1) { ok = false; break; }
        if (!ok) break;
        for (k = s; k < s + need; k++) if (known[k] === -1) { ok = false; break; }
        if (!ok) continue;
        if (s + need < len && known[s + need] === 1) continue;
        var seg = cur.concat(new Array(s - cur.length).fill(0), new Array(need).fill(1)); if (s + need < len) seg.push(0);
        go(ci + 1, s + need + 1, seg);
      }
    }
    var c0 = cl.length === 1 && cl[0] === 0 ? [] : cl; cl = c0; go(0, 0, []);
    return cnt ? res.map(function (v) { return v === null ? 0 : v; }) : null;      // 1 seguro pintada, 0 seguro vacía, -1 duda
  }
  function solvable(s) {
    var rc = s.map(clue), cc = []; for (var j = 0; j < n; j++) cc.push(clue(s.map(function (r) { return r[j]; })));
    var k = []; for (var i = 0; i < n; i++) k.push(new Array(n).fill(0));     // 0 desconocido, 1 pintada, -1 vacía
    var changed = true;
    while (changed) {
      changed = false;
      for (i = 0; i < n; i++) { var r = lineSolve(rc[i], k[i]); if (!r) return false; r.forEach(function (v, j) { var nv = v === -1 ? 0 : (v ? 1 : -1); if (v !== -1 && k[i][j] === 0) { k[i][j] = nv; changed = true; } }); }
      for (j = 0; j < n; j++) { var col = k.map(function (row) { return row[j]; }), r2 = lineSolve(cc[j], col); if (!r2) return false; r2.forEach(function (v, i2) { if (v !== -1 && k[i2][j] === 0) { k[i2][j] = v ? 1 : -1; changed = true; } }); }
    }
    return k.every(function (row) { return row.every(function (v) { return v !== 0; }); });
  }
  function make() {
    var best = null, p = n === 5 ? .6 : n === 7 ? .58 : .55;
    for (var t = 0; t < 800; t++) {
      var s = []; for (var i = 0; i < n; i++) { var row = []; for (var j = 0; j < n; j++) row.push(Math.random() < p ? 1 : 0); s.push(row); }
      var rows0 = s.some(function (r) { return !r.some(Boolean); }), cols0 = false; for (j = 0; j < n; j++) if (!s.some(function (r) { return r[j]; })) cols0 = true;
      if (rows0 || cols0) continue; best = s; if (solvable(s)) return s;
    }
    return best || (function () { var s = []; for (var i = 0; i < n; i++) { s.push(new Array(n).fill(0).map(function (_, j) { return (i + j) % 2; })); } return s; })();
  }

  function build() {
    ng.innerHTML = ''; cells = [];
    var maxR = Math.max.apply(null, rowC.map(function (c) { return c.length; })), maxC = Math.max.apply(null, colC.map(function (c) { return c.length; }));
    ng.style.gridTemplateColumns = 'auto repeat(' + n + ', var(--cs))'; ng.style.gridTemplateRows = 'auto repeat(' + n + ', var(--cs))';
    var corner = document.createElement('div'); ng.appendChild(corner);
    colC.forEach(function (c, j) { var d = document.createElement('div'); d.className = 'cc'; d.dataset.c = j; d.innerHTML = c.map(function (x) { return '<span>' + x + '</span>'; }).join(''); ng.appendChild(d); });
    for (var i = 0; i < n; i++) {
      var d = document.createElement('div'); d.className = 'rc'; d.dataset.r = i; d.innerHTML = rowC[i].map(function (x) { return '<span>' + x + '</span>'; }).join(''); ng.appendChild(d);
      for (var j = 0; j < n; j++) { var b = document.createElement('div'); b.className = 'nc' + ((j % 5 === 4 && j < n - 1) ? ' g5r' : '') + ((i % 5 === 4 && i < n - 1) ? ' g5b' : ''); b.dataset.i = i; b.dataset.j = j; ng.appendChild(b); cells.push(b); }
    }
    fit();
  }
  function fit() {
    if (!ng.firstChild) return; ng.style.setProperty('--cs', '30px');
    var w = ng.offsetWidth, h = ng.offsetHeight, W = area.clientWidth - 6, H = area.clientHeight - 6;
    var cs = 30 * Math.min(W / w, H / h); ng.style.setProperty('--cs', Math.floor(Math.min(cs, 70) * 10) / 10 + 'px');
  }
  function lineState() {
    var okR = [], okC = [];
    for (var i = 0; i < n; i++) { var r = grid[i].map(function (v) { return v === 1 ? 1 : 0; }); okR.push(JSON.stringify(clue(r)) === JSON.stringify(rowC[i])); }
    for (var j = 0; j < n; j++) { var c = grid.map(function (row) { return row[j] === 1 ? 1 : 0; }); okC.push(JSON.stringify(clue(c)) === JSON.stringify(colC[j])); }
    return [okR, okC];
  }
  function paint() {
    var f = 0; cells.forEach(function (e) { var v = grid[e.dataset.i][e.dataset.j]; e.classList.toggle('f', v === 1); e.classList.toggle('x', v === -1); if (v === 1) f++; });
    var st = lineState(); [].forEach.call(ng.querySelectorAll('.rc'), function (e) { e.classList.toggle('ok', st[0][+e.dataset.r]); }); [].forEach.call(ng.querySelectorAll('.cc'), function (e) { e.classList.toggle('ok', st[1][+e.dataset.c]); });
    $('cnt').textContent = f + '/' + total; cellsFilled = f;
    if (!over && st[0].every(Boolean) && st[1].every(Boolean)) { over = true; cells.forEach(function (e) { e.classList.toggle('win', grid[e.dataset.i][e.dataset.j] === 1); e.classList.remove('x'); }); msg('non.gana'); }
  }
  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function newGame(size) {
    n = size; sol = make(); rowC = sol.map(clue); colC = []; for (var j = 0; j < n; j++) colC.push(clue(sol.map(function (r) { return r[j]; })));
    grid = []; for (var i = 0; i < n; i++) grid.push(new Array(n).fill(0));
    total = 0; sol.forEach(function (r) { r.forEach(function (v) { total += v; }); });
    over = false; started = true; $('sz').textContent = n + '×' + n; msg('non.consejo'); ov.hidden = true; build(); paint();
  }
  function apply(e) {
    var i = +e.dataset.i, j = +e.dataset.j, cur = grid[i][j], want = tool === 'f' ? 1 : -1;
    if (paintVal === null) paintVal = cur === want ? 0 : want;
    if (paintVal === 0 && cur !== want) return; if (paintVal !== 0 && cur === 1 && paintVal === -1) return;
    if (cur === paintVal) return; grid[i][j] = paintVal; paint();
  }
  function cellAt(x, y) { var el = document.elementFromPoint(x, y); return el && el.classList && el.classList.contains('nc') ? el : null; }
  ng.addEventListener('pointerdown', function (e) { if (over) return; var c = cellAt(e.clientX, e.clientY); if (!c) return; dragging = true; paintVal = null; msg(''); apply(c); });
  ng.addEventListener('pointermove', function (e) { if (!dragging) return; var c = cellAt(e.clientX, e.clientY); if (c) apply(c); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { ng.addEventListener(t, function () { dragging = false; paintVal = null; }); });
  function setTool(t) { tool = t; $('tl-fill').classList.toggle('on', t === 'f'); $('tl-mark').classList.toggle('on', t === 'x'); }
  $('tl-fill').addEventListener('click', function () { setTool('f'); }); $('tl-mark').addEventListener('click', function () { setTool('x'); });
  $('btn-check').addEventListener('click', function () {
    if (over) return; var bad = 0;
    cells.forEach(function (e) { var v = grid[e.dataset.i][e.dataset.j], s = sol[e.dataset.i][e.dataset.j]; var w = (v === 1 && !s) || (v === -1 && s); e.classList.toggle('bad', w); if (w) bad++; });
    msg(bad ? 'non.errores' : 'non.bien', { n: bad }); setTimeout(function () { cells.forEach(function (e) { e.classList.remove('bad'); }); }, 2500);
  });
  [].forEach.call(document.querySelectorAll('[data-n]'), function (b) { b.addEventListener('click', function () { newGame(+b.dataset.n); }); });
  $('btn-menu').addEventListener('click', function () { $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  if (window.ResizeObserver) new ResizeObserver(fit).observe(area);
  window.__ng = { solvable: function (s) { n = s.length; return solvable(s); } };
})();
