'use strict';

/* ═══════════════════════════════════════════════════
   order-tracking.js — Acompanhamento de pedido
   Fase 0 (2026-12-13): status só via RPC
   get_order_status (id + device_id). Sem realtime
   direto na tabela orders — ela não é mais legível
   pelo cliente. Polling a cada 5s enquanto houver
   pedido ativo.
═══════════════════════════════════════════════════ */

import { fetchOrderStatus } from './db.js';
import { formatPrice }  from './utils.js';

const STORAGE_KEY   = 'fl_active_order';
const POLL_INTERVAL = 5_000;    // 5s fallback (garante atualização rápida)
const MAX_ORDER_AGE = 8 * 3600_000;   // 8h
const DELIVERED_TTL = 2 * 3600_000;   // 2h após entregue

let _pollTimer = null;

const STATUS_STEPS = [
  { key: 'pendente',   label: 'Recebido',   icon: 'fa-clock'       },
  { key: 'pago',       label: 'Pago',       icon: 'fa-circle-check' },
  { key: 'preparando', label: 'Preparando', icon: 'fa-fire-burner'  },
  { key: 'pronto',     label: 'Pronto!',    icon: 'fa-bell'         },
  { key: 'entregue',   label: 'Entregue',   icon: 'fa-motorcycle'   },
];

/* ════════════════════════════════════════
   API pública
════════════════════════════════════════ */

/** Chamado imediatamente após envio do pedido */
export function showOrderTracking(orderId, cart, total) {
  _saveActiveOrder({ orderId, cart, total, status: 'pendente' });
  _showFab(true);
  _startBackground(orderId);   // inicia polling sem precisar abrir modal
  _openModal();
}

/**
 * Verifica pedido ativo ao iniciar o app.
 * Se encontrar um orderId válido, retoma o polling imediatamente.
 */
export function checkActiveOrder() {
  const order = _loadActiveOrder();
  if (!order) return;

  const age = Date.now() - new Date(order.savedAt).getTime();

  if (order.status === 'entregue' && age > DELIVERED_TTL) {
    _clearActiveOrder();
    return;
  }
  if (age > MAX_ORDER_AGE) {
    _clearActiveOrder();
    return;
  }

  _showFab(true);

  // Retoma o polling no boot, não espera o usuário clicar
  if (order.status !== 'entregue') {
    _startBackground(order.orderId);
  }
}

/** Abre o modal com dados do pedido ativo */
export function reopenTracking() {
  _openModal();
}

/** Fecha o modal (mantém localStorage, FAB e polling ativos) */
export function closeOrderTracking() {
  _closeModal();
  // polling permanece ativo em background — NÃO cancela aqui
}

/** Cancela o pedido completamente */
export function cancelOrder() {
  _stopBackground();
  _clearActiveOrder();
  _showFab(false);
  _closeModal();
}

/* ════════════════════════════════════════
   Background: polling do status via RPC
════════════════════════════════════════ */

function _startBackground(orderId) {
  _stopBackground();   // garante limpeza
  if (!orderId) return;
  _pollOrderStatus(orderId);
  _pollTimer = setInterval(() => _pollOrderStatus(orderId), POLL_INTERVAL);
}

function _stopBackground() {
  clearInterval(_pollTimer);
  _pollTimer = null;
}

/** Busca o status do próprio pedido (RPC com device_id) */
async function _pollOrderStatus(orderId) {
  if (!orderId) return;
  const status = await fetchOrderStatus(orderId);
  if (!status) return;

  const current = _loadActiveOrder();
  if (!current || current.status === status) return;
  _onStatusChange(orderId, status);
}

/* ════════════════════════════════════════
   FAB
════════════════════════════════════════ */

function _showFab(visible) {
  const tryShow = () => {
    const fab = document.getElementById('fabTrack');
    if (!fab) {
      if (visible) setTimeout(tryShow, 300);
      return;
    }
    fab.classList.toggle('visible', visible);
  };
  tryShow();
}

/* ════════════════════════════════════════
   Modal
════════════════════════════════════════ */

function _openModal() {
  const order = _loadActiveOrder();
  if (!order) return;

  _closeModal(false);

  const overlay = document.getElementById('modalOverlay');
  const modal   = _buildModal(order);

  document.body.appendChild(modal);
  overlay?.classList.add('open');
  document.body.style.overflow = 'hidden';

  requestAnimationFrame(() => {
    requestAnimationFrame(() => modal.classList.add('open'));
  });

  modal.querySelector('.btn-tracking-close')
    ?.addEventListener('click', closeOrderTracking);

  modal.querySelector('.btn-tracking-cancel')
    ?.addEventListener('click', () => {
      if (confirm('Limpar acompanhamento deste pedido?')) cancelOrder();
    });

  // Reflete status já salvo localmente
  if (order.status && order.status !== 'pendente') {
    _updateSteps(modal, order.status);
    _updateSubtitle(modal, order.status);
  }
}

function _closeModal(restoreScroll = true) {
  const modal = document.getElementById('orderTrackingModal');
  if (!modal) return;

  modal.classList.remove('open');
  setTimeout(() => modal.remove(), 420);

  const cartOpen    = document.getElementById('cartDrawer')?.classList.contains('open');
  const profileOpen = document.getElementById('profileDrawer')?.classList.contains('open');
  if (!cartOpen && !profileOpen) {
    document.getElementById('modalOverlay')?.classList.remove('open');
    if (restoreScroll) document.body.style.overflow = '';
  }
}

/* ════════════════════════════════════════
   HTML do modal
════════════════════════════════════════ */

