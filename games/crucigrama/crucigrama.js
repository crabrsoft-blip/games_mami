/* Crucigrama: generador y juego propios con palabras de 4 y 5 letras. */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var gridEl = $('grid'), ov = $('ov');
  /* nivel: nº de palabras, tamaño máximo, fracción de letras ya puestas */
  var LV = [{ words: 6, size: 7, given: .35 }, { words: 9, size: 9, given: .12 }, { words: 13, size: 11, given: 0 }];
  var W = window.CRUCI_WORDS, KEYB = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];
  var lv = 1, R, C, cell, words, sel = -1, dir = 0, hints = 0, over = false, started = false, cells = [];

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- generador ---------- */
  function fits(g, G, w, r, c, d) {
    var dr = d ? 1 : 0, dc = d ? 0 : 1, L = w.length;
    if (r < 0 || c < 0 || r + dr * (L - 1) >= G || c + dc * (L - 1) >= G) return 0;
    var br = r - dr, bc = c - dc, ar = r + dr * L, ac = c + dc * L;
    if (br >= 0 && bc >= 0 && g[br * G + bc].ch) return 0;
    if (ar < G && ac < G && g[ar * G + ac].ch) return 0;
    var cross = 0;
    for (var i = 0; i < L; i++) {
      var rr = r + dr * i, cc = c + dc * i, x = g[rr * G + cc];
      if (x.ch) { if (x.ch !== w[i] || x.d[d]) return 0; cross++; }
      else {
        var r1 = rr + dc, c1 = cc + dr, r2 = rr - dc, c2 = cc - dr;
        if (r1 < G && c1 < G && g[r1 * G + c1].ch) return 0;
        if (r2 >= 0 && c2 >= 0 && g[r2 * G + c2].ch) return 0;
      }
    }
    return cross;
  }
  function put(g, G, w, r, c, d) { for (var i = 0; i < w.length; i++) { var x = g[(r + (d ? i : 0)) * G + c + (d ? 0 : i)]; x.ch = w[i]; x.d[d] = 1; } }
  function attempt(target, G) {
    var g = []; for (var i = 0; i < G * G; i++) g.push({ ch: '', d: {} });
    var pool = shuffle(W.slice()), placed = [];
    var first = pool.pop(), d0 = (Math.random() * 2) | 0, r0 = d0 ? ((G - first[0].length) / 2) | 0 : (G / 2) | 0, c0 = d0 ? (G / 2) | 0 : ((G - first[0].length) / 2) | 0;
    put(g, G, first[0], r0, c0, d0); placed.push({ w: first[0], clue: first[1], r: r0, c: c0, d: d0 });
    var stall = 0;
    while (placed.length < target && pool.length && stall < 3) {
      var added = false;
      for (var k = pool.length - 1; k >= 0 && !added; k--) {
        var w = pool[k][0], opts = [];
        for (var d = 0; d < 2; d++) for (var r = 0; r < G; r++) for (var c = 0; c < G; c++) { var n = fits(g, G, w, r, c, d); if (n) opts.push([r, c, d, n]); }
        if (opts.length) {
          var best = opts.reduce(function (m, o) { return o[3] > m ? o[3] : m; }, 0);   // prefiere más cruces para un diseño compacto
          var cand = opts.filter(function (o) { return o[3] >= Math.min(best, 2) || Math.random() < .15; });
          var o2 = cand[(Math.random() * cand.length) | 0];
          put(g, G, w, o2[0], o2[1], o2[2]); placed.push({ w: w, clue: pool[k][1], r: o2[0], c: o2[1], d: o2[2] }); pool.splice(k, 1); added = true;
        } else pool.splice(k, 1);
      }
      if (!added) stall++;
    }
    return placed;
  }
  function generate(level) {
    var L = LV[level], best = null;
    for (var t = 0; t < 40; t++) {
      var p = attempt(L.words, L.size);
      if (!best || p.length > best.length) best = p;
      if (p.length >= L.words) break;
    }
    return best;
  }

  /* ---------- partida ---------- */
  function start(level) {
    lv = level; var placed = generate(level);
    var minR = 99, minC = 99, maxR = 0, maxC = 0;
    placed.forEach(function (p) { var er = p.r + (p.d ? p.w.length - 1 : 0), ec = p.c + (p.d ? 0 : p.w.length - 1); minR = Math.min(minR, p.r); minC = Math.min(minC, p.c); maxR = Math.max(maxR, er); maxC = Math.max(maxC, ec); });
    R = maxR - minR + 1; C = maxC - minC + 1; cell = [];
    for (var i = 0; i < R * C; i++) cell.push({ ans: '', val: '', given: false, hint: false, bad: false, num: 0, w: [-1, -1] });
    words = placed.map(function (p) {
      var o = { ans: p.w, clue: p.clue, d: p.d, r: p.r - minR, c: p.c - minC, idx: [] };
      for (var i = 0; i < p.w.length; i++) o.idx.push((o.r + (p.d ? i : 0)) * C + o.c + (p.d ? 0 : i));
      return o;
    });
    words.forEach(function (w, wi) { w.idx.forEach(function (ci, i) { cell[ci].ans = w.ans[i]; cell[ci].w[w.d] = wi; }); });
    var n = 0;                        // numeración en orden de lectura
    for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) { var ci = r * C + c, st = false; words.forEach(function (w) { if (w.idx[0] === ci) st = true; }); if (st) cell[ci].num = ++n; }
    words.forEach(function (w) { w.num = cell[w.idx[0]].num; });
    words.sort(function (a, b) { return a.d - b.d || a.num - b.num; });     // horizontales primero y luego verticales
    words.forEach(function (w, wi) { w.idx.forEach(function (ci) { cell[ci].w[w.d] = wi; }); });
    var filled = []; cell.forEach(function (x, i) { if (x.ans) filled.push(i); });
    shuffle(filled).slice(0, Math.round(filled.length * LV[level].given)).forEach(function (i) { cell[i].val = cell[i].ans; cell[i].given = true; });
    hints = 0; over = false; started = true; ov.hidden = true;
    var f = words.findIndex(function (w) { return w.d === 0; }); if (f < 0) f = 0;
    build(); select(words[f].idx.find(function (i) { return !cell[i].given; }) || words[f].idx[0], words[f].d);
  }
  function build() {
    gridEl.innerHTML = ''; cells = [];
    gridEl.style.setProperty('--cols', C); gridEl.style.setProperty('--rows', R);
    cell.forEach(function (x, i) {
      var b = document.createElement('button'); b.dataset.i = i; b.tabIndex = -1;
      if (!x.ans) { b.style.visibility = 'hidden'; b.disabled = true; }
      gridEl.appendChild(b); cells.push(b);
    });
  }
  function curWord() { var wi = sel >= 0 ? cell[sel].w[dir] : -1; return wi >= 0 ? words[wi] : null; }
  function select(i, d) {
    sel = i; if (d !== undefined) dir = d;
    if (cell[i].w[dir] < 0) dir = 1 - dir;
    render();
  }
  function wordDone(w) { return w.idx.every(function (i) { return cell[i].val === cell[i].ans; }); }
  function render() {
    var cw = curWord(), doneN = 0;
    words.forEach(function (w) { if (wordDone(w)) doneN++; });
    cell.forEach(function (x, i) {
      if (!x.ans) return;
      var b = cells[i], cls = 'c';
      if (cw && cw.idx.indexOf(i) >= 0) cls += ' on';
      if (cw && wordDone(cw) && cw.idx.indexOf(i) >= 0) cls += ' w';
      if (x.given) cls += ' given'; else if (x.hint) cls += ' hint';
      if (x.bad) cls += ' bad';
      if (i === sel) cls += ' sel';
      b.className = cls; b.innerHTML = '';
      if (x.num) { var s = document.createElement('span'); s.className = 'n'; s.textContent = x.num; b.appendChild(s); }
      b.appendChild(document.createTextNode(x.val));
    });
    $('done').textContent = doneN + '/' + words.length; $('hints').textContent = hints;
    if (cw) $('ctext').innerHTML = '<b>' + cw.num + ' ' + I18N.t(cw.d ? 'cruci.vertical' : 'cruci.horizontal') + '</b> (' + cw.ans.length + ')<br>' + cw.clue;
  }
  function nextEmpty(from, step) {
    var w = curWord(); if (!w) return from;
    var p = w.idx.indexOf(from);
    for (var q = p + step; q >= 0 && q < w.idx.length; q += step) { if (!cell[w.idx[q]].given && !cell[w.idx[q]].hint) return w.idx[q]; }
    return from;
  }
  function clearBad() { cell.forEach(function (x) { x.bad = false; }); }
  function type(ch) {
    if (!started || over || sel < 0) return; var x = cell[sel];
    clearBad();
    if (!x.given && !x.hint) x.val = ch;
    var w = curWord(), p = w.idx.indexOf(sel), nxt = p < w.idx.length - 1 ? nextEmpty(sel, 1) : sel;
    // salta a la siguiente casilla vacía de la palabra si la hay; si no, a la siguiente
    var empty = w.idx.filter(function (i) { return !cell[i].val; });
    if (empty.length) { var after = empty.filter(function (i) { return w.idx.indexOf(i) > p; }); nxt = (after[0] !== undefined ? after[0] : empty[0]); }
    sel = nxt; render(); checkWin();
  }
  function erase() {
    if (!started || over || sel < 0) return; clearBad(); var x = cell[sel];
    if (x.val && !x.given && !x.hint) { x.val = ''; render(); return; }
    var p = nextEmpty(sel, -1); if (p !== sel) { sel = p; var y = cell[sel]; if (!y.given && !y.hint) y.val = ''; }
    render();
  }
  function checkWin() {
    if (cell.every(function (x) { return !x.ans || x.val === x.ans; })) {
      over = true; render();
      setTimeout(function () {
        $('ov-title').textContent = '🎉 ' + I18N.t('cruci.gana'); $('ov-text').textContent = I18N.t(hints ? 'cruci.gana_ayudas' : 'cruci.gana_txt', { n: hints });
        $('btn-close').hidden = true; ov.hidden = false;
      }, 900);
    } else if (cell.every(function (x) { return !x.ans || x.val; })) {
      $('ctext').textContent = I18N.t('cruci.algoMal');
    }
  }
  function go(step) {
    var cw = curWord(), wi = cw ? words.indexOf(cw) : 0, n = words.length;
    var w = words[(wi + step + n) % n]; dir = w.d;
    select(w.idx.find(function (i) { return !cell[i].val; }) || w.idx[0], w.d);
  }
  gridEl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || over) return; var i = +b.dataset.i, x = cell[i];
    if (i === sel && x.w[0] >= 0 && x.w[1] >= 0) dir = 1 - dir;
    else if (x.w[dir] < 0) dir = 1 - dir;
    sel = i; render();
  });
  $('prev').addEventListener('click', function () { if (started && !over) go(-1); });
  $('next').addEventListener('click', function () { if (started && !over) go(1); });
  $('ctext').addEventListener('click', function () { if (started && !over) go(1); });

  /* teclado en pantalla */
  var kb = $('kb');
  KEYB.forEach(function (row, ri) {
    var d = document.createElement('div'); d.className = 'kr';
    row.split('').forEach(function (ch) { var b = document.createElement('button'); b.className = 'k'; b.textContent = ch; b.dataset.ch = ch; d.appendChild(b); });
    if (ri === 2) { var e = document.createElement('button'); e.className = 'k wide'; e.textContent = '⌫'; e.dataset.ch = '<'; d.appendChild(e); }
    kb.appendChild(d);
  });
  kb.addEventListener('pointerdown', function (e) { var b = e.target.closest('.k'); if (!b) return; e.preventDefault(); if (b.dataset.ch === '<') erase(); else type(b.dataset.ch); });
  document.addEventListener('keydown', function (e) {
    if (!ov.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === 'Backspace') { erase(); e.preventDefault(); }
    else if (/^[a-zñA-ZÑ]$/.test(k)) type(k.toUpperCase());
    else if (k === 'ArrowRight' || k === 'ArrowDown') { go(1); }
    else if (k === 'ArrowLeft' || k === 'ArrowUp') { go(-1); }
    else if (k === 'Tab') { e.preventDefault(); go(e.shiftKey ? -1 : 1); }
  });

  /* ayudas */
  $('t-hint').addEventListener('click', function () {
    if (!started || over || sel < 0) return; var x = cell[sel]; if (x.val === x.ans) return;
    clearBad(); x.val = x.ans; x.hint = true; hints++; sel = nextEmpty(sel, 1) === sel ? sel : nextEmpty(sel, 1); render(); checkWin();
  });
  $('t-word').addEventListener('click', function () {
    if (!started || over) return; var w = curWord(); if (!w || wordDone(w)) return; clearBad();
    w.idx.forEach(function (i) { if (cell[i].val !== cell[i].ans) { cell[i].val = cell[i].ans; cell[i].hint = true; hints++; } }); render(); checkWin();
  });
  $('t-check').addEventListener('click', function () {
    if (!started || over) return; var any = false;
    cell.forEach(function (x) { x.bad = !!(x.ans && x.val && x.val !== x.ans && !x.given); if (x.bad) any = true; });
    render(); if (!any) $('ctext').textContent = I18N.t('cruci.todoBien');
  });

  /* menú */
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (b) { b.addEventListener('click', function () { start(+b.dataset.lv); }); });
  $('btn-menu').addEventListener('click', function () {
    $('ov-title').textContent = '✏️ Crucigrama'; $('ov-text').textContent = I18N.t('cruci.ayudaTxt');
    $('btn-close').hidden = !started || over; ov.hidden = false;
  });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  I18N.onChange(function () { if (started) render(); });
  // pantalla inicial vacía de ejemplo (para que se vea la maquetación detrás del menú)
  R = 5; C = 5; cell = []; words = []; for (var i = 0; i < 25; i++) cell.push({ ans: '', w: [-1, -1] }); build();
})();
