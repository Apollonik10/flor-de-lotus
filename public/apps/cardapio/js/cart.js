'use strict';

/* ═══════════════════════════════════════════════════
   cart.js — Carrinho, Drawer e pedido WhatsApp
   v2.3 — Order Tracking Screen pós-envio
═══════════════════════════════════════════════════ */

import { state, dom, persistData } from './state.js';
import { formatPrice, formatWhatsAppBR } from './utils.js';
import { showToast }               from './toast.js';

import {
  recordOrder,
  renderLoyaltyBadge
} from './loyalty.js';

import { saveOrder } from './services/orderService.js';
import { syncProfile } from './services/profileService.js';

import { showOrderTracking } from './order-tracking.js';
import { renderPaymentSelector, getPaymentInfo, resetPayment } from './payment-ui.js';
import { validateCoupon, useCoupon } from './services/couponService.js';
import { STORE, ordersEnabled, whatsappLink } from './config.js';

/** Pedido pode sair? Sem WhatsApp (mudança) ou loja fechada = não. */
export function orderBlockReason() {
  if (!ordersEnabled()) return STORE.closedNotice;
  if (state.store?.is_open === false) {
    return state.store.reason || 'Estamos fechados no momento.';
  }
  return null;
}

/* ── Estado do cupom ── */
let _appliedCoupon = null;

export function getAppliedCoupon() { return _appliedCoupon; }
export function clearCoupon() { _appliedCoupon = null; }

/* ── Adicionar item ── */
export function addToCart(item, qty = 1, sabor = null) {
  const key = sabor ? `${item.id}__${sabor}` : item.id;
  const existing = state.cart.find(c => c.key === key);

  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({
      key,
      id:     item.id,
      nome:   item.nome,
      preco:  item.preco,
      imagem: item.imagem,
      imagemOriginal: item.imagemOriginal || item.imagem,
      sabor:  sabor || null,
      qty,
    });
  }

  persistData();
  updateCartUI();
  showToast(`${item.nome} adicionado 🍣`);
}

/* ── Remover item ── */
export function removeFromCart(key) {
  state.cart = state.cart.filter(c => c.key !== key);
  persistData();
  updateCartUI();
  renderCartDrawer();
}

/* ── Alterar quantidade ── */
export function changeCartQty(key, delta) {
  const item = state.cart.find(c => c.key === key);
  if (!item) return;

  item.qty += delta;

  if (item.qty <= 0) {
    removeFromCart(key);
  } else {
    persistData();
    updateCartUI();
    renderCartDrawer();
  }
}

/* ── Atualiza badges e FAB ── */
export function updateCartUI() {
  const total = state.cart.reduce((s, c) => s + c.qty, 0);

  const badge = dom.cartCount();
  if (badge) {
    badge.textContent = total;
    badge.classList.toggle('visible', total > 0);
  }

  const fab = dom.fabCart();
  if (fab) {
    fab.classList.toggle('visible', total > 0);
    const cnt = dom.fabCartCount();
    if (cnt) cnt.textContent = `${total} ${total === 1 ? 'item' : 'itens'}`;
  }
}

/* ── Revalida o carrinho salvo contra o cardápio atual ──
   Preço antigo guardado no aparelho nunca vai para o pedido:
   atualiza preço/nome/foto, remove item que saiu do cardápio
   e avisa o cliente se algo mudou. */
