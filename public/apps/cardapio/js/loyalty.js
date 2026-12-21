'use strict';

/* ═══════════════════════════════════════════════════
   loyalty.js — Cartão Fidelidade
   · A cada 10 pedidos ≥ R$50 → gift card de R$60 (um combo basico gratis)
   · Fase 0 (2026-12-13): quem conta é o SERVIDOR.
     O navegador só exibe o que o servidor devolve —
     não dá mais para forjar gift card no localStorage.
   · Cache local apenas para exibição offline.
═══════════════════════════════════════════════════ */

import { getDeviceId } from './services/profileService.js';
import { fetchLoyalty, registerLoyaltyOrder } from './services/loyaltyService.js';

const CACHE_KEY       = 'fl_loyalty_cache';
const ORDERS_PER_GIFT = 10;

let _cache = _loadCache();

function _loadCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null')
      || { total_orders: 0, gift_cards: [], needed: ORDERS_PER_GIFT };
  } catch {
    return { total_orders: 0, gift_cards: [], needed: ORDERS_PER_GIFT };
  }
}

function _saveCache(data) {
  _cache = {
    total_orders: data.total_orders || 0,
    gift_cards:   data.gift_cards   || [],
    needed:       data.needed       || ORDERS_PER_GIFT,
  };
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(_cache)); } catch (_) {}
  renderLoyaltyBadge();
}

/* ── Inicialização: busca a verdade no servidor ── */
export async function initLoyalty() {
  const remote = await fetchLoyalty(getDeviceId());
  if (remote) _saveCache(remote);
}

/* ── Registra pedido: servidor confere e conta ──
   Retorna o gift card gerado, ou null. */
export async function recordOrder(orderId) {
  if (!orderId) return null;
  const result = await registerLoyaltyOrder(orderId);
  if (!result) return null;
  _saveCache(result);
  return result.gift_card || null;
}

/* ── Status atual da fidelidade (para exibição) ── */
export function getLoyaltyStatus() {
  const needed    = _cache.needed || ORDERS_PER_GIFT;
  const progress  = _cache.total_orders % needed;
  const gifts     = _cache.gift_cards || [];
  const available = gifts.filter(g => !g.usado).length;
  return {
    totalPedidos: _cache.total_orders,
    progress,
    needed,
    pct: Math.round((progress / needed) * 100),
    available,
    gifts,
  };
}

export function getGiftCards() {
  return _cache.gift_cards || [];
}

/* ── Atualiza badge no botão de perfil ── */
export function renderLoyaltyBadge() {
  const badge = document.getElementById('loyaltyBadge');
  if (!badge) return;
  const { available, progress } = getLoyaltyStatus();
  if (available > 0) {
    badge.textContent = available;
    badge.classList.add('visible', 'gift-ready');
  } else if (progress > 0) {
    badge.textContent = progress;
    badge.classList.add('visible');
    badge.classList.remove('gift-ready');
  } else {
    badge.classList.remove('visible', 'gift-ready');
  }
}
