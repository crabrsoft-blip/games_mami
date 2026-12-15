/* Silencio global: lo controla el botón 🔊/🔇 de la barra superior de la aplicación.
   Se carga la primera en cada juego y deja mudos Web Audio y los elementos <audio>/<video>. */
(function () {
  var KEY = 'mute', muted = false, gains = [], media = [];
  try { muted = localStorage.getItem(KEY) === '1'; } catch (e) {}
  function apply() {
    gains.forEach(function (g) { try { g.gain.value = muted ? 0 : 1; } catch (e) {} });
    [].forEach.call(document.querySelectorAll('audio,video'), function (m) { if (media.indexOf(m) < 0) media.push(m); });
    media.forEach(function (m) { try { m.muted = muted; } catch (e) {} });
  }
  ['AudioContext', 'webkitAudioContext'].forEach(function (name) {
    var O = window[name]; if (!O) return;
    function P() {
      var c = new (Function.prototype.bind.apply(O, [null].concat([].slice.call(arguments))))();
      try {
        var g = c.createGain(); g.gain.value = muted ? 0 : 1; g.connect(c.destination);
        Object.defineProperty(c, 'destination', { value: g, configurable: true }); gains.push(g);
      } catch (e) {}
      return c;
    }
    P.prototype = O.prototype; window[name] = P;
  });
  var play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (media.indexOf(this) < 0) media.push(this);
    this.muted = muted; return play.apply(this, arguments);
  };
  window.addEventListener('storage', function (e) { if (e.key === KEY) { muted = e.newValue === '1'; apply(); } });
  document.addEventListener('DOMContentLoaded', apply);
  window.GameMute = { get: function () { return muted; }, set: function (v) { muted = !!v; apply(); } };
})();
