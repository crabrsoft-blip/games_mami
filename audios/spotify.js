/* Podcasts de Spotify: reproductor incrustado oficial + botón para abrir la app. Lista en spotify.json */
(() => {
  const $ = id => document.getElementById(id), { t, appLink } = AUD;
  let lista = [], idx = 0;
  function parse(url) {
    const m = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(show|episode|playlist|album|track|artist)\/([A-Za-z0-9]+)/.exec(String(url || ''));
    return m ? { tipo: m[1], id: m[2] } : null;
  }
  function elegir(i) {
    idx = (i + lista.length) % lista.length;
    const p = lista[idx], s = parse(p.url);
    $('sel').value = idx;
    try { localStorage.setItem('aud.sp.last', String(idx)); } catch (e) {}
    if (!s) { $('frame').src = 'about:blank'; $('open').hidden = true; $('estado').textContent = t('aud.spInvalido', { name: p.nombre }); $('estado').classList.add('err'); return; }
    $('estado').classList.remove('err'); $('estado').textContent = '';
    const corto = s.tipo === 'episode' || s.tipo === 'track';
    $('frame').style.height = (corto ? 152 : 352) + 'px';
    if (!navigator.onLine) { $('frame').src = 'about:blank'; $('estado').textContent = t('aud.sinConexion'); $('estado').classList.add('err'); }
    else $('frame').src = 'https://open.spotify.com/embed/' + s.tipo + '/' + s.id;
    const web = 'https://open.spotify.com/' + s.tipo + '/' + s.id;
    $('open').href = appLink(web, 'com.spotify.music'); $('open').hidden = false;
  }
  async function init() {
    try { await I18N.ready; } catch (e) {}
    try { lista = (await (await fetch('spotify.json', { cache: 'no-cache' })).json()).podcasts || []; } catch (e) { lista = []; }
    if (!lista.length) { $('estado').textContent = t('aud.spVacio'); $('estado').classList.add('err'); return; }
    lista.forEach((p, i) => { const o = document.createElement('option'); o.value = i; o.textContent = '🎵 ' + p.nombre; $('sel').appendChild(o); });
    $('sel').onchange = () => elegir(Number($('sel').value));
    $('prev').onclick = () => elegir(idx - 1); $('next').onclick = () => elegir(idx + 1);
    window.addEventListener('online', () => elegir(idx));
    let s = parseInt(new URLSearchParams(location.search).get('s'), 10);
    if (isNaN(s)) { try { s = parseInt(localStorage.getItem('aud.sp.last'), 10); } catch (e) {} }
    elegir(isNaN(s) || s < 0 || s >= lista.length ? 0 : s);
  }
  init();
})();
