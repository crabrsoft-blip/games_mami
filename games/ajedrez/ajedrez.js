/* Ajedrez completo (enroque, al paso, coronación, tablas) con búsqueda alfa-beta. Código propio; la idea parte del «Chess» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var bd = $('board'), ov = $('ov'), btnUndo = $('btn-undo'), btnHint = $('btn-hint');
  var P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, VAL = [0, 100, 320, 330, 500, 900, 20000];
  var GL = { 1: '♟\uFE0E', 2: '♞', 3: '♝', 4: '♜', 5: '♛', 6: '♚' };
  var PST = [null,
    [0,0,0,0,0,0,0,0,50,50,50,50,50,50,50,50,10,10,20,30,30,20,10,10,5,5,10,25,25,10,5,5,0,0,0,20,20,0,0,0,5,-5,-10,0,0,-10,-5,5,5,10,10,-20,-20,10,10,5,0,0,0,0,0,0,0,0],
    [-50,-40,-30,-30,-30,-30,-40,-50,-40,-20,0,0,0,0,-20,-40,-30,0,10,15,15,10,0,-30,-30,5,15,20,20,15,5,-30,-30,0,15,20,20,15,0,-30,-30,5,10,15,15,10,5,-30,-40,-20,0,5,5,0,-20,-40,-50,-40,-30,-30,-30,-30,-40,-50],
    [-20,-10,-10,-10,-10,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,10,10,5,0,-10,-10,5,5,10,10,5,5,-10,-10,0,10,10,10,10,0,-10,-10,10,10,10,10,10,10,-10,-10,5,0,0,0,0,5,-10,-20,-10,-10,-10,-10,-10,-10,-20],
    [0,0,0,0,0,0,0,0,5,10,10,10,10,10,10,5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,-5,0,0,0,0,0,0,-5,0,0,0,5,5,0,0,0],
    [-20,-10,-10,-5,-5,-10,-10,-20,-10,0,0,0,0,0,0,-10,-10,0,5,5,5,5,0,-10,-5,0,5,5,5,5,0,-5,0,0,5,5,5,5,0,-5,-10,5,5,5,5,5,0,-10,-10,0,5,0,0,0,0,-10,-20,-10,-10,-5,-5,-10,-10,-20],
    [-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-30,-40,-40,-50,-50,-40,-40,-30,-20,-30,-30,-40,-40,-30,-30,-20,-10,-20,-20,-20,-20,-20,-20,-10,20,20,0,0,0,0,20,20,20,30,10,0,0,10,30,20]];
  var KN = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]], KG = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  var DG = [[-1,-1],[-1,1],[1,-1],[1,1]], OR = [[-1,0],[1,0],[0,-1],[0,1]];
  var lv = +(localStorage.getItem('aje.lv') || 1), S, hist, last = [], sel = null, over = true, started = false, busy = false, undoStack = [], hintM = null;

  function init() { var b = new Array(64).fill(0), back = [R, N, B, Q, K, B, N, R]; for (var c = 0; c < 8; c++) { b[c] = -back[c]; b[8 + c] = -P; b[48 + c] = P; b[56 + c] = back[c]; } return { b: b, turn: 1, castle: 15, ep: -1, half: 0 }; }
  function attacked(b, sq, by) {
    var r = sq >> 3, c = sq & 7, i, rr, cc, v;
    var pr = r + (by > 0 ? 1 : -1);
    if (pr >= 0 && pr < 8) { if (c > 0 && b[pr * 8 + c - 1] === by * P) return true; if (c < 7 && b[pr * 8 + c + 1] === by * P) return true; }
    for (i = 0; i < 8; i++) { rr = r + KN[i][0]; cc = c + KN[i][1]; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === by * N) return true; }
    for (i = 0; i < 8; i++) { rr = r + KG[i][0]; cc = c + KG[i][1]; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === by * K) return true; }
    for (i = 0; i < 4; i++) { rr = r + DG[i][0]; cc = c + DG[i][1]; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { v = b[rr * 8 + cc]; if (v) { if (v === by * B || v === by * Q) return true; break; } rr += DG[i][0]; cc += DG[i][1]; } }
    for (i = 0; i < 4; i++) { rr = r + OR[i][0]; cc = c + OR[i][1]; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { v = b[rr * 8 + cc]; if (v) { if (v === by * R || v === by * Q) return true; break; } rr += OR[i][0]; cc += OR[i][1]; } }
    return false;
  }
  function kingSq(b, sd) { for (var i = 0; i < 64; i++) if (b[i] === sd * K) return i; return -1; }
  function inCheck(b, sd) { return attacked(b, kingSq(b, sd), -sd); }
  function gen(s, capsOnly) {
    var b = s.b, sd = s.turn, out = [];
    function add(f, t, x) { var m = { f: f, t: t, cap: Math.abs(b[t]) }; if (x) for (var k in x) m[k] = x[k]; out.push(m); }
    for (var f = 0; f < 64; f++) {
      var v = b[f]; if (!v || Math.sign(v) !== sd) continue; var a = Math.abs(v), r = f >> 3, c = f & 7, i, rr, cc, t;
      if (a === P) {
        var nr = r - sd, last = (nr === 0 || nr === 7);
        if (nr >= 0 && nr < 8) {
          if (!capsOnly || last) if (!b[nr * 8 + c]) { if (last) add(f, nr * 8 + c, { p: Q }); else { add(f, nr * 8 + c); if ((sd > 0 && r === 6) || (sd < 0 && r === 1)) if (!b[(r - 2 * sd) * 8 + c]) add(f, (r - 2 * sd) * 8 + c, { dbl: 1 }); } }
          for (var dc = -1; dc <= 1; dc += 2) { cc = c + dc; if (cc < 0 || cc > 7) continue; t = nr * 8 + cc;
            if (b[t] && Math.sign(b[t]) === -sd) add(f, t, last ? { p: Q } : null); else if (t === s.ep) add(f, t, { ep: 1, cap: P }); }
        }
      } else if (a === N || a === K) {
        var off = a === N ? KN : KG;
        for (i = 0; i < 8; i++) { rr = r + off[i][0]; cc = c + off[i][1]; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; t = rr * 8 + cc; if (Math.sign(b[t]) === sd) continue; if (capsOnly && !b[t]) continue; add(f, t); }
        if (a === K && !capsOnly) {
          if (sd > 0 && f === 60) {
            if ((s.castle & 1) && !b[61] && !b[62] && b[63] === R && !attacked(b, 60, -1) && !attacked(b, 61, -1)) add(60, 62, { cs: 1 });
            if ((s.castle & 2) && !b[59] && !b[58] && !b[57] && b[56] === R && !attacked(b, 60, -1) && !attacked(b, 59, -1)) add(60, 58, { cs: 2 });
          } else if (sd < 0 && f === 4) {
            if ((s.castle & 4) && !b[5] && !b[6] && b[7] === -R && !attacked(b, 4, 1) && !attacked(b, 5, 1)) add(4, 6, { cs: 1 });
            if ((s.castle & 8) && !b[3] && !b[2] && !b[1] && b[0] === -R && !attacked(b, 4, 1) && !attacked(b, 3, 1)) add(4, 2, { cs: 2 });
          }
        }
      } else {
        var dirs = a === B ? DG : a === R ? OR : DG.concat(OR);
        for (i = 0; i < dirs.length; i++) { rr = r + dirs[i][0]; cc = c + dirs[i][1];
          while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { t = rr * 8 + cc; if (b[t]) { if (Math.sign(b[t]) === -sd) add(f, t); break; } if (!capsOnly) add(f, t); rr += dirs[i][0]; cc += dirs[i][1]; } }
      }
    }
    return out;
  }
  function make(s, m) {
    var b = s.b.slice(), v = b[m.f], sd = s.turn, castle = s.castle;
    b[m.f] = 0; b[m.t] = m.p ? sd * m.p : v;
    if (m.ep) b[(m.f >> 3) * 8 + (m.t & 7)] = 0;
    if (m.cs) { if (m.t === 62) { b[63] = 0; b[61] = sd * R; } else if (m.t === 58) { b[56] = 0; b[59] = sd * R; } else if (m.t === 6) { b[7] = 0; b[5] = sd * R; } else { b[0] = 0; b[3] = sd * R; } }
    if (Math.abs(v) === K) castle &= sd > 0 ? ~3 : ~12;
    [[63, 1], [56, 2], [7, 4], [0, 8]].forEach(function (x) { if (m.f === x[0] || m.t === x[0]) castle &= ~x[1]; });
    return { b: b, turn: -sd, castle: castle, ep: m.dbl ? (m.f + m.t) >> 1 : -1, half: (Math.abs(v) === P || m.cap) ? 0 : s.half + 1 };
  }
  function legal(s) { return gen(s).filter(function (m) { var n = make(s, m); return !inCheck(n.b, s.turn); }); }
  function evalS(s) {
    var sc = 0, b = s.b; for (var i = 0; i < 64; i++) { var v = b[i]; if (!v) continue; var a = Math.abs(v); sc += v > 0 ? VAL[a] + PST[a][i] : -(VAL[a] + PST[a][((7 - (i >> 3)) << 3) + (i & 7)]); }
    return sc * s.turn;
  }
  function order(ms) { ms.forEach(function (m) { m.o = (m.cap ? 10 * VAL[m.cap] / 100 + 5 : 0) + (m.p ? 8 : 0); }); ms.sort(function (a, c) { return c.o - a.o; }); return ms; }
  function quiesce(s, alpha, beta, qd) {
    var st = evalS(s); if (qd <= 0) return st; if (st >= beta) return st; if (st > alpha) alpha = st;
    var ms = order(gen(s, true));
    for (var i = 0; i < ms.length; i++) { var n = make(s, ms[i]); if (inCheck(n.b, s.turn)) continue; var sc = -quiesce(n, -beta, -alpha, qd - 1); if (sc >= beta) return sc; if (sc > alpha) alpha = sc; }
    return alpha;
  }
  function search(s, depth, alpha, beta, ply) {
    if (s.half >= 100) return 0;
    if (depth <= 0) return quiesce(s, alpha, beta, 3);
    var ms = order(gen(s)), any = false, best = -1e9;
    for (var i = 0; i < ms.length; i++) {
      var n = make(s, ms[i]); if (inCheck(n.b, s.turn)) continue; any = true;
      var sc = -search(n, depth - 1, -beta, -alpha, ply + 1); if (sc > best) best = sc; if (best > alpha) alpha = best; if (alpha >= beta) break;
    }
    if (!any) return inCheck(s.b, s.turn) ? -100000 + ply : 0;
    return best;
  }
  function pick(s, level) {
    var ms = order(legal(s)); if (!ms.length) return null; var depth = [2, 3, 4][level], best = null, bs = -1e9, list = [];
    ms.forEach(function (m) { var sc = -search(make(s, m), depth - 1, -1e9, 1e9, 1) + (level === 0 ? Math.random() * 120 : Math.random() * 3); list.push({ m: m, s: sc }); if (sc > bs) { bs = sc; best = m; } });
    if (level === 0 && Math.random() < .15) return ms[(Math.random() * ms.length) | 0];
    return best;
  }

  /* ---------- tablero ---------- */
  var sqs = [];
  for (var i = 0; i < 64; i++) { var e = document.createElement('button'); e.className = 'sq ' + ((((i >> 3) + (i & 7)) % 2) ? 'd' : 'l'); e.dataset.i = i; bd.appendChild(e); sqs.push(e); }
  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  var legalNow = [];
  function paint() {
    var targets = {}, ck = (!over || true) ? kingSq(S.b, S.turn) : -1, chk = inCheck(S.b, S.turn);
    if (sel !== null) legalNow.forEach(function (m) { if (m.f === sel) targets[m.t] = !!m.cap; });
    sqs.forEach(function (e, i) {
      var v = S.b[i]; e.innerHTML = v ? '<span class="pc ' + (v > 0 ? 'w' : 'b') + '">' + GL[Math.abs(v)] + '</span>' : '';
      e.classList.toggle('last', last.indexOf(i) >= 0); e.classList.toggle('sel', sel === i);
      e.classList.toggle('mv', i in targets); e.classList.toggle('cap', targets[i] === true);
      e.classList.toggle('chk', chk && i === ck); e.classList.toggle('hintsq', !!hintM && (hintM.f === i || hintM.t === i));
    });
    btnUndo.disabled = !undoStack.length || busy;
  }
  function key(s) { return s.b.join(',') + s.turn + s.castle + s.ep; }
  function endGame(k, res) {
    over = true; msg(k); sel = null; legalNow = [];
    btnUndo.textContent = I18N.t('compartido.jugarOtra'); btnUndo.classList.add('primary', 'big'); btnUndo.disabled = false; btnUndo.dataset.again = '1'; btnHint.disabled = true; paint();
  }
  function insufficient(b) { var minors = 0; for (var i = 0; i < 64; i++) { var a = Math.abs(b[i]); if (a === P || a === R || a === Q) return false; if (a === N || a === B) minors++; } return minors <= 1; }
  function afterMove() {
    legalNow = legal(S); var chk = inCheck(S.b, S.turn);
    var cnt = 0; hist.forEach(function (k) { if (k === key(S)) cnt++; });
    if (!legalNow.length) return endGame(chk ? (S.turn === 1 ? 'aje.pierde' : 'aje.gana') : 'aje.ahogado');
    if (S.half >= 100 || insufficient(S.b) || cnt >= 3) return endGame('aje.tablas');
    if (S.turn === 1) { msg(chk ? 'aje.jaque' : 'aje.tuTurno'); busy = false; paint(); }
    else { busy = true; msg(chk ? 'aje.jaqueMaq' : 'dam.pensando'); paint(); setTimeout(machine, 350); }
  }
  function doMove(m) { S = make(S, m); hist.push(key(S)); last = [m.f, m.t]; sel = null; hintM = null; afterMove(); }
  function machine() { var m = pick(S, lv); if (m) doMove(m); }
  bd.addEventListener('click', function (e) {
    var q = e.target.closest('.sq'); if (!q || over || busy || S.turn !== 1) return; var i = +q.dataset.i; hintM = null;
    if (sel !== null) { var m = legalNow.filter(function (x) { return x.f === sel && x.t === i; })[0]; if (m) { undoStack.push({ S: S, hist: hist.slice(), last: last }); busy = true; return doMove(m); } }
    if (S.b[i] > 0 && legalNow.some(function (x) { return x.f === i; })) sel = (sel === i ? null : i); else sel = null;
    paint();
  });
  function newGame() {
    S = init(); hist = [key(S)]; last = []; sel = null; over = false; started = true; busy = false; undoStack = []; hintM = null;
    btnUndo.textContent = I18N.t('c4.deshacer'); btnUndo.classList.remove('primary', 'big'); delete btnUndo.dataset.again; btnHint.disabled = false; ov.hidden = true; afterMove();
  }
  btnUndo.addEventListener('click', function () {
    if (btnUndo.dataset.again) return newGame(); if (busy || over || !undoStack.length) return;
    var u = undoStack.pop(); S = u.S; hist = u.hist; last = u.last; sel = null; hintM = null; afterMove();
  });
  btnHint.addEventListener('click', function () { if (over || busy || S.turn !== 1) return; sel = null; busy = true; msg('aje.piensoPista'); paint(); setTimeout(function () { hintM = pick(S, 2); busy = false; msg('aje.pista'); paint(); }, 50); });
  function paintLv() { $('lvl').textContent = I18N.t(['sweepit.facil', 'sweepit.normal', 'sweepit.dificil'][lv]); [].forEach.call(document.querySelectorAll('[data-lv]'), function (x) { x.classList.toggle('sel', +x.dataset.lv === lv); }); }
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (x) { x.addEventListener('click', function () { lv = +x.dataset.lv; localStorage.setItem('aje.lv', lv); paintLv(); }); });
  $('btn-play').addEventListener('click', newGame);
  $('btn-menu').addEventListener('click', function () { $('btn-close').hidden = !started || over; ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
 
  paintLv(); S = init(); hist = []; legalNow = []; paint();
})();
