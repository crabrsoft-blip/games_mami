/* Traduce los textos que el juego original dibuja en el canvas (están escritos en inglés dentro del código). */
(function () {
  var EX = [["The objective in BounceIt is to get as", "bounceit.t0"], ["many points possible, by bouncing up.", "bounceit.t1"], ["Different types of powerups fall down", "bounceit.t2"], ["that will help you during your journey.", "bounceit.t3"], ["You can control the ball using your", "bounceit.t4"], ["keyboard, touch screen or accelero-", "bounceit.t5"], ["meter. Press the space bar to use a star", "bounceit.t6"], ["and bounce-boost the ball. On a touch", "bounceit.t7"], ["screen, tap the transparent star in the", "bounceit.t8"], ["center of the screen", "bounceit.t9"], ["Click, touch or press any key to return", "bounceit.t10"], ["to the menu", "bounceit.t11"], ["left", "bounceit.t12"], ["right", "bounceit.t13"], ["star boost", "bounceit.t14"], ["Arrows to move ball, space bar for star boost", "bounceit.t15"], ["Start Game", "bounceit.t16"], ["Instructions", "bounceit.t17"], ["Accelerometer", "bounceit.t18"], ["Paused", "bounceit.t19"], ["Game Over", "bounceit.t20"], ["Main Menu", "bounceit.t21"], ["Return to Game", "bounceit.t22"]], RX = [["^Highscore: (\\d+)$", "bounceit.r0"], ["^New highscore! (\\d+) points$", "bounceit.r1"], ["^You scored (\\d+) points$", "bounceit.r2"], ["^v(\\S+) - By (.+), (\\d{4})$", "bounceit.r3"]], map = {};
  EX.forEach(function (p) { map[p[0]] = p[1]; });
  var rx = RX.map(function (p) { return [new RegExp(p[0]), p[1]]; });
  function tr(s) {
    if (typeof s !== 'string' || !s) return s;
    if (map.hasOwnProperty(s)) return I18N.t(map[s]);
    for (var i = 0; i < rx.length; i++) {
      var m = s.match(rx[i][0]);
      if (m) return I18N.t(rx[i][1], { a: m[1], b: m[2], c: m[3] });
    }
    return s;
  }
  var P = CanvasRenderingContext2D.prototype;
  ['fillText', 'strokeText'].forEach(function (n) { var o = P[n]; P[n] = function (t) { arguments[0] = tr(t); return o.apply(this, arguments); }; });
  var mt = P.measureText; P.measureText = function (t) { return mt.call(this, tr(t)); };
})();
