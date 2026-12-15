/* Simon dice: secuencias de colores y sonidos que se alargan poco a poco. Implementación propia. */
(async function () {
  await I18N.ready;
  var $ = function (id) { return document.getElementById(id); };
  var pads = [0, 1, 2, 3].map(function (i) { return $('p' + i); });
  var FREQ = [329.63, 261.63, 220.0, 164.81];
  var TIMES = [[750, 380], [520, 250]];           // [encendido, pausa] ms: pausado / normal
  var st = { sp: 0, snd: true, best: 0 };
  try { var sv = JSON.parse(localStorage.getItem('simon.cfg') || '{}'); for (var k in sv) st[k] = sv[k]; } catch (e) {}
  var seq = [], pos = 0, lives = 3, token = 0, playing = false, over = false, started = false, ac = null;

  function save() { try { localStorage.setItem('simon.cfg', JSON.stringify(st)); } catch (e) {} }
  function ctx() { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {} } if (ac && ac.state === 'suspended') ac.resume(); return ac; }
  function tone(f, ms, type) {
    if (!st.snd) return; var a = ctx(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type || 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.35, t + .03); g.gain.setValueAtTime(.35, t + ms / 1000 - .08); g.gain.linearRampToValueAtTime(0, t + ms / 1000);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + ms / 1000 + .02);
  }
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function msg(key, p) { $('msg').textContent = I18N.t(key, p); }
  function hud() {
    $('round').textContent = Math.max(0, seq.length - (playing || !started ? 0 : 0)); $('best').textContent = st.best;
    $('lives').textContent = new Array(lives + 1).join('❤') + new Array(4 - lives).join('♡');
  }
  function lock(on) { $('simon').classList.toggle('lock', on); $('btn-rep').disabled = on || over || !seq.length; }
  async function flash(k, ms) {
    pads[k].classList.add('on'); tone(FREQ[k], ms); await wait(ms); pads[k].classList.remove('on');
  }
  async function show() {
    var my = ++token; playing = true; lock(true); $('ico').textContent = '👀'; msg('simon.mira'); pos = 0;
    await wait(700);
    for (var i = 0; i < seq.length; i++) {
      if (my !== token) return;
      await flash(seq[i], TIMES[st.sp][0]); await wait(TIMES[st.sp][1]);
    }
    if (my !== token) return;
    playing = false; lock(false); $('ico').textContent = '👆'; msg('simon.turno', { n: seq.length });
  }
  function next() { seq.push((Math.random() * 4) | 0); hud(); show(); }
  function newGame() { token++; seq = []; lives = 3; over = false; started = true; $('ov').hidden = true; ctx(); next(); }

  function press(k) {
    if (playing || over || !started) return;
    flash(k, 260);
    if (seq[pos] === k) {
      pos++;
      if (pos === seq.length) {
        if (seq.length > st.best) { st.best = seq.length; save(); }
        hud(); lock(true); playing = true; $('ico').textContent = '😊'; msg('simon.bien');
        setTimeout(function () { if (!over) next(); }, 1300);
      }
    } else {
      lives--; hud(); playing = true; lock(true); $('ico').textContent = '😕';
      tone(110, 600, 'sawtooth');
      if (lives <= 0) { over = true; setTimeout(function () { gameOver(); }, 900); }
      else { msg('simon.fallo'); setTimeout(show, 1700); }
    }
  }
  function gameOver() {
    var n = seq.length - 1; $('ico').textContent = '🎵';
    $('ov-title').textContent = '🎵 ' + I18N.t('simon.fin'); $('ov-text').textContent = I18N.t('simon.fin_txt', { n: Math.max(0, n) });
    $('btn-play').textContent = I18N.t('compartido.jugarOtra'); $('btn-close').hidden = true; $('ov').hidden = false; lock(true);
  }
  pads.forEach(function (b, k) { b.addEventListener('pointerdown', function (e) { e.preventDefault(); press(k); }); });
  document.addEventListener('keydown', function (e) { var m = { '1': 0, '2': 1, '3': 2, '4': 3, g: 0, r: 1, y: 2, b: 3 }[e.key.toLowerCase()]; if (m !== undefined) press(m); });
  $('btn-rep').addEventListener('click', function () { if (!playing && !over && seq.length) show(); });

  function ovRefresh() {
    [].forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.classList.toggle('sel', +b.dataset.sp === st.sp); });
    $('btn-snd').textContent = I18N.t(st.snd ? 'simon.sonidoOn' : 'simon.sonidoOff');
  }
  [].forEach.call(document.querySelectorAll('[data-sp]'), function (b) { b.addEventListener('click', function () { st.sp = +b.dataset.sp; save(); ovRefresh(); }); });
  $('btn-snd').addEventListener('click', function () { st.snd = !st.snd; save(); ovRefresh(); if (st.snd) tone(FREQ[0], 250); });
  $('btn-play').addEventListener('click', newGame);
  $('btn-close').addEventListener('click', function () { $('ov').hidden = true; });
  $('btn-menu').addEventListener('click', function () {
    $('ov-title').textContent = '🎵 Simon dice'; $('ov-text').textContent = I18N.t('simon.ayuda');
    $('btn-play').textContent = I18N.t(started && !over ? 'compartido.reiniciar' : 'compartido.jugar');
    $('btn-close').hidden = !started || over; ovRefresh(); $('ov').hidden = false;
  });
  I18N.onChange(function () { ovRefresh(); if (!started) $('msg').textContent = ''; });
  hud(); lock(true); ovRefresh();
})();
