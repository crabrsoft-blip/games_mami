/* Mastermind. Código propio; la idea parte del «Mastermind» de Talha Bin Yousaf (MIT). */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var COL = ['#ef4444', '#3b82f6', '#22c55e', '#facc15', '#a855f7', '#fb923c'], SYM = ['●', '▲', '■', '◆', '★', '♥'];
  var LV = [{ pos: 4, col: 5, rep: false, tries: 10 }, { pos: 4, col: 6, rep: true, tries: 10 }, { pos: 5, col: 6, rep: true, tries: 12 }];
  var lv = +(localStorage.getItem('mm.lv') || 1), cfg, code, guesses, cur, over = true, started = false, rows = $('rows'), ov = $('ov');

  function msg(k, p) { $('msg').textContent = k ? I18N.t(k, p) : ''; }
  function peg(c) { return c < 0 ? '' : '<span>' + SYM[c] + '</span>'; }
  function score(g) {
    var k = 0, w = 0, cs = {}, gs = {};
    for (var i = 0; i < code.length; i++) { if (g[i] === code[i]) k++; else { cs[code[i]] = (cs[code[i]] || 0) + 1; gs[g[i]] = (gs[g[i]] || 0) + 1; } }
    Object.keys(gs).forEach(function (c) { w += Math.min(gs[c], cs[c] || 0); });
    return [k, w];
  }
  function render(showCode) {
    rows.innerHTML = '';
    var total = cfg.tries;
    for (var r = 0; r < total; r++) {
      var row = document.createElement('div'); row.className = 'rw' + (r === guesses.length && !over ? ' cur' : '');
      var g = r < guesses.length ? guesses[r].g : (r === guesses.length && !over ? cur : null);
      for (var i = 0; i < cfg.pos; i++) {
        var p = document.createElement('button'); p.className = 'pg'; p.dataset.i = i; var v = g ? g[i] : -1;
        if (v >= 0) { p.classList.add('c'); p.style.background = COL[v]; p.innerHTML = peg(v); } row.appendChild(p);
      }
      var fb = document.createElement('div'); fb.className = 'fb'; fb.style.setProperty('--fc', cfg.pos <= 4 ? 2 : 3);
      if (r < guesses.length) { var sc = guesses[r].s; for (var k = 0; k < cfg.pos; k++) { var d = document.createElement('i'); d.className = k < sc[0] ? 'k' : k < sc[0] + sc[1] ? 'w' : ''; fb.appendChild(d); } }
      else for (var q = 0; q < cfg.pos; q++) fb.appendChild(document.createElement('i'));
      row.appendChild(fb); rows.appendChild(row);
    }
    if (showCode) { var cr = document.createElement('div'); cr.className = 'rw'; code.forEach(function (c) { var p = document.createElement('div'); p.className = 'pg c'; p.style.background = COL[c]; p.innerHTML = peg(c); cr.appendChild(p); }); rows.insertBefore(cr, rows.firstChild); }
    $('try').textContent = Math.min(guesses.length + 1, cfg.tries) + '/' + cfg.tries;
    $('btn-ok').disabled = !over && cur.indexOf(-1) >= 0; $('btn-ok').textContent = over && started ? I18N.t('compartido.jugarOtra') : I18N.t('mm.comprobar'); $('btn-del').disabled = over || !cur.some(function (c) { return c >= 0; });
  }
  function palette() {
    var pal = $('pal'); pal.innerHTML = '';
    for (var c = 0; c < cfg.col; c++) { var b = document.createElement('button'); b.style.background = COL[c]; b.textContent = SYM[c]; b.dataset.c = c; b.setAttribute('aria-label', 'color ' + (c + 1)); pal.appendChild(b); }
  }
  function newGame(l) {
    lv = l; localStorage.setItem('mm.lv', l); cfg = LV[lv]; code = [];
    var pool = []; for (var c = 0; c < cfg.col; c++) pool.push(c);
    for (var i = 0; i < cfg.pos; i++) { var idx = (Math.random() * pool.length) | 0; code.push(pool[idx]); if (!cfg.rep) pool.splice(idx, 1); }
    guesses = []; cur = new Array(cfg.pos).fill(-1); over = false; started = true; ov.hidden = true; palette(); msg('mm.consejo'); render();
  }
  $('pal').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || over) return; var c = +b.dataset.c, i = cur.indexOf(-1);
    if (!cfg.rep && cur.indexOf(c) >= 0) { msg('mm.sinRepetir'); return; } msg('');
    if (i >= 0) { cur[i] = c; render(); }
  });
  rows.addEventListener('click', function (e) { var p = e.target.closest('.pg'); if (!p || over || !p.parentNode.classList.contains('cur')) return; cur[+p.dataset.i] = -1; msg(''); render(); });
  $('btn-del').addEventListener('click', function () { for (var i = cur.length - 1; i >= 0; i--) if (cur[i] >= 0) { cur[i] = -1; break; } msg(''); render(); });
  $('btn-ok').addEventListener('click', function () {
    if (over && started) return newGame(lv); if (over || cur.indexOf(-1) >= 0) return; var s = score(cur); guesses.push({ g: cur.slice(), s: s }); cur = new Array(cfg.pos).fill(-1);
    if (s[0] === cfg.pos) { over = true; msg('mm.gana', { n: guesses.length }); render(); }
    else if (guesses.length >= cfg.tries) { over = true; msg('mm.pierde'); render(true); }
    else { msg('mm.pista', { k: s[0], w: s[1] }); render(); }
  });
  function info() { var c = LV[lv]; $('lv-info').textContent = I18N.t(['mm.info0', 'mm.info1', 'mm.info2'][lv]); }
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (b) { b.addEventListener('click', function () { newGame(+b.dataset.lv); }); });
  $('btn-menu').addEventListener('click', function () { $('btn-close').hidden = !started || over; info(); ov.hidden = false; });
  $('btn-close').addEventListener('click', function () { ov.hidden = true; });
  cfg = LV[lv]; guesses = []; cur = new Array(cfg.pos).fill(-1); code = []; info(); palette(); render();
})();
