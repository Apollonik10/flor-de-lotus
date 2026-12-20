'use strict';

/* ═══════════════════════════════════════════════════
   couponService.js — Serviço de Cupons de Desconto
   Fase 0 (2026-12-13): validação e uso só via RPC,
   nas assinaturas reais do banco (antes o cliente
   chamava parâmetros que não existiam e o cupom
   nunca validava). A tabela coupons não é mais
   legível pelo cliente.
═══════════════════════════════════════════════════ */

import { getSupabase, getDeviceId } from '../db.js';

/**
 * Valida um cupom para o valor do pedido.
 * @returns {Promise<{valid:boolean, code?:string, discount?:number,
 *                    discount_type?:string, discount_value?:number,
 *                    error?:string}>}
 *          discount = valor do desconto em R$
 */
export async function validateCoupon(code, orderValue) {
  if (!code || !orderValue) {
    return { valid: false, error: 'Código e valor obrigatórios' };
  }

  const normalized = code.trim().toUpperCase();

  try {
    const { data, error } = await getSupabase().rpc('apply_coupon', {
      p_coupon_code: normalized,
      p_order_total: orderValue,
    });

    if (error) {
      console.warn('[coupon] validate error:', error.message);
      return { valid: false, error: 'Erro ao validar cupom' };
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (!row?.valid) {
      return { valid: false, error: row?.message || 'Cupom inválido' };
    }

    return {
      valid:          true,
      code:           normalized,
      discount:       Number(row.discount_value) || 0,
      discount_type:  'percent',
      discount_value: row.discount_percent,
    };
  } catch (e) {
    console.warn('[coupon] validate offline:', e.message);
    return { valid: false, error: 'Sem conexão' };
  }
}

/**
 * Registra o uso do cupom num pedido real deste aparelho.
 * O servidor confere dono do pedido e cupom aplicado.
 */
export async function useCoupon(code, orderId) {
  if (!code || !orderId) return;

  try {
    const { error } = await getSupabase().rpc('use_coupon', {
      p_coupon_code: String(code).trim().toUpperCase(),
      p_order_id:    orderId,
      p_device_id:   getDeviceId(),
    });

    if (error) console.warn('[coupon] use error:', error.message);
  } catch (e) {
    console.warn('[coupon] use offline:', e.message);
  }
}
