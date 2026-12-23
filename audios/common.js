/* Utilidades comunes de la sección de audios */
window.AUD = (() => {
  const t = (k, p) => (window.I18N ? I18N.t(k, p) : k);
  const isAndroid = /Android/i.test(navigator.userAgent);
  const https = u => String(u || '').replace(/^http:\/\//i, 'https://');
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const fmt = s => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  /* en Android, la dirección «intent» abre la app indicada (y, si no está, la web) */
  function appLink(webUrl, pkg) {
    if (!isAndroid) return webUrl;
    const u = new URL(webUrl);
    return 'intent://' + u.host + u.pathname + u.search + '#Intent;scheme=https;package=' + pkg + ';S.browser_fallback_url=' + encodeURIComponent(webUrl) + ';end';
  }
  return { t, https, norm, fmt, appLink, isAndroid };
})();
