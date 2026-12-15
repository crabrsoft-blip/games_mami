(() => {
  const $ = id => document.getElementById(id);
  const SUITS = ['oros', 'copas', 'espadas', 'bastos'], COL = ['#a16207', '#b91c1c', '#1d4ed8', '#15803d'];
  const STR = { 1: 10, 3: 9, 12: 8, 11: 7, 10: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1 };
  const PTS = { 1: 11, 3: 10, 12: 4, 11: 3, 10: 2 };
  const NUMS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12];
  const FAST = new URLSearchParams(location.search).has('fast');
  const tt = (k, p) => I18N.t(k, p);
  const sleep = ms => new Promise(r => setTimeout(r, FAST ? 1 : ms));
  const store = { get(k, d) { try { return localStorage.getItem('guinote-' + k) || d; } catch (e) { return d; } },
                  set(k, v) { try { localStorage.setItem('guinote-' + k, v); } catch (e) {} } };
  let mode = +store.get('mode', 4);
  let G = null, run = 0, total = [0, 0], dealerIdx = -1;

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
    for (const [v, t] of [['svg', tt('guinote.dibujadas')], ...lista.map(u => [u, '🖼️ ' + decodeURIComponent(u.split('/').pop().replace(/\.[^.]+$/, ''))])]) {
      const b = document.createElement('button'); b.dataset.v = v; b.textContent = t; b.onclick = () => applyDeck(v); seg.appendChild(b);
    }
    const saved = store.get('deck', 'svg'); await applyDeck(lista.includes(saved) ? saved : 'svg');
  }

  /* ---------- Reglas ---------- */
  const team = s => mode === 4 ? s % 2 : (s === 0 ? 0 : 1);
  const partner = s => mode === 4 ? (s + 2) % 4 : -1;
  const next = s => G.seats[(G.seats.indexOf(s) + 1) % G.seats.length];
  const beats = (a, b) => a.s === b.s ? STR[a.n] > STR[b.n] : (a.s === G.trump);
  const pts = c => PTS[c.n] || 0;
  const worth = c => pts(c) + STR[c.n] * .3 + (c.s === G.trump ? 12 : 0);
  const bestOf = tr => { let b = tr[0]; for (const t of tr.slice(1)) if (beats(t.card, b.card)) b = t; return b; };

  function legalCards(seat) {
    const hand = G.hands[seat], tr = G.trick;
    if (!tr.length || G.stock.length) return hand.slice();
    const led = tr[0].card.s, best = bestOf(tr);
    const pWin = best.seat === partner(seat);
    const same = hand.filter(c => c.s === led);
    if (same.length) {
      if (pWin || best.card.s !== led) return same;
      const up = same.filter(c => STR[c.n] > STR[best.card.n]); return up.length ? up : same;
    }
    if (pWin) return hand.slice();
    const tru = hand.filter(c => c.s === G.trump);
    if (!tru.length) return hand.slice();
    if (best.card.s === G.trump) { const up = tru.filter(c => STR[c.n] > STR[best.card.n]); return up.length ? up : hand.slice(); }
    return tru;
  }
  const canSwap = s => G.stock.length >= 2 && G.trumpCard.n !== 7 && G.hands[s].some(c => c.s === G.trump && c.n === 7);
  function doSwap(s) {
    const h = G.hands[s], i = h.findIndex(c => c.s === G.trump && c.n === 7), seven = h[i];
    h[i] = G.trumpCard; G.stock[G.stock.length - 1] = seven; G.trumpCard = seven;
  }
  const cantables = s => [0, 1, 2, 3].filter(k => !G.cantado[k] && G.hands[s].some(c => c.s === k && c.n === 12) && G.hands[s].some(c => c.s === k && c.n === 11));
  function doCante(s, k) {
    G.cantado[k] = true; const p = k === G.trump ? 40 : 20; G.cante[team(s)] += p; return p;
  }
  const who = s => tt(s === 0 ? 'guinote.who.you' : mode === 2 ? 'guinote.who.machine' : s === 2 ? 'guinote.who.partner' : 'guinote.who.rival');
  const lc = x => x.charAt(0).toLowerCase() + x.slice(1);

  /* ---------- IA ---------- */
  const isMaster = (c, seat) => Object.keys(STR).every(n => STR[n] <= STR[c.n] || G.seen.has(c.s + '-' + n) || G.hands[seat].some(h => h.s === c.s && h.n == n));
  function aiPlay(seat) {
    const legal = legalCards(seat), tr = G.trick, hand = G.hands[seat];
    const low = arr => arr.slice().sort((a, b) => worth(a) - worth(b))[0];
    if (!tr.length) {
      if (!G.stock.length) {
        const trumps = hand.filter(c => c.s === G.trump), mt = trumps.filter(c => isMaster(c, seat));
        if (mt.length) return mt[0];
        const unseenTr = NUMS.filter(n => !G.seen.has(G.trump + '-' + n) && !hand.some(h => h.s === G.trump && h.n === n)).length;
        const mn = hand.filter(c => c.s !== G.trump && isMaster(c, seat));
        if (mn.length && unseenTr === 0) return mn[0];
        if (trumps.length >= 2) return trumps.sort((a, b) => STR[b.n] - STR[a.n])[0];
      }
      const safe = legal.filter(c => c.s !== G.trump && !pts(c));
      return low(safe.length ? safe : legal);
    }
    const best = bestOf(tr), last = tr.length === G.seats.length - 1, pWin = best.seat === partner(seat);
    const dump = () => legal.slice().sort((a, b) => (pts(b) - (b.s === G.trump ? 5 : 0)) - (pts(a) - (a.s === G.trump ? 5 : 0)) || STR[a.n] - STR[b.n])[0];
    const tp = tr.reduce((a, t) => a + pts(t.card), 0);
    if (pWin) return (last || STR[best.card.n] >= 9 || best.card.s === G.trump) ? dump() : low(legal);
    const win = legal.filter(c => beats(c, best.card));
    if (win.length && (last || tp >= 4 || pts(best.card) >= 3)) return low(win);
    if (win.length && tp >= 2 && !G.stock.length) return low(win);
    return low(legal);
  }

  /* ---------- Pantalla ---------- */
  function setMsg(t) { $('msg').textContent = t; }
  function render() {
    // mano
    const hand = $('hand'); hand.innerHTML = '';
    const mine = G.hands[0].slice().sort((a, b) => a.s - b.s || STR[b.n] - STR[a.n]);
    const turn = G.waiting ? new Set(legalCards(0)) : null;
    for (const c of mine) {
      const e = cardEl(c);
      if (turn) { if (turn.has(c)) { e.classList.add('can'); e.onclick = () => play0(c); } else e.classList.add('dim'); }
      hand.appendChild(e);
    }
    // rivales
    for (const s of [1, 2, 3]) {
      const el = $('opp' + s); el.innerHTML = '';
      if (!G.seats.includes(s)) continue;
      for (let i = 0; i < G.hands[s].length; i++) el.appendChild(cardEl(null));
      el.classList.toggle('act', G.turnSeat === s);
    }
    // mesa
    const tc = $('tcont'); tc.innerHTML = '';
    G.trick.forEach((t, i) => { const d = cardEl(t.card); const w = document.createElement('div'); w.className = 'tc p' + t.seat + (G.win === t.seat ? ' win' : ''); w.style.zIndex = i + 1; w.appendChild(d); tc.appendChild(w); });
    // marcador
    $('trumpcard').innerHTML = ''; $('trumpcard').appendChild(cardEl(G.trumpCard));
    $('trumpname').textContent = SUITS[G.trump][0].toUpperCase() + SUITS[G.trump].slice(1);
    $('stockn').textContent = G.stock.length ? tt('guinote.stock', { n: G.stock.length }) : tt('guinote.drag');
    const hp = t => G.card[t] + G.cante[t] + G.last[t];
    $('n0').textContent = tt(mode === 4 ? 'guinote.nosotros' : 'guinote.tu'); $('n1').textContent = tt(mode === 4 ? 'guinote.ellos' : 'guinote.maquina');
    $('t0').textContent = total[0]; $('t1').textContent = total[1];
    $('h0').textContent = tt('guinote.hand', { n: hp(0) }); $('h1').textContent = tt('guinote.hand', { n: hp(1) });
    // acciones
    const b = $('btns'); b.innerHTML = '';
    if (G.waiting && G.canAct) {
      if (canSwap(0)) addBtn(tt('guinote.btnSwap', { suit: SUITS[G.trump] }), () => { doSwap(0); setMsg(tt('guinote.swapped')); render(); });
      for (const k of cantables(0)) addBtn(tt('guinote.btnCante', { p: k === G.trump ? 40 : 20, suit: SUITS[k] }), () => { const p = doCante(0, k); setMsg(tt('guinote.youCante', { p, suit: SUITS[k] })); render(); });
    }
  }
  function addBtn(t, f) { const x = document.createElement('button'); x.className = 't-btn'; x.textContent = t; x.onclick = f; $('btns').appendChild(x); }
  function play0(c) { if (G.waiting) { const r = G.waiting; G.waiting = null; r(c); } }

  /* ---------- Partida ---------- */
  function newDeck() {
    const d = []; for (let s = 0; s < 4; s++) for (const n of NUMS) d.push({ s, n });
    for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  async function playHand(token) {
    const seats = mode === 4 ? [0, 1, 2, 3] : [0, 2];
    const deck = newDeck(), hands = {};
    for (const s of seats) hands[s] = deck.splice(0, 5);
    G = { seats, hands, stock: deck, trumpCard: deck[deck.length - 1], trump: deck[deck.length - 1].s, trick: [], seen: new Set(),
          card: [0, 0], cante: [0, 0], last: [0, 0], cantado: {}, waiting: null, canAct: false, turnSeat: -1, win: -1 };
    dealerIdx = (dealerIdx + 1) % seats.length;
    let leader = seats[(dealerIdx + 1) % seats.length], canAct = false;
    $('menu').hidden = true; $('end').hidden = true;
    render(); setMsg(tt('guinote.dealt', { suit: SUITS[G.trump] })); await sleep(900);
    while (G.hands[leader].length) {
      G.trick = []; G.win = -1;
      let seat = leader;
      for (let i = 0; i < seats.length; i++) {
        if (token !== run) return;
        G.turnSeat = seat; let card;
        if (seat === 0) {
          G.canAct = canAct && i === 0; G.waiting = true;
          setMsg(tt(i === 0 ? 'guinote.yourLead' : 'guinote.yourTurn')); render();
          card = await new Promise(r => { G.waiting = r; });
          G.canAct = false; if (token !== run) return;
        } else {
          setMsg(tt('guinote.turn', { who: lc(who(seat)), Who: who(seat) })); render(); await sleep(650);
          if (token !== run) return;
          if (canAct && i === 0) {
            if (canSwap(seat)) { doSwap(seat); setMsg(tt('guinote.aiSwap', { Who: who(seat) })); render(); await sleep(1100); }
            for (const k of cantables(seat)) { const p = doCante(seat, k); setMsg(tt('guinote.aiCante', { Who: who(seat), p, suit: SUITS[k] })); render(); await sleep(1500); }
          }
          card = aiPlay(seat);
        }
        G.hands[seat].splice(G.hands[seat].indexOf(card), 1);
        G.trick.push({ seat, card }); G.seen.add(card.s + '-' + card.n);
        G.waiting = null; render();
        seat = next(seat);
      }
      const w = bestOf(G.trick).seat; G.win = w; G.turnSeat = -1;
      G.card[team(w)] += G.trick.reduce((a, t) => a + pts(t.card), 0);
      setMsg(w === 0 ? tt('guinote.trickYou') : tt('guinote.trickWho', { Who: who(w) })); render(); await sleep(1300);
      if (token !== run) return;
      G.trick = []; G.win = -1;
      if (G.stock.length) { let s = w; for (let i = 0; i < seats.length; i++) { G.hands[s].push(G.stock.shift()); s = next(s); } }
      if (!G.hands[w].length) G.last[team(w)] = 10;
      leader = w; canAct = true; render();
    }
    endHand();
  }
  function endHand() {
    const t = [0, 1].map(k => G.card[k] + G.cante[k] + G.last[k]);
    total[0] += t[0]; total[1] += t[1];
    const nm = mode === 4 ? [tt('guinote.nosotros'), tt('guinote.ellos')] : [tt('guinote.who.you'), tt('guinote.who.machine')];
    const over = (total[0] >= 101 || total[1] >= 101) && total[0] !== total[1];
    const row = k => tt('guinote.row', { name: nm[k], cards: G.card[k], cante: G.cante[k], last: G.last[k], total: t[k], sum: total[k] });
    $('end-body').innerHTML = row(0) + '<br>' + row(1);
    if (over) { const w = total[0] > total[1] ? 0 : 1; $('end-title').textContent = tt(w === 0 ? (mode === 4 ? 'guinote.winTeam' : 'guinote.winSolo') : (mode === 4 ? 'guinote.loseTeam' : 'guinote.loseSolo')); $('b-next').textContent = tt('guinote.nueva'); G.over = true; }
    else { $('end-title').textContent = t[0] > t[1] ? tt('guinote.handFor', { name: nm[0] }) : t[0] < t[1] ? tt('guinote.handFor', { name: nm[1] }) : tt('guinote.handTie'); $('b-next').textContent = tt('guinote.siguiente'); G.over = false; }
    setMsg(tt('guinote.endHand')); $('end').hidden = false;
  }
  function startMatch() { total = [0, 0]; dealerIdx = -1; run++; G = null; playHand(run); }

  /* ---------- Menús ---------- */
  const mark = () => document.querySelectorAll('#seg-mode button').forEach(b => b.classList.toggle('on', +b.dataset.v === mode));
  document.querySelectorAll('#seg-mode button').forEach(b => b.onclick = () => { mode = +b.dataset.v; store.set('mode', mode); mark(); });
  $('b-play').onclick = startMatch;
  $('b-menu').onclick = () => { $('b-cancel').hidden = !G; $('menu').hidden = false; };
  $('b-cancel').onclick = () => $('menu').hidden = true;
  $('b-rules').onclick = () => $('rules').hidden = false;
  $('b-rules-ok').onclick = () => $('rules').hidden = true;
  $('b-next').onclick = () => { if (G && G.over) startMatch(); else { run++; playHand(run); } };
  mark(); initDecks();
  window.__g = { get G() { return G; }, get total() { return total; } };
})();
