/* Buscaminas — basado en «SweepIt» de Thijs van As (MIT), reescrito para esta app. */
(async function () {
  await I18N.ready;
  var LEVELS = [{ n: 8, m: 8 }, { n: 10, m: 15 }, { n: 12, m: 26 }];
  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $('board'), ov = $('ov');
  var lv = 0, N, M, mine, num, state, first, over, flags, opened, flagMode = false, t0, timer, cells, pressTimer, longDone;
  // state: 0 cerrada, 1 abierta, 2 bandera

  function bestKey() { return 'sweepit.best.' + lv; }
  function fmt(s) { return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function showBest() { var b = parseInt(localStorage.getItem(bestKey()) || '0', 10); $('best').textContent = b ? fmt(b) : '–'; }
  function stopTimer() { clearInterval(timer); timer = null; }

  function build() {
    boardEl.innerHTML = ''; boardEl.style.setProperty('--n', N);
    boardEl.style.gridTemplateColumns = 'repeat(' + N + ', 1fr)'; boardEl.style.gridTemplateRows = 'repeat(' + N + ', 1fr)';
    cells = [];
    for (var i = 0; i < N * N; i++) {
      var b = document.createElement('button'); b.className = 'm'; b.dataset.i = i; boardEl.appendChild(b); cells.push(b);
    }
  }
  function newGame(level) {
    if (level != null) lv = level;
    N = LEVELS[lv].n; M = LEVELS[lv].m; stopTimer();
    mine = new Uint8Array(N * N); num = new Uint8Array(N * N); state = new Uint8Array(N * N);
    first = true; over = false; flags = 0; opened = 0; $('time').textContent = '0:00';
    build(); showBest(); render();
  }
  function nbrs(p) {
    var x = p % N, y = (p / N) | 0, out = [];
    for (var dy = -1; dy <= 1; dy++) for (var dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; var nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(ny * N + nx);
    }
    return out;
  }
  function place(safe) {
    var ban = {}; ban[safe] = 1; nbrs(safe).forEach(function (q) { ban[q] = 1; });
    var left = M;
    while (left) { var p = (Math.random() * N * N) | 0; if (!mine[p] && !ban[p]) { mine[p] = 1; left--; } }
    for (var i = 0; i < N * N; i++) num[i] = nbrs(i).filter(function (q) { return mine[q]; }).length;
  }
  function render() {
    for (var i = 0; i < N * N; i++) {
      var c = cells[i], s = state[i]; c.className = 'm'; c.textContent = '';
      if (s === 1) { c.classList.add('open'); if (num[i]) { c.textContent = num[i]; c.classList.add('n' + num[i]); } }
      else if (s === 2) c.textContent = '🚩';
    }
    $('mines').textContent = M - flags;
  }
  function reveal(p) {
    var st = [p];
    while (st.length) {
      var q = st.pop(); if (state[q] !== 0) continue;
      state[q] = 1; opened++;
      if (num[q] === 0) nbrs(q).forEach(function (r) { if (state[r] === 0) st.push(r); });
    }
  }
  function lose(p) {
    over = true; stopTimer();
    for (var i = 0; i < N * N; i++) {
      if (mine[i] && state[i] !== 2) { cells[i].textContent = '💣'; cells[i].classList.add(i === p ? 'boom' : 'open'); }
      else if (!mine[i] && state[i] === 2) { cells[i].textContent = '❌'; cells[i].classList.add('bad'); }
    }
    finish('💥 ' + I18N.t('sweepit.pierde'), I18N.t('sweepit.pierde_txt'));
  }
  function win() {
    over = true; stopTimer();
    for (var i = 0; i < N * N; i++) if (mine[i] && state[i] !== 2) { state[i] = 2; }
    flags = M; render();
    var secs = Math.round((Date.now() - t0) / 1000), b = parseInt(localStorage.getItem(bestKey()) || '0', 10), rec = !b || secs < b;
    if (rec) { localStorage.setItem(bestKey(), secs); showBest(); }
    finish('🎉 ' + I18N.t('sweepit.gana'), I18N.t('sweepit.gana_txt', { t: fmt(secs) }) + (rec ? ' ' + I18N.t('sweepit.nuevo') : ''));
  }
  function finish(title, text) {
    $('ov-title').textContent = title; $('ov-text').textContent = text;
    setTimeout(function () { ov.hidden = false; }, 900);
  }
  function dig(p) {
    if (over || state[p] !== 0) return;
    if (first) { place(p); first = false; t0 = Date.now(); timer = setInterval(function () { $('time').textContent = fmt(Math.round((Date.now() - t0) / 1000)); }, 500); }
    if (mine[p]) { state[p] = 1; render(); return lose(p); }
    reveal(p); render();
    if (opened === N * N - M) win();
  }
  function flag(p) {
    if (over || state[p] === 1) return;
    state[p] = state[p] === 2 ? 0 : 2; flags += state[p] === 2 ? 1 : -1; render();
  }
  function tap(p) { if (flagMode) flag(p); else if (state[p] === 2) flag(p); else dig(p); }

  boardEl.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.m'); if (!b) return; longDone = false;
    clearTimeout(pressTimer);
    pressTimer = setTimeout(function () { longDone = true; flag(+b.dataset.i); if (navigator.vibrate) navigator.vibrate(30); }, 450);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { boardEl.addEventListener(ev, function () { clearTimeout(pressTimer); }); });
  boardEl.addEventListener('click', function (e) { var b = e.target.closest('.m'); if (!b || longDone) { longDone = false; return; } tap(+b.dataset.i); });
  boardEl.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  function setMode() { var m = $('mode'); m.classList.toggle('flag', flagMode); m.textContent = I18N.t(flagMode ? 'sweepit.modo_bandera' : 'sweepit.modo_cavar'); }
  $('mode').addEventListener('click', function () { flagMode = !flagMode; setMode(); });
  $('btn-new').addEventListener('click', function () { stopTimer(); $('ov-title').textContent = '💣 ' + I18N.t('game.sweepit.title'); $('ov-text').textContent = I18N.t('sweepit.ayuda'); ov.hidden = false; });
  [].forEach.call(document.querySelectorAll('[data-lv]'), function (b) {
    b.addEventListener('click', function () { ov.hidden = true; newGame(+b.dataset.lv); });
  });
  I18N.onChange(setMode);
  newGame(0); setMode();
})();
