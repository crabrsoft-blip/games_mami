/* Conecta 4 y tres en raya contra la máquina. Implementación propia. */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $('board'), ov = $('ov');
  var cfg = { mode: 'c4', lv: 1, first: 0, stats: { c4: [0, 0, 0], ttt: [0, 0, 0] } };
  try { var sv = JSON.parse(localStorage.getItem('c4.cfg') || '{}'); for (var k in sv) cfg[k] = sv[k]; } catch (e) {}
  function save() { try { localStorage.setItem('c4.cfg', JSON.stringify(cfg)); } catch (e) {} }

  var gm = cfg.mode, gfirst = cfg.first, glv = cfg.lv, C, R, N, g, hist, turn, over, busy, cells = [], token = 0;   // g: 0 vacío, 1 jugador (rojo), 2 máquina (amarillo)
  function dims() { if (gm === 'ttt') { C = 3; R = 3; N = 3; } else { C = 7; R = 6; N = 4; } }

  /* ---------- reglas ---------- */
  function winLine(b) {
    var D = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
      var v = b[r * C + c]; if (!v) continue;
      for (var d = 0; d < 4; d++) {
        var line = [r * C + c], rr = r, cc = c;
        for (var i = 1; i < N; i++) { rr += D[d][1]; cc += D[d][0]; if (rr < 0 || rr >= R || cc < 0 || cc >= C || b[rr * C + cc] !== v) break; line.push(rr * C + cc); }
        if (line.length === N) return { who: v, line: line };
      }
    }
    return null;
  }
  function moves(b) {
    var m = [];
    if (gm === 'ttt') { for (var i = 0; i < 9; i++) if (!b[i]) m.push(i); return m; }
    var order = [3, 2, 4, 1, 5, 0, 6]; order.forEach(function (c) { if (!b[c]) m.push(c); }); return m;   // columnas libres, del centro hacia fuera
  }
  function place(b, mv, who) {            // devuelve índice de la casilla ocupada
    var idx = mv; if (gm === 'c4') { var r = R - 1; while (b[r * C + mv]) r--; idx = r * C + mv; }
    b[idx] = who; return idx;
  }
  function undoPlace(b, idx) { b[idx] = 0; }

  /* ---------- máquina ---------- */
  function score(b) {                     // evaluación heurística para Conecta 4 (a favor de la máquina = 2)
    var s = 0, D = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (var r = 0; r < R; r++) if (b[r * C + 3] === 2) s += 3; else if (b[r * C + 3] === 1) s -= 3;
    for (var r2 = 0; r2 < R; r2++) for (var c = 0; c < C; c++) for (var d = 0; d < 4; d++) {
      var a = 0, p = 0, ok = true;
      for (var i = 0; i < 4; i++) { var rr = r2 + D[d][1] * i, cc = c + D[d][0] * i; if (rr < 0 || rr >= R || cc < 0 || cc >= C) { ok = false; break; } var v = b[rr * C + cc]; if (v === 2) a++; else if (v === 1) p++; }
      if (!ok || (a && p)) continue;
      if (a === 3) s += 5; else if (a === 2) s += 2; if (p === 3) s -= 6; else if (p === 2) s -= 2;
    }
    return s;
  }
  function full(b) { for (var i = 0; i < C; i++) if (!b[i]) return false; return true; }
  function search(b, depth, alpha, beta, who) {      // negamax con poda; valor desde el punto de vista de la máquina (2)
    var w = winLine(b); if (w) return w.who === 2 ? 100000 + depth : -100000 - depth;
    var ms = moves(b); if (!ms.length) return 0;
    if (depth === 0) return gm === 'ttt' ? 0 : score(b);
    var best = who === 2 ? -Infinity : Infinity;
    for (var i = 0; i < ms.length; i++) {
      var idx = place(b, ms[i], who), v = search(b, depth - 1, alpha, beta, 3 - who); undoPlace(b, idx);
      if (who === 2) { if (v > best) best = v; if (best > alpha) alpha = best; } else { if (v < best) best = v; if (best < beta) beta = best; }
      if (alpha >= beta) break;
    }
    return best;
  }
  function choose() {
    var ms = moves(g), pick = function (a) { return a[(Math.random() * a.length) | 0]; };
    var depth = gm === 'ttt' ? 9 : (glv ? 5 : 2);
    // fácil: a veces juega al azar, pero siempre gana si puede
    for (var i = 0; i < ms.length; i++) { var x = place(g, ms[i], 2), w = winLine(g); undoPlace(g, x); if (w) return ms[i]; }
    if (glv === 0 && Math.random() < (gm === 'ttt' ? .55 : .55)) {
      var safe = ms; if (Math.random() < .5) { for (var j = 0; j < ms.length; j++) { var y = place(g, ms[j], 1), w2 = winLine(g); undoPlace(g, y); if (w2) return ms[j]; } }
      return pick(safe);
    }
    var bestV = -Infinity, bests = [];
    for (var k = 0; k < ms.length; k++) {
      var idx = place(g, ms[k], 2), v = search(g, depth - 1, -Infinity, Infinity, 1); undoPlace(g, idx);
      if (v > bestV) { bestV = v; bests = [ms[k]]; } else if (v === bestV) bests.push(ms[k]);
    }
    return pick(bests);
  }

  /* ---------- interfaz ---------- */
  function build() {
    dims(); boardEl.innerHTML = ''; cells = [];
    boardEl.className = gm === 'ttt' ? 'ttt' : '';
    boardEl.style.setProperty('--cols', C); boardEl.style.setProperty('--rows', R);
    for (var i = 0; i < C * R; i++) {
      var b = document.createElement('button'); b.className = 'cell'; b.dataset.i = i; b.innerHTML = '<span class="d"></span>';
      boardEl.appendChild(b); cells.push(b);
    }
  }
  function draw(lastIdx, winLn, dropFrom) {
    cells.forEach(function (c, i) {
      var d = c.firstChild, v = g[i];
      d.className = 'd' + (v === 1 ? ' r' : v === 2 ? ' y' : '');
      d.textContent = gm === 'ttt' ? (v === 1 ? 'X' : v === 2 ? 'O' : '') : '';
      c.className = 'cell' + (i === lastIdx ? ' last' : '') + (winLn && winLn.indexOf(i) >= 0 ? ' win' : '');
      c.disabled = over || busy || (gm === 'ttt' ? !!v : false);
    });
    if (lastIdx >= 0 && gm === 'c4') {
      var cell = cells[lastIdx], rowIdx = (lastIdx / C) | 0; cell.style.setProperty('--fall', rowIdx + 1); cell.classList.add('drop');
    }
    $('btn-undo').disabled = !over && (busy || hist.length < (gfirst ? 3 : 2));
    var s = cfg.stats[gm]; $('sw').textContent = s[0]; $('sd').textContent = s[1]; $('sl').textContent = s[2];
  }
  function msg(k) { $('msg').textContent = I18N.t(k); }
  function finish(w) {
    over = true; var s = cfg.stats[gm];
    if (!w) { s[1]++; msg('c4.empate'); } else if (w.who === 1) { s[0]++; msg('c4.ganas'); } else { s[2]++; msg('c4.pierdes'); }
    save(); draw(hist.length ? hist[hist.length - 1] : -1, w && w.line);
    var u = $('btn-undo'); u.textContent = I18N.t('compartido.jugarOtra'); u.classList.add('primary'); u.disabled = false;
  }
  function after(idx) {
    var w = winLine(g); if (w) return finish(w);
    if (!moves(g).length) return finish(null);
    draw(idx);
  }
  function human(mv) {
    if (over || busy || ov.hidden === false) return;
    if (gm === 'c4' && g[mv]) return; if (gm === 'ttt' && g[mv]) return;
    var idx = place(g, mv, 1); hist.push(idx); var w = winLine(g);
    if (w || !moves(g).length) { draw(idx); return after(idx); }
    busy = true; draw(idx); msg('c4.piensa');
    var my = token;
    setTimeout(function () {
      if (my !== token) return;
      var m = choose(), i2 = place(g, m, 2); hist.push(i2); busy = false; after(i2); if (!over) msg('c4.tuTurno');
    }, 700);
  }
  boardEl.addEventListener('click', function (e) {
    var b = e.target.closest('.cell'); if (!b) return; var i = +b.dataset.i;
    human(gm === 'ttt' ? i : i % C);
  });
  $('btn-undo').addEventListener('click', function () {
    if (over) return newGame();
    if (busy) return; token++;
    for (var n = 0; n < 2; n++) undoPlace(g, hist.pop());
    draw(hist.length ? hist[hist.length - 1] : -1); msg('c4.tuTurno');
  });

  function newGame() {
    gm = cfg.mode; gfirst = cfg.first; glv = cfg.lv; token++; $('btn-undo').textContent = I18N.t('c4.deshacer'); $('btn-undo').classList.remove('primary'); dims(); g = new Array(C * R).fill(0); hist = []; over = false; busy = false; build(); ov.hidden = true;
    draw(-1); msg('c4.tuTurno');
    if (gfirst) {
      busy = true; draw(-1); msg('c4.piensa'); var my = token;
      setTimeout(function () { if (my !== token) return; var m = gm === 'c4' ? 3 : 4, i = place(g, m, 2); hist.push(i); busy = false; draw(i); msg('c4.tuTurno'); }, 700);
    }
  }
  function ovRefresh() {
    [].forEach.call(document.querySelectorAll('[data-mode]'), function (b) { b.classList.toggle('sel', b.dataset.mode === cfg.mode); });
    [].forEach.call(document.querySelectorAll('[data-lv]'), function (b) { b.classList.toggle('sel', +b.dataset.lv === cfg.lv); });
    [].forEach.call(document.querySelectorAll('[data-first]'), function (b) { b.classList.toggle('sel', +b.dataset.first === cfg.first); });
  }
  [['mode', 'mode', String], ['lv', 'lv', Number], ['first', 'first', Number]].forEach(function (a) {
    [].forEach.call(document.querySelectorAll('[data-' + a[0] + ']'), function (b) { b.addEventListener('click', function () { cfg[a[1]] = a[2](b.dataset[a[0]]); save(); ovRefresh(); }); });
  });
  $('btn-play').addEventListener('click', newGame);
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  $('btn-menu').addEventListener('click', function () {
    $('ov-title').textContent = '🔴 Conecta 4'; $('ov-text').textContent = I18N.t('c4.ayuda');
    $('btn-play').textContent = I18N.t(over || !hist.length ? 'compartido.jugar' : 'compartido.reiniciar'); $('btn-close').hidden = over; ovRefresh(); ov.hidden = false;
  });
  dims(); g = new Array(C * R).fill(0); hist = []; over = true; build(); draw(-1); ovRefresh();
})();
