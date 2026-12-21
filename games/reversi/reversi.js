/* Reversi. Código propio; la idea parte del «Reversi» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var bd = $('board'), ov = $('ov'), btnUndo = $('btn-undo'), btnHint = $('btn-hint');
  var D = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  var T = [[120, -20, 20, 5], [-20, -40, -5, -5], [20, -5, 15, 3], [5, -5, 3, 3]];
  function wt(i) { var r = i >> 3, c = i & 7; if (r > 3) r = 7 - r; if (c > 3) c = 7 - c; return T[r][c]; }
  var lv = +(localStorage.getItem('rev.lv') || 1), b, side, last = -1, over = true, started = false, busy = false, undoStack = [], hint = -1;

  function flips(bb, i, sd) {
    if (bb[i]) return []; var out = [], r0 = i >> 3, c0 = i & 7;
    D.forEach(function (d) { var r = r0 + d[0], c = c0 + d[1], tmp = [];
      while (r >= 0 && r < 8 && c >= 0 && c < 8 && bb[r * 8 + c] === -sd) { tmp.push(r * 8 + c); r += d[0]; c += d[1]; }
      if (tmp.length && r >= 0 && r < 8 && c >= 0 && c < 8 && bb[r * 8 + c] === sd) out = out.concat(tmp); });
    return out;
  }
  function moves(bb, sd) { var m = []; for (var i = 0; i < 64; i++) if (!bb[i]) { var f = flips(bb, i, sd); if (f.length) m.push({ i: i, f: f }); } return m; }
  function play(bb, m, sd) { var n = bb.slice(); n[m.i] = sd; m.f.forEach(function (t) { n[t] = sd; }); return n; }
  function count(bb) { var p = 0, q = 0; bb.forEach(function (v) { if (v > 0) p++; else if (v < 0) q++; }); return [p, q]; }
  function search(bb, sd, depth, alpha, beta) {            // negamax; puntuación para 'sd'
    var m = moves(bb, sd);
    if (depth === 0) { var s0 = 0; for (var i = 0; i < 64; i++) if (bb[i]) s0 += wt(i) * bb[i]; return s0 * sd + (m.length - moves(bb, -sd).length) * 6; }
    if (!m.length) { var o = moves(bb, -sd); if (!o.length) { var c = count(bb), d = (c[0] - c[1]) * sd; return d * 1000; } return -search(bb, -sd, depth - 1, -beta, -alpha); }
    var best = -1e9;
    for (var k = 0; k < m.length; k++) { var sc = -search(play(bb, m[k], sd), -sd, depth - 1, -beta, -alpha); if (sc > best) best = sc; if (best > alpha) alpha = best; if (alpha >= beta) break; }
    return best;
  }
  function pick(bb, sd, level) {
    var m = moves(bb, sd); if (!m.length) return null;
    if (level === 0) return m[(Math.random() * m.length) | 0];
    var depth = level === 1 ? 1 : 4, best = null, bs = -1e9;
    m.forEach(function (x) { var s = -search(play(bb, x, sd), -sd, depth - 1, -1e9, 1e9) + Math.random(); if (s > bs) { bs = s; best = x; } });
    return best;
  }

  var sqs = [];
  for (var i = 0; i < 64; i++) { var e = document.createElement('button'); e.className = 'sq'; e.dataset.i = i; bd.appendChild(e); sqs.push(e); }
  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function paint() {
    var mv = (!over && side === 1 && !busy) ? moves(b, 1) : [], ms = {}; mv.forEach(function (m) { ms[m.i] = 1; });
    sqs.forEach(function (e, i) {
      var v = b[i], d = e.firstChild;
      if (v) { if (!d || d.tagName !== 'SPAN') { e.innerHTML = '<span class="dk"></span>'; d = e.firstChild; } d.className = 'dk ' + (v > 0 ? 'p' : 'm'); } else e.innerHTML = '';
      e.classList.toggle('mv', !!ms[i]); e.classList.toggle('last', i === last); e.classList.toggle('hintsq', i === hint);
    });
    var c = count(b); $('cp').textContent = c[0]; $('cm').textContent = c[1]; btnUndo.disabled = !undoStack.length || busy;
  }
  function finish() {
    over = true; var c = count(b); msg(c[0] > c[1] ? 'rev.gana' : c[0] < c[1] ? 'rev.pierde' : 'rev.tablas', { a: c[0], b: c[1] });
    btnUndo.textContent = I18N.t('compartido.jugarOtra'); btnUndo.classList.add('primary', 'big'); btnUndo.disabled = false; btnUndo.dataset.again = '1'; btnHint.disabled = true; paint();
  }
  function next() {
    var m = moves(b, side);
    if (!m.length) {
      if (!moves(b, -side).length) return finish();
      msg(side === 1 ? 'rev.tuPasas' : 'rev.maqPasa'); side = -side; busy = false; paint();
      if (side === -1) { busy = true; paint(); setTimeout(machine, 700); } return;
    }
    if (side === 1) { msg('rev.tuTurno'); busy = false; paint(); } else { busy = true; msg('dam.pensando'); paint(); setTimeout(machine, 450); }
  }
  function doMove(m) { b = play(b, m, side); last = m.i; hint = -1; side = -side; paint(); setTimeout(next, 250); }
  function machine() { var m = pick(b, -1, lv); if (!m) { next(); return; } doMove(m); }
  bd.addEventListener('click', function (e) {
    var s = e.target.closest('.sq'); if (!s || over || busy || side !== 1) return;
    var m = moves(b, 1).filter(function (x) { return x.i === +s.dataset.i; })[0]; if (!m) return;
    undoStack.push({ b: b.slice(), last: last }); busy = true; doMove(m);
  });
  function newGame() {
    b = new Array(64).fill(0); b[27] = -1; b[36] = -1; b[28] = 1; b[35] = 1; side = 1; last = -1; over = false; started = true; busy = false; undoStack = []; hint = -1;
    btnUndo.textContent = I18N.t('c4.deshacer'); btnUndo.classList.remove('primary', 'big'); delete btnUndo.dataset.again; btnHint.disabled = false; ov.hidden = true; next();
  }
  btnUndo.addEventListener('click', function () {
    if (btnUndo.dataset.again) return newGame(); if (busy || over || !undoStack.length) return;
    var s = undoStack.pop(); b = s.b; last = s.last; side = 1; hint = -1; msg('rev.tuTurno'); paint();
  });
  btnHint.addEventListener('click', function () { if (over || busy || side !== 1) return; var m = pick(b, 1, 2); hint = m ? m.i : -1; paint(); });
  function paintLv() { [].forEach.call(document.querySelectorAll('[data-lv]'), function (x) { x.classList.toggle('sel', +x.dataset.lv === lv); }); }
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (x) { x.addEventListener('click', function () { lv = +x.dataset.lv; localStorage.setItem('rev.lv', lv); paintLv(); }); });
  $('btn-play').addEventListener('click', newGame);
  $('btn-menu').addEventListener('click', function () { $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  paintLv(); b = new Array(64).fill(0); b[27] = -1; b[36] = -1; b[28] = 1; b[35] = 1; side = 1; paint();
})();
