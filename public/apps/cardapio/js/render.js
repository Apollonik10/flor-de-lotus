'use strict';

/* ═══════════════════════════════════════════════════
   render.js — Renderização do filtro e dos cards
═══════════════════════════════════════════════════ */

import { state, dom } from './state.js';
import { formatPrice, findItem, formatTitle } from './utils.js';
import { openModal } from './modal.js';
import { toggleFavorite } from './favorites.js';
import { addToCart, updateCartUI } from './cart.js';

/* ── Barra de filtros ── */
export function renderFilterBar() {
  const bar = dom.filterBar();
  if (!bar) return;

  const pills = [
    { id: 'todos', nome: 'Todos', icone: 'fa-spa' },
    { id: 'favoritos', nome: 'Favoritos', icone: 'fa-heart' },
    ...state.menu.map(c => ({ id: c.id, nome: c.nome, icone: c.icone })),
  ];

  bar.innerHTML = pills.map(p => `
    <button
      class="filter-pill${state.activeFilter === p.id ? ' active' : ''}"
      data-filter="${p.id}"
      aria-pressed="${state.activeFilter === p.id}"
    >
      <i class="fas ${p.icone}" aria-hidden="true"></i>
      ${p.nome}
    </button>
  `).join('');

  bar.querySelectorAll('.filter-pill').forEach(btn =>
    btn.addEventListener('click', () => {
      state.activeFilter = btn.dataset.filter;
      renderFilterBar();
      renderContent();
      dom.mainContent().scrollIntoView({ behavior: 'smooth', block: 'start' });
    })
  );
}

/* ── Conteúdo principal ── */
export function renderContent() {
  renderShowcase();
  const container = dom.mainContent();
  if (!container || !state.menu.length) return;

  const q = state.search.toLowerCase().trim();
  let categorias = state.menu;

  if (state.activeFilter === 'favoritos') {
    categorias = state.menu
      .map(cat => ({
        ...cat,
        itens: cat.itens.filter(it => state.favorites.has(it.id)),
      }))
      .filter(cat => cat.itens.length > 0);
  } else if (state.activeFilter !== 'todos') {
    categorias = state.menu.filter(c => c.id === state.activeFilter);
  }

  if (q) {
    categorias = categorias
      .map(cat => ({
        ...cat,
        itens: cat.itens.filter(it =>
          it.nome.toLowerCase().includes(q) ||
          it.descricao.toLowerCase().includes(q)
        ),
      }))
      .filter(cat => cat.itens.length > 0);
  }

  const emptyState = dom.emptyState();

  if (!categorias.length) {
    container.innerHTML = '';
    if (emptyState) emptyState.classList.add('visible');
    return;
  }

  if (emptyState) emptyState.classList.remove('visible');

  container.innerHTML = categorias.map(cat => renderCategory(cat)).join('');

  requestAnimationFrame(() => {
    container.querySelectorAll(
      '.item-card, .category-section, .items-grid'
    ).forEach(el => {
      el.style.opacity = '1';
      el.style.visibility = 'visible';
      el.style.transform = 'translateY(0)';
      el.style.animation = 'none';
    });

    if (typeof window.reObserveCards === 'function') {
      window.reObserveCards(container);
    }
  });

  container.querySelectorAll('.item-card').forEach(card => {
    const id = card.dataset.id;
    const item = findItem(id);
    if (!item) return;

    card.addEventListener('click', e => {
      if (e.target.closest('.btn-fav') || e.target.closest('.btn-add')) return;
      openModal(item);
    });

    card.querySelector('.btn-fav')?.addEventListener('click', e => {
      e.stopPropagation();
      toggleFavorite(id, card.querySelector('.btn-fav'));
    });

    card.querySelector('.btn-add')?.addEventListener('click', e => {
      e.stopPropagation();
      // Com sabores (salmão/camarão/kani), PEDIR abre o detalhe
      // para escolher — nunca adiciona um sabor por conta própria.
      if (item.sabores?.length) openModal(item);
      else addToCart(item);
    });
  });

  updateCartUI();
}

