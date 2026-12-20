'use strict';

/* ═══════════════════════════════════════════════════
   db.js — Cliente Supabase singleton
   Fase 0 (2026-12-13): o cliente anônimo NÃO acessa
   mais as tabelas privadas (orders, profiles, loyalty).
   Tudo passa por RPCs que só enxergam os dados do
   próprio aparelho (device_id). Ver migration
   supabase/migrations/20261213_fase0_rls_seguranca.sql
═══════════════════════════════════════════════════ */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SUPABASE_URL  = 'https://aflglnnruovheztrqneg.supabase.co';
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFmbGdsbm5ydW92aGV6dHJxbmVnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgzMDAwNjUsImV4cCI6MjA5Mzg3NjA2NX0.2LOqKN-SX52PbhBtLZA4cHpmjnj3hnOb9qz2N1ROYdU';

// ── Singleton ────────────────────────────────────
let _client = null;

export function getSupabase() {
  if (!_client) {
    _client = createClient(SUPABASE_URL, SUPABASE_ANON, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return _client;
}

// ── Device ID persistente ────────────────────────
// IDs novos usam UUID (mais entropia = mais difícil
// adivinhar o device_id de outro cliente).
export function getDeviceId() {
  let id = localStorage.getItem('fl_device_id');
  if (!id) {
    id = window.crypto?.randomUUID
      ? crypto.randomUUID()
      : 'dev_' + Math.random().toString(36).slice(2, 18) + Date.now();
    localStorage.setItem('fl_device_id', id);
  }
  return id;
}

// ── Sync de perfil (localStorage → Supabase via RPC) ──
export async function syncProfile() {
  const user = _getUserLocal();
  if (!user) return;

  try {
    const { error } = await getSupabase().rpc('upsert_profile', {
      p_device_id: getDeviceId(),
      p_name:      user.name      || '',
      p_phone:     user.phone     || '',
      p_address:   user.address   || '',
      p_allergies: user.allergies || [],
      p_notes:     user.notes     || '',
    });

    if (error) console.warn('[db] syncProfile:', error.message);
    else       console.log('[db] perfil sincronizado ✓');
  } catch (e) {
    console.warn('[db] syncProfile offline:', e.message);
  }
}

// ── Salvar pedido no Supabase (via RPC create_order) ──
// extra: { name, phone, address, deliveryType, notes,
//          couponCode, discount } — dados do checkout.
// Sem extra, cai para o perfil salvo no aparelho.
export async function saveOrder(cart, total, payMethod, trocoVal, extra = {}) {
  const user = _getUserLocal();

  try {
    const { data, error } = await getSupabase().rpc('create_order', {
      p_device_id:      getDeviceId(),
      p_client_name:    extra.name    ?? user?.name    ?? '',
      p_client_phone:   extra.phone   ?? user?.phone   ?? '',
      p_client_address: extra.address ?? user?.address ?? '',
      p_items:          cart,
      p_total:          total,
      p_payment_method: payMethod || 'dinheiro',
      p_troco_para:     payMethod === 'dinheiro' && trocoVal ? Number(trocoVal) : null,
      p_delivery_type:  extra.deliveryType || 'entrega',
      p_notes:          extra.notes || null,
      p_coupon_code:    extra.couponCode || null,
      p_discount:       extra.discount || 0,
    });

    if (error) {
      console.warn('[db] saveOrder:', error.message);
      return null;
    }
    console.log('[db] pedido salvo ✓', data);
    return data; // uuid do pedido
  } catch (e) {
    console.warn('[db] saveOrder offline:', e.message);
    return null;
  }
}

// ── Fidelidade: leitura do servidor ──────────────
export async function fetchLoyalty(deviceId) {
  try {
    const { data, error } = await getSupabase()
      .rpc('get_loyalty', { p_device_id: deviceId || getDeviceId() });

    if (error) {
      console.warn('[db] fetchLoyalty:', error.message);
      return null;
    }
    return data; // { total_orders, gift_cards, needed }
  } catch (e) {
    console.warn('[db] fetchLoyalty offline:', e.message);
    return null;
  }
}

// ── Fidelidade: servidor confere o pedido e conta ─
// Retorna { total_orders, gift_cards, gift_card, needed }
export async function registerLoyaltyOrder(orderId) {
  if (!orderId) return null;
  try {
    const { data, error } = await getSupabase().rpc('register_loyalty_order', {
      p_device_id: getDeviceId(),
      p_order_id:  orderId,
    });

    if (error) {
      console.warn('[db] registerLoyaltyOrder:', error.message);
      return null;
    }
    return data;
  } catch (e) {
    console.warn('[db] registerLoyaltyOrder offline:', e.message);
    return null;
  }
}

// ── Status do próprio pedido (acompanhamento) ────
export async function fetchOrderStatus(orderId) {
  if (!orderId) return null;
  try {
    const { data, error } = await getSupabase().rpc('get_order_status', {
      p_order_id:  orderId,
      p_device_id: getDeviceId(),
    });

    if (error) return null;
    return data; // 'pendente' | 'preparando' | ... | null
  } catch (_) {
    return null;
  }
}

// ── Helper interno ───────────────────────────────
function _getUserLocal() {
  try { return JSON.parse(localStorage.getItem('fl_user') || 'null'); }
  catch { return null; }
}
