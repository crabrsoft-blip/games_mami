/* Damas españolas. Código propio; la idea parte de las «Checkers» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var bd = $('board'), ov = $('ov'), btnUndo = $('btn-undo'), btnHint = $('btn-hint');
  var ALL = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  var lv = +(localStorage.getItem('damas.lv') || 1), stats = { w: 0, d: 0, l: 0 };
  try { stats = JSON.parse(localStorage.getItem('damas.stats')) || stats; } catch (e) {}
  var b, side, last = [], sel = null, over = true, started = false, undoStack = [], half = 0, busy = false, legal = [], hintSeq = null;

  function inb(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function initial() {
    var a = new Array(64).fill(0);
    for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) if ((r + c) % 2 === 1) { if (r < 3) a[r * 8 + c] = -1; else if (r > 4) a[r * 8 + c] = 1; }
    return a;
  }
  /* ---------- reglas ---------- */
  function captureSeqs(bb, from, sd) {
    var piece = bb[from], queen = Math.abs(piece) === 2, out = [], caps = {};
    var dirs = queen ? ALL : (sd > 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
    function empty(i) { return bb[i] === 0 || i === from; }
    function dfs(pos, path, list) {
      var any = false;
      for (var k = 0; k < dirs.length; k++) {
        var dr = dirs[k][0], dc = dirs[k][1], r = (pos >> 3) + dr, c = (pos & 7) + dc;
        if (queen) while (inb(r, c) && empty(r * 8 + c)) { r += dr; c += dc; }
        if (!inb(r, c)) continue;
        var t = r * 8 + c, v = bb[t];
        if (empty(t) || Math.sign(v) === sd || caps[t]) continue;
        var lr = r + dr, lc = c + dc;
        while (inb(lr, lc) && empty(lr * 8 + lc)) {
          var L = lr * 8 + lc; any = true; caps[t] = 1; dfs(L, path.concat(L), list.concat(t)); delete caps[t];
          if (!queen) break; lr += dr; lc += dc;
        }
      }
      if (!any && list.length) out.push({ from: from, path: path, caps: list });
    }
    dfs(from, [], []); return out;
  }
  function genMoves(bb, sd) {
    var caps = [], i, k;
    for (i = 0; i < 64; i++) if (Math.sign(bb[i]) === sd) caps = caps.concat(captureSeqs(bb, i, sd));
    if (caps.length) { var m = 0; caps.forEach(function (s) { m = Math.max(m, s.caps.length); }); return caps.filter(function (s) { return s.caps.length === m; }); }
    var mv = [];
    for (i = 0; i < 64; i++) {
      if (Math.sign(bb[i]) !== sd) continue; var queen = Math.abs(bb[i]) === 2;
      var dirs = queen ? ALL : (sd > 0 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]]);
      for (k = 0; k < dirs.length; k++) {
        var r = (i >> 3) + dirs[k][0], c = (i & 7) + dirs[k][1];
        while (inb(r, c) && bb[r * 8 + c] === 0) { mv.push({ from: i, path: [r * 8 + c], caps: [] }); if (!queen) break; r += dirs[k][0]; c += dirs[k][1]; }
      }
    }
    return mv;
  }
  function apply(bb, s) {
    var n = bb.slice(), p = n[s.from], end = s.path[s.path.length - 1];
    n[s.from] = 0; s.caps.forEach(function (t) { n[t] = 0; });
    if (Math.abs(p) === 1 && ((p > 0 && (end >> 3) === 0) || (p < 0 && (end >> 3) === 7))) p = p * 2;
    n[end] = p; return n;
  }
  /* ---------- máquina ---------- */
  function evalB(bb) {
    var s = 0; for (var i = 0; i < 64; i++) { var v = bb[i]; if (!v) continue; var r = i >> 3, c = i & 7, a = Math.abs(v);
      var val = a === 2 ? 320 : 100 + (v > 0 ? 7 - r : r) * 5; if (a === 1 && (c === 0 || c === 7)) val -= 2; if (a === 1 && ((v > 0 && r === 7) || (v < 0 && r === 0))) val += 8; if (c > 1 && c < 6 && r > 1 && r < 6) val += 2;
      s += v > 0 ? val : -val; }
    return s;
  }
  function search(bb, sd, depth, alpha, beta, ply) {
    var mv = genMoves(bb, sd);
    if (!mv.length) return -10000 + ply;
    if (depth <= 0 && !(mv[0].caps.length && ply < 14)) return evalB(bb) * sd;
    var best = -1e9;
    for (var i = 0; i < mv.length; i++) {
      var sc = -search(apply(bb, mv[i]), -sd, depth - 1, -beta, -alpha, ply + 1);
      if (sc > best) best = sc; if (best > alpha) alpha = best; if (alpha >= beta) break;
    }
    return best;
  }
  function pickMove(bb, sd, level) {
    var mv = genMoves(bb, sd); if (!mv.length) return null;
    if (mv.length === 1) return mv[0];
    var depth = [2, 4, 6][level], scored = mv.map(function (m) { return { m: m, s: -search(apply(bb, m), -sd, depth - 1, -1e9, 1e9, 1) + Math.random() * (level === 0 ? 60 : 2) }; });
    scored.sort(function (x, y) { return y.s - x.s; });
    if (level === 0 && Math.random() < .2) return scored[(Math.random() * mv.length) | 0].m;
    return scored[0].m;
  }

  /* ---------- tablero ---------- */
  var sqs = [];
  for (var i = 0; i < 64; i++) { var e = document.createElement('button'); e.className = 'sq ' + ((((i >> 3) + (i & 7)) % 2) ? 'd' : 'l'); e.dataset.i = i; e.setAttribute('aria-label', 'casilla'); bd.appendChild(e); sqs.push(e); }
  function paint() {
    var nextSq = {}, movable = {};
    legal.forEach(function (s) { movable[s.from] = 1; });
    if (sel) legal.forEach(function (s) { if (s.from === sel.from && sel.path.every(function (p, k) { return s.path[k] === p; })) nextSq[s.path[sel.path.length]] = s.caps.length > 0; });
    sqs.forEach(function (e, i) {
      var v = b[i]; e.innerHTML = v ? '<span class="pc ' + (v > 0 ? 'w' : 'b') + '">' + (Math.abs(v) === 2 ? '♛' : '') + '</span>' : '';
      e.classList.toggle('last', last.indexOf(i) >= 0);
      e.classList.toggle('sel', !!sel && (sel.from === i || sel.path.indexOf(i) >= 0));
      e.classList.toggle('mv', i in nextSq); e.classList.toggle('cap', nextSq[i] === true);
      e.classList.toggle('can', !over && side === 1 && !busy && !sel && !!movable[i] && legal[0] && legal[0].caps.length > 0);
      e.classList.toggle('hintsq', !!hintSeq && (hintSeq.from === i || hintSeq.path[0] === i));
    });
    btnUndo.disabled = !undoStack.length || busy;
  }
  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function stat() { $('sw').textContent = stats.w; $('sd').textContent = stats.d; $('sl').textContent = stats.l; localStorage.setItem('damas.stats', JSON.stringify(stats)); }

  function endGame(res) {
    over = true; stats[res]++; stat(); sel = null; legal = [];
    msg(res === 'w' ? 'dam.gana' : res === 'l' ? 'dam.pierde' : 'dam.tablas');
    btnUndo.textContent = I18N.t('compartido.jugarOtra'); btnUndo.classList.add('primary', 'big'); btnUndo.disabled = false; btnUndo.dataset.again = '1'; btnHint.disabled = true; paint();
  }
  function afterMove() {
    legal = genMoves(b, side);
    if (!legal.length) return endGame(side === 1 ? 'l' : 'w');
    if (half >= 50) return endGame('d');
    if (side === 1) { msg(legal[0].caps.length ? 'dam.comer' : 'dam.tuTurno'); busy = false; paint(); }
    else { busy = true; msg('dam.pensando'); paint(); setTimeout(machine, 350); }
  }
  function doMove(s) {
    var man = Math.abs(b[s.from]) === 1; b = apply(b, s); half = (s.caps.length || man) ? 0 : half + 1;
    last = [s.from].concat(s.path); sel = null; hintSeq = null; side = -side; afterMove();
  }
  function machine() { var s = pickMove(b, -1, lv); if (!s) return endGame('w'); doMove(s); }
  function tap(i) {
    if (over || busy || side !== 1) return; hintSeq = null;
    var v = b[i];
    if (sel) {
      var cand = legal.filter(function (s) { return s.from === sel.from && sel.path.every(function (p, k) { return s.path[k] === p; }); });
      var hit = cand.filter(function (s) { return s.path[sel.path.length] === i; });
      if (hit.length) {
        var np = sel.path.concat(i), full = hit.filter(function (s) { return s.path.length === np.length; });
        if (full.length) { undoStack.push({ b: b.slice(), half: half, last: last.slice() }); return doMove(full[0]); }
        sel.path = np; return paint();
      }
      if (i === sel.from && !sel.path.length) { sel = null; return paint(); }
      if (sel.path.length) return;
    }
    if (v > 0 && legal.some(function (s) { return s.from === i; })) { sel = { from: i, path: [] }; paint(); }
    else if (v > 0 && legal.length && legal[0].caps.length) { msg('dam.comer'); }
  }
  bd.addEventListener('click', function (e) { var s = e.target.closest('.sq'); if (s) tap(+s.dataset.i); });

  function newGame() {
    b = initial(); side = 1; last = []; sel = null; over = false; started = true; undoStack = []; half = 0; busy = false; hintSeq = null;
    btnUndo.textContent = I18N.t('c4.deshacer'); btnUndo.classList.remove('primary', 'big'); delete btnUndo.dataset.again; btnHint.disabled = false;
    ov.hidden = true; stat(); afterMove();
  }
  btnUndo.addEventListener('click', function () {
    if (btnUndo.dataset.again) return newGame();
    if (busy || over || !undoStack.length) return;
    var s = undoStack.pop(); b = s.b; half = s.half; last = s.last; side = 1; sel = null; hintSeq = null; afterMove();
  });
  btnHint.addEventListener('click', function () {
    if (over || busy || side !== 1) return; sel = null;
    hintSeq = pickMove(b, 1, 2); msg('dam.pista'); paint();
  });
  function paintLv() { [].forEach.call(document.querySelectorAll('[data-lv]'), function (x) { x.classList.toggle('sel', +x.dataset.lv === lv); }); }
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (x) { x.addEventListener('click', function () { lv = +x.dataset.lv; localStorage.setItem('damas.lv', lv); paintLv(); }); });
  $('btn-play').addEventListener('click', newGame);
  $('btn-menu').addEventListener('click', function () { $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  paintLv(); b = initial(); side = 1; legal = []; stat(); paint();
})();