export function revalidateCart() {
  if (!state.cart.length || !state.menu.length) return;

  const allItems = state.menu.flatMap(c => c.itens);
  let changed = false;
  const kept = [];

  for (const entry of state.cart) {
    const item = allItems.find(it => it.id === entry.id)
      || allItems.find(it => it.nome === entry.nome);
    if (!item) { changed = true; continue; }

    const key = entry.sabor ? `${item.id}__${entry.sabor}` : item.id;
    if (entry.id !== item.id || entry.key !== key
        || entry.preco !== item.preco || entry.nome !== item.nome) {
      changed = true;
    }
    kept.push({
      ...entry,
      key, id: item.id, nome: item.nome,
      preco: item.preco, imagem: item.imagem,
      imagemOriginal: item.imagemOriginal || item.imagem,
    });
  }

  // Mescla duplicados que a troca de fonte possa ter criado
  const merged = [];
  for (const entry of kept) {
    const dup = merged.find(c => c.key === entry.key);
    if (dup) { dup.qty += entry.qty; changed = true; }
    else merged.push(entry);
  }

  state.cart = merged;
  if (changed) {
    persistData();
    updateCartUI();
    showToast('Atualizamos seu carrinho com o cardápio atual 🌸', 'warning', 5000);
  }
}

/* ── Drawer ── */
export function openCartDrawer() {
  renderCartDrawer();
  dom.cartDrawer()?.classList.add('open');
  dom.modalOverlay()?.classList.add('open');
  document.body.style.overflow = 'hidden';
}

export function closeCartDrawer() {
  dom.cartDrawer()?.classList.remove('open');
  dom.modalOverlay()?.classList.remove('open');
  document.body.style.overflow = '';
}

/* ── Render Drawer ── */
export function renderCartDrawer() {
  const listEl    = dom.cartItems();
  const emptyEl   = dom.cartEmpty();
  const summaryEl = dom.cartSummary();

  if (!listEl) return;

  if (!state.cart.length) {
    const up = document.getElementById('cartUpsell');
    if (up) { up.hidden = true; up.innerHTML = ''; }
    listEl.innerHTML = '';
    emptyEl?.style.setProperty('display', 'flex');
    summaryEl?.style.setProperty('display', 'none');
    return;
  }

  emptyEl?.style.setProperty('display', 'none');
  summaryEl?.style.setProperty('display', 'block');

  const total = state.cart.reduce((s, c) => s + c.preco * c.qty, 0);

  const tvEl = dom.cartTotalValue();
  if (tvEl) tvEl.textContent = `R$ ${formatPrice(total)}`;

  listEl.innerHTML = state.cart.map(c => `
    <div class="cart-item" data-key="${c.key}">
      <div class="cart-item-img">
        <img src="${c.imagem}" alt="${c.nome}" loading="lazy" decoding="async"
             data-original="${c.imagemOriginal || c.imagem}"
             onerror="if(this.dataset.original&&this.src!==new URL(this.dataset.original,location.href).href){this.src=this.dataset.original}else{this.onerror=null;this.src='/assets/images/placeholder.jpg'}">
      </div>

      <div class="cart-item-info">
        <p class="cart-item-name">${c.nome}</p>
        ${c.sabor ? `<p class="cart-item-sabor">${c.sabor}</p>` : ''}
        <p class="cart-item-price">R$ ${formatPrice(c.preco * c.qty)}</p>
      </div>

      <div class="cart-item-qty">
        <button class="qty-btn"
          onclick="window.changeCartQty('${c.key}', 1)"
          aria-label="Aumentar">+</button>
        <span class="qty-value">${c.qty}</span>
        <button class="qty-btn"
          onclick="window.changeCartQty('${c.key}', -1)"
          aria-label="Diminuir">−</button>
      </div>
    </div>
  `).join('');

  renderUpsell();

  /* ── Botão de pedido reflete fechado/mudança ── */
  const waBtn = summaryEl.querySelector('#btnOrderWa');
  if (waBtn) {
    const blocked = orderBlockReason();
    waBtn.disabled = Boolean(blocked);
    waBtn.classList.toggle('btn-order-disabled', Boolean(blocked));
    waBtn.innerHTML = blocked
      ? '<i class="fas fa-clock" aria-hidden="true"></i> Fechado no momento — reabrimos em breve'
      : '<i class="fab fa-whatsapp" aria-hidden="true"></i> Enviar pedido pelo WhatsApp';
    waBtn.title = blocked || '';
  }

  /* ── Renderiza seletor de pagamento ── */
  renderPaymentSelector(summaryEl);

  /* ── Renderiza área de cupom ── */
  renderCouponArea(summaryEl, total);

  /* ── Renderiza formulário do checkout ── */
  renderCheckoutForm(summaryEl);
}

