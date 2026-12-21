'use strict';
/* ═══════════════════════════════════════════════════
   api.js — Fonte de dados do cardápio
═══════════════════════════════════════════════════ */

import { state, dom } from './state.js';
import { getSupabase } from './db.js';
import { webpImageSrc } from './utils.js';

// URL de reserva — só se o banco falhar (fonte única é o Supabase)
const basePath = window.location.pathname.startsWith('/flor-de-lotus') ? '/flor-de-lotus' : '';
const MENU_URL = `${basePath}/assets/menu.json`;

/**
 * Helper para fetch com timeout
 */
async function fetchWithTimeout(url, options = {}, timeout = 6000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(id);
    return response;
  } catch (err) {
    clearTimeout(id);
    throw err;
  }
}

/**
 * Busca o cardápio — FONTE ÚNICA: tabela products/categories
 * do Supabase, a mesma que o painel admin edita.
 * O menu.json é só reserva de emergência (banco fora do ar
 * ou tabela vazia antes do seed da Fase 1).
 */
export async function fetchMenu() {
  try {
    const supabase = getSupabase();
    const [catRes, prodRes] = await Promise.all([
      supabase.from('categories').select('*').order('sort_order'),
      supabase.from('products').select('*').eq('is_active', true)
    ]);

    if (!catRes.error && !prodRes.error && prodRes.data?.length) {
      state.menu = organizeMenu(catRes.data, prodRes.data);
      if (state.menu.length) {
        console.log('[api] menu carregado do Supabase (fonte única) ✓');
        return state.menu;
      }
    }
    console.warn('[api] Supabase vazio/erro — usando menu.json de reserva');
  } catch (err) {
    console.warn('[api] Supabase indisponível — usando menu.json de reserva:', err.message);
  }

  return fetchMenuFallback();
}

/**
 * Organiza produtos dentro de suas categorias (formato esperado pelo app)
 */
function organizeMenu(categories, products) {
  const basePath = window.location.pathname.startsWith('/flor-de-lotus') ? '/flor-de-lotus' : '';
  return categories.map(cat => ({
    id: cat.id,
    nome: cat.name,
    icone: cat.icon,
    descricao: cat.description,
    itens: products
      .filter(p => p.category_id === cat.id)
      .map(p => {
        let img = p.image_url || '';
        if (img) {
          if (!img.startsWith(basePath)) {
            img = basePath + (img.startsWith('/') ? img : '/' + img);
          }
        }
        // Promoção "de/por": vale com is_promo, promo_price válido
        // e dentro da validade. Sem promoção, preco = price normal.
        const precoBase  = Number(p.price);
        const promoPrice = p.promo_price == null ? null : Number(p.promo_price);
        const promoAtiva = !!p.is_promo
          && promoPrice > 0 && promoPrice < precoBase
          && (!p.promo_until || new Date(p.promo_until) > new Date());
        return {
          id: p.id,
          nome: p.name,
          preco: promoAtiva ? promoPrice : precoBase,
          precoOriginal: promoAtiva ? precoBase : null,
          promoUntil: promoAtiva ? (p.promo_until || null) : null,
          descricao: p.description,
          porcao: p.portion,
          imagem: webpImageSrc(img),
          imagemOriginal: img,
          sabores: p.flavors || [],
          tags: p.tags || [],
          destaque: p.is_featured,
          is_promo: p.is_promo,
          is_active: p.is_active
        };
      })
  })).filter(cat => cat.itens.length > 0);
}

/**
 * Ativa ouvintes em tempo real para o cardápio e status da loja
 */
export function subscribeToRealtimeUpdates(onUpdate) {
  const supabase = getSupabase();

  // 1. Ouvir mudanças em produtos
  supabase
    .channel('public:products')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, async () => {
      console.log('[api] Mudança detectada nos produtos, atualizando...');
      await fetchMenu();
      if (onUpdate) onUpdate('menu');
    })
    .subscribe();

  // 2. Ouvir mudanças no status da loja
  supabase
    .channel('public:store_config')
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'store_config' }, async (payload) => {
      console.log('[api] Mudança detectada na configuração:', payload.new.key);
      if (onUpdate) onUpdate('config', payload.new);
    })
    .subscribe();
}

async function fetchMenuFallback() {
  console.log('[api] Carregando fallback JSON...');
  const basePath = window.location.pathname.startsWith('/flor-de-lotus') ? '/flor-de-lotus' : '';
  try {
    const res = await fetchWithTimeout(MENU_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    state.menu = (data.categorias || []).map(cat => ({
      ...cat,
      itens: cat.itens.map(it => {
        let img = it.imagem || '';
        if (img) {
          if (!img.startsWith(basePath)) {
            img = basePath + (img.startsWith('/') ? img : '/' + img);
          }
        }
        return { ...it, imagem: webpImageSrc(img), imagemOriginal: img };
      })
    }));
    console.log('[api] menu carregado do JSON fallback ✓');
    return state.menu;
  } catch (err) {
    console.error('[api] fallback falhou:', err);
    return [];
  }
}

/**
 * Status da loja a partir do store_config (painel admin).
 * is_open: true (aberto) | false (fechado) | null (desconhecido —
 * banco fora do ar ou sem configuração; nunca fingir que abriu).
 * Horário de SP ainda não definido: quem manda é o painel.
 */
export async function checkStoreStatus() {
  try {
    const supabase = getSupabase();
    const { data, error } = await supabase.from('store_config').select('*');
    if (error || !data?.length) return { is_open: null, reason: '', banner: '' };

    const status = data.find(c => c.key === 'status')?.value || {};
    const hours  = data.find(c => c.key === 'hours')?.value  || [];
    const banner = status.banner_msg || '';

    if (status.manual_closed) {
      return { is_open: false, reason: banner || 'Fechado no momento', banner };
    }
    if (!hours.length) return { is_open: null, reason: '', banner };

    // Agora em America/Sao_Paulo, independente do fuso do aparelho
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
    }).formatToParts(new Date());
    const get = t => parts.find(x => x.type === t)?.value;
    const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
    const currentTime = (Number(get('hour')) % 24) * 60 + Number(get('minute'));

    const todayRule = hours.find(h => h.day === day);
    if (!todayRule || todayRule.closed) {
      return { is_open: false, reason: 'Fechado hoje', banner };
    }

    const [hOpen, mOpen]   = todayRule.open.split(':').map(Number);
    const [hClose, mClose] = todayRule.close.split(':').map(Number);
    const openMinutes  = hOpen * 60 + mOpen;
    const closeMinutes = hClose * 60 + mClose;

    const isOpen = closeMinutes < openMinutes
      ? currentTime >= openMinutes || currentTime <= closeMinutes
      : currentTime >= openMinutes && currentTime <= closeMinutes;

    return {
      is_open: isOpen,
      reason: isOpen ? '' : `Abrimos às ${todayRule.open}`,
      banner,
    };
  } catch (e) {
    console.warn('[api] status da loja desconhecido:', e.message);
    return { is_open: null, reason: '', banner: '' };
  }
}

function renderErrorUI(msg) {
  const container = dom.mainContent();
  if (container) {
    container.innerHTML = `
      <div style="padding:3rem 1rem;text-align:center;color:rgba(245,245,245,.6)">
        <i class="fas fa-exclamation-circle" style="font-size:2rem;display:block;margin-bottom:.8rem"></i>
        <p>Erro ao carregar cardápio<br>
        <small style="opacity:.6">${msg}</small></p>
      </div>`;
  }
}
