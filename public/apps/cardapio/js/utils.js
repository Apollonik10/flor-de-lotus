'use strict';

/* ═══════════════════════════════════════════════════
   utils.js — Funções utilitárias puras
   Sem dependências de UI ou estado mutável.
═══════════════════════════════════════════════════ */

import { state } from './state.js';

/** Formata número para moeda BR: 10.5 → "10,50" */
export function formatPrice(value) {
  return value.toFixed(2).replace('.', ',');
}

/** Busca item pelo id em todas as categorias */
export function findItem(id) {
  for (const cat of state.menu) {
    const item = cat.itens.find(i => i.id === id);
    if (item) return item;
  }
  return null;
}

/** Última palavra do título em itálico */
export function formatTitle(nome) {
  const words = nome.trim().split(' ');
  if (words.length === 1) return `<em>${nome}</em>`;
  const last = words.pop();
  return `${words.join(' ')} <em>${last}</em>`;
}

/* ── Imagens WebP dos pratos ──
   O banco (products.image_url) e o menu.json guardam os caminhos
   originais (.jpg/.png). Para as fotos já convertidas abaixo, o
   front pede a versão .webp (900px, ~50KB) e guarda o original
   em imagemOriginal para fallback no onerror. Foto nova fora da
   lista continua carregando o arquivo original, sem quebrar. */
const WEBP_CONVERTIDAS = new Set([
  'assets/images/arco-iris-especial.jpg',
  'assets/images/arco-iris.jpg',
  'assets/images/bento.jpg',
  'assets/images/bolinho.jpg',
  'assets/images/burger.jpg',
  'assets/images/canape.jpg',
  'assets/images/canudo.png',
  'assets/images/carpaccio.png',
  'assets/images/ceviche.png',
  'assets/images/combos/40variados.jpg',
  'assets/images/combos/chef.jpg',
  'assets/images/combos/crocante.jpg',
  'assets/images/combos/delicia.jpg',
  'assets/images/combos/felicidade.png',
  'assets/images/combos/maravilha.png',
  'assets/images/combos/reserva.jpg',
  'assets/images/dragon.jpg',
  'assets/images/holl-supremo.png',
  'assets/images/hossomaki.jpg',
  'assets/images/hot-dog.jpg',
  'assets/images/hot.jpg',
  'assets/images/joy.jpg',
  'assets/images/kane-haro.jpg',
  'assets/images/kane-keijo.jpg',
  'assets/images/kane-shake.png',
  'assets/images/minitemaki.jpg',
  'assets/images/nigiri-krok.png',
  'assets/images/nigiri.jpg',
  'assets/images/pizza.jpg',
  'assets/images/rolinho.jpg',
  'assets/images/sashimi.jpg',
  'assets/images/sunomono-especial.jpg',
  'assets/images/sunomono.png',
  'assets/images/supremo.png',
  'assets/images/temaki-haro.jpg',
  'assets/images/temaki-lotus.jpg',
  'assets/images/temaki.jpg',
  'assets/images/trak-dragon.png',
  'assets/images/uramaki.jpg'
]);

export function webpImageSrc(path) {
  if (!path || /^https?:\/\//.test(path)) return path;
  const clean = path.replace(/^\/flor-de-lotus/, '').replace(/^\//, '');
  if (!WEBP_CONVERTIDAS.has(clean)) return path;
  return path.replace(/\.(jpe?g|png)$/i, '.webp');
}

/* ── WhatsApp brasileiro ──
   Aceita máscara e +55; exige DDD válido + celular de 9 dígitos
   começando com 9. Devolve só dígitos com 55, ou null se inválido. */
const DDDS_VALIDOS = new Set([
  11,12,13,14,15,16,17,18,19,21,22,24,27,28,31,32,33,34,35,37,38,
  41,42,43,44,45,46,47,48,49,51,53,54,55,61,62,63,64,65,66,67,68,69,
  71,73,74,75,77,79,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99
]);
export function normalizeWhatsAppBR(value) {
  let d = String(value || '').replace(/\D/g, '');
  if (d.startsWith('55') && (d.length === 12 || d.length === 13)) d = d.slice(2);
  if (d.length !== 11) return null;
  if (!DDDS_VALIDOS.has(Number(d.slice(0, 2)))) return null;
  if (d[2] !== '9') return null;
  if (/^(\d)\1{10}$/.test(d)) return null;
  return '55' + d;
}
export function formatWhatsAppBR(value) {
  const d = normalizeWhatsAppBR(value);
  if (!d) return null;
  return `(${d.slice(2, 4)}) ${d.slice(4, 9)}-${d.slice(9)}`;
}