/* ── Área de Cupom ── */
function renderCouponArea(summaryEl, total) {
  if (!summaryEl) return;

  // Evita duplicar
  if (summaryEl.querySelector('.coupon-area')) return;

  const couponWrap = document.createElement('div');
  couponWrap.className = 'coupon-area';

  if (_appliedCoupon) {
    couponWrap.innerHTML = `
      <div class="coupon-applied">
        <span class="coupon-badge">🎟️ ${_appliedCoupon.code}</span>
        <span class="coupon-discount">-${_appliedCoupon.discount_type === 'percent' ? _appliedCoupon.discount_value + '%' : 'R$ ' + _appliedCoupon.discount_value}</span>
        <button class="coupon-remove" onclick="window._removeCoupon()" aria-label="Remover cupom">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `;
  } else {
    couponWrap.innerHTML = `
      <div class="coupon-input-wrap">
        <input type="text" id="couponInput" class="coupon-input" placeholder="Código do cupom" maxlength="20" inputmode="text" />
        <button id="btnApplyCoupon" class="coupon-btn" onclick="window._applyCoupon()">Aplicar</button>
      </div>
      <div id="couponMsg" class="coupon-msg" style="display:none"></div>
    `;
  }

  // Insere antes do seletor de pagamento
  const ps = summaryEl.querySelector('.payment-selector');
  summaryEl.insertBefore(couponWrap, ps);
}

/* ── Aplicar cupom ── */
window._applyCoupon = async function() {
  const input = document.getElementById('couponInput');
  const msgEl = document.getElementById('couponMsg');
  if (!input) return;

  const code = input.value.trim();
  if (!code) return;

  const total = state.cart.reduce((s, c) => s + c.preco * c.qty, 0);

  input.disabled = true;
  if (msgEl) { msgEl.style.display = 'block'; msgEl.textContent = 'Validando...'; msgEl.className = 'coupon-msg'; }

  const result = await validateCoupon(code, total);

  input.disabled = false;

  if (result.valid) {
    _appliedCoupon = result;
    if (msgEl) { msgEl.textContent = 'Cupom aplicado! ✓'; msgEl.className = 'coupon-msg coupon-msg--success'; }
    showToast(`🎟️ Cupom ${result.code} aplicado!`);
    renderCartDrawer();
  } else {
    if (msgEl) { msgEl.textContent = result.error || 'Cupom inválido'; msgEl.className = 'coupon-msg coupon-msg--error'; }
  }
};

/* ── Remover cupom ── */
window._removeCoupon = function() {
  _appliedCoupon = null;
  renderCartDrawer();
  showToast('Cupom removido');
};

