/* Entrada común para arcade: flechas del teclado, deslizar el dedo y cruceta. on(dir) con dir 'u','d','l','r' */
window.ArcadeInput = {
  attach: function (target, dpadEl, on) {
    var map = { ArrowUp: 'u', ArrowDown: 'd', ArrowLeft: 'l', ArrowRight: 'r', w: 'u', s: 'd', a: 'l', d: 'r' };
    window.addEventListener('keydown', function (e) { var k = map[e.key]; if (k) { e.preventDefault(); on(k); } });
    var sx, sy, t0;
    target.addEventListener('pointerdown', function (e) { sx = e.clientX; sy = e.clientY; t0 = 1; });
    target.addEventListener('pointermove', function (e) {
      if (!t0) return; var dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 24 || Math.abs(dy) > 24) { on(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); sx = e.clientX; sy = e.clientY; }
    });
    ['pointerup', 'pointercancel'].forEach(function (n) { target.addEventListener(n, function () { t0 = 0; }); });
    if (dpadEl) [].forEach.call(dpadEl.querySelectorAll('button'), function (b) {
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); on(b.dataset.d); });
    });
  }
};