/* ── Helpers de renderização ── */
function renderCategory(cat) {
  return `
    <section class="category-section"
             id="cat-${cat.id}"
             aria-labelledby="title-${cat.id}">
      <header class="category-header">
        <div>
          <h2 id="title-${cat.id}" class="category-title">
            ${formatTitle(cat.nome)}
          </h2>
          ${cat.descricao ? `<p class="category-desc">${cat.descricao}</p>` : ''}
        </div>
        <span class="category-count">
          ${cat.itens.length} ite${cat.itens.length > 1 ? 'ns' : 'm'}
        </span>
      </header>

      <ul class="items-grid" role="list">
        ${cat.itens.map(it => renderCard(it)).join('')}
      </ul>
    </section>
  `;
}

/* ── CORREÇÃO DEFINITIVA DE IMAGEM ── */
function renderCard(item) {
  const isFav = state.favorites.has(item.id);
  const preco = formatPrice(item.preco);

  const imgPath = normalizeImagePath(item.imagem);

  return `
    <li class="item-card"
        role="listitem"
        data-id="${item.id}"
        data-destaque="${item.destaque || ''}"
        aria-label="${item.nome} — R$ ${preco}">

      <div class="item-card-img">
        <img
          src="${imgPath}"
          alt="${item.nome}"
          loading="lazy" decoding="async"
          data-original="${item.imagemOriginal || imgPath}"
          onerror="
            if (this.dataset.original && this.src !== new URL(this.dataset.original, location.href).href) {
              this.src = this.dataset.original;
            } else {
              this.onerror=null;
              this.src='/assets/images/placeholder.jpg';
            }
          "
        >
      </div>

      <div class="item-card-body">
        <h3 class="item-card-name">${item.nome}</h3>

        ${item.porcao ? `
          <span class="item-card-porcao">
            <i class="fas fa-utensils" aria-hidden="true"></i>
            ${item.porcao}
          </span>
        ` : ''}

        <p class="item-card-desc">${item.descricao}</p>
      </div>

      <div class="item-card-footer">
        <span class="item-price" aria-label="Preço: R$ ${preco}">
          ${item.precoOriginal ? `<s class="item-price-old">R$ ${formatPrice(item.precoOriginal)}</s>` : ''}
          <sup>R$</sup>${preco}
          ${item.precoOriginal ? '<span class="promo-badge">Promo</span>' : ''}
        </span>

        <div class="item-card-actions">
          <button class="btn-fav ${isFav ? 'is-fav' : ''}"
                  aria-label="${isFav ? 'Remover dos favoritos' : 'Adicionar aos favoritos'}"
                  aria-pressed="${isFav}">
            <i class="fa${isFav ? 's' : 'r'} fa-heart" aria-hidden="true"></i>
          </button>

          <button class="btn-add"
                  aria-label="Adicionar ${item.nome} ao carrinho">
            <i class="fas fa-plus" aria-hidden="true"></i>
            Pedir
          </button>
        </div>
      </div>
    </li>
  `;
}

