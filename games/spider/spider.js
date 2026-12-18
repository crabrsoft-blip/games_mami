/* Solitario Spider. Código propio; las reglas y la idea siguen el «Spider» de Akuli (MIT), https://github.com/Akuli/html-games */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var area = $('area'), board = $('board'), ov = $('ov'), F = window.FrCards;
  var cards = [], P, hist = [], sel = null, suits = 1, moves = 0, over = true, started = false, hintTimer = 0, M = null, NC = 10;
  var slots = {};

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function slot(id) { var d = document.createElement('div'); d.className = 'fslot'; d.dataset.pile = id; board.appendChild(d); slots[id] = d; }
  for (var i = 0; i < NC; i++) slot('t' + i);
  for (var k = 0; k < 8; k++) slot('d' + k);
  slot('stock');
  var cnt = document.createElement('div'); cnt.className = 'fcount'; board.appendChild(cnt);

  function build() {
    cards.forEach(function (c) { if (c.el.parentNode) c.el.parentNode.removeChild(c.el); });
    cards = []; var set = suits === 1 ? [0] : suits === 2 ? [0, 1] : [0, 1, 2, 3];
    var n = 0;
    for (var rep = 0; rep < 8 / set.length; rep++) set.forEach(function (s) { for (var r = 1; r <= 13; r++) { var c = { id: n++, r: r, s: s }; board.appendChild(F.make(c)); c.el.dataset.id = c.id; cards.push(c); } });
  }
  function deal() {
    build(); var d = shuffle(cards.slice());
    P = { stock: [], t: [], done: [] };
    for (var i = 0; i < NC; i++) P.t.push([]);
    for (var n = 0; n < 54; n++) P.t[n % NC].push(d.pop());
    P.t.forEach(function (col) { F.setUp(col[col.length - 1], true); });
    P.stock = d; hist = []; sel = null; moves = 0; over = false; started = true; ov.hidden = true; msg(''); layout();
  }
  function pileArr(id) { return id === 'stock' ? P.stock : P.t[+id.slice(1)]; }

  function snap() { return { stock: P.stock.map(function (c) { return c.id; }), t: P.t.map(function (a) { return a.map(function (c) { return c.id; }); }), done: P.done.slice(), up: cards.map(function (c) { return c.up; }), moves: moves }; }
  function restore(x) {
    var m = function (id) { return cards[id]; };
    P = { stock: x.stock.map(m), t: x.t.map(function (a) { return a.map(m); }), done: x.done.slice() };
    cards.forEach(function (c, i) { F.setUp(c, x.up[i]); c.el.style.display = ''; }); P.done.forEach(function (id) { }); moves = x.moves;
  }

  /* ---------- reglas ---------- */
  function validRun(col, i) {                              // desde la posición i hasta el final: mismo palo y bajando de uno en uno
    for (var k = i; k < col.length; k++) { var c = col[k]; if (!c.up) return false; if (k > i && (c.s !== col[k - 1].s || c.r !== col[k - 1].r - 1)) return false; }
    return true;
  }
  function canDrop(run, col) { var top = col[col.length - 1]; return !top || top.r === run[0].r + 1; }
  function checkSeries(k) {
    var col = P.t[k], n = col.length; if (n < 13) return false;
    var tail = col.slice(n - 13); for (var i = 0; i < 13; i++) { var c = tail[i]; if (!c.up || c.r !== 13 - i || c.s !== tail[0].s) return false; }
    col.splice(n - 13); P.done.push(tail[0].id);
    tail.forEach(function (c, i2) { c.el.style.display = i2 === 0 ? '' : 'none'; c.done = true; });
    tail[0].doneIdx = P.done.length - 1; tail[0].kingOf = tail; 
    if (col.length && !col[col.length - 1].up) F.setUp(col[col.length - 1], true);
    return true;
  }
  function exec(fromK, run, toK) {
    hist.push(snap()); if (hist.length > 400) hist.shift();
    var src = P.t[fromK]; src.splice(src.indexOf(run[0])); P.t[toK].push.apply(P.t[toK], run);
    if (src.length && !src[src.length - 1].up) F.setUp(src[src.length - 1], true);
    checkSeries(toK); moves++; sel = null; layout(); checkWin();
  }
  function colOf(card) { for (var k = 0; k < NC; k++) if (P.t[k].indexOf(card) >= 0) return k; return -1; }
  function dealRow() {
    if (!P.stock.length) { msg('spi.sinMazo'); return; }
    if (P.t.some(function (c) { return !c.length; })) { msg('spi.columnaVacia'); return; }
    hist.push(snap());
    for (var k = 0; k < NC; k++) { var c = P.stock.pop(); F.setUp(c, true); P.t[k].push(c); }
    for (var k2 = 0; k2 < NC; k2++) checkSeries(k2);
    moves++; sel = null; layout(); checkWin();
  }

  /* ---------- toques ---------- */
  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function targets() {
    if (!sel) return; var run = P.t[sel.k].slice(P.t[sel.k].indexOf(sel.card));
    P.t.forEach(function (col, k) { if (k !== sel.k && canDrop(run, col)) (col.length ? col[col.length - 1].el : slots['t' + k]).classList.add('tgt'); });
  }
  function onTap(k, card) {
    if (over) return; clearHint(); msg('');
    if (sel) {
      if (card === sel.card) { sel = null; return render(); }
      var run = P.t[sel.k].slice(P.t[sel.k].indexOf(sel.card));
      if (k !== sel.k && canDrop(run, P.t[k])) return exec(sel.k, run, k);
    }
    if (card) {
      var col = P.t[k], i = col.indexOf(card);
      if (card.up && validRun(col, i)) { sel = { k: k, card: card }; render(); targets(); return; }
      if (card.up) msg('spi.mismoPalo');
    }
    sel = null; render();
  }
  board.addEventListener('click', function (e) {
    var el = e.target.closest('.fc,.fslot'); if (!el) { sel = null; render(); return; }
    if (el.classList.contains('fslot')) { var p = el.dataset.pile; if (p === 'stock') return dealRow(); if (p[0] === 't') return onTap(+p.slice(1), null); return; }
    var c = cards[+el.dataset.id]; if (c.done) return;
    if (P.stock.indexOf(c) >= 0) return dealRow();
    var k = colOf(c); if (k >= 0) onTap(k, c);
  });
  $('t-deal').addEventListener('click', function () { if (!over) { clearHint(); dealRow(); } });

  /* ---------- diseño ---------- */
  function metrics() {
    var W = area.clientWidth, H = area.clientHeight, gapR = .1, cw = Math.min(W / (NC + (NC + 1) * gapR), 100);
    for (var q = 0; q < 40; q++, cw *= .96) {
      var ch = cw * 1.42, gap = cw * gapR, x0 = (W - (NC * cw + (NC - 1) * gap)) / 2, y0 = ch + gap * 1.3, avail = H - y0 - ch, ok = true, gaps = [];
      for (var i = 0; i < NC; i++) {
        var col = P.t[i], nd = 0, nu = 0; for (var j = 0; j < col.length - 1; j++) if (col[j].up) nu++; else nd++;
        var dG = ch * .1, uG = ch * .3, need = nd * dG + nu * uG;
        if (need > avail) { var f = avail / need; dG *= f; uG *= f; if (dG < ch * .05 || uG < ch * .16) { ok = false; break; } }
        gaps.push([dG, uG]);
      }
      if (ok) return { cw: cw, ch: ch, gap: gap, x0: x0, y0: y0, gaps: gaps };
    }
    return { cw: cw, ch: cw * 1.42, gap: cw * gapR, x0: 0, y0: cw * 1.7, gaps: P.t.map(function () { return [cw * .08, cw * .22]; }) };
  }
  function put(el, x, y, z) { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.zIndex = z; }
  function layout() {
    if (!P) return; M = metrics(); board.style.setProperty('--cw', M.cw + 'px');
    var X = function (c) { return M.x0 + c * (M.cw + M.gap); };
    for (var i = 0; i < NC; i++) put(slots['t' + i], X(i), M.y0, 0);
    for (var k = 0; k < 8; k++) { put(slots['d' + k], X(k), 0, 0); slots['d' + k].style.transform = 'scale(.6)'; slots['d' + k].style.transformOrigin = 'top left'; }
    put(slots.stock, X(NC - 1), 0, 0);
    P.done.forEach(function (id, n) { var c = cards[id]; put(c.el, X(n), 0, 2); c.el.style.transform = 'scale(.6)'; c.el.style.transformOrigin = 'top left'; });
    var sx = X(NC - 1); P.stock.forEach(function (c, i) { put(c.el, sx, 0, 1 + i); });
    P.t.forEach(function (col, k) { var y = M.y0; col.forEach(function (c, i) { put(c.el, X(k), y, 1 + i); y += c.up ? M.gaps[k][1] : M.gaps[k][0]; }); });
    cnt.style.left = (sx + M.cw * .1) + 'px'; cnt.style.top = (M.ch * .3) + 'px'; cnt.style.zIndex = 500; cnt.textContent = Math.ceil(P.stock.length / NC) || '';
    render();
  }
  function render() {
    cards.forEach(function (c) { c.el.classList.remove('sel', 'tgt'); }); Object.keys(slots).forEach(function (k) { slots[k].classList.remove('tgt'); });
    if (sel) P.t[sel.k].slice(P.t[sel.k].indexOf(sel.card)).forEach(function (c) { c.el.classList.add('sel'); });
    $('mv').textContent = moves; $('fd').textContent = P.done.length + '/8'; $('t-undo').disabled = !hist.length || over; $('t-deal').disabled = over || !P.stock.length;
  }
  function checkWin() {
    if (P.done.length === 8) { over = true; render(); setTimeout(function () { $('ov-title').textContent = '🎉 ' + I18N.t('spi.gana'); $('ov-text').textContent = I18N.t('spi.gana_txt', { n: moves }); $('btn-close').hidden = true; ov.hidden = false; }, 900); }
  }

  /* ---------- ayudas ---------- */
  function clearHint() { cards.forEach(function (c) { c.el.classList.remove('hint'); }); clearTimeout(hintTimer); }
  function findHint() {
    var best = null, bs = -1;
    P.t.forEach(function (col, k) {
      col.forEach(function (c, i) {
        if (!c.up || !validRun(col, i)) return; var run = col.slice(i);
        P.t.forEach(function (dst, d) {
          if (d === k || !canDrop(run, dst)) return;
          var top = dst[dst.length - 1], sc = 10;
          if (top && top.s === c.s) sc += 40;                                  // junta cartas del mismo palo
          if (i > 0 && !col[i - 1].up) sc += 30;                               // descubre una carta
          if (i > 0 && col[i - 1].up && col[i - 1].s === c.s && col[i - 1].r === c.r + 1) sc -= 60;   // no deshace una serie buena
          if (!top) { sc -= 5; if (i === 0) sc = -1; }
          if (run.length > 1) sc += run.length;
          if (sc > bs) { bs = sc; best = { k: k, card: c, d: d }; }
        });
      });
    });
    return bs > 0 ? best : null;
  }
  $('t-hint').addEventListener('click', function () {
    if (over) return; clearHint(); sel = null; render(); var h = findHint();
    if (h) { h.card.el.classList.add('hint'); msg('spi.hintMove', { c: F.name(h.card) }); var dst = P.t[h.d]; (dst.length ? dst[dst.length - 1].el : slots['t' + h.d]).classList.add('tgt'); hintTimer = setTimeout(function () { clearHint(); render(); }, 3500); }
    else if (P.stock.length) msg('spi.hintRepartir'); else msg('klon.hintNada');
  });
  $('t-undo').addEventListener('click', function () { if (over || !hist.length) return; clearHint(); restore(hist.pop()); sel = null; msg(''); layout(); });
  [].forEach.call(document.querySelectorAll('[data-suits]'), function (b) { b.addEventListener('click', function () { suits = +b.dataset.suits; deal(); }); });
  $('btn-menu').addEventListener('click', function () { $('ov-title').textContent = '🕷️ Spider'; $('ov-text').textContent = I18N.t('spi.ayuda'); $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(area); window.addEventListener('resize', layout);
  P = { stock: [], t: [], done: [] }; for (var z = 0; z < NC; z++) P.t.push([]); layout();
})();
