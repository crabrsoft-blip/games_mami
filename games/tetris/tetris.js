(() => {
  'use strict';
  const COLS = 10, ROWS = 20;
  const $ = id => document.getElementById(id);
  const game = $('game'), boardC = $('board'), nextC = $('next'), wrap = $('boardwrap');
  const bctx = boardC.getContext('2d'), nctx = nextC.getContext('2d');

  const SHAPES = {
    I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
    O: [[1,1],[1,1]],
    T: [[0,1,0],[1,1,1],[0,0,0]],
    S: [[0,1,1],[1,1,0],[0,0,0]],
    Z: [[1,1,0],[0,1,1],[0,0,0]],
    J: [[1,0,0],[1,1,1],[0,0,0]],
    L: [[0,0,1],[1,1,1],[0,0,0]],
  };
  const COLORS = { I: '#22d3ee', O: '#fbbf24', T: '#a78bfa', S: '#4ade80', Z: '#f87171', J: '#60a5fa', L: '#fb923c' };

  let board, cur, nextType, bag = [], score, lines, level, best = 0;
  let state = 'ready';            // ready | playing | paused | over | clearing
  let dropAcc = 0, last = 0, lockTimer = 0, lockResets = 0, flashRows = [], flashT = 0;
  let cell = 24;

  try { best = parseInt(localStorage.getItem('tetris-best') || '0', 10) || 0; } catch (e) {}

  /* ---------- Piezas ---------- */
  const rotateCW = m => m.map((_, r) => m.map((__, c) => m[m.length - 1 - c][r]));
  const rotateCCW = m => m.map((_, r) => m.map((__, c) => m[c][m.length - 1 - r]));
  function nextFromBag() {
    if (!bag.length) {
      bag = Object.keys(SHAPES);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
    }
    return bag.pop();
  }
  function spawn() {
    const t = nextType || nextFromBag();
    nextType = nextFromBag();
    const m = SHAPES[t].map(r => r.slice());
    cur = { t, m, x: Math.floor((COLS - m.length) / 2), y: 0 };
    lockTimer = 0; lockResets = 0;
    if (collide(cur.m, cur.x, cur.y)) return gameOver();
    drawNext();
  }
  function collide(m, x, y) {
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const nx = x + c, ny = y + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
    return false;
  }
  const grounded = () => collide(cur.m, cur.x, cur.y + 1);

  /* ---------- Acciones ---------- */
  function touched() { if (grounded() && lockResets < 12) { lockTimer = 0; lockResets++; } }
  function move(dx) {
    if (state !== 'playing') return;
    if (!collide(cur.m, cur.x + dx, cur.y)) { cur.x += dx; touched(); }
  }
  function softDrop() {
    if (state !== 'playing') return false;
    if (!collide(cur.m, cur.x, cur.y + 1)) { cur.y++; score += 1; dropAcc = 0; hud(); return true; }
    return false;
  }
  function rotate(dir = 1) {
    if (state !== 'playing' || cur.t === 'O') return;
    const m = dir > 0 ? rotateCW(cur.m) : rotateCCW(cur.m);
    for (const [dx, dy] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1],[-1,-1],[1,-1]]) {
      if (!collide(m, cur.x + dx, cur.y + dy)) { cur.m = m; cur.x += dx; cur.y += dy; touched(); return; }
    }
  }
  function hardDrop() {
    if (state !== 'playing') return;
    let n = 0;
    while (!collide(cur.m, cur.x, cur.y + 1)) { cur.y++; n++; }
    score += n * 2;
    lock();
  }
  function lock() {
    for (let r = 0; r < cur.m.length; r++) for (let c = 0; c < cur.m[r].length; c++) {
      if (cur.m[r][c] && cur.y + r >= 0) board[cur.y + r][cur.x + c] = cur.t;
    }
    const full = [];
    for (let r = 0; r < ROWS; r++) if (board[r].every(Boolean)) full.push(r);
    cur = null;
    if (full.length) {
      flashRows = full; flashT = 0; state = 'clearing';
      const pts = [0, 100, 300, 500, 800][full.length];
      score += pts * level;
      lines += full.length;
      level = 1 + Math.floor(lines / 10);
    } else spawn();
    hud();
  }
  function finishClear() {
    flashRows.sort((a, b) => a - b).forEach(r => { board.splice(r, 1); board.unshift(Array(COLS).fill(0)); });
    flashRows = [];
    state = 'playing';
    spawn();
  }
  function gameOver() {
    state = 'over'; cur = null;
    if (score > best) { best = score; try { localStorage.setItem('tetris-best', String(best)); } catch (e) {} }
    $('final').textContent = score; $('best').textContent = best;
    $('ov-over').hidden = false;
  }

  function reset() {
    board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    score = 0; lines = 0; level = 1; bag = []; nextType = null; flashRows = []; dropAcc = 0;
    hud();
    state = 'playing';
    spawn();
    ['ov-start', 'ov-pause', 'ov-over'].forEach(i => $(i).hidden = true);
  }
  function pause(on) {
    if (on && state === 'playing') { state = 'paused'; $('ov-pause').hidden = false; }
    else if (!on && state === 'paused') { state = 'playing'; $('ov-pause').hidden = true; last = performance.now(); }
  }
  function hud() {
    $('score').textContent = score; $('level').textContent = level; $('lines').textContent = lines;
  }
  const speed = () => Math.max(70, 800 * Math.pow(0.82, level - 1));

  /* ---------- Dibujo ---------- */
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    const c = k => Math.max(0, Math.min(255, Math.round(((n >> k) & 255) * f)));
    return `rgb(${c(16)},${c(8)},${c(0)})`;
  }
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawCell(ctx, x, y, s, color, alpha = 1) {
    const p = Math.max(1, s * 0.05), w = s - p * 2, rad = s * 0.22;
    ctx.globalAlpha = alpha;
    const g = ctx.createLinearGradient(0, y, 0, y + s);
    g.addColorStop(0, shade(color, 1.18)); g.addColorStop(1, shade(color, 0.78));
    ctx.fillStyle = g; rr(ctx, x + p, y + p, w, w, rad); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(ctx, x + p + s * .1, y + p + s * .08, w - s * .2, s * .2, rad / 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function draw() {
    const W = COLS * cell, H = ROWS * cell;
    bctx.clearRect(0, 0, W, H);
    bctx.fillStyle = 'rgba(0,0,0,.22)'; rr(bctx, 0, 0, W, H, cell * .3); bctx.fill();
    bctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if ((r + c) % 2 === 0) bctx.fillRect(c * cell, r * cell, cell, cell);
    }
    if (!board) return;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (board[r][c]) drawCell(bctx, c * cell, r * cell, cell, COLORS[board[r][c]]);
    }
    if (cur) {
      let gy = cur.y;
      while (!collide(cur.m, cur.x, gy + 1)) gy++;
      for (let r = 0; r < cur.m.length; r++) for (let c = 0; c < cur.m[r].length; c++) {
        if (!cur.m[r][c]) continue;
        if (gy !== cur.y) drawCell(bctx, (cur.x + c) * cell, (gy + r) * cell, cell, COLORS[cur.t], 0.22);
      }
      for (let r = 0; r < cur.m.length; r++) for (let c = 0; c < cur.m[r].length; c++) {
        if (cur.m[r][c] && cur.y + r >= 0) drawCell(bctx, (cur.x + c) * cell, (cur.y + r) * cell, cell, COLORS[cur.t]);
      }
    }
    if (flashRows.length) {
      const a = Math.sin(Math.min(1, flashT / 220) * Math.PI);
      bctx.fillStyle = `rgba(255,255,255,${0.2 + a * 0.7})`;
      flashRows.forEach(r => bctx.fillRect(0, r * cell, W, cell));
    }
  }
  function drawNext() {
    const s = nextC.width / (window.devicePixelRatio || 1);
    nctx.clearRect(0, 0, s, s);
    if (!nextType) return;
    const m = SHAPES[nextType];
    // recortar filas/columnas vacías para centrar
    const cells = [];
    m.forEach((row, r) => row.forEach((v, c) => v && cells.push([r, c])));
    const minR = Math.min(...cells.map(a => a[0])), maxR = Math.max(...cells.map(a => a[0]));
    const minC = Math.min(...cells.map(a => a[1])), maxC = Math.max(...cells.map(a => a[1]));
    const cs = s / 4.4, w = (maxC - minC + 1) * cs, h = (maxR - minR + 1) * cs;
    cells.forEach(([r, c]) => drawCell(nctx, (s - w) / 2 + (c - minC) * cs, (s - h) / 2 + (r - minR) * cs, cs, COLORS[nextType]));
  }

  /* ---------- Bucle ---------- */
  function frame(t) {
    const dt = Math.min(100, t - last); last = t;
    if (state === 'playing' && cur) {
      if (grounded()) {
        lockTimer += dt;
        if (lockTimer >= 420) lock();
      } else {
        lockTimer = 0;
        dropAcc += dt;
        const sp = speed();
        while (dropAcc >= sp && cur && !grounded()) { cur.y++; dropAcc -= sp; }
        if (dropAcc > sp) dropAcc = 0;
      }
    } else if (state === 'clearing') {
      flashT += dt;
      if (flashT >= 240) finishClear();
    }
    draw();
    requestAnimationFrame(frame);
  }

  /* ---------- Tamaño: ocupa todo el espacio sin pasarse ---------- */
  function setupCanvas(c, w, h) {
    const d = window.devicePixelRatio || 1;
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    c.style.width = w + 'px'; c.style.height = h + 'px';
    c.getContext('2d').setTransform(d, 0, 0, d, 0, 0);
  }
  function layout() {
    const W = window.innerWidth, H = window.innerHeight;
    const pad = 10, gap = 8;
    const land = W / H > 1.15;
    game.classList.toggle('land', land);
    document.documentElement.style.setProperty('--gap', gap + 'px');
    let btn, side = 0;
    if (!land) {
      btn = Math.max(46, Math.min(70, Math.floor(H * 0.095)));
      const hud = 78;
      const byW = Math.floor((W - 2 * pad - 10) / COLS);
      const byH = Math.floor((H - 2 * pad - hud - btn - 2 * gap - 10) / ROWS);
      cell = Math.max(10, Math.min(byW, byH));
      const boardW = cell * COLS + 10;
      game.style.width = W + 'px';
      game.style.removeProperty('--side');
      game.style.gridTemplateColumns = '';
    } else {
      cell = Math.floor((H - 2 * pad - 10) / ROWS);
      let boardW = cell * COLS + 10;
      side = Math.floor((W - 2 * pad - boardW - 2 * gap) / 2);
      if (side < 130) { side = 130; cell = Math.floor((W - 2 * pad - 2 * gap - 2 * side - 10) / COLS); boardW = cell * COLS + 10; }
      side = Math.min(side, 230);
      btn = Math.max(44, Math.min(68, Math.floor((side - 2 * gap) / 3)));
      game.style.width = (boardW + 2 * side + 2 * gap) + 'px';
      game.style.setProperty('--side', side + 'px');
    }
    document.documentElement.style.setProperty('--btn', btn + 'px');
    setupCanvas(boardC, cell * COLS, cell * ROWS);
    const ns = land ? Math.max(48, Math.min(84, Math.round(cell * 3.2))) : 62;
    setupCanvas(nextC, ns, ns);
    drawNext();
    draw();
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 200));

  /* ---------- Controles ---------- */
  const ACTIONS = { left: () => move(-1), right: () => move(1), down: () => { if (!softDrop()) {} }, rotate: () => rotate(1), drop: hardDrop };
  document.querySelectorAll('.pad').forEach(b => {
    const act = b.dataset.act; let t1 = 0, t2 = 0;
    const stop = () => { clearTimeout(t1); clearInterval(t2); b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); b.setPointerCapture(e.pointerId); b.classList.add('on');
      ACTIONS[act]();
      if (act === 'left' || act === 'right' || act === 'down') {
        t1 = setTimeout(() => { t2 = setInterval(ACTIONS[act], act === 'down' ? 40 : 55); }, 170);
      }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, stop));
    b.addEventListener('contextmenu', e => e.preventDefault());
  });

  // Gestos sobre el tablero
  let g = null;
  wrap.addEventListener('pointerdown', e => {
    g = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false };
    wrap.setPointerCapture(e.pointerId);
  });
  wrap.addEventListener('pointermove', e => {
    if (!g) return;
    while (e.clientX - g.lx >= cell * 0.9) { move(1); g.lx += cell * 0.9; g.moved = true; }
    while (g.lx - e.clientX >= cell * 0.9) { move(-1); g.lx -= cell * 0.9; g.moved = true; }
    while (e.clientY - g.ly >= cell * 0.9) { softDrop(); g.ly += cell * 0.9; g.moved = true; }
  });
  const endG = e => {
    if (!g) return;
    const dt = performance.now() - g.t, dy = e.clientY - g.y, dx = e.clientX - g.x;
    if (!g.moved && Math.hypot(dx, dy) < 12 && dt < 300) rotate(1);
    else if (dy > cell * 3 && dy / Math.max(dt, 1) > 0.7 && Math.abs(dx) < dy * 0.6) hardDrop();
    g = null;
  };
  wrap.addEventListener('pointerup', endG);
  wrap.addEventListener('pointercancel', () => { g = null; });

  document.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowLeft') move(-1);
    else if (k === 'ArrowRight') move(1);
    else if (k === 'ArrowDown') softDrop();
    else if (k === 'ArrowUp' || k === 'x' || k === 'X') rotate(1);
    else if (k === 'z' || k === 'Z') rotate(-1);
    else if (k === ' ') { e.preventDefault(); hardDrop(); }
    else if (k === 'p' || k === 'P' || k === 'Escape') pause(state === 'playing');
    else return;
    if (k.startsWith('Arrow')) e.preventDefault();
  });

  $('btn-start').onclick = reset;
  $('btn-again').onclick = reset;
  $('btn-restart1').onclick = reset;
  $('btn-resume').onclick = () => pause(false);
  $('btn-pause').onclick = () => pause(state === 'playing');
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
  window.addEventListener('blur', () => pause(true));

  layout();
  requestAnimationFrame(t => { last = t; frame(t); });
})();