/* ── Formulário do checkout (nome, WhatsApp, entrega, obs) ── */
function renderCheckoutForm(summaryEl) {
  if (!summaryEl || summaryEl.querySelector('.checkout-form')) return;

  const user = window.FL_USER || {};
  const wrap = document.createElement('div');
  wrap.className = 'checkout-form';
  wrap.innerHTML = `
    <p class="payment-label">📋 Seus dados</p>
    <label class="checkout-field">
      <span>Nome *</span>
      <input type="text" id="coName" maxlength="60" autocomplete="name"
             placeholder="Seu nome" value="${(user.name || '').replace(/"/g, '&quot;')}">
    </label>
    <label class="checkout-field">
      <span>WhatsApp *</span>
      <input type="tel" id="coPhone" maxlength="20" autocomplete="tel" inputmode="tel"
             placeholder="(11) 99999-9999" value="${(user.phone || '').replace(/"/g, '&quot;')}">
    </label>
    <div class="checkout-delivery" role="radiogroup" aria-label="Entrega ou retirada">
      <button type="button" class="delivery-btn active" data-delivery="entrega"
              onclick="window._selectDelivery('entrega',this)">
        <i class="fas fa-motorcycle" aria-hidden="true"></i> Entrega
      </button>
      <button type="button" class="delivery-btn" data-delivery="retirada"
              onclick="window._selectDelivery('retirada',this)">
        <i class="fas fa-store" aria-hidden="true"></i> Retirada
      </button>
    </div>
    <label class="checkout-field" id="coAddressField">
      <span>Endereço de entrega *</span>
      <input type="text" id="coAddress" maxlength="140" autocomplete="street-address"
             placeholder="Rua, número, bairro, complemento"
             value="${(user.address || '').replace(/"/g, '&quot;')}">
    </label>
    <p class="checkout-pickup-note" id="coPickupNote" hidden>
      Retirada no local: ${STORE.address}
    </p>
    <label class="checkout-field">
      <span>Observações</span>
      <textarea id="coNotes" maxlength="300" rows="2"
                placeholder="Ex.: sem shoyu, ponto de referência..."></textarea>
    </label>
  `;

  const coupon = summaryEl.querySelector('.coupon-area');
  summaryEl.insertBefore(wrap, coupon || summaryEl.querySelector('.payment-selector'));
}

window._deliveryType = 'entrega';
window._selectDelivery = function(type, btn) {
  window._deliveryType = type;
  document.querySelectorAll('.delivery-btn').forEach(b =>
    b.classList.toggle('active', b === btn));
  const addrField = document.getElementById('coAddressField');
  const pickup    = document.getElementById('coPickupNote');
  if (addrField) addrField.hidden = type !== 'entrega';
  if (pickup)    pickup.hidden    = type !== 'retirada';
};

/** Lê e valida o checkout. Retorna dados ou null (com toast). */
function readCheckout() {
  const name    = document.getElementById('coName')?.value.trim()    || '';
  const phone   = document.getElementById('coPhone')?.value.trim()   || '';
  const address = document.getElementById('coAddress')?.value.trim() || '';
  const notes   = document.getElementById('coNotes')?.value.trim()   || '';
  const deliveryType = window._deliveryType || 'entrega';

  if (!name) {
    showToast('Informe seu nome para o pedido 🙂', 'warning');
    document.getElementById('coName')?.focus();
    return null;
  }
  const phoneFmt = formatWhatsAppBR(phone);
  if (!phoneFmt) {
    showToast('Confira seu WhatsApp: DDD + número com 9 dígitos, ex.: (11) 99999-9999 🙂', 'warning');
    document.getElementById('coPhone')?.focus();
    return null;
  }
  if (deliveryType === 'entrega' && !address) {
    showToast('Informe o endereço de entrega 🙂', 'warning');
    document.getElementById('coAddress')?.focus();
    return null;
  }
  return { name, phone: phoneFmt, address, notes, deliveryType };
}

