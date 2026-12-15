/* Traducciones: carga idiomas/<código>.json y ofrece t(clave, {parámetros}).
   Uso en HTML:  data-i18n="clave"  data-i18n-html="clave_html"  data-i18n-attr="aria-label:clave;title:clave2"
   Uso en JS:    I18N.ready.then(() => ...)   I18N.t('clave', { n: 3 })   I18N.onChange(fn) */
(() => {
  const ROOT = new URL('../../', document.currentScript.src).href;
  const KEY = 'lang', de = document.documentElement;
  const st = document.createElement('style');
  st.textContent = 'html.i18n-wait body{visibility:hidden}';
  document.head.appendChild(st); de.classList.add('i18n-wait');
  const done = () => de.classList.remove('i18n-wait');
  setTimeout(done, 2500);

  let langs = [{ code: 'es', name: 'Español' }], lang = 'es', dict = {}, base = {}, plural = new Intl.PluralRules('es');
  const listeners = [];
  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
  const json = async u => (await fetch(u)).json();

  function pick() {
    const codes = langs.map(l => l.code);
    const q = new URLSearchParams(location.search).get('lang');
    if (q && codes.includes(q)) return q;
    const s = get(KEY); if (s && codes.includes(s)) return s;
    for (const n of navigator.languages || [navigator.language || 'es']) {
      const c = String(n).toLowerCase().split('-')[0]; if (codes.includes(c)) return c;
    }
    return 'es';
  }
  async function load(code) {
    lang = code; plural = new Intl.PluralRules(code);
    if (!Object.keys(base).length) { try { base = await json(ROOT + 'idiomas/es.json'); } catch (e) {} }
    try { dict = code === 'es' ? base : await json(ROOT + 'idiomas/' + code + '.json'); } catch (e) { dict = {}; }
    de.lang = code;
  }
  const raw = (k, cat) => {
    for (const d of [dict, base]) for (const x of [cat && k + '_' + cat, cat && k + '_other', k]) if (x && d[x] !== undefined) return d[x];
  };
  const has = k => raw(k) !== undefined || raw(k, 'other') !== undefined;
  function t(k, p) {
    let s = raw(k, p && p.n !== undefined ? plural.select(p.n) : null);
    if (s === undefined) return k;
    return p ? s.replace(/\{(\w+)\}/g, (m, n) => p[n] !== undefined ? p[n] : m) : s;
  }
  function apply(root = document) {
    root.querySelectorAll('[data-i18n]').forEach(e => { if (has(e.dataset.i18n)) e.textContent = t(e.dataset.i18n); });
    root.querySelectorAll('[data-i18n-html]').forEach(e => { if (has(e.dataset.i18nHtml)) e.innerHTML = t(e.dataset.i18nHtml); });
    root.querySelectorAll('[data-i18n-attr]').forEach(e => e.dataset.i18nAttr.split(';').forEach(p => {
      const [a, k] = p.split(':'); if (a && k && has(k)) e.setAttribute(a, t(k));
    }));
  }
  async function setLang(code) {
    put(KEY, code); await load(code); apply(); listeners.forEach(f => { try { f(code); } catch (e) {} });
  }
  const ready = (async () => {
    try { langs = await json(ROOT + 'idiomas/idiomas.json'); } catch (e) {}
    await load(pick()); apply(); done();
  })();
  window.I18N = { ready, t, has, apply, setLang, onChange: f => listeners.push(f), get lang() { return lang; }, get langs() { return langs; } };
})();
