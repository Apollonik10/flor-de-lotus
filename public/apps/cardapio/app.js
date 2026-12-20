'use strict';

/* ═══════════════════════════════════════════════════
   app.js — Bootstrap da aplicação
════════════════════════════════════════════════════ */

import { state, loadPersistedData } from './js/state.js';
import { fetchMenu, checkStoreStatus, subscribeToRealtimeUpdates } from './js/services/menuService.js';
import { renderFilterBar, renderContent } from './js/render.js';
import { bindGlobalEvents }               from './js/events.js';
import { registerSW }                     from './js/sw.js';
import { changeCartQty, closeCartDrawer, updateCartUI, revalidateCart } from './js/cart.js';
import { renderLoyaltyBadge, initLoyalty }             from './js/loyalty.js';
import {
  openProfileDrawer,
  closeProfileDrawer,
  renderProfileDrawer
} from './js/profile.js';

import { updateFavBadge }                    from './js/favorites.js';
import { syncProfile }                       from './js/services/profileService.js';
import { checkActiveOrder, reopenTracking, closeOrderTracking, cancelOrder } from './js/order-tracking.js';
import { initPush } from './js/services/pushService.js';
import { STORE, ordersEnabled } from './js/config.js';

/* Selo aberto/fechado + banner. Sem WhatsApp configurado
   (mudança para SP), o aviso de fechado manda. */
function applyStoreStatus(store) {
  state.store = store;
  const badge  = document.getElementById('storeBadge');
  const banner = document.getElementById('storeBanner');
  if (!badge || !banner) return;

  if (!ordersEnabled()) {
    badge.textContent = 'Fechado';
    badge.className = 'store-badge closed';
    banner.textContent = `🌸 ${STORE.closedNotice} Cardápio em breve na Vila Mara, São Paulo.`;
    banner.hidden = false;
    document.body.classList.add('has-store-banner');
    return;
  }

  if (store.is_open === true) {
    badge.textContent = 'Aberto agora';
    badge.className = 'store-badge open';
  } else if (store.is_open === false) {
    badge.textContent = 'Fechado';
    badge.className = 'store-badge closed';
  } else {
    badge.textContent = 'Horário a confirmar';
    badge.className = 'store-badge unknown';
  }

  const msg = store.banner || (store.is_open === false ? store.reason : '');
  banner.textContent = msg ? `🌸 ${msg}` : '';
  banner.hidden = !msg;
  document.body.classList.toggle('has-store-banner', Boolean(msg));
}

async function init() {
  console.log('[init] Bootstrap iniciado');
  loadPersistedData();
  // Depuração global só em ambiente local, nunca em produção
  if (['localhost', '127.0.0.1'].includes(location.hostname)) window.FL_STATE = state;

  // 1. Inicia busca do menu imediatamente
  const menuPromise = fetchMenu();
  const storePromise = checkStoreStatus();

  // 2. Aguarda o menu e renderiza assim que possível
  try {
    const menuRes = await menuPromise;
    console.log('[init] Menu resolvido, itens:', state.menu.length);
    
    renderFilterBar();
    renderContent();
    revalidateCart();
    updateCartUI();
    renderProfileDrawer();
    console.log('[init] Renderização inicial concluída');
  } catch (err) {
    console.error('[init] Falha ao renderizar menu inicial:', err);
  }

  // 3. Aguarda status da loja em background
  applyStoreStatus(state.store); // selo imediato (fechado/mudança)
  storePromise.then(applyStoreStatus)
    .catch(e => console.warn('[init] Erro ao verificar status da loja:', e));

  // 4. Forçar um re-render após 1.5s para garantir visibilidade
  setTimeout(() => {
    if (state.menu.length > 0 && !document.querySelector('.item-card')) {
      console.log('[init] Forçando re-render de segurança...');
      renderContent();
    }
  }, 1500);

  // 5. Ativa Realtime e outros serviços
  subscribeToRealtimeUpdates((type, data) => {
    if (type === 'menu') {
      renderContent();
      revalidateCart();
    } else if (type === 'config') {
      checkStoreStatus().then(applyStoreStatus).catch(() => {});
    }
  });

  bindGlobalEvents();
  registerSW();
  renderLoyaltyBadge();
  updateFavBadge();

  // Sincroniza fidelidade (Supabase)
  initLoyalty().catch(() => {});

  // Verifica se há pedido ativo do localStorage
  checkActiveOrder();

  // Sync em background
  syncProfile().catch(() => {});

  // Inicializa push notifications (Fase 6)
  initPush().catch(() => {});

  /* Eventos específicos */
  document.getElementById('btnCloseCart')?.addEventListener('click', closeCartDrawer);
  document.getElementById('fabTrack')?.addEventListener('click', reopenTracking);

  /* Escape fecha tudo */
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeOrderTracking();
  });
}

/* Expõe para onclick inline */
window.changeCartQty       = changeCartQty;
window.openProfileDrawer   = openProfileDrawer;
window.closeProfileDrawer  = closeProfileDrawer;
window.renderProfileDrawer = renderProfileDrawer;

document.addEventListener('DOMContentLoaded', init);
