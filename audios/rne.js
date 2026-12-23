/* Programas de RNE: buscador de programas → episodios → reproductor.
   La lista de programas es rne.json (la genera build.py a partir de rne_feeds.json). */
(() => {
  const $ = id => document.getElementById(id), { t, https, norm, fmt } = AUD;
  const PAGE = 40;
  let progs = [], shownP = PAGE, shownE = PAGE, items = [], prog = null, newestFirst = true, curUrl = '', loadSeq = 0;
  const au = $('au');

  /* ---------- lista de programas ---------- */
  function renderProgs() {
    const q = norm($('q').value).trim(), words = q.split(/\s+/).filter(Boolean);
    const list = progs.filter(p => words.every(w => p.n.includes(w)));
    $('count').textContent = t('aud.nProgramas', { n: list.length });
    const box = $('progs'); box.innerHTML = '';
    list.slice(0, shownP).forEach(p => {
      const b = document.createElement('button'); b.className = 'row-b';
      const h = document.createElement('b'); h.textContent = p.t; b.appendChild(h);
      if (p.d) { const s = document.createElement('small'); s.className = 'd'; s.textContent = p.d; b.appendChild(s); }
      b.onclick = () => openProg(p); box.appendChild(b);
    });
    $('more-p').hidden = list.length <= shownP;
    $('progs').dataset.n = list.length;
  }
  $('q').oninput = () => { shownP = PAGE; renderProgs(); };
  $('more-p').onclick = () => { shownP += PAGE; renderProgs(); };

  /* ---------- episodios ---------- */
  function parseXml(txt) {
    const doc = new DOMParser().parseFromString(txt, 'text/xml');
    if (doc.querySelector('parsererror')) return null;
    const out = [];
    doc.querySelectorAll('item').forEach(it => {
      const g = n => { const e = it.getElementsByTagName(n)[0]; return e ? e.textContent.trim() : ''; };
      const enc = it.getElementsByTagName('enclosure')[0];
      const url = enc ? enc.getAttribute('url') : '';
      if (!url) return;
      const dur = g('itunes:duration');
      let secs = 0; if (dur) { const p = dur.split(':').map(Number); secs = p.length > 1 ? p.reduce((a, x) => a * 60 + (x || 0), 0) : (p[0] || 0); }
      out.push({ title: g('title'), url: https(url), date: Date.parse(g('pubDate')) || 0, secs });
    });
    return out.length ? out : null;
  }
  async function getText(u, ms = 15000) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
    try { const r = await fetch(u, { signal: ctl.signal }); if (!r.ok) throw new Error(r.status); return await r.text(); }
    finally { clearTimeout(to); }
  }
  async function loadFeed(feed) {
    const rss = https(feed);
    const tries = [u => u, u => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u), u => 'https://corsproxy.io/?' + encodeURIComponent(u)];
    for (const f of tries) {
      try { const r = parseXml(await getText(f(rss))); if (r) return r; } catch (e) {}
    }
    /* último recurso: rss2json (solo devuelve los 10 últimos) */
    try {
      const d = JSON.parse(await getText('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(rss)));
      if (d.status === 'ok' && d.items && d.items.length) {
        return d.items.map(x => ({ title: x.title, url: https((x.enclosure && x.enclosure.link) || ''), date: Date.parse(x.pubDate) || 0, secs: 0 })).filter(x => x.url);
      }
    } catch (e) {}
    return null;
  }
  async function openProg(p) {
    prog = p; items = []; shownE = PAGE; $('qe').value = '';
    $('v-list').hidden = true; $('v-eps').hidden = false; window.scrollTo(0, 0);
    $('ptitle').textContent = p.t; $('eps').innerHTML = ''; $('more-e').hidden = true; $('retry').hidden = true;
    paintOrder();
    if (!navigator.onLine) { setEst(t('aud.sinConexion'), true); $('retry').hidden = false; return; }
    setEst(t('aud.cargandoEp'));
    const my = ++loadSeq, r = await loadFeed(p.r);
    if (my !== loadSeq) return;
    if (!r) { setEst(t('aud.errEp'), true); $('retry').hidden = false; return; }
    items = r; renderEps();
  }
  function setEst(txt, err) { $('estado').textContent = txt; $('estado').classList.toggle('err', !!err); }
  function paintOrder() { $('order').textContent = t(newestFirst ? 'aud.ordenNuevos' : 'aud.ordenAntiguos'); }
  function renderEps() {
    const q = norm($('qe').value).trim().split(/\s+/).filter(Boolean);
    let list = items.filter(e => q.every(w => norm(e.title).includes(w)));
    list = list.slice().sort((a, b) => newestFirst ? b.date - a.date : a.date - b.date);
    setEst(t('aud.nEp', { n: list.length }));
    const box = $('eps'); box.innerHTML = '';
    list.slice(0, shownE).forEach(e => {
      const b = document.createElement('button'); b.className = 'row-b' + (e.url === curUrl ? ' on' : ''); b.dataset.u = e.url;
      const h = document.createElement('b'); h.textContent = e.title || '—'; b.appendChild(h);
      const meta = [e.date ? new Date(e.date).toLocaleDateString(I18N.lang || 'es', { day: 'numeric', month: 'long', year: 'numeric' }) : '', e.secs ? fmt(e.secs) : ''].filter(Boolean).join(' · ');
      if (meta) { const s = document.createElement('small'); s.textContent = meta; b.appendChild(s); }
      b.onclick = () => play(e); box.appendChild(b);
    });
    $('more-e').hidden = list.length <= shownE;
  }
  $('qe').oninput = () => { shownE = PAGE; renderEps(); };
  $('more-e').onclick = () => { shownE += PAGE; renderEps(); };
  $('order').onclick = () => { newestFirst = !newestFirst; paintOrder(); shownE = PAGE; renderEps(); };
  $('retry').onclick = () => prog && openProg(prog);
  $('back').onclick = () => { loadSeq++; $('v-eps').hidden = true; $('v-list').hidden = false; window.scrollTo(0, 0); };

  /* ---------- reproductor ---------- */
  const POS = 'aud.pos';
  const loadPos = () => { try { return JSON.parse(localStorage.getItem(POS) || '{}'); } catch (e) { return {}; } };
  function savePos(force) {
    if (!curUrl || !isFinite(au.duration)) return;
    const m = loadPos();
    if (au.currentTime > 5 && au.currentTime < au.duration - 10) m[curUrl] = Math.floor(au.currentTime); else delete m[curUrl];
    const keys = Object.keys(m); if (keys.length > 300) keys.slice(0, keys.length - 300).forEach(k => delete m[k]);
    try { localStorage.setItem(POS, JSON.stringify(m)); } catch (e) {}
  }
  function play(e) {
    savePos(); curUrl = e.url;
    $('pl').hidden = false; document.body.classList.add('has-pl');
    $('pl-t').textContent = e.title;
    au.src = e.url; const start = loadPos()[e.url] || 0;
    au.onloadedmetadata = () => { if (start) { try { au.currentTime = start; } catch (x) {} } paintTime(); };
    au.play().catch(() => {});
    document.querySelectorAll('#eps .row-b').forEach(b => b.classList.toggle('on', b.dataset.u === e.url));
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: e.title, artist: prog ? prog.t : 'RNE' });
      navigator.mediaSession.setActionHandler('play', () => au.play());
      navigator.mediaSession.setActionHandler('pause', () => au.pause());
      navigator.mediaSession.setActionHandler('seekbackward', () => skip(-15));
      navigator.mediaSession.setActionHandler('seekforward', () => skip(15));
    }
  }
  function skip(d) { if (isFinite(au.duration)) au.currentTime = Math.min(Math.max(0, au.currentTime + d), au.duration); else au.currentTime = Math.max(0, au.currentTime + d); }
  function paintTime() {
    $('pl-cur').textContent = fmt(au.currentTime); $('pl-dur').textContent = isFinite(au.duration) ? fmt(au.duration) : '--:--';
    if (isFinite(au.duration) && au.duration > 0 && !seeking) { $('pl-bar').max = Math.floor(au.duration); $('pl-bar').value = Math.floor(au.currentTime); }
  }
  let seeking = false, lastSave = 0;
  $('pl-bar').oninput = () => { seeking = true; $('pl-cur').textContent = fmt($('pl-bar').value); };
  $('pl-bar').onchange = () => { au.currentTime = Number($('pl-bar').value); seeking = false; };
  $('pl-play').onclick = () => { if (au.paused) au.play().catch(() => {}); else au.pause(); };
  $('pl-back').onclick = () => skip(-15);
  $('pl-fwd').onclick = () => skip(15);
  const paintPlay = () => { const p = au.paused; $('pl-play').textContent = p ? '▶' : '⏸'; const k = p ? 'aud.reproducir' : 'aud.pausa'; $('pl-play').setAttribute('aria-label', t(k)); };
  au.onplay = au.onpause = paintPlay;
  au.ontimeupdate = () => { paintTime(); if (Date.now() - lastSave > 5000) { lastSave = Date.now(); savePos(); } };
  au.onended = () => { savePos(); paintPlay(); };
  au.onerror = () => { $('pl-t').textContent = t('aud.audioError'); };
  window.addEventListener('pagehide', () => savePos());
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') savePos(); });

  async function init() {
    try { await I18N.ready; } catch (e) {}
    try { progs = (await (await fetch('rne.json', { cache: 'no-cache' })).json()).map(x => ({ t: x[0], r: x[1], d: x[2] || '', n: norm(x[0] + ' ' + (x[2] || '')) })); } catch (e) { progs = []; }
    if (!progs.length) { $('count').textContent = t('aud.noRne'); $('count').classList.add('err'); return; }
    renderProgs(); paintPlay();
    if (window.I18N) I18N.onChange(() => { paintOrder(); paintPlay(); renderProgs(); if (items.length) renderEps(); });
  }
  init();
})();