/* ── Enviar pedido WhatsApp ── */
export async function sendOrderWhatsApp() {
  if (!state.cart.length) return;

  const blocked = orderBlockReason();
  if (blocked) {
    showToast(`🌸 ${blocked}`, 'warning', 6000);
    return;
  }

  const checkout = readCheckout();
  if (!checkout) return;

  const subtotal = state.cart.reduce((s, c) => s + c.preco * c.qty, 0);
  const couponDiscount = _appliedCoupon ? _appliedCoupon.discount : 0;
  const deliveryFee = checkout.deliveryType === 'entrega' && STORE.deliveryFee != null
    ? STORE.deliveryFee : 0;
  const total = subtotal - couponDiscount + deliveryFee;

  /* ── Pagamento ── */
  const { method: payMethod, troco: trocoVal } = getPaymentInfo();
  const payLabels  = { debito: '💳 Cartão de débito', credito: '💳 Cartão de crédito', pix: '🟣 Pix (chave combinada no WhatsApp)', dinheiro: '💵 Dinheiro' };
  const pagamento  = payMethod
    ? `*Pagamento:* ${payLabels[payMethod] || payMethod}${payMethod === 'dinheiro' && trocoVal ? ` (troco para R$ ${trocoVal})` : ''}`
    : '';

  /* ── Cupom ── */
  const cupomLinha = _appliedCoupon
    ? `🎟️ *Cupom ${_appliedCoupon.code}:* -R$ ${formatPrice(couponDiscount)}`
    : '';

  /* ── Linhas do pedido ── */
  const lines = state.cart.map(c => {
    const sabor = c.sabor ? ` (${c.sabor})` : '';
    return `• ${c.qty}x ${c.nome}${sabor} — R$ ${formatPrice(c.preco * c.qty)}`;
  });

  /* ── Dados do cliente (checkout) + perfil (alergias) ── */
  const user = window.FL_USER || {};
  const alergia = user.allergies?.length
    ? `⚠️ *Alergias:* ${user.allergies.join(', ')}` : '';
  const obsPerfil = user.notes && user.notes !== checkout.notes
    ? `📝 *Obs do perfil:* ${user.notes}` : '';

  const entregaLinha = checkout.deliveryType === 'entrega'
    ? `🛵 *Entrega:* ${checkout.address}` +
      (STORE.deliveryFee != null
        ? `\n*Taxa de entrega:* R$ ${formatPrice(deliveryFee)}`
        : '\n*Taxa de entrega:* a confirmar')
    : `🏪 *Retirada no local:* ${STORE.address}`;

  /* ── Mensagem ── */
  const msg = [
    '🌸 *Flor de Lótus — Novo Pedido*',
    `*Cliente:* ${checkout.name}`,
    `*WhatsApp:* ${checkout.phone}`,
    '',
    ...lines,
    '',
    cupomLinha,
    `*Total: R$ ${formatPrice(total)}*`,
    '',
    pagamento,
    entregaLinha,
    checkout.notes ? `📝 *Obs:* ${checkout.notes}` : '',
    alergia,
    obsPerfil,
  ]
    .filter(Boolean)
    .join('\n');

  /* Guarda os dados para o próximo pedido + sincroniza perfil */
  const savedUser = {
    ...user,
    name: checkout.name,
    phone: checkout.phone,
    address: checkout.deliveryType === 'entrega' ? checkout.address : (user.address || ''),
  };
  try { localStorage.setItem('fl_user', JSON.stringify(savedUser)); } catch (_) {}
  window.FL_USER = savedUser;
  syncProfile().catch(() => {});

  /* ── Salva carrinho local ANTES de limpar ── */
  const cartSnapshot = [...state.cart];
  try {
    localStorage.setItem('fl_last_order', JSON.stringify({
      cart: cartSnapshot, total, savedAt: new Date().toISOString(),
    }));
  } catch (_) {}

  /* ── 1. Salva no Supabase (aguarda para pegar o ID) ── */
  let orderId = null;
  try {
    orderId = await saveOrder(cartSnapshot, total, payMethod, trocoVal, {
      name:         checkout.name,
      phone:        checkout.phone,
      address:      checkout.deliveryType === 'entrega' ? checkout.address : '',
      deliveryType: checkout.deliveryType,
      notes:        checkout.notes,
      couponCode:   _appliedCoupon?.code || null,
      discount:     couponDiscount,
    });
    if (!orderId) console.warn('[cart] saveOrder retornou null — verifique RLS no Supabase');
  } catch (err) {
    console.warn('[cart] saveOrder falhou:', err.message);
  }

  /* Reseta pagamento e cupom */
  resetPayment();
  const usedCoupon = _appliedCoupon;
  _appliedCoupon = null;

  /* Registra uso do cupom no Supabase */
  if (usedCoupon?.code && orderId) {
    useCoupon(usedCoupon.code, orderId).catch(() => {});
  }

  /* ── 2. Abre WhatsApp (número vem do config.js) ── */
  window.open(whatsappLink(msg), '_blank', 'noopener,noreferrer');

  /* ── 3. Fidelidade (servidor confere o pedido e conta) ── */
  const gift = await recordOrder(orderId);
  renderLoyaltyBadge();

  /* ── 4. Limpa carrinho ── */
  state.cart = [];
  persistData();
  updateCartUI();
  closeCartDrawer();

  /* ── 5. Mostra tela de acompanhamento ──
     Pix sem QR/copia-e-cola fabricado: a chave é combinada
     no WhatsApp até a integração real (Efí) estar ativa. */
  showOrderTracking(orderId, cartSnapshot, total);

  /* ── 6. Toast gift card (se ganhou) ── */
  if (gift) {
    setTimeout(() => {
      showToast(`🎁 Gift card ${gift.code} desbloqueado! Veja no seu perfil.`);
    }, 800);
  }
}
/* ── Upsell "Peça também" (2026-12-21) ──
   Até 3 itens de categorias diferentes das já no carrinho,
   preferindo porções/entradas. Nunca sugere item já no
   carrinho; inativo/esgotado nem chega ao menu (is_active). */
