/* Escala una zona de juego de tamaño fijo (W×H) para que ocupe la pantalla sin barras.
   Los juegos originales calculan la posición del ratón/dedo con coordenadas de página;
   __mx/__my las convierten a coordenadas del juego teniendo en cuenta la escala. */
(function () {
  var box, canvasSel, W, H, S = 1;
  function fit() {
    var s = Math.min((window.innerWidth - 20) / W, (window.innerHeight - 20) / H);   // 10 px de margen para que se vea el marco
    S = s; box.style.transform = 'scale(' + s + ')';
  }
  window.ScaleFit = {
    init: function (el, w, h, sel) {
      box = el; W = w; H = h; canvasSel = sel || 'canvas';
      box.style.cssText += ';position:absolute;left:50%;top:50%;width:' + w + 'px;height:' + h + 'px;margin-left:' + (-w / 2) + 'px;margin-top:' + (-h / 2) + 'px;transform-origin:center center';
      window.addEventListener('resize', fit); window.addEventListener('orientationchange', fit); fit();
    }
  };
  window.__mx = function (px) { var c = box.querySelector(canvasSel), r = c.getBoundingClientRect(); return (px - r.left) / S; };
  window.__my = function (py) { var c = box.querySelector(canvasSel), r = c.getBoundingClientRect(); return (py - r.top) / S; };
})();
