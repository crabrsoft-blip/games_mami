/* La serpiente — basado en «SnakeIt» de Thijs van As (MIT), reescrito para esta app. */
(async function () {
  await I18N.ready;
  var G = 15, STEP = 190; // casillas por lado, milisegundos por movimiento
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d'), ov = $('ov');
  var snake, dir, queue, apple, score, alive, paused, timer, S = 20;
  var best = parseInt(localStorage.getItem('snakeit.best') || '0', 10);
  $('best').textContent = best;
  var DIRS = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };

  function resize() {
    var r = $('wrap').getBoundingClientRect(), px = Math.floor(Math.min(r.width, r.height)), dpr = window.devicePixelRatio || 1;
    S = Math.max(8, Math.floor(px * dpr / G)); cv.width = cv.height = S * G; draw();
  }
  function reset() {
    snake = [{ x: 4, y: 7 }, { x: 3, y: 7 }, { x: 2, y: 7 }]; dir = 'R'; queue = []; score = 0; alive = true; paused = false;
    $('score').textContent = 0; $('btn-pause').textContent = '⏸'; spawn(); draw();
  }
  function spawn() {
    do { apple = { x: (Math.random() * G) | 0, y: (Math.random() * G) | 0 }; }
    while (snake.some(function (s) { return s.x === apple.x && s.y === apple.y; }));
  }
  function turn(d) {
    var last = queue.length ? queue[queue.length - 1] : dir;
    if (d === last || (DIRS[d][0] + DIRS[last][0] === 0 && DIRS[d][1] + DIRS[last][1] === 0)) return;
    if (queue.length < 3) queue.push(d);
  }
  function tick() {
    if (!alive || paused) return;
    if (queue.length) dir = queue.shift();
    var h = snake[0], d = DIRS[dir];
    var n = { x: (h.x + d[0] + G) % G, y: (h.y + d[1] + G) % G };
    var eat = n.x === apple.x && n.y === apple.y;
    var body = eat ? snake : snake.slice(0, -1);
    if (body.some(function (s) { return s.x === n.x && s.y === n.y; })) return die();
    snake.unshift(n); if (!eat) snake.pop();
    if (eat) { score++; $('score').textContent = score; spawn(); }
    draw();
  }
  function die() {
    alive = false; clearInterval(timer); draw();
    var rec = score > best; if (rec) { best = score; localStorage.setItem('snakeit.best', best); $('best').textContent = best; }
    $('ov-title').textContent = '😵 ' + I18N.t('snakeit.fin');
    $('ov-text').textContent = I18N.t('snakeit.fin_txt', { n: score }) + (rec ? ' ' + I18N.t('snakeit.nuevo') : '');
    $('btn-go').textContent = I18N.t('compartido.jugarOtra');
    setTimeout(function () { ov.hidden = false; }, 600);
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function draw() {
    if (!snake) return;
    var W = S * G; ctx.fillStyle = '#a2c000'; ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = 'rgba(0,0,0,.06)';
    for (var y = 0; y < G; y++) for (var x = 0; x < G; x++) if ((x + y) & 1) ctx.fillRect(x * S, y * S, S, S);
    // manzana
    ctx.fillStyle = '#c2410c'; ctx.beginPath(); ctx.arc((apple.x + .5) * S, (apple.y + .55) * S, S * .36, 0, 7); ctx.fill();
    ctx.fillStyle = '#166534'; ctx.fillRect((apple.x + .46) * S, (apple.y + .08) * S, S * .1, S * .2);
    // serpiente
    snake.forEach(function (s, i) {
      ctx.fillStyle = alive ? (i === 0 ? '#1f2a0b' : '#3a3323') : '#7f1d1d';
      rr(s.x * S + 1, s.y * S + 1, S - 2, S - 2, S * .28); ctx.fill();
    });
    var hd = snake[0]; ctx.fillStyle = '#fff';
    var ex = DIRS[dir][0], ey = DIRS[dir][1], px = -ey, py = ex;
    [-1, 1].forEach(function (k) { ctx.beginPath(); ctx.arc((hd.x + .5 + ex * .18 + px * .2 * k) * S, (hd.y + .5 + ey * .18 + py * .2 * k) * S, S * .09, 0, 7); ctx.fill(); });
  }
  function run() { clearInterval(timer); timer = setInterval(tick, STEP); }
  function start() { ov.hidden = true; reset(); run(); }
  function pause(p) { if (!alive) return; paused = p; $('btn-pause').textContent = p ? '▶' : '⏸'; }

  $('btn-go').addEventListener('click', start);
  $('btn-pause').addEventListener('click', function () { pause(!paused); });
  [].forEach.call(document.querySelectorAll('#dpad button'), function (b) {
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); if (paused) pause(false); turn(b.dataset.d); });
  });
  document.addEventListener('keydown', function (e) {
    var m = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R' };
    if (m[e.key]) { e.preventDefault(); if (paused) pause(false); turn(m[e.key]); }
    else if (e.key === ' ' || e.key === 'Escape') { e.preventDefault(); pause(!paused); }
  });
  // deslizar por el tablero
  var sx, sy;
  $('wrap').addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; });
  $('wrap').addEventListener('pointermove', function (e) {
    if (sx == null) return; var dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 24) {
      if (paused) pause(false);
      turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U')); sx = e.clientX; sy = e.clientY;
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { $('wrap').addEventListener(ev, function () { sx = null; }); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) pause(true); });
  window.addEventListener('resize', resize);
  reset(); resize();
})();
