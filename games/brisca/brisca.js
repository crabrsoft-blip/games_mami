(() => {
  const $ = id => document.getElementById(id);
  const SUITS = ['oros', 'copas', 'espadas', 'bastos'], COL = ['#a16207', '#b91c1c', '#1d4ed8', '#15803d'];
  const STR = { 1: 10, 3: 9, 12: 8, 11: 7, 10: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };
  const PTS = { 1: 11, 3: 10, 12: 4, 11: 3, 10: 2 };
  const NUMS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const FAST = new URLSearchParams(location.search).has('fast');
  const tt = (k, p) => I18N.t(k, p);
  const sleep = ms => new Promise(r => setTimeout(r, FAST ? 1 : ms));
  const store = { get(k, d) { try { return localStorage.getItem('brisca-' + k) || d; } catch (e) { return d; } },
                  set(k, v) { try { localStorage.setItem('brisca-' + k, v); } catch (e) {} } };
    let G = null, run = 0;

  /* ---------- Dibujo de cartas (baraja española en SVG) ---------- */
  const PIPS = {
    1: [[50, 75, 54]], 2: [[50, 42], [50, 108]], 3: [[50, 36], [50, 75], [50, 114]],
    4: [[32, 45], [68, 45], [32, 105], [68, 105]], 5: [[32, 45], [68, 45], [50, 75], [32, 105], [68, 105]],
    6: [[32, 38], [68, 38], [32, 75], [68, 75], [32, 112], [68, 112]],
    7: [[32, 38], [68, 38], [32, 75], [68, 75], [32, 112], [68, 112], [50, 56]]
  };
  const faceCache = {};
  function face(c) {
    const k = c.s + '-' + c.n; if (faceCache[k]) return faceCache[k];
    const col = COL[c.s];
    const corner = `<text x="9" y="23" font-size="19" font-weight="800" fill="${col}" font-family="system-ui,sans-serif">${c.n}</text><use href="#s${c.s}" x="5" y="27" width="14" height="14"/>`;
    let g = `<rect x="1.5" y="1.5" width="97" height="147" rx="9" fill="#fffdf6" stroke="#374151" stroke-width="2"/>${corner}<g transform="rotate(180 50 75)">${corner}</g>`;
    if (c.n <= 7) {
      for (const [x, y, s = 26] of PIPS[c.n]) g += `<use href="#s${c.s}" x="${x - s / 2}" y="${y - s / 2}" width="${s}" height="${s}"/>`;
    } else {
      const gear = c.n === 12
        ? `<polygon points="36,64 38,44 45,55 50,40 55,55 62,44 64,64" fill="#fbbf24" stroke="#92400e" stroke-width="1.5"/>`
        : c.n === 11
          ? `<path d="M35 66Q50 36 65 66Z" fill="${col}" stroke="#111" stroke-width="1"/><path d="M58 50Q74 38 72 62Q66 48 58 50Z" fill="#f59e0b"/>`
          : `<path d="M36 66Q50 48 64 66Z" fill="${col}" stroke="#111" stroke-width="1"/>`;
      const label = c.n === 12 ? 'REY' : c.n === 11 ? 'CABALLO' : 'SOTA';
      g += `<rect x="22" y="30" width="56" height="90" rx="6" fill="#fef3c7" stroke="${col}" stroke-width="2"/>
        <path d="M27 116Q27 88 50 85Q73 88 73 116Z" fill="${col}"/><circle cx="50" cy="73" r="12" fill="#f5d0a9" stroke="#111" stroke-width="1"/>${gear}
        <use href="#s${c.s}" x="40" y="94" width="20" height="20"/><text x="50" y="128" text-anchor="middle" font-size="8" font-weight="700" fill="${col}" font-family="system-ui,sans-serif">${label}</text>`;
    }
    return faceCache[k] = `<svg class="c" viewBox="0 0 100 150">${g}</svg>`;
  }
  const BACK = `<svg class="c" viewBox="0 0 100 150"><defs><pattern id="bp" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#6d28d9"/><rect width="5" height="10" fill="#7c3aed"/></pattern></defs><rect x="1.5" y="1.5" width="97" height="147" rx="9" fill="#fff"/><rect x="6" y="6" width="88" height="138" rx="6" fill="url(#bp)"/><circle cx="50" cy="75" r="17" fill="#fbbf24" stroke="#fff" stroke-width="3"/><circle cx="50" cy="75" r="9" fill="#6d28d9"/></svg>`;
  let deck = { type: 'svg' };
  const cardEl = (c, cls = '') => {
    let e;
    if (deck.type === 'tile') {
      e = document.createElement('div'); e.className = 'c tile';
      const col = c ? c.n - 1 : deck.back[0], row = c ? c.s : deck.back[1];
      e.style.backgroundImage = `url("${deck.url}")`;
      e.style.backgroundSize = `${deck.cols * 100}% ${deck.rows * 100}%`;
      e.style.backgroundPosition = `${deck.cols > 1 ? col / (deck.cols - 1) * 100 : 0}% ${deck.rows > 1 ? row / (deck.rows - 1) * 100 : 0}%`;
      e.style.aspectRatio = deck.ar;
    } else { const d = document.createElement('div'); d.innerHTML = c ? face(c) : BACK; e = d.firstChild; }
    if (cls) e.classList.add(...cls.split(' ')); return e;
  };
  // Baraja en imagen (tileset): 12 columnas x 5 filas; la última fila trae una carta en blanco y el dorso
  async function loadTile(url) {
    const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    let cfg = {}; try { const r = await fetch(url.replace(/\.[^./]+$/, '.json')); if (r.ok) cfg = await r.json(); } catch (e) {}
    const cols = cfg.cols || 12, rows = cfg.rows || 5, cw = img.naturalWidth / cols, ch = img.naturalHeight / rows;
    let back = cfg.back;
    if (!back) {                                    // la carta en blanco es la que tiene menos variación de color
      back = [1, rows - 1];
      try {
        const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0);
        const sd = col => { const d = cx.getImageData(col * cw + cw * .15, (rows - 1) * ch + ch * .15, cw * .7, ch * .7).data; let m = 0, n = 0, q = 0;
          for (let i = 0; i < d.length; i += 4) { const v = d[i] * .3 + d[i + 1] * .6 + d[i + 2] * .1; m += v; q += v * v; n++; } m /= n; return Math.sqrt(Math.max(0, q / n - m * m)); };
        back = [sd(0) < sd(1) ? 1 : 0, rows - 1];
      } catch (e) {}
    }
    return { type: 'tile', url, cols, rows, back, ar: cw / ch };
  }
  async function applyDeck(choice) {
    try { deck = choice && choice !== 'svg' ? await loadTile(choice) : { type: 'svg' }; } catch (e) { deck = { type: 'svg' }; choice = 'svg'; }
    document.documentElement.style.setProperty('--cr', deck.type === 'tile' ? deck.rows / deck.cols * 0 + 1 / deck.ar : 1.5);
    store.set('deck', choice || 'svg');
    document.querySelectorAll('#seg-deck button').forEach(b => b.classList.toggle('on', b.dataset.v === (choice || 'svg')));
    if (G) render();
  }
  async function initDecks() {
    await I18N.ready;
    let lista = []; try { lista = ((await (await fetch('../_shared/cartas/cartas.json')).json()).barajas || []).map(u => '../_shared/cartas/' + u); } catch (e) {}
    if (!lista.length) return applyDeck('svg');
    const seg = $('seg-deck'); $('opt-deck').hidden = false;
    for (const [v, t] of [['svg', tt('brisca.dibujadas')], ...lista.map(u => [u, '🖼️ ' + decodeURIComponent(u.split('/').pop().replace(/\.[^.]+$/, ''))])]) {
      const b = document.createElement('button'); b.dataset.v = v; b.textContent = t; b.onclick = () => applyDeck(v); seg.appendChild(b);
    }
    const saved = store.get('deck', 'svg'); await applyDeck(lista.includes(saved) ? saved : 'svg');
  }


  /* ---------- Reglas de la Brisca (2 jugadores) ---------- */
  let render = () => {};
  const beats = (a, b) => a.s === b.s ? STR[a.n] > STR[b.n] : (a.s === G.trump);   // a (segunda carta) gana a b (primera)
  const pts = c => PTS[c.n] || 0;
  const worth = c => pts(c) + STR[c.n] * .3 + (c.s === G.trump ? 12 : 0);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let record = { w: +store.get('w', 0), l: +store.get('l', 0) };

  function newDeck() {
    const d = []; for (let s = 0; s < 4; s++) for (const n of NUMS) d.push({ s, n });
    for (let i = d.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  function start() {
    const stock = newDeck();
    const hands = [[], []];
    for (let i = 0; i < 3; i++) { hands[0].push(stock.shift()); hands[1].push(stock.shift()); }
    const trumpCard = stock[stock.length - 1];
    G = { stock, hands, trumpCard, trump: trumpCard.s, trick: [], leader: Math.random() < .5 ? 0 : 1, pts: [0, 0], turn: 0, busy: false, id: ++run, hint: null };
    $('ov').hidden = true; render(); play();
  }
  // Elige la carta de la máquina (o la pista para el jugador) para el asiento seat
  function choose(seat) {
    const hand = G.hands[seat], tr = G.trick;
    const cheap = [...hand].sort((a, b) => worth(a) - worth(b));
    if (!tr.length) {                                  // sale: la carta menos valiosa (con ligera variedad)
      return cheap[Math.random() < .12 && cheap.length > 1 ? 1 : 0];
    }
    const led = tr[0].card, wins = hand.filter(c => beats(c, led)).sort((a, b) => worth(a) - worth(b));
    const prize = pts(led);
    if (wins.length) {
      const w = wins[0];
      if (prize >= 10 || led.s === G.trump && prize > 0 || prize + pts(w) >= 4 || worth(w) < 8) return w;
      if (prize >= 3 && w.s !== G.trump) return w;
    }
    return cheap[0];
  }
  async function play() {
    const my = G.id;
    while (G && G.id === my) {
      if (G.hands[0].length === 0 && G.hands[1].length === 0) return finish();
      const seat = G.trick.length ? 1 - G.leader : G.leader;
      G.turn = seat; render();
      if (seat === 1) { await wait(850); if (G.id !== my) return; playCard(1, choose(1)); }
      else { G.busy = false; render(); await new Promise(r => G.waitHuman = r); if (G.id !== my) return; }
      if (G.trick.length === 2) {
        render(); await wait(1300); if (G.id !== my) return;
        resolve();
      }
    }
  }
  function playCard(seat, card) {
    G.hands[seat].splice(G.hands[seat].indexOf(card), 1);
    G.trick.push({ seat, card }); G.hint = null; render();
  }
  function resolve() {
    const [a, b] = G.trick;
    const win = beats(b.card, a.card) ? b.seat : a.seat;
    const got = pts(a.card) + pts(b.card);
    G.pts[win] += got; G.last = { win, got };
    G.trick = []; G.leader = win;
    if (G.stock.length) {                               // roba primero el que ganó
      const other = 1 - win;
      G.hands[win].push(G.stock.shift());
      G.hands[other].push(G.stock.shift());
    }
    render();
  }
  function human(card) {
    if (!G || G.busy || G.turn !== 0 || G.trick.length === 2 || !G.hands[0].includes(card)) return;
    G.busy = true; playCard(0, card);
    const f = G.waitHuman; G.waitHuman = null; if (f) f();
  }
  function finish() {
    const me = G.pts[0], you = G.pts[1];
    const win = me > you, tie = me === you;
    if (!tie) { record[win ? 'w' : 'l']++; store.set('w', record.w); store.set('l', record.l); }
    $('end-title').textContent = tie ? '🤝 ' + tt('brisca.empate') : win ? '🎉 ' + tt('brisca.gana') : '😕 ' + tt('brisca.pierde');
    $('end-body').innerHTML = tt('brisca.resultado_html', { a: me, b: you, w: record.w, l: record.l });
    $('ov-end').hidden = false;
  }

  /* ---------- Pantalla ---------- */
  render = function () {
    if (!G) return;
    const hand = $('hand'), opp = $('opp'), table = $('tcont');
    hand.innerHTML = ''; opp.innerHTML = ''; table.innerHTML = '';
    G.hands[0].forEach(c => {
      const e = cardEl(c);
      const mine = G.turn === 0 && G.trick.length === 0 || G.turn === 0 && G.trick.length === 1;
      if (mine && !G.busy) e.classList.add('can');
      if (G.hint === c) e.classList.add('hint');
      e.addEventListener('click', () => human(c)); hand.appendChild(e);
    });
    G.hands[1].forEach(() => opp.appendChild(cardEl(null)));
    G.trick.forEach(t => { const w = document.createElement('div'); w.className = 'tc p' + t.seat; w.appendChild(cardEl(t.card)); table.appendChild(w); });
    $('trumpcard').innerHTML = ''; $('trumpcard').appendChild(cardEl(G.stock.length ? G.trumpCard : G.trumpCard));
    $('stockn').textContent = G.stock.length;
    $('trumpname').textContent = tt('brisca.palo.' + G.trump);
    $('p0').textContent = G.pts[0]; $('p1').textContent = G.pts[1];
    $('rec').textContent = record.w + ' – ' + record.l;
    let m;
    if (G.hands[0].length + G.hands[1].length === 0) m = '';
    else if (G.trick.length === 2) m = G.last && G.trick.length === 0 ? '' : '';
    else if (G.turn === 0) m = G.trick.length ? tt('brisca.responde') : tt('brisca.tu_turno');
    else m = tt('brisca.piensa');
    if (G.trick.length === 0 && G.last) m = (G.last.win === 0 ? tt('brisca.ganas_baza', { n: G.last.got }) : tt('brisca.pierdes_baza', { n: G.last.got })) + (G.turn === 0 ? ' · ' + tt('brisca.tu_turno') : '');
    $('msg').textContent = m;
    $('opp').classList.toggle('act', G.turn === 1);
  };

  $('btn-go').onclick = start;
  $('btn-again').onclick = () => { $('ov-end').hidden = true; start(); };
  $('b-rules').onclick = () => { $('ov-rules').hidden = false; };
  $('rules-close').onclick = () => { $('ov-rules').hidden = true; };
  $('b-hint').onclick = () => { if (G && G.turn === 0 && !G.busy && G.hands[0].length && G.trick.length < 2) { G.hint = choose(0); render(); } };
  I18N.onChange(() => { render(); });
    initDecks();
})();