/* ── Normalização segura de caminho de imagem ── */
function normalizeImagePath(path) {
  if (!path) return '/assets/images/placeholder.jpg';

  // já é URL externa
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  // garante raiz única do app
  const clean = path.replace(/^\.?\//, '');

  return '/' + clean;
}
/* ═══════════════════════════════════════════════════
   Vitrine "Os favoritos da casa" + Peça de novo
   (melhorias aprovadas pelo Felipe em 2026-12-21)
═══════════════════════════════════════════════════ */

// Combos em destaque, por nome (ids mudam entre banco e menu.json).
// "Combo do Chef" é o nome real no banco/menu (não "Cheff").
const FAVORITOS = ['40 Variados', 'Combo do Chef', 'Combo Crocante', 'Lótus Supremo'];

const normNome = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

function itensFavoritos() {
  const todos = state.menu.flatMap(c => c.itens);
  const escolhidos = [];
  for (const nome of FAVORITOS) {
    const item = todos.find(it => normNome(it.nome) === normNome(nome));
    if (item && !escolhidos.includes(item)) escolhidos.push(item);
  }
  // Completa com destaques/combinados se algum nome não existir
  if (escolhidos.length < 4) {
    const extras = todos.filter(it =>
      !escolhidos.includes(it) && (it.destaque || normNome(it.nome).startsWith('combo')));
    escolhidos.push(...extras.slice(0, 4 - escolhidos.length));
  }
  return escolhidos.slice(0, 4);
}

/** Último pedido real salvo no aparelho (nunca inventa histórico) */
function ultimoPedido() {
  for (const key of ['fl_last_order', 'fl_active_order']) {
    try {
      const data = JSON.parse(localStorage.getItem(key) || 'null');
      if (data?.cart?.length) return data;
    } catch (_) { /* ignora */ }
  }
  return null;
}

export function renderShowcase() {
  const el = document.getElementById('showcase');
  if (!el) return;

  const mostrar = state.activeFilter === 'todos' && !state.search.trim() && state.menu.length;
  const favoritos = mostrar ? itensFavoritos() : [];
  const ultimo = mostrar ? ultimoPedido() : null;
  // Só repete itens que ainda existem no cardápio atual
  const repetiveis = ultimo
    ? ultimo.cart.map(c => ({ salvo: c, item: findItem(c.id) })).filter(x => x.item)
    : [];

  if (!favoritos.length && !repetiveis.length) {
    el.hidden = true;
    el.innerHTML = '';
    document.body.classList.remove('has-showcase');
    return;
  }

  el.hidden = false;
  document.body.classList.add('has-showcase');

  const reorderHTML = repetiveis.length ? `
    <div class="reorder-box">
      <div class="reorder-info">
        <p class="reorder-title"><i class="fas fa-rotate-right" aria-hidden="true"></i> Peça de novo</p>
        <p class="reorder-items">${repetiveis.map(x =>
          `${x.salvo.qty}× ${x.item.nome}${x.salvo.sabor ? ` (${x.salvo.sabor})` : ''}`).join(' · ')}</p>
      </div>
      <button class="btn-add reorder-btn" id="btnReorder">Repetir pedido</button>
    </div>` : '';

  const vitrineHTML = favoritos.length ? `
    <header class="showcase-header">
      <span class="showcase-mascot" aria-hidden="true"><i class="fas fa-spa"></i></span>
      <div>
        <h2 class="showcase-title">Os favoritos <em>da casa</em></h2>
        <p class="showcase-sub">Os combos que o Flor de Lótus recomenda para você</p>
      </div>
    </header>
    <div class="showcase-track" role="list" aria-label="Combos em destaque">
      ${favoritos.map(item => `
        <article class="showcase-card" role="listitem" data-id="${item.id}">
          <div class="showcase-img">
            <img src="${normalizeImagePath(item.imagem)}" alt="${item.nome}"
                 loading="lazy" decoding="async"
                 data-original="${item.imagemOriginal || item.imagem}"
                 onerror="if(this.dataset.original&&this.src!==new URL(this.dataset.original,location.href).href){this.src=this.dataset.original}else{this.onerror=null;this.src='/assets/images/placeholder.jpg'}">
          </div>
          <div class="showcase-body">
            <h3 class="showcase-name">${item.nome}</h3>
            <div class="showcase-footer">
              <span class="item-price">
                ${item.precoOriginal ? `<s class="item-price-old">R$ ${formatPrice(item.precoOriginal)}</s>` : ''}
                <sup>R$</sup>${formatPrice(item.preco)}
                ${item.precoOriginal ? '<span class="promo-badge">Promo</span>' : ''}
              </span>
              <button class="btn-add showcase-add" aria-label="Pedir ${item.nome}">
                <i class="fas fa-plus" aria-hidden="true"></i> Pedir
              </button>
            </div>
          </div>
        </article>`).join('')}
    </div>` : '';

  el.innerHTML = reorderHTML + vitrineHTML;

  // Mesmo fluxo dos cards: com sabores abre o detalhe p/ escolher
  el.querySelectorAll('.showcase-card').forEach(card => {
    const item = findItem(card.dataset.id);
    if (!item) return;
    card.addEventListener('click', e => {
      if (e.target.closest('.showcase-add')) return;
      openModal(item);
    });
    card.querySelector('.showcase-add')?.addEventListener('click', e => {
      e.stopPropagation();
      if (item.sabores?.length) openModal(item);
      else addToCart(item);
    });
  });

  el.querySelector('#btnReorder')?.addEventListener('click', () => {
    repetiveis.forEach(({ salvo, item }) => {
      const sabor = salvo.sabor && item.sabores?.includes(salvo.sabor) ? salvo.sabor : null;
      addToCart(item, salvo.qty || 1, sabor);
    });
    import('./cart.js').then(m => m.openCartDrawer()).catch(() => {});
  });
}
