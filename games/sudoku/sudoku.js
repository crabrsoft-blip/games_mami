/* Sudoku: generador y juego propios (cuadrícula 9×9 con solución única). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $('board'), ov = $('ov');
  var GIVENS = [46, 38, 32], KEY = 'sudoku.save';
  var sol, giv, val, notes, lv, sel = -1, noteMode = false, cells = [], done = false;

  /* ---------- generador ---------- */
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var PEERS = []; for (var p = 0; p < 81; p++) { var s = {}, r = (p / 9) | 0, c = p % 9;
    for (var k = 0; k < 9; k++) { s[r * 9 + k] = 1; s[k * 9 + c] = 1; }
    var br = r - r % 3, bc = c - c % 3; for (var a = 0; a < 3; a++) for (var b = 0; b < 3; b++) s[(br + a) * 9 + bc + b] = 1;
    delete s[p]; PEERS.push(Object.keys(s).map(Number)); }
  function cands(g, p) { var m = 0x3fe; PEERS[p].forEach(function (q) { if (g[q]) m &= ~(1 << g[q]); }); return m; }
  function solve(g, limit, rnd) {          // cuenta soluciones (hasta limit); si rnd, rellena al azar
    var best = -1, bm = 0, bc = 10;
    for (var p = 0; p < 81; p++) if (!g[p]) { var m = cands(g, p), n = 0, x = m; while (x) { n += x & 1; x >>= 1; } if (n < bc) { bc = n; best = p; bm = m; if (n <= 1) break; } }
    if (best < 0) return 1;
    if (!bc) return 0;
    var opts = []; for (var d = 1; d <= 9; d++) if (bm & (1 << d)) opts.push(d);
    if (rnd) shuffle(opts);
    var cnt = 0;
    for (var i = 0; i < opts.length; i++) { g[best] = opts[i]; cnt += solve(g, limit - cnt, rnd); if (cnt >= limit) { if (!rnd) g[best] = 0; return cnt; } }
    g[best] = 0; return cnt;
  }
  function generate(level) {
    var full = new Array(81).fill(0); solve(full, 1, true);
    var puz = full.slice(), order = shuffle([].concat(Array.apply(null, { length: 81 }).map(function (_, i) { return i; }))), left = 81;
    for (var i = 0; i < 81 && left > GIVENS[level]; i++) {
      var p = order[i], keep = puz[p]; puz[p] = 0;
      if (solve(puz.slice(), 2, false) !== 1) puz[p] = keep; else left--;
    }
    return { sol: full, giv: puz };
  }

  /* ---------- interfaz ---------- */
  for (var i = 0; i < 81; i++) {
    var b = document.createElement('button'); b.className = 's' + ((i % 9) % 3 === 2 && i % 9 < 8 ? ' rb' : '') + ((((i / 9) | 0) % 3) === 2 && i < 72 ? ' bb' : ''); b.dataset.i = i;
    boardEl.appendChild(b); cells.push(b);
  }
  var pad = $('pad');
  for (var d = 1; d <= 9; d++) { var pb = document.createElement('button'); pb.textContent = d; pb.dataset.d = d; pad.appendChild(pb); }

  function save() { try { localStorage.setItem(KEY, JSON.stringify({ sol: sol, giv: giv, val: val, notes: notes, lv: lv })); } catch (e) {} }
  function conflict(p) { var v = val[p]; return v && PEERS[p].some(function (q) { return val[q] === v; }); }
  function render() {
    var sv = sel >= 0 ? val[sel] : 0, left = 0;
    var cnt = {}; for (var p = 0; p < 81; p++) { if (val[p]) cnt[val[p]] = (cnt[val[p]] || 0) + 1; else left++; }
    cells.forEach(function (c, p) {
      var cls = 's' + (c.className.match(/ (rb|bb)/g) || []).join('');
      if (giv[p]) cls += ' g';
      if (sel >= 0 && (p === sel || PEERS[sel].indexOf(p) >= 0)) cls += ' hl';
      if (sv && val[p] === sv) cls += ' same';
      if (p === sel) cls += ' sel';
      if (!giv[p] && val[p] && (val[p] !== sol[p] || conflict(p))) cls += ' err';
      c.className = cls; c.innerHTML = '';
      if (val[p]) c.textContent = val[p];
      else if (notes[p] && notes[p].length) { c.textContent = ''; var n = document.createElement('div'); n.className = 'notes'; for (var k = 1; k <= 9; k++) { var i = document.createElement('i'); i.textContent = notes[p].indexOf(k) >= 0 ? k : ''; n.appendChild(i); } c.appendChild(n); }
      else c.textContent = '';
    });
    [].forEach.call(pad.children, function (b) { b.disabled = (cnt[b.dataset.d] || 0) >= 9; });
    $('left').textContent = left; $('lvl').textContent = I18N.t(['sweepit.facil', 'sweepit.normal', 'sweepit.dificil'][lv]);
    $('t-note').classList.toggle('on', noteMode);
  }
  function check() {
    for (var p = 0; p < 81; p++) if (val[p] !== sol[p]) return;
    done = true; try { localStorage.removeItem(KEY); } catch (e) {}
    $('ov-title').textContent = '🎉 ' + I18N.t('sudoku.gana'); $('ov-text').textContent = I18N.t('sudoku.gana_txt');
    $('btn-cont').hidden = true; $('btn-close').hidden = true;
    setTimeout(function () { ov.hidden = false; }, 700);
  }
  function put(d) {
    if (sel < 0 || giv[sel] || done) return;
    if (noteMode) {
      if (val[sel]) return; var n = notes[sel] || (notes[sel] = []), k = n.indexOf(d); if (k >= 0) n.splice(k, 1); else n.push(d);
    } else {
      val[sel] = val[sel] === d ? 0 : d; notes[sel] = [];
      if (val[sel]) PEERS[sel].forEach(function (q) { if (notes[q]) { var k = notes[q].indexOf(d); if (k >= 0) notes[q].splice(k, 1); } });
    }
    save(); render(); check();
  }
  function start(level) {
    ov.hidden = true; $('ov-title').textContent = '🧮 Sudoku';
    $('ov-text').textContent = I18N.t('sudoku.generando'); lv = level;
    setTimeout(function () {
      var g = generate(level); sol = g.sol; giv = g.giv; val = g.giv.slice(); notes = {}; sel = -1; done = false; noteMode = false; save(); render();
    }, 30);
  }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.sol && s.sol.length === 81) { sol = s.sol; giv = s.giv; val = s.val; notes = s.notes || {}; lv = s.lv; sel = -1; done = false; return true; } } catch (e) {}
    return false;
  }

  boardEl.addEventListener('click', function (e) { var b = e.target.closest('.s'); if (b) { sel = +b.dataset.i; render(); } });
  pad.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && !b.disabled) put(+b.dataset.d); });
  $('t-erase').addEventListener('click', function () { if (sel >= 0 && !giv[sel] && !done) { val[sel] = 0; notes[sel] = []; save(); render(); } });
  $('t-note').addEventListener('click', function () { noteMode = !noteMode; render(); });
  $('t-hint').addEventListener('click', function () {
    if (done) return; var p = sel;
    if (p < 0 || giv[p] || val[p] === sol[p]) { var w = []; for (var q = 0; q < 81; q++) if (val[q] !== sol[q]) w.push(q); if (!w.length) return; p = w[(Math.random() * w.length) | 0]; }
    sel = p; val[p] = sol[p]; notes[p] = []; save(); render(); check();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key >= '1' && e.key <= '9') put(+e.key);
    else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') $('t-erase').click();
    else if (sel >= 0 && e.key.indexOf('Arrow') === 0) { e.preventDefault(); var r = (sel / 9) | 0, c = sel % 9; if (e.key === 'ArrowUp') r = (r + 8) % 9; if (e.key === 'ArrowDown') r = (r + 1) % 9; if (e.key === 'ArrowLeft') c = (c + 8) % 9; if (e.key === 'ArrowRight') c = (c + 1) % 9; sel = r * 9 + c; render(); }
  });
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (b) { b.addEventListener('click', function () { start(+b.dataset.lv); }); });
  function menu() {
    $('ov-title').textContent = '🧮 Sudoku'; $('ov-text').textContent = I18N.t('sudoku.ayuda');
    $('btn-cont').hidden = true; $('btn-close').hidden = !sol || done; ov.hidden = false;
  }
  $('btn-menu').addEventListener('click', menu);
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  $('btn-cont').addEventListener('click', function () { if (load()) { ov.hidden = true; render(); } });

  // pantalla inicial
  var saved = false; try { saved = !!localStorage.getItem(KEY); } catch (e) {}
  if (saved && load()) { $('btn-cont').hidden = false; render(); }
  else { lv = 0; sol = null; giv = new Array(81).fill(0); val = giv.slice(); notes = {}; render(); }
})();
