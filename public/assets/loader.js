/* Flor de Lótus — loader do mascote pulando com sushi.
   Mostra no carregamento e nas transições landing/cadastro/cardápio.
   Se algo falhar, o timeout de segurança remove o loader. */
(function () {
  'use strict';
  if (window.__flLoader) return;
  window.__flLoader = true;

  var SVG =
    '<svg viewBox="0 0 200 200" width="170" height="170" aria-hidden="true">' +
    /* pétalas das costas (asas de orquídea) */
    '<g fill="#f8bbd0" opacity="0.95">' +
    '<ellipse cx="52" cy="86" rx="30" ry="46" transform="rotate(-32 52 86)"/>' +
    '<ellipse cx="148" cy="86" rx="30" ry="46" transform="rotate(32 148 86)"/>' +
    '</g><g fill="#f48fb1">' +
    '<ellipse cx="66" cy="98" rx="20" ry="36" transform="rotate(-22 66 98)"/>' +
    '<ellipse cx="134" cy="98" rx="20" ry="36" transform="rotate(22 134 98)"/>' +
    '</g>' +
    /* corpo */
    '<ellipse cx="100" cy="128" rx="30" ry="42" fill="#f8bbd0"/>' +
    '<ellipse cx="100" cy="140" rx="19" ry="30" fill="#fce4ec"/>' +
    /* perninhas */
    '<path d="M82 164 q-12 12 -22 12" stroke="#ec407a" stroke-width="7" fill="none" stroke-linecap="round"/>' +
    '<path d="M118 164 q12 12 22 12" stroke="#ec407a" stroke-width="7" fill="none" stroke-linecap="round"/>' +
    /* bracinhos segurando o temaki */
    '<path d="M76 118 q-16 14 -8 30" stroke="#ec407a" stroke-width="8" fill="none" stroke-linecap="round"/>' +
    '<path d="M124 118 q16 14 8 30" stroke="#ec407a" stroke-width="8" fill="none" stroke-linecap="round"/>' +
    /* temaki */
    '<g><path d="M76 128 L124 128 L100 178 Z" fill="#263238"/>' +
    '<ellipse cx="100" cy="128" rx="24" ry="9" fill="#fff8e1"/>' +
    '<circle cx="90" cy="126" r="7" fill="#ff8a65"/><circle cx="104" cy="124" r="7" fill="#f48fb1"/>' +
    '<circle cx="114" cy="128" r="5" fill="#a5d6a7"/><circle cx="97" cy="130" r="4" fill="#ffcc80"/></g>' +
    /* cabeça triangular da mantis */
    '<path d="M100 96 L68 58 Q100 40 132 58 Z" fill="#f8bbd0"/>' +
    /* pétalas na cabeça */
    '<g fill="#f48fb1"><ellipse cx="72" cy="52" rx="10" ry="18" transform="rotate(-28 72 52)"/>' +
    '<ellipse cx="128" cy="52" rx="10" ry="18" transform="rotate(28 128 52)"/>' +
    '<ellipse cx="100" cy="40" rx="11" ry="19"/></g>' +
    /* anteninhas */
    '<path d="M88 46 q-10 -20 -24 -26" stroke="#ec407a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<path d="M112 46 q10 -20 24 -26" stroke="#ec407a" stroke-width="4" fill="none" stroke-linecap="round"/>' +
    '<circle cx="63" cy="19" r="5" fill="#f48fb1"/><circle cx="137" cy="19" r="5" fill="#f48fb1"/>' +
    /* olhinhos */
    '<ellipse cx="84" cy="66" rx="9" ry="12" fill="#4a1428"/><ellipse cx="116" cy="66" rx="9" ry="12" fill="#4a1428"/>' +
    '<circle cx="87" cy="61" r="3.4" fill="#fff"/><circle cx="119" cy="61" r="3.4" fill="#fff"/>' +
    /* bochechas e boquinha */
    '<circle cx="74" cy="80" r="6" fill="#f48fb1" opacity="0.75"/><circle cx="126" cy="80" r="6" fill="#f48fb1" opacity="0.75"/>' +
    '<path d="M94 82 q6 6 12 0" stroke="#ad1457" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
    '</svg>';

  var el = document.createElement('div');
  el.id = 'fl-loader';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'Carregando Flor de Lótus');
  el.innerHTML =
    '<div class="fl-stage" aria-hidden="true"><div class="fl-shadow"></div>' +
    '<div class="fl-mascot">' + SVG + '</div></div>' +
    '<div class="fl-brand" aria-hidden="true">Flor de <em>Lótus</em></div>' +
    '<div class="fl-dots" aria-hidden="true"><span></span><span></span><span></span></div>';
  (document.body || document.documentElement).appendChild(el);

  var shownAt = Date.now();
  var hidden = false;
  function hide() {
    if (hidden) return;
    hidden = true;
    var wait = Math.max(0, 600 - (Date.now() - shownAt));
    setTimeout(function () {
      el.classList.add('fl-hide');
      setTimeout(function () { el.remove(); }, 500);
    }, wait);
  }
  window.flShowLoader = function () {
    if (!document.getElementById('fl-loader')) {
      hidden = false; shownAt = Date.now();
      el.classList.remove('fl-hide');
      (document.body || document.documentElement).appendChild(el);
    }
  };
  window.flHideLoader = hide;

  if (document.readyState === 'complete') hide();
  else window.addEventListener('load', hide);
  document.addEventListener('DOMContentLoaded', function () {
    setTimeout(hide, 350);
  });
  setTimeout(hide, 4000); /* segurança: nunca trava a página */

  /* Transições: só links internos landing/cadastro/cardápio */
  function isInternalRoute(url) {
    if (url.origin !== location.origin) return false;
    var p = url.pathname;
    return p === '/' || /\/index\.html$/.test(p) ||
      /\/apps\/cardapio\/?$/.test(p) || /\/apps\/cardapio\/register\.html$/.test(p) ||
      /\/cardapio\/?$/.test(p);
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var href = a.getAttribute('href');
    if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|https?:\/\/wa\.me)/.test(href)) return;
    var url;
    try { url = new URL(href, location.href); } catch (err) { return; }
    if (!isInternalRoute(url)) return;
    if (url.pathname === location.pathname && url.hash) return;
    e.preventDefault();
    window.flShowLoader();
    setTimeout(function () { location.href = url.href; }, 650);
  }, true);
})();
