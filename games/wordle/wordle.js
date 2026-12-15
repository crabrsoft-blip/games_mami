/* Wordle en español. Implementación propia para esta app; las listas de palabras proceden de
   danielrouco/wordle y JorgeDuenasLerin/diccionario-espanol-txt (ver créditos). */
(async function () {
  await I18N.ready;
  var W = window.WORDLE_WORDS, split = function (s) { return s ? s.split(' ') : []; };
  var LISTS = { common: split(W.common), dict: split(W.dict) };
  var VALID = {}; [W.common, W.dict, W.extra].forEach(function (s) { split(s).forEach(function (w) { VALID[w] = 1; }); });
  var $ = function (id) { return document.getElementById(id); };
  var ROWS = ['qwertyuiop', 'asdfghjklñ', '*zxcvbnm<'];
  var gridEl = $('grid'), kb = $('kb'), ov = $('ov'), msg = $('msg');
  var mode = localStorage.getItem('wordle.mode') === 'dict' ? 'dict' : 'common';
  var tiles = [], keys = {}, secret, row, cur, over, msgT;

  for (var i = 0; i < 30; i++) { var t = document.createElement('div'); t.className = 'tile'; gridEl.appendChild(t); tiles.push(t); }
  ROWS.forEach(function (r) {
    var d = document.createElement('div'); d.className = 'kr';
    r.split('').forEach(function (c) {
      var b = document.createElement('button'); b.className = 'k';
      if (c === '*') { b.classList.add('wide'); b.textContent = '↵'; b.dataset.k = 'Enter'; b.setAttribute('aria-label', 'Enter'); }
      else if (c === '<') { b.classList.add('wide'); b.textContent = '⌫'; b.dataset.k = 'Backspace'; b.setAttribute('aria-label', 'Borrar'); }
      else { b.textContent = c; b.dataset.k = c; keys[c] = b; }
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); press(b.dataset.k); });
      d.appendChild(b);
    });
    kb.appendChild(d);
  });

  function say(text) { msg.textContent = text; msg.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(function () { msg.classList.remove('on'); }, 1800); }
  function setModeButtons() { [].forEach.call(document.querySelectorAll('[data-mode]'), function (b) { b.classList.toggle('sel', b.dataset.mode === mode); }); }

  function newGame() {
    var L = LISTS[mode]; secret = L[(Math.random() * L.length) | 0];
    row = 0; cur = ''; over = false;
    tiles.forEach(function (t) { t.textContent = ''; t.className = 'tile'; });
    Object.keys(keys).forEach(function (k) { keys[k].className = 'k'; });
  }
  function press(k) {
    if (over) return;
    if (k === 'Enter') return submit();
    if (k === 'Backspace') { cur = cur.slice(0, -1); return show(); }
    if (/^[a-zñ]$/.test(k) && cur.length < 5) { cur += k; show(); }
  }
  function show() {
    for (var c = 0; c < 5; c++) { var t = tiles[row * 5 + c]; t.textContent = cur[c] || ''; t.classList.toggle('f', !!cur[c]); }
  }
  function submit() {
    if (cur.length < 5) return say(I18N.t('wordle.corta'));
    if (!VALID[cur]) { say(I18N.t('wordle.noexiste')); shake(); return; }
    var res = score(cur, secret), rank = { x: 0, y: 1, g: 2 };
    for (var c = 0; c < 5; c++) {
      tiles[row * 5 + c].className = 'tile ' + res[c];
      var kk = keys[cur[c]]; if (kk) { var old = kk.classList.contains('g') ? 'g' : kk.classList.contains('y') ? 'y' : kk.classList.contains('x') ? 'x' : null; if (old === null || rank[res[c]] > rank[old]) kk.className = 'k ' + res[c]; }
    }
    if (cur === secret) { over = true; return finish(true); }
    row++; cur = '';
    if (row === 6) { over = true; finish(false); }
  }
  function shake() { for (var c = 0; c < 5; c++) { var t = tiles[row * 5 + c]; t.classList.remove('row-shake'); void t.offsetWidth; t.classList.add('row-shake'); } }
  function score(g, s) {
    var r = ['x', 'x', 'x', 'x', 'x'], left = {}, i;
    for (i = 0; i < 5; i++) { if (g[i] === s[i]) r[i] = 'g'; else left[s[i]] = (left[s[i]] || 0) + 1; }
    for (i = 0; i < 5; i++) if (r[i] !== 'g' && left[g[i]]) { r[i] = 'y'; left[g[i]]--; }
    return r;
  }
  function finish(win) {
    $('ov-title').textContent = win ? '🎉 ' + I18N.t('wordle.gana') : '😕 ' + I18N.t('wordle.pierde');
    $('ov-text').textContent = win ? I18N.t('wordle.gana_txt', { n: row + 1 }) : I18N.t('wordle.pierde_txt', { w: secret.toUpperCase() });
    $('btn-go').textContent = I18N.t('compartido.jugarOtra');
    setTimeout(function () { ov.hidden = false; }, 900);
  }

  [].forEach.call(document.querySelectorAll('[data-mode]'), function (b) {
    b.addEventListener('click', function () { mode = b.dataset.mode; localStorage.setItem('wordle.mode', mode); setModeButtons(); });
  });
  $('btn-go').addEventListener('click', function () { ov.hidden = true; newGame(); });
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !ov.hidden) return;
    var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'Enter' || k === 'Backspace' || /^[a-zñ]$/.test(k)) { e.preventDefault(); press(k); }
  });
  setModeButtons(); newGame();
})();
