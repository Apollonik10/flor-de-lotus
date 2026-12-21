/* Flor de Lótus — loader do mascote pulando com temaki.
   Mantis orquídea rosa desenhada em SVG (gradientes, pétalas em camadas,
   bracinhos raptoriais segurando o temaki), sem imagem externa.
   Mostra no carregamento e nas transições landing/cadastro/cardápio.
   Se algo falhar, o timeout de segurança remove o loader. */
(function () {
  'use strict';
  if (window.__flLoader) return;
  window.__flLoader = true;

  var SVG =
    '<svg viewBox="0 0 240 240" width="196" height="196" aria-hidden="true">' +
    '<defs>' +
    '<linearGradient id="fl-petal-out" x1="0" y1="1" x2="0" y2="0">' +
    '<stop offset="0" stop-color="#ec407a"/><stop offset=".45" stop-color="#f48fb1"/>' +
    '<stop offset=".8" stop-color="#f8bbd0"/><stop offset="1" stop-color="#fff3f7"/></linearGradient>' +
    '<linearGradient id="fl-petal-in" x1="0" y1="1" x2="0" y2="0">' +
    '<stop offset="0" stop-color="#f06292"/><stop offset=".55" stop-color="#f8bbd0"/>' +
    '<stop offset="1" stop-color="#ffffff"/></linearGradient>' +
    '<radialGradient id="fl-body" cx=".38" cy=".3" r=".95">' +
    '<stop offset="0" stop-color="#fff6f9"/><stop offset=".45" stop-color="#f8bbd0"/>' +
    '<stop offset=".82" stop-color="#f48fb1"/><stop offset="1" stop-color="#ec407a"/></radialGradient>' +
    '<radialGradient id="fl-head" cx=".4" cy=".28" r=".95">' +
    '<stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="#fce4ec"/>' +
    '<stop offset=".85" stop-color="#f8bbd0"/><stop offset="1" stop-color="#f48fb1"/></radialGradient>' +
    '<radialGradient id="fl-eye" cx=".35" cy=".3" r=".9">' +
    '<stop offset="0" stop-color="#7b2d4e"/><stop offset=".55" stop-color="#4a1428"/>' +
    '<stop offset="1" stop-color="#24060f"/></radialGradient>' +
    '<linearGradient id="fl-nori" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#2e4a3f"/><stop offset=".5" stop-color="#17281f"/>' +
    '<stop offset="1" stop-color="#0b1712"/></linearGradient>' +
    '<linearGradient id="fl-salmon" x1="0" y1="0" x2="1" y2="1">' +
    '<stop offset="0" stop-color="#ffb59d"/><stop offset="1" stop-color="#ff7043"/></linearGradient>' +
    '<filter id="fl-soft" x="-40%" y="-40%" width="180%" height="180%">' +
    '<feGaussianBlur stdDeviation="3"/></filter>' +
    '</defs>' +

    /* ===== pétalas das costas, em camadas (asas de orquídea) ===== */
    '<g stroke="rgba(173,20,87,.35)" stroke-width="1.4">' +
    '<path d="M118 132 C68 122 36 84 40 30 C78 46 108 84 118 132Z" fill="url(#fl-petal-out)"/>' +
    '<path d="M122 132 C172 122 204 84 200 30 C162 46 132 84 122 132Z" fill="url(#fl-petal-out)"/>' +
    '<path d="M116 146 C62 150 28 124 18 78 C58 82 98 108 116 146Z" fill="url(#fl-petal-out)" opacity=".92"/>' +
    '<path d="M124 146 C178 150 212 124 222 78 C182 82 142 108 124 146Z" fill="url(#fl-petal-out)" opacity=".92"/>' +
    '<path d="M114 160 C74 176 40 168 22 138 C58 128 96 136 114 160Z" fill="url(#fl-petal-out)" opacity=".85"/>' +
    '<path d="M126 160 C166 176 200 168 218 138 C182 128 144 136 126 160Z" fill="url(#fl-petal-out)" opacity=".85"/>' +
    '</g>' +
    /* veios das pétalas */
    '<g fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round">' +
    '<path d="M112 124 C84 104 62 76 52 44"/><path d="M128 124 C156 104 178 76 188 44"/>' +
    '<path d="M108 140 C76 132 50 112 34 90"/><path d="M132 140 C164 132 190 112 206 90"/>' +
    '</g>' +
    /* camada interna, mais clara */
    '<g stroke="rgba(173,20,87,.28)" stroke-width="1.2">' +
    '<path d="M116 134 C82 122 60 94 62 56 C90 70 108 98 116 134Z" fill="url(#fl-petal-in)"/>' +
    '<path d="M124 134 C158 122 180 94 178 56 C150 70 132 98 124 134Z" fill="url(#fl-petal-in)"/>' +
    '<path d="M114 150 C84 152 58 136 48 106 C76 112 100 126 114 150Z" fill="url(#fl-petal-in)" opacity=".9"/>' +
    '<path d="M126 150 C156 152 182 136 192 106 C164 112 140 126 126 150Z" fill="url(#fl-petal-in)" opacity=".9"/>' +
    '</g>' +

    /* ===== abdômen segmentado, em forma de pétala ===== */
    '<g stroke="rgba(173,20,87,.35)" stroke-width="1.3">' +
    '<path d="M120 196 C94 192 80 172 84 148 C100 138 140 138 156 148 C160 172 146 192 120 196Z" fill="url(#fl-body)"/>' +
    '<path d="M88 160 C104 170 136 170 152 160" fill="none" stroke="rgba(173,20,87,.4)"/>' +
    '<path d="M92 176 C106 185 134 185 148 176" fill="none" stroke="rgba(173,20,87,.35)"/>' +
    '</g>' +
    /* perninhas articuladas com pezinhos de pétala */
    '<g fill="none" stroke="#ec407a" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M92 186 L72 202 L54 202"/><path d="M148 186 L168 202 L186 202"/></g>' +
    '<g fill="url(#fl-petal-in)" stroke="rgba(173,20,87,.35)">' +
    '<ellipse cx="50" cy="203" rx="11" ry="6" transform="rotate(-14 50 203)"/>' +
    '<ellipse cx="190" cy="203" rx="11" ry="6" transform="rotate(14 190 203)"/></g>' +

    /* ===== tórax ===== */
    '<path d="M120 104 C104 104 96 118 97 136 C98 154 108 166 120 166 C132 166 142 154 143 136 C144 118 136 104 120 104Z" fill="url(#fl-body)" stroke="rgba(173,20,87,.3)" stroke-width="1.3"/>' +
    '<ellipse cx="108" cy="122" rx="9" ry="17" fill="#ffffff" opacity=".5" filter="url(#fl-soft)" transform="rotate(-12 108 122)"/>' +

    /* ===== bracinhos raptoriais segurando o temaki ===== */
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M100 122 L76 140 L86 166" stroke="#f06292" stroke-width="11"/>' +
    '<path d="M140 122 L164 140 L154 166" stroke="#f06292" stroke-width="11"/>' +
    '<path d="M100 122 L76 140 L86 166" stroke="rgba(255,255,255,.45)" stroke-width="3.5"/>' +
    '<path d="M140 122 L164 140 L154 166" stroke="rgba(255,255,255,.45)" stroke-width="3.5"/>' +
    /* espinhos do antebraço raptorial */
    '<path d="M80 148 l-7 3 M83 156 l-7 3 M160 148 l7 3 M157 156 l7 3" stroke="#ad1457" stroke-width="3"/>' +
    '</g>' +

    /* ===== temaki detalhado ===== */
    '<g>' +
    '<path d="M88 156 L152 156 L120 224 Z" fill="url(#fl-nori)" stroke="rgba(0,0,0,.5)" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M97 170 L143 170 M104 186 L136 186 M111 201 L129 201" stroke="rgba(255,255,255,.13)" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M96 158 L116 216" stroke="rgba(255,255,255,.18)" stroke-width="5" stroke-linecap="round"/>' +
    '<ellipse cx="120" cy="156" rx="33" ry="12" fill="#fffaf0" stroke="rgba(190,150,110,.45)"/>' +
    /* grãos de arroz */
    '<g fill="#ffffff" stroke="rgba(190,150,110,.35)" stroke-width=".7">' +
    '<ellipse cx="98" cy="152" rx="6" ry="3.4" transform="rotate(-18 98 152)"/>' +
    '<ellipse cx="112" cy="149" rx="6" ry="3.4" transform="rotate(10 112 149)"/>' +
    '<ellipse cx="128" cy="150" rx="6" ry="3.4" transform="rotate(-8 128 150)"/>' +
    '<ellipse cx="142" cy="154" rx="6" ry="3.4" transform="rotate(20 142 154)"/>' +
    '<ellipse cx="105" cy="159" rx="6" ry="3.4" transform="rotate(14 105 159)"/>' +
    '<ellipse cx="134" cy="160" rx="6" ry="3.4" transform="rotate(-16 134 160)"/></g>' +
    /* salmão, abacate e ovas */
    '<rect x="100" y="143" width="17" height="13" rx="4" fill="url(#fl-salmon)" transform="rotate(-10 108 149)"/>' +
    '<path d="M103 147 l11 -2 M104 151 l11 -2" stroke="rgba(255,255,255,.75)" stroke-width="2" stroke-linecap="round"/>' +
    '<rect x="124" y="142" width="16" height="12" rx="4" fill="#f48fb1" transform="rotate(9 132 148)"/>' +
    '<path d="M116 146 q7 -7 14 0 q-7 5 -14 0Z" fill="#81c784"/>' +
    '<g fill="#ff7043"><circle cx="94" cy="158" r="3"/><circle cx="120" cy="161" r="3"/><circle cx="147" cy="159" r="3"/></g>' +
    '<g fill="#ffd54f"><circle cx="108" cy="162" r="2.4"/><circle cx="137" cy="163" r="2.4"/></g>' +
    /* mãozinhas sobre o cone */
    '<ellipse cx="88" cy="168" rx="8" ry="10" fill="url(#fl-body)" stroke="rgba(173,20,87,.35)" transform="rotate(18 88 168)"/>' +
    '<ellipse cx="152" cy="168" rx="8" ry="10" fill="url(#fl-body)" stroke="rgba(173,20,87,.35)" transform="rotate(-18 152 168)"/>' +
    '</g>' +

    /* ===== cabeça triangular da mantis ===== */
    '<path d="M120 118 C98 112 78 94 74 70 C72 54 84 42 100 40 L140 40 C156 42 168 54 166 70 C162 94 142 112 120 118Z" fill="url(#fl-head)" stroke="rgba(173,20,87,.3)" stroke-width="1.4"/>' +
    '<ellipse cx="120" cy="98" rx="20" ry="15" fill="#ffffff" opacity=".55" filter="url(#fl-soft)"/>' +

    /* coroa de pétalas na cabeça */
    '<g stroke="rgba(173,20,87,.35)" stroke-width="1.2">' +
    '<path d="M92 46 C76 40 66 26 68 8 C84 14 92 28 92 46Z" fill="url(#fl-petal-out)"/>' +
    '<path d="M148 46 C164 40 174 26 172 8 C156 14 148 28 148 46Z" fill="url(#fl-petal-out)"/>' +
    '<path d="M106 42 C96 30 94 14 102 2 C114 12 114 28 106 42Z" fill="url(#fl-petal-in)"/>' +
    '<path d="M134 42 C144 30 146 14 138 2 C126 12 126 28 134 42Z" fill="url(#fl-petal-in)"/>' +
    '<path d="M120 40 C112 26 112 10 120 0 C128 10 128 26 120 40Z" fill="url(#fl-petal-out)"/>' +
    '</g>' +

    /* anteninhas com pontas em pétala */
    '<g fill="none" stroke="#ec407a" stroke-width="3.6" stroke-linecap="round">' +
    '<path d="M104 42 C92 26 76 16 58 14"/><path d="M136 42 C148 26 164 16 182 14"/></g>' +
    '<g fill="url(#fl-petal-in)" stroke="rgba(173,20,87,.35)">' +
    '<path d="M58 14 C48 8 44 -2 48 -12 C58 -6 60 4 58 14Z" transform="translate(2 14)"/>' +
    '<path d="M182 14 C192 8 196 -2 192 -12 C182 -6 180 4 182 14Z" transform="translate(-2 14)"/></g>' +

    /* olhos grandes brilhantes, nas laterais da cabeça */
    '<g>' +
    '<ellipse cx="88" cy="68" rx="17" ry="24" fill="url(#fl-eye)" transform="rotate(-14 88 68)"/>' +
    '<ellipse cx="152" cy="68" rx="17" ry="24" fill="url(#fl-eye)" transform="rotate(14 152 68)"/>' +
    '<ellipse cx="88" cy="68" rx="17" ry="24" fill="none" stroke="rgba(244,143,177,.8)" stroke-width="2.4" transform="rotate(-14 88 68)"/>' +
    '<ellipse cx="152" cy="68" rx="17" ry="24" fill="none" stroke="rgba(244,143,177,.8)" stroke-width="2.4" transform="rotate(14 152 68)"/>' +
    '<circle cx="82" cy="57" r="6" fill="#ffffff"/><circle cx="146" cy="57" r="6" fill="#ffffff"/>' +
    '<circle cx="94" cy="79" r="3" fill="#ffffff" opacity=".85"/><circle cx="158" cy="79" r="3" fill="#ffffff" opacity=".85"/>' +
    '<circle cx="88" cy="70" r="3.4" fill="#f8bbd0" opacity=".55"/><circle cx="152" cy="70" r="3.4" fill="#f8bbd0" opacity=".55"/>' +
    '</g>' +

    /* bochechas, boquinha e brilho 3D */
    '<circle cx="94" cy="96" r="8" fill="#f48fb1" opacity=".65" filter="url(#fl-soft)"/>' +
    '<circle cx="146" cy="96" r="8" fill="#f48fb1" opacity=".65" filter="url(#fl-soft)"/>' +
    '<path d="M112 100 q8 8 16 0" stroke="#ad1457" stroke-width="3.6" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="98" cy="50" rx="16" ry="8" fill="#ffffff" opacity=".55" filter="url(#fl-soft)" transform="rotate(-18 98 50)"/>' +
    '</svg>';

  var el = document.createElement('div');
  el.id = 'fl-loader';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-label', 'Carregando Flor de Lótus');
  el.innerHTML =
    '<div class="fl-petals" aria-hidden="true"><span></span><span></span><span></span>' +
    '<span></span><span></span><span></span></div>' +
    '<div class="fl-stage" aria-hidden="true"><div class="fl-glow"></div><div class="fl-shadow"></div>' +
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
