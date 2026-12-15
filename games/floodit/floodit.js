/* Inunda — pinta el tablero de un solo color.
   Basado en el juego «FloodIt» de Thijs van As (MIT), reescrito para esta app. */
(async function () {
  await I18N.ready;
  var N = 12, MAX = 25;
  var COLORS = ['#ef4444', '#22c55e', '#8b5cf6', '#f472b6', '#facc15', '#38bdf8'];
  var SYMS = ['●', '■', '▲', '◆', '★', '♥'];
  var $ = function (id) { return document.getElementById(id); };
  var boardEl = $('board'), pickEl = $('pick'), ov = $('ov');
  var grid, used, over, cells = [], last;

  var best = parseInt(localStorage.getItem('floodit.best') || '0', 10);
  function showBest() { $('best').textContent = best > 0 ? best : '–'; }

  boardEl.style.setProperty('--n', N);
  for (var i = 0; i < N * N; i++) { var d = document.createElement('div'); d.className = 'c'; boardEl.appendChild(d); cells.push(d); }
  COLORS.forEach(function (c, k) {
    var b = document.createElement('button');
    b.style.background = c; b.textContent = SYMS[k]; b.setAttribute('aria-label', SYMS[k]);
    b.addEventListener('click', function () { play(k); });
    pickEl.appendChild(b);
  });

  function paint() {
    for (var i = 0; i < N * N; i++) { cells[i].style.backgroundColor = COLORS[grid[i]]; cells[i].textContent = SYMS[grid[i]]; }
    $('used').textContent = used; $('max').textContent = MAX;
    [].forEach.call(pickEl.children, function (b, k) { b.classList.toggle('off', k === grid[0]); });
  }
  function region(col) {
    var seen = new Uint8Array(N * N), st = [0], out = [];
    seen[0] = 1;
    while (st.length) {
      var p = st.pop(); out.push(p);
      var x = p % N, y = (p / N) | 0, nb = [];
      if (x > 0) nb.push(p - 1); if (x < N - 1) nb.push(p + 1); if (y > 0) nb.push(p - N); if (y < N - 1) nb.push(p + N);
      nb.forEach(function (q) { if (!seen[q] && grid[q] === col) { seen[q] = 1; st.push(q); } });
    }
    return out;
  }
  function won() { for (var i = 1; i < N * N; i++) if (grid[i] !== grid[0]) return false; return true; }

  function start() {
    grid = []; for (var i = 0; i < N * N; i++) grid.push((Math.random() * 6) | 0);
    used = 0; over = false; showBest(); paint();
  }
  function play(k) {
    if (over || k === grid[0]) return;
    region(grid[0]).forEach(function (p) { grid[p] = k; });
    used++; paint();
    if (won()) {
      over = true;
      var rec = best === 0 || used < best;
      if (rec) { best = used; localStorage.setItem('floodit.best', best); showBest(); }
      end('🎉 ' + I18N.t('floodit.gana'), I18N.t('floodit.gana_txt', { n: used }) + (rec ? ' ' + I18N.t('floodit.nuevo') : ''));
    } else if (used >= MAX) {
      over = true; end('😕 ' + I18N.t('floodit.pierde'), I18N.t('floodit.pierde_txt'));
    }
  }
  function end(title, text) {
    $('ov-title').textContent = title; $('ov-text').textContent = text;
    $('btn-go').textContent = I18N.t('compartido.jugarOtra'); setTimeout(function () { ov.hidden = false; }, 500);
  }
  $('btn-go').addEventListener('click', function () { ov.hidden = true; start(); });
  start();
})();