const UPSELL_PREFERIDOS = ['bolinhas', 'rolinho', 'canudos', 'sunomono', 'ceviche', 'carpaccio', 'sashimi'];

function sugestoesUpsell() {
  const noCarrinho = new Set(state.cart.map(c => c.id));
  const catsNoCarrinho = new Set(
    state.menu.filter(cat => cat.itens.some(it => noCarrinho.has(it.id))).map(cat => cat.id)
  );
  const candidatos = state.menu
    .filter(cat => !catsNoCarrinho.has(cat.id))
    .flatMap(cat => cat.itens)
    .filter(it => !noCarrinho.has(it.id) && it.is_active !== false);
  const score = it => {
    const nome = it.nome.toLowerCase();
    const pref = UPSELL_PREFERIDOS.findIndex(p => nome.includes(p));
    return (pref === -1 ? 99 : pref) - (it.destaque ? 50 : 0);
  };
  return candidatos.sort((a, b) => score(a) - score(b)).slice(0, 3);
}

function renderUpsell() {
  const el = document.getElementById('cartUpsell');
  if (!el) return;
  const sugestoes = state.cart.length ? sugestoesUpsell() : [];
  if (!sugestoes.length) { el.hidden = true; el.innerHTML = ''; return; }

  el.hidden = false;
  el.innerHTML = `
    <p class="upsell-title"><i class="fas fa-spa" aria-hidden="true"></i> Peça também</p>
    <div class="upsell-track">
      ${sugestoes.map(it => `
        <article class="upsell-card" data-id="${it.id}">
          <img src="${it.imagem}" alt="${it.nome}" loading="lazy" decoding="async"
               data-original="${it.imagemOriginal || it.imagem}"
               onerror="if(this.dataset.original&&this.src!==new URL(this.dataset.original,location.href).href){this.src=this.dataset.original}else{this.onerror=null;this.src='/assets/images/placeholder.jpg'}">
          <p class="upsell-name">${it.nome}</p>
          <div class="upsell-footer">
            <span class="upsell-price">R$ ${formatPrice(it.preco)}</span>
            <button class="btn-add upsell-add" aria-label="Adicionar ${it.nome}">
              <i class="fas fa-plus" aria-hidden="true"></i>
            </button>
          </div>
        </article>`).join('')}
    </div>`;

  el.querySelectorAll('.upsell-card').forEach(card => {
    card.querySelector('.upsell-add')?.addEventListener('click', () => {
      const item = state.menu.flatMap(c => c.itens).find(i => i.id === card.dataset.id);
      if (!item) return;
      if (item.sabores?.length) {
        // Escolha de sabor no detalhe, igual aos cards
        closeCartDrawer();
        import('./modal.js').then(m => m.openModal(item)).catch(() => {});
      } else {
        addToCart(item);
        renderCartDrawer();
      }
    });
  });
}
