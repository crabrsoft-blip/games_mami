/* Solitario Klondike. Código propio; las reglas y la idea siguen el «Klondike» de Akuli (MIT), https://github.com/Akuli/html-games */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var area = $('area'), board = $('board'), ov = $('ov'), F = window.FrCards;
  var cards = [], P, hist = [], sel = null, drawN = 3, moves = 0, hints = 0, over = true, started = false, hintTimer = 0, finishing = false;
  var slots = {}, M = null;

  /* ---------- cartas y casillas ---------- */
  for (var s = 0; s < 4; s++) for (var r = 1; r <= 13; r++) { var c = { id: s * 13 + r - 1, r: r, s: s }; board.appendChild(F.make(c)); c.el.dataset.id = c.id; cards.push(c); }
  function slot(id, label) { var d = document.createElement('div'); d.className = 'fslot'; d.dataset.pile = id; d.textContent = label || ''; board.appendChild(d); slots[id] = d; }
  slot('stock', '↻'); for (var i = 0; i < 4; i++) slot('f' + i, '♠♥♦♣'[i] === undefined ? '' : ''); for (var j = 0; j < 7; j++) slot('t' + j, '');
  ['f0', 'f1', 'f2', 'f3'].forEach(function (id, k) { slots[id].textContent = 'A'; });

  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function deal() {
    P = { stock: [], waste: [], f: [[], [], [], []], t: [[], [], [], [], [], [], []] };
    var d = shuffle(cards.slice()); cards.forEach(function (c) { F.setUp(c, false); });
    for (var col = 0; col < 7; col++) for (var k = 0; k <= col; k++) { var c = d.pop(); P.t[col].push(c); }
    P.t.forEach(function (col) { F.setUp(col[col.length - 1], true); });
    P.stock = d; hist = []; sel = null; moves = 0; hints = 0; over = false; started = true; finishing = false; ov.hidden = true; msg('');
    layout();
  }
  function pileArr(id) { return id === 'stock' ? P.stock : id === 'waste' ? P.waste : id[0] === 'f' ? P.f[+id[1]] : P.t[+id[1]]; }

  /* ---------- historial ---------- */
  function snap() { return { stock: P.stock.map(id_), waste: P.waste.map(id_), f: P.f.map(function (a) { return a.map(id_); }), t: P.t.map(function (a) { return a.map(id_); }), up: cards.map(function (c) { return c.up; }), moves: moves }; }
  function id_(c) { return c.id; }
  function restore(x) {
    var m = function (id) { return cards[id]; };
    P = { stock: x.stock.map(m), waste: x.waste.map(m), f: x.f.map(function (a) { return a.map(m); }), t: x.t.map(function (a) { return a.map(m); }) };
    cards.forEach(function (c, i) { F.setUp(c, x.up[i]); }); moves = x.moves;
  }

  /* ---------- reglas ---------- */
  var colorOf = function (c) { return F.RED[c.s]; };
  function canTab(run, col) {
    var top = col[col.length - 1];
    if (!top) return run[0].r === 13;
    return top.up && colorOf(top) !== colorOf(run[0]) && top.r === run[0].r + 1;
  }
  function foundIdx(run) {                               // montón de la base donde cabe la carta (o -1)
    if (run.length !== 1) return -1; var c = run[0];
    for (var i = 0; i < 4; i++) { var f = P.f[i]; if (f.length && f[f.length - 1].s === c.s && f[f.length - 1].r === c.r - 1) return i; }
    if (c.r === 1) for (var k = 0; k < 4; k++) if (!P.f[k].length) return k;
    return -1;
  }
  function runFrom(pile, card) { var a = pileArr(pile), i = a.indexOf(card); return i < 0 ? [] : a.slice(i); }
  function selectable(pile, card) {
    var a = pileArr(pile); if (pile === 'stock') return false;
    if (pile === 'waste' || pile[0] === 'f') return a[a.length - 1] === card;
    return card.up;
  }
  function exec(fromPile, run, toPile) {
    hist.push(snap()); if (hist.length > 400) hist.shift();
    var src = pileArr(fromPile), at = src.indexOf(run[0]); src.splice(at);
    pileArr(toPile).push.apply(pileArr(toPile), run);
    if (fromPile[0] === 't' && src.length && !src[src.length - 1].up) F.setUp(src[src.length - 1], true);
    moves++; sel = null; layout(); checkWin();
  }
  function tryMove(from, toPile) {
    var run = runFrom(from.pile, from.card); if (!run.length) return false;
    if (toPile[0] === 't') { if (toPile === from.pile || !canTab(run, P.t[+toPile[1]])) return false; exec(from.pile, run, toPile); return true; }
    if (toPile[0] === 'f') { var k = foundIdx(run); if (k < 0 || ('f' + k) === from.pile) return false; exec(from.pile, run, 'f' + k); return true; }
    return false;
  }
  function doStock() {
    hist.push(snap());
    if (P.stock.length) { for (var i = 0; i < drawN && P.stock.length; i++) { var c = P.stock.pop(); F.setUp(c, true); P.waste.push(c); } }
    else if (P.waste.length) { while (P.waste.length) { var w = P.waste.pop(); F.setUp(w, false); P.stock.push(w); } }
    else { hist.pop(); return; }
    moves++; sel = null; layout(); checkAuto();
  }

  /* ---------- toques ---------- */
  function pileOf(card) {
    var ids = ['stock', 'waste', 'f0', 'f1', 'f2', 'f3', 't0', 't1', 't2', 't3', 't4', 't5', 't6'];
    for (var i = 0; i < ids.length; i++) if (pileArr(ids[i]).indexOf(card) >= 0) return ids[i];
    return null;
  }
  function select(pile, card) { sel = { pile: pile, card: card }; render(); showTargets(); }
  function deselect() { sel = null; render(); }
  function onTap(pile, card) {
    if (over || finishing) return; clearHint(); msg('');
    if (pile === 'stock') { doStock(); return; }
    if (sel) {
      if (card && card === sel.card) { if (!tryMove(sel, 'f0')) deselect(); return; }      // tocar otra vez la carta elegida: a la base si cabe
      if (tryMove(sel, pile)) return;
    }
    if (card && selectable(pile, card)) select(pile, card); else if (sel) { deselect(); }
  }
  board.addEventListener('click', function (e) {
    var el = e.target.closest('.fc,.fslot'); if (!el) { if (sel) deselect(); return; }
    if (el.classList.contains('fslot')) return onTap(el.dataset.pile, null);
    var c = cards[+el.dataset.id], p = pileOf(c); if (p) onTap(p, c);
  });

  /* ---------- diseño ---------- */
  function metrics() {
    var W = area.clientWidth, H = area.clientHeight, gapR = .14, cw = Math.min(W / (7 + 8 * gapR), 120);
    for (var k = 0; k < 40; k++, cw *= .96) {
      var ch = cw * 1.42, gap = cw * gapR, x0 = (W - (7 * cw + 6 * gap)) / 2, y0 = ch + gap * 1.2, avail = H - y0 - ch, ok = true, gaps = [];
      for (var i = 0; i < 7; i++) {
        var col = P.t[i], nd = 0, nu = 0; for (var q = 0; q < col.length - 1; q++) if (col[q].up) nu++; else nd++;
        var dG = ch * .12, uG = ch * .32, need = nd * dG + nu * uG;
        if (need > avail) { var f = avail / need; dG *= f; uG *= f; if (dG < ch * .07 || uG < ch * .2) { ok = false; break; } }
        gaps.push([dG, uG]);
      }
      if (ok) return { cw: cw, ch: ch, gap: gap, x0: x0, y0: y0, gaps: gaps };
    }
    return { cw: cw, ch: cw * 1.42, gap: cw * gapR, x0: 0, y0: cw * 1.7, gaps: P.t.map(function () { return [cw * .1, cw * .28]; }) };
  }
  function put(el, x, y, z) { el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.zIndex = z; }
  function layout() {
    if (!P) return; M = metrics(); board.style.setProperty('--cw', M.cw + 'px');
    var X = function (col) { return M.x0 + col * (M.cw + M.gap); };
    put(slots.stock, X(0), 0, 0); for (var i = 0; i < 4; i++) put(slots['f' + i], X(3 + i), 0, 0);
    for (var j = 0; j < 7; j++) put(slots['t' + j], X(j), M.y0, 0);
    P.stock.forEach(function (c, i) { put(c.el, X(0), 0, 1 + i); });
    var wl = P.waste.length, vis = drawN === 3 ? Math.min(3, wl) : 1;
    P.waste.forEach(function (c, i) { var back = wl - 1 - i, off = back < vis ? (vis - 1 - back) * M.cw * .3 : 0; put(c.el, X(1) + off, 0, 1 + i); });
    P.f.forEach(function (a, k) { a.forEach(function (c, i) { put(c.el, X(3 + k), 0, 1 + i); }); });
    P.t.forEach(function (col, k) {
      var y = M.y0; col.forEach(function (c, i) { put(c.el, X(k), y, 1 + i); y += c.up ? M.gaps[k][1] : M.gaps[k][0]; });
    });
    render(); checkAuto();
  }
  function render() {
    cards.forEach(function (c) { c.el.classList.remove('sel', 'tgt'); });
    Object.keys(slots).forEach(function (k) { slots[k].classList.remove('tgt'); });
    if (sel) runFrom(sel.pile, sel.card).forEach(function (c) { c.el.classList.add('sel'); });
    var n = 0; P.f.forEach(function (a) { n += a.length; });
    $('mv').textContent = moves; $('fd').textContent = n + '/52'; $('t-undo').disabled = !hist.length || over;
    slots.stock.textContent = P.stock.length ? '' : (P.waste.length ? '↻' : '');
  }
  function showTargets() {
    if (!sel) return; var run = runFrom(sel.pile, sel.card);
    P.t.forEach(function (col, k) { if (('t' + k) !== sel.pile && canTab(run, col)) { (col.length ? col[col.length - 1].el : slots['t' + k]).classList.add('tgt'); } });
    var fi = foundIdx(run); if (fi >= 0 && ('f' + fi) !== sel.pile) { var f = P.f[fi]; (f.length ? f[f.length - 1].el : slots['f' + fi]).classList.add('tgt'); }
  }

  /* ---------- fin de partida, ayudas ---------- */
  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function checkWin() {
    var n = 0; P.f.forEach(function (a) { n += a.length; });
    if (n === 52) {
      over = true; render();
      setTimeout(function () { $('ov-title').textContent = '🎉 ' + I18N.t('klon.gana'); $('ov-text').textContent = I18N.t('klon.gana_txt', { n: moves }); $('btn-close').hidden = true; ov.hidden = false; }, 900);
    }
  }
  function checkAuto() {                                   // todo a la vista y sin mazo: se termina sola
    if (over || finishing || !P.stock.length === false || P.waste.length) return;
    if (P.t.some(function (col) { return col.some(function (c) { return !c.up; }); })) return;
    finishing = true; msg('klon.auto');
    (function stepAuto() {
      var done = false;
      for (var k = 0; k < 7 && !done; k++) { var col = P.t[k], c = col[col.length - 1]; if (c) { var fi = foundIdx([c]); if (fi >= 0) { exec('t' + k, [c], 'f' + fi); done = true; } } }
      finishing = !over && done; if (done && !over) setTimeout(stepAuto, 140);
    })();
  }
  function clearHint() { cards.forEach(function (c) { c.el.classList.remove('hint'); }); clearTimeout(hintTimer); }
  function findHint() {
    var best = null, bestScore = -1;
    function consider(from, card, to, score) { if (score > bestScore) { bestScore = score; best = { from: from, card: card, to: to }; } }
    var srcs = [];
    if (P.waste.length) srcs.push(['waste', P.waste[P.waste.length - 1]]);
    P.t.forEach(function (col, k) { col.forEach(function (c, i) { if (c.up) srcs.push(['t' + k, c]); }); });
    P.f.forEach(function (a, k) { if (a.length) srcs.push(['f' + k, a[a.length - 1]]); });
    srcs.forEach(function (sc) {
      var pile = sc[0], card = sc[1], run = runFrom(pile, card), idx = pileArr(pile).indexOf(card);
      var fi = foundIdx(run); if (fi >= 0 && pile[0] !== 'f') consider(pile, card, 'f' + fi, 90);
      for (var k = 0; k < 7; k++) {
        if (('t' + k) === pile || !canTab(run, P.t[k])) continue;
        if (!P.t[k].length && pile[0] === 't' && idx === 0) continue;               // no tiene sentido mover un Rey de columna a otra vacía
        var sc2 = 50 + (pile[0] === 't' && idx > 0 && !pileArr(pile)[idx - 1].up ? 30 : 0) + (pile === 'waste' ? 10 : 0) + (P.t[k].length ? 5 : 0);
        consider(pile, card, 't' + k, sc2);
      }
    });
    return best;
  }
  $('t-hint').addEventListener('click', function () {
    if (over || finishing) return; clearHint(); sel = null; render(); hints++;
    var h = findHint();
    if (h) {
      h.card.el.classList.add('hint'); msg('klon.hintMove', { c: F.name(h.card) });
      var dest = pileArr(h.to), tgt = dest.length ? dest[dest.length - 1].el : slots[h.to]; tgt.classList.add('tgt');
      hintTimer = setTimeout(function () { clearHint(); render(); }, 3500);
    } else if (P.stock.length || P.waste.length) msg('klon.hintStock'); else msg('klon.hintNada');
  });
  $('t-undo').addEventListener('click', function () { if (over || finishing || !hist.length) return; clearHint(); restore(hist.pop()); sel = null; msg(''); layout(); });

  [].forEach.call(document.querySelectorAll('[data-draw]'), function (b) { b.addEventListener('click', function () { drawN = +b.dataset.draw; deal(); }); });
  $('btn-menu').addEventListener('click', function () {
    $('ov-title').textContent = '🂡 Klondike'; $('ov-text').textContent = I18N.t('klon.ayuda'); $('btn-close').hidden = !started || over; ov.hidden = false;
  });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  if (window.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(area); window.addEventListener('resize', layout);
  P = { stock: [], waste: [], f: [[], [], [], []], t: [[], [], [], [], [], [], []] };
  cards.forEach(function (c) { c.el.style.display = 'none'; });
  var firstDeal = deal; deal = function () { cards.forEach(function (c) { c.el.style.display = ''; }); firstDeal(); };
  layout();
})();
