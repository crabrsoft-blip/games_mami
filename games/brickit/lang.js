/* Traduce los textos que el juego original dibuja en el canvas (están escritos en inglés dentro del código). */
(function () {
  var EX = [["The objective in BrickIt is to clear all colored", "brickit.t0"], ["bricks in each level.", "brickit.t1"], ["Bricks are cleared when you hit them with the ball.", "brickit.t2"], ["You can control the pad using your keyboard,", "brickit.t3"], ["mouse or touch screen. On a touch screen, touch the", "brickit.t4"], ["left or right side of the field to move the pad,", "brickit.t5"], ["and in the middle to release the ball.", "brickit.t6"], ["Click, touch or press any key to return to the menu.", "brickit.t7"], ["Start Game", "brickit.t8"], ["Instructions", "brickit.t9"], ["Sound FX [s]", "brickit.t10"], ["MOVE LEFT", "brickit.t11"], ["MOVE RIGHT", "brickit.t12"], ["Main Menu", "brickit.t13"], ["Return to Game", "brickit.t14"], ["Paused", "brickit.t15"], ["Congratulations!", "brickit.t16"], ["You're A Winner!", "brickit.t17"], ["Game Over", "brickit.t18"], ["Invasion from Space", "brickit.t19"], ["The Journey Begins", "brickit.t20"], ["Ziltoid Attacks", "brickit.t21"], ["Battle in Outer Space", "brickit.t22"], ["All Your Base Are Belong to Us", "brickit.t23"], ["Asteroid Belt", "brickit.t24"], ["Smile!", "brickit.t25"], ["Fort HCNOP", "brickit.t26"], ["Four Elements", "brickit.t27"], ["Key to the Universe", "brickit.t28"], ["Encapsulated", "brickit.t29"], ["Mac Man", "brickit.t30"], ["Battering Ram", "brickit.t31"], ["7-Segment Display", "brickit.t32"], ["The Joker", "brickit.t33"], ["Candy", "brickit.t34"], ["Force Field", "brickit.t35"], ["Totem", "brickit.t36"], ["Unprotected Areas", "brickit.t37"], ["Randomized Confetti Finale", "brickit.t38"]], RX = [["^Level: (\\d+)\\s+Lives: (\\d+)\\s+Score: (\\d+)$", "brickit.r0"], ["^Level (\\d+)$", "brickit.r1"], ["^Proceed to level (\\d+)$", "brickit.r2"], ["^You scored (\\d+) points$", "brickit.r3"], ["^v(\\S+) - By (.+), (\\d{4})$", "brickit.r4"]], map = {};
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
