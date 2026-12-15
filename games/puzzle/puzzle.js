(() => {
  const $ = id => document.getElementById(id);
  const board = $('board');
  let n = 4, src = 'local', pos, empty, trail, moves, hints, t0, timer, solved, locked, img, fotos = [], lastFoto = '';
  const store = { get(k, d) { try { return localStorage.getItem('puzzle-' + k) || d; } catch (e) { return d; } },
                  set(k, v) { try { localStorage.setItem('puzzle-' + k, v); } catch (e) {} } };
  n = +store.get('size', 4); src = store.get('src', 'local'); if (src === 'device') src = 'local';   // la foto del dispositivo solo vive mientras la app está abierta
  let devImg = null;

  const key = () => pos.join(',');
  const goal = () => pos.every((p, i) => p === i);
  const fmt = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  /* ---------- Fotos ---------- */
  async function loadList() {
    try { const r = await fetch('fotos.json'); fotos = (await r.json()).fotos || []; } catch (e) { fotos = []; }
  }
  function preload(url) {
    return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(url); i.onerror = ko; i.src = url; });
  }
  /* foto del dispositivo: se recorta al cuadrado central y se reduce a 1000 px */
  function squareFromFile(file) {
    return new Promise((ok, ko) => {
      const u = URL.createObjectURL(file), i = new Image();
      i.onload = () => {
        const w = i.naturalWidth, h = i.naturalHeight, m = Math.min(w, h), S = Math.min(1000, m);
        const c = document.createElement('canvas'); c.width = c.height = S;
        c.getContext('2d').drawImage(i, (w - m) / 2, (h - m) / 2, m, m, 0, 0, S, S);
        URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', .9));
      };
      i.onerror = () => { URL.revokeObjectURL(u); ko(); };
      i.src = u;
    });
  }
  $('file').addEventListener('change', async () => {
    const f = $('file').files[0]; $('file').value = ''; if (!f) return;
    try { devImg = await squareFromFile(f); src = 'device'; newGame(); }
    catch (e) { flash(I18N.t('puzzle.fotoMala')); $('menu').hidden = false; }
  });
  const askFile = () => $('file').click();
  async function pickPhoto() {
    if (src === 'device' && devImg) return devImg;
    if (src === 'web') {
      try { return await preload(`https://picsum.photos/1000/1000?random=${Date.now()}`); }
      catch (e) { $('menu-msg').textContent = ''; flash(I18N.t('puzzle.sinConexion')); }
    }
    if (!fotos.length) return null;
    let c = fotos.filter(f => f !== lastFoto); if (!c.length) c = fotos;
    lastFoto = c[Math.floor(Math.random() * c.length)];
    return await preload(lastFoto).catch(() => null);
  }
  function flash(t) { $('menu-msg').textContent = t; }

  /* ---------- Tablero ---------- */
  const tiles = [];
  function build(url) {
    board.querySelectorAll('.tile').forEach(e => e.remove());
    tiles.length = 0;
    $('peek').style.backgroundImage = `url("${url}")`;
    for (let id = 0; id < n * n; id++) {
      const t = document.createElement('div'); t.className = 'tile'; t.dataset.id = id;
      t.style.width = t.style.height = 100 / n + '%';
      const i = document.createElement('i');
      const cx = id % n, cy = Math.floor(id / n);
      i.style.backgroundImage = `url("${url}")`;
      i.style.backgroundSize = `${n * 100}% ${n * 100}%`;
      i.style.backgroundPosition = `${n > 1 ? cx / (n - 1) * 100 : 0}% ${n > 1 ? cy / (n - 1) * 100 : 0}%`;
      t.appendChild(i);
      t.addEventListener('pointerdown', e => { e.preventDefault(); tap(id); });
      board.appendChild(t); tiles[id] = t;
    }
    tiles[n * n - 1].classList.add('gone');
  }
  function layout() {
    pos.forEach((id, cell) => { const t = tiles[id]; t.style.left = (cell % n) * 100 / n + '%'; t.style.top = Math.floor(cell / n) * 100 / n + '%'; });
  }

  // un paso: la ficha de la casilla 'cell' (vecina del hueco) pasa al hueco
  function step(cell, record = true) {
    const before = key(), e = empty;
    [pos[e], pos[cell]] = [pos[cell], pos[e]];
    empty = cell;
    if (record) {                       // el rastro permite dar pistas: es el camino de vuelta
      const k = key(), idx = trail.findIndex(s => s.key === k);
      if (idx >= 0) trail.length = idx; else trail.push({ key: before, e });
    }
  }
  function tap(id) {
    if (solved || locked) return;
    const cell = pos.indexOf(id), ex = empty % n, ey = Math.floor(empty / n), cx = cell % n, cy = Math.floor(cell / n);
    if (cell === empty || (cx !== ex && cy !== ey)) return;
    clearHint();
    const dir = cx === ex ? n * Math.sign(cy - ey) : Math.sign(cx - ex);
    const path = []; for (let c = empty + dir; ; c += dir) { path.push(c); if (c === cell) break; }
    path.forEach(c => step(c));
    moves++; $('moves').textContent = moves;
    if (!timer) { t0 = Date.now(); timer = setInterval(tick, 500); }
    layout();
    if (goal()) win();
  }
  const tick = () => $('time').textContent = fmt(Math.round((Date.now() - t0) / 1000));

  /* ---------- Pista y vista previa ---------- */
  function clearHint() { board.querySelectorAll('.hint').forEach(e => e.classList.remove('hint')); }
  function hint() {
    if (solved || locked || !trail.length) return;
    clearHint();
    const cell = trail[trail.length - 1].e;          // la ficha de esa casilla debe ir al hueco
    tiles[pos[cell]].classList.add('hint');
    hints++; $('hints').textContent = hints;
  }
  const peek = on => board.classList.toggle('peeking', on);

  /* ---------- Partida ---------- */
  function shuffle() {
    pos = [...Array(n * n).keys()]; empty = n * n - 1; trail = [];
    let prev = -1;
    const total = [0, 0, 0, 45, 90, 150][n] || n * n * 6;
    for (let i = 0; i < total || goal(); i++) {
      const ex = empty % n, ey = Math.floor(empty / n), opts = [];
      if (ex > 0) opts.push(empty - 1); if (ex < n - 1) opts.push(empty + 1);
      if (ey > 0) opts.push(empty - n); if (ey < n - 1) opts.push(empty + n);
      const o = opts.filter(c => c !== prev), c = o[Math.floor(Math.random() * o.length)];
      prev = empty; step(c);
    }
  }
  async function newGame() {
    $('menu').hidden = true; $('win').hidden = true;
    clearInterval(timer); timer = null; locked = true; solved = false;
    moves = 0; hints = 0; $('moves').textContent = 0; $('hints').textContent = 0; $('time').textContent = '0:00';
    $('loading').hidden = false;
    const url = await pickPhoto();
    $('loading').hidden = true;
    if (!url) { $('menu').hidden = false; flash(I18N.t('puzzle.sinFotos')); return; }
    img = url; build(url); shuffle(); layout(); locked = false;
  }
  function win() {
    solved = true; clearInterval(timer); timer = null;
    tiles[n * n - 1].classList.add('show');
    const s = Math.round((Date.now() - t0) / 1000);
    $('win-text').textContent = I18N.t('puzzle.nMov', { n: moves }) + ' · ' + fmt(s) + (hints ? ' · ' + I18N.t('puzzle.nPista', { n: hints }) : '');
    setTimeout(() => $('win').hidden = false, 1200);
  }

  /* ---------- Menú ---------- */
  function mark() {
    document.querySelectorAll('#seg-size button').forEach(b => b.classList.toggle('on', +b.dataset.v === n));
    document.querySelectorAll('#seg-src button').forEach(b => b.classList.toggle('on', b.dataset.v === src));
  }
  document.querySelectorAll('#seg-size button').forEach(b => b.onclick = () => { n = +b.dataset.v; store.set('size', n); mark(); });
  document.querySelectorAll('#seg-src button').forEach(b => b.onclick = () => { if (b.dataset.v === 'device') return askFile(); src = b.dataset.v; store.set('src', src); mark(); });
  function openMenu() { flash(''); mark(); $('b-cancel').hidden = !img || solved; $('menu').hidden = false; $('win').hidden = true; }
  $('b-play').onclick = newGame;
  $('b-cancel').onclick = () => $('menu').hidden = true;
  $('b-new').onclick = openMenu;
  $('b-opts').onclick = openMenu;
  $('b-again').onclick = () => src === 'device' ? askFile() : newGame();
  $('b-hint').onclick = hint;
  const pk = $('b-peek');
  pk.addEventListener('pointerdown', e => { e.preventDefault(); peek(true); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => pk.addEventListener(ev, () => peek(false)));

  loadList().then(() => { mark(); $('b-cancel').hidden = true; });
})();
