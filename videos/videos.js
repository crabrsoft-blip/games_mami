/* Visor de vídeos de YouTube. Los canales salen de canales.json (en esta misma carpeta).
   Lista de vídeos: feed público de YouTube a través de rss2json; si falla, se usa el reproductor de lista de YouTube. */
(() => {
  const $ = id => document.getElementById(id);
  const t = (k, p) => (window.I18N ? I18N.t(k, p) : k);
  const EMBED = 'https://www.youtube-nocookie.com/embed/';
  let fuentes = [], idx = 0, vids = [], cur = '', seq = 0, estadoKey = null;

  const isAndroid = /Android/i.test(navigator.userAgent);
  /* En Android, la dirección «intent» abre directamente la app de YouTube (y si no está, la web). */
  function ytLink(webUrl) {
    if (!isAndroid) return webUrl;
    const u = new URL(webUrl);
    return 'intent://' + u.host + u.pathname + u.search + '#Intent;scheme=https;package=com.google.android.youtube;S.browser_fallback_url=' + encodeURIComponent(webUrl) + ';end';
  }
  function setLink(webUrl) { const a = $('yt'); if (!webUrl) { a.hidden = true; return; } a.href = ytLink(webUrl); a.hidden = false; }
  function setEstado(txt, err) { $('estado').textContent = txt; $('estado').classList.toggle('err', !!err); }

  /* identificador de la lista de «subidas» de un canal (UC… → UU…) */
  const subidas = id => 'UU' + id.slice(2);
  function validar(f) {
    if (f.tipo === 'playlist') return /^[\w-]{6,}$/.test(f.id);   /* las listas pueden tener identificadores cortos */
    return /^UC[\w-]{22}$/.test(f.id);
  }
  const listaId = f => f.tipo === 'playlist' ? f.id : subidas(f.id);
  const webLista = f => f.tipo === 'playlist' ? 'https://www.youtube.com/playlist?list=' + f.id : 'https://www.youtube.com/channel/' + f.id;

  function play(id, auto) {
    cur = id;
    $('frame').src = EMBED + id + '?rel=0' + (auto ? '&autoplay=1' : '');
    document.querySelectorAll('.vid').forEach(b => b.classList.toggle('on', b.dataset.v === id));
    setLink('https://www.youtube.com/watch?v=' + id);
    if (auto) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function reproductorLista(f) {       /* respaldo: el propio reproductor de YouTube con la lista entera */
    $('frame').src = EMBED + 'videoseries?list=' + encodeURIComponent(listaId(f)) + '&rel=0';
    setLink(webLista(f));
  }

  async function elegir(i) {
    idx = (i + fuentes.length) % fuentes.length;
    const f = fuentes[idx], mi = ++seq;
    $('sel').value = idx; $('lista').innerHTML = ''; $('frame').src = 'about:blank'; setLink(null); vids = []; cur = '';
    try { localStorage.setItem('vid.last', String(idx)); } catch (e) {}
    if (!navigator.onLine) { setEstado(t('vid.sinConexion'), true); return; }
    if (!validar(f)) { setEstado(t('vid.idMal', { name: f.nombre }), true); return; }
    setEstado(t('vid.cargando', { name: f.nombre }));
    try {
      const feed = 'https://www.youtube.com/feeds/videos.xml?' + (f.tipo === 'playlist' ? 'playlist_id=' : 'channel_id=') + f.id;
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 12000);
      const r = await fetch('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(feed), { signal: ctl.signal });
      clearTimeout(to);
      const d = await r.json();
      if (mi !== seq) return;
      if (d.status !== 'ok' || !d.items || !d.items.length) throw new Error('sin vídeos');
      vids = d.items.map(it => { const m = /[?&]v=([\w-]{11})/.exec(it.link || ''); return m && { id: m[1], title: it.title || '' }; }).filter(Boolean);
      if (!vids.length) throw new Error('sin vídeos');
      setEstado(t('vid.mostrando', { n: vids.length, name: f.nombre }));
      const box = $('lista');
      vids.forEach(v => {
        const b = document.createElement('button'); b.className = 'vid'; b.dataset.v = v.id;
        const im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.src = 'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg';
        const sp = document.createElement('span'); sp.textContent = v.title;
        b.append(im, sp); b.onclick = () => play(v.id, true); box.appendChild(b);
      });
      play(vids[0].id, false);
    } catch (e) {
      if (mi !== seq) return;
      setEstado(t('vid.sinLista'), true);   /* la lista no se pudo leer: se muestra el reproductor de lista de YouTube */
      reproductorLista(f);
    }
  }

  async function init() {
    try { await I18N.ready; } catch (e) {}
    try { fuentes = (await (await fetch('canales.json', { cache: 'no-cache' })).json()).fuentes || []; } catch (e) { fuentes = []; }
    if (!fuentes.length) { setEstado(t('vid.vacio'), true); return; }
    fuentes.forEach((f, i) => { const o = document.createElement('option'); o.value = i; o.textContent = (f.tipo === 'playlist' ? '📋 ' : '📺 ') + f.nombre; $('sel').appendChild(o); });
    $('sel').onchange = () => elegir(Number($('sel').value));
    $('prev').onclick = () => elegir(idx - 1);
    $('next').onclick = () => elegir(idx + 1);
    window.addEventListener('online', () => elegir(idx));
    let start = parseInt(new URLSearchParams(location.search).get('c'), 10);
    if (isNaN(start)) { try { start = parseInt(localStorage.getItem('vid.last'), 10); } catch (e) {} }
    elegir(isNaN(start) || start < 0 || start >= fuentes.length ? 0 : start);
    if (window.I18N) I18N.onChange(() => { /* mantiene los textos del estado al cambiar de idioma */ const f = fuentes[idx]; if (f && vids.length) setEstado(t('vid.mostrando', { n: vids.length, name: f.nombre })); });
  }
  init();
})();