function _buildModal({ orderId, cart, total, status }) {
  const el = document.createElement('article');
  el.id        = 'orderTrackingModal';
  el.className = 'order-tracking-modal';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'Acompanhar pedido');

  const shortId = orderId ? String(orderId).slice(-6).toUpperCase() : null;

  const stepsHTML = STATUS_STEPS.map((s, i) => `
    <div class="tracking-step ${status === s.key ? 'active' : ''}" data-status="${s.key}">
      <div class="tracking-step-icon">
        <i class="fas ${s.icon}" aria-hidden="true"></i>
      </div>
      <span class="tracking-step-label">${s.label}</span>
    </div>
    ${i < STATUS_STEPS.length - 1 ? '<div class="tracking-connector"></div>' : ''}
  `).join('');

  const itemLines = cart.map(c => `
    <div class="tracking-item">
      <span class="tracking-item-qty">${c.qty}×</span>
      <span class="tracking-item-name">
        ${c.nome}${c.sabor ? ` <small>(${c.sabor})</small>` : ''}
      </span>
      <span class="tracking-item-price">R$ ${formatPrice(c.preco * c.qty)}</span>
    </div>
  `).join('');

  const statusMessages = {
    pendente:   '⏳ Aguardando o restaurante confirmar...',
    pago:       '✅ Pagamento confirmado!',
    preparando: '🔥 Seu pedido está sendo preparado!',
    pronto:     '🛎️ Pedido pronto! Saindo para entrega.',
    entregue:   '🏍️ Pedido entregue. Bom apetite!',
  };

  const showCancel = status !== 'entregue';
  const hasTracking = !!orderId;

  el.innerHTML = `
    <div class="modal-handle" role="presentation"></div>

    <button class="btn-modal-close btn-tracking-close" aria-label="Fechar">
      <i class="fas fa-times" aria-hidden="true"></i>
    </button>

    <div class="tracking-body">
      <div class="tracking-header">
        <p class="tracking-eyebrow">
          ${shortId ? `Pedido #${shortId}` : 'Seu pedido'}
        </p>
        <h2 class="tracking-title">Acompanhar <em>pedido</em></h2>
        <p class="tracking-sub" id="trackingSub">
          ${statusMessages[status] || statusMessages.pendente}
        </p>
      </div>

      <div class="tracking-steps" id="trackingSteps"
           role="list" aria-label="Progresso do pedido">
        ${stepsHTML}
      </div>

      <div class="tracking-wa-note">
        <i class="fab fa-whatsapp" aria-hidden="true"></i>
        <span>
          Pedido enviado pelo WhatsApp.
          ${hasTracking
            ? 'Status atualiza aqui automaticamente.'
            : 'Confirme o status diretamente pelo WhatsApp.'}
        </span>
      </div>

      <div class="tracking-items">
        <p class="tracking-items-title">Resumo do pedido</p>
        ${itemLines}
        <div class="tracking-total">
          <span>Total</span>
          <span>R$ ${formatPrice(total)}</span>
        </div>
      </div>

      ${showCancel ? `
        <button class="btn-tracking-cancel" aria-label="Limpar acompanhamento">
          <i class="fas fa-trash-alt" aria-hidden="true"></i>
          Limpar acompanhamento
        </button>
      ` : ''}
    </div>
  `;

  return el;
}

/* ════════════════════════════════════════
   Mudança de status (polling)
════════════════════════════════════════ */

function _onStatusChange(orderId, newStatus) {
  // Persiste novo status
  const order = _loadActiveOrder();
  if (order) {
    order.status = newStatus;
    _saveActiveOrder(order);
  }

  // Atualiza modal se estiver aberto
  const modal = document.getElementById('orderTrackingModal');
  if (modal) {
    _updateSteps(modal, newStatus);
    _updateSubtitle(modal, newStatus);

    if (newStatus === 'entregue') {
      modal.querySelector('.btn-tracking-cancel')?.remove();
    }
  }

  // Vibração de feedback ao mudar status
  if (navigator.vibrate) navigator.vibrate(120);

  // Entregue → limpa após 2min e para background
  if (newStatus === 'entregue') {
    setTimeout(() => {
      _stopBackground();
      _clearActiveOrder();
      _showFab(false);
    }, DELIVERED_TTL);
  }
}

/* ════════════════════════════════════════
   Atualização visual
════════════════════════════════════════ */

function _updateSteps(modal, currentStatus) {
  const steps     = modal.querySelectorAll('.tracking-step');
  const statusIdx = STATUS_STEPS.findIndex(s => s.key === currentStatus);

  steps.forEach((step, i) => {
    step.classList.remove('active', 'done');
    if (i < statusIdx) step.classList.add('done');
    if (i === statusIdx) step.classList.add('active');
  });
}

function _updateSubtitle(modal, status) {
  const messages = {
    pago:       '✅ Pagamento confirmado!',
    preparando: '🔥 Seu pedido está sendo preparado!',
    pronto:     '🛎️ Pedido pronto! Saindo para entrega.',
    entregue:   '🏍️ Pedido entregue. Bom apetite!',
  };
  const sub = modal.querySelector('#trackingSub');
  if (sub && messages[status]) sub.textContent = messages[status];
}

/* ════════════════════════════════════════
   localStorage helpers
════════════════════════════════════════ */

function _saveActiveOrder(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      ...data,
      savedAt: data.savedAt || new Date().toISOString(),
    }));
  } catch (err) {
    console.warn('[tracking] save:', err.message);
  }
}

function _loadActiveOrder() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch { return null; }
}

function _clearActiveOrder() {
  localStorage.removeItem(STORAGE_KEY);
}
