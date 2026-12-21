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
