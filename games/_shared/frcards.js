/* Cartas de baraja francesa: crea el elemento de cada carta. Una carta es { r: 1..13, s: 0..3, up: bool, el } */
window.FrCards = (function () {
  var SYM = ['♠', '♥', '♦', '♣'], RED = [0, 1, 1, 0], RK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function make(c) {
    var e = document.createElement('div'); e.className = 'fc' + (RED[c.s] ? ' red' : '');
    e.innerHTML = '<b class="rk">' + RK[c.r] + '</b><i class="su">' + SYM[c.s] + '</i><span class="mid">' + SYM[c.s] + '</span>';
    c.el = e; c.up = false; return e;
  }
  function setUp(c, v) { c.up = v; c.el.classList.toggle('up', v); }
  return { SYM: SYM, RED: RED, RK: RK, make: make, setUp: setUp, name: function (c) { return RK[c.r] + SYM[c.s]; } };
})();
