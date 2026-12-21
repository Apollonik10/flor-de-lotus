-- ═══════════════════════════════════════════════════════════════
-- 20261221_admin_promo.sql — preço promocional por produto
-- Pedido do Felipe (2026-12-21): admin cria promoção "de/por"
-- com validade, sem baixar o preço base na mão.
--
-- Idempotente: pode rodar mais de uma vez.
-- NÃO aplicada automaticamente — aplicar depois do merge do PR
-- do pacotão do admin (dashboard + promoções).
--
-- Regra no cliente (cardápio): promoção vale quando
--   is_promo = true
--   e promo_price > 0 e promo_price < price
--   e (promo_until is null ou promo_until > now())
-- Fora disso, cobra o price normal.
-- ═══════════════════════════════════════════════════════════════

alter table public.products
  add column if not exists promo_price numeric
    check (promo_price is null or promo_price >= 0);

alter table public.products
  add column if not exists promo_until timestamptz;

comment on column public.products.promo_price is
  'Preço promocional "por" (de = price). Null = sem promoção.';
comment on column public.products.promo_until is
  'Validade da promoção. Null = sem data de término.';
