-- ════════════════════════════════════════════════════════════════
-- 20261225_seguranca_pedidos.sql — servidor manda no preço
-- Flor de Lótus · revisão defensiva de segurança de 25/12/2026
--
-- COMO APLICAR (Felipe, DEPOIS do merge do PR):
--   Supabase Dashboard → SQL Editor → New query → cole este arquivo
--   inteiro → Run. Idempotente: seguro rodar de novo.
--   Esta migration NÃO é aplicada automaticamente pelo merge.
--
-- O QUE MUDA:
--   1. create_order RECALCULA o pedido no servidor: cada item é
--      conferido na tabela products (preço vigente, incluindo
--      promoção válida) e o desconto do cupom é calculado aqui.
--      O total e o desconto que o navegador manda são IGNORADOS.
--      Item que não existe ou está inativo → pedido recusado.
--   2. Limite de pedidos por aparelho (10 por hora) contra
--      enxurrada de pedidos falsos no admin.
--   3. WhatsApp do cliente validado no servidor (DDD válido +
--      celular de 9 dígitos começando com 9, aceita +55/máscara;
--      grava normalizado). Nome/endereço/observações com teto.
--   4. Fidelidade só conta pedido PAGO ou ENTREGUE (antes contava
--      pedido pendente). A contagem passa a ser automática quando
--      o admin marca o pedido como pago/entregue (trigger), e a
--      RPC register_loyalty_order continua existindo com a mesma
--      trava. Código do vale com aleatoriedade mais forte.
--
-- TAXA DE ENTREGA: hoje é R$ 0 (ainda não definida). Quando o
-- Felipe definir, cadastrar em store_config a chave 'delivery_fee'
-- com o valor (ex.: insert into store_config(key, value)
-- values ('delivery_fee', '8.00'::jsonb)) E o mesmo valor no
-- config.js do site — o servidor lê daqui, o cliente lê de lá.
-- ════════════════════════════════════════════════════════════════

-- ── 1. create_order recalculando tudo no servidor ───────────────
create or replace function public.create_order(
  p_device_id      text,
  p_client_name    text,
  p_client_phone   text,
  p_client_address text,
  p_items          jsonb,
  p_total          numeric,          -- ignorado: servidor recalcula
  p_payment_method text,
  p_troco_para     numeric default null,
  p_delivery_type  text    default 'entrega',
  p_notes          text    default null,
  p_coupon_code    text    default null,
  p_discount       numeric default 0 -- ignorado: servidor recalcula
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id         uuid;
  v_item       jsonb;
  v_product    record;
  v_qty        integer;
  v_price      numeric;
  v_subtotal   numeric := 0;
  v_discount   numeric := 0;
  v_fee        numeric := 0;
  v_total      numeric;
  v_items      jsonb := '[]'::jsonb;
  v_coupon     record;
  v_coupon_code text := nullif(upper(trim(coalesce(p_coupon_code, ''))), '');
  v_recent     integer;
  v_phone      text := regexp_replace(coalesce(p_client_phone, ''), '\D', '', 'g');
begin
  if p_device_id is null or length(p_device_id) < 8 or length(p_device_id) > 64 then
    raise exception 'device_id inválido';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'pedido sem itens';
  end if;
  if coalesce(p_payment_method, '') not in ('debito', 'credito', 'pix', 'dinheiro', 'cartao') then
    raise exception 'forma de pagamento inválida';
  end if;
  if coalesce(p_delivery_type, 'entrega') not in ('entrega', 'retirada') then
    raise exception 'tipo de entrega inválido';
  end if;
  if length(trim(coalesce(p_client_name, ''))) = 0
     or length(p_client_name) > 120
     or length(coalesce(p_client_address, '')) > 300
     or length(coalesce(p_notes, '')) > 500 then
    raise exception 'dados do pedido inválidos';
  end if;

  -- WhatsApp brasileiro válido: DDD real + celular 9XXXXXXXX.
  if length(v_phone) in (12, 13) and left(v_phone, 2) = '55' then
    v_phone := substr(v_phone, 3);
  end if;
  if v_phone !~ '^[1-9][0-9]9[0-9]{8}$'
     or left(v_phone, 2)::integer not in (
       11,12,13,14,15,16,17,18,19,21,22,24,27,28,31,32,33,34,35,37,38,
       41,42,43,44,45,46,47,48,49,51,53,54,55,61,62,63,64,65,66,67,68,69,
       71,73,74,75,77,79,81,82,83,84,85,86,87,88,89,91,92,93,94,95,96,97,98,99)
     or v_phone ~ '^(\d)\1{10}$' then
    raise exception 'WhatsApp inválido: informe DDD + número com 9 dígitos';
  end if;
  v_phone := '(' || left(v_phone, 2) || ') ' || substr(v_phone, 3, 5)
             || '-' || substr(v_phone, 8, 4);

  -- Limite simples contra enxurrada de pedidos falsos.
  select count(*) into v_recent
    from public.orders
   where device_id = p_device_id
     and created_at > now() - interval '1 hour';
  if v_recent >= 10 then
    raise exception 'muitos pedidos seguidos, tente de novo daqui a pouco';
  end if;

  -- Recalcula item a item pelo preço vigente no banco.
  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item ->> 'qty')::integer, 0);
    if v_qty < 1 or v_qty > 99 then
      raise exception 'quantidade inválida';
    end if;

    select id, name, price, is_promo, promo_price, promo_until, is_active
      into v_product
      from public.products
     where id = (v_item ->> 'id');

    if not found or not coalesce(v_product.is_active, false) then
      raise exception 'item fora do cardápio';
    end if;

    -- Mesma regra de promoção do cardápio do cliente.
    if coalesce(v_product.is_promo, false)
       and v_product.promo_price is not null
       and v_product.promo_price > 0
       and v_product.promo_price < v_product.price
       and (v_product.promo_until is null or v_product.promo_until > now()) then
      v_price := v_product.promo_price;
    else
      v_price := v_product.price;
    end if;

    v_subtotal := v_subtotal + (v_price * v_qty);
    -- Grava nome e preço do SERVIDOR, preservando sabor/quantidade.
    v_items := v_items || jsonb_build_array(
      v_item || jsonb_build_object(
        'id',    v_product.id,
        'nome',  v_product.name,
        'preco', v_price,
        'qty',   v_qty
      )
    );
  end loop;

  v_subtotal := round(v_subtotal, 2);

  -- Cupom: o servidor valida e calcula o desconto.
  if v_coupon_code is not null then
    select * into v_coupon
      from public.coupons
     where code = v_coupon_code
       and is_active = true
       and (valid_from is null or valid_from <= now())
       and (valid_until is null or valid_until >= now())
       and (max_uses is null or current_uses < max_uses)
       and v_subtotal >= min_order_value;

    if not found then
      raise exception 'cupom inválido ou expirado';
    end if;

    v_discount := round(v_subtotal * v_coupon.discount_percent / 100, 2);
  end if;

  -- Taxa de entrega definida no servidor (0 enquanto não definida).
  if coalesce(p_delivery_type, 'entrega') = 'entrega' then
    select coalesce(
             case
               when jsonb_typeof(value) = 'number' then (value #>> '{}')::numeric
               when jsonb_typeof(value) = 'object' then (value ->> 'fee')::numeric
             end, 0)
      into v_fee
      from public.store_config
     where key = 'delivery_fee';
    v_fee := coalesce(v_fee, 0);
    if v_fee < 0 then v_fee := 0; end if;
  end if;

  v_total := round(v_subtotal - v_discount + v_fee, 2);
  if v_total <= 0 then
    raise exception 'total inválido';
  end if;

  insert into public.orders (
    device_id, client_name, client_phone, client_address,
    items, total, whatsapp_sent, status,
    payment_method, troco_para, delivery_type, notes,
    coupon_code, discount
  ) values (
    p_device_id,
    left(coalesce(p_client_name, ''), 120),
    v_phone,
    left(coalesce(p_client_address, ''), 300),
    v_items,
    v_total,
    true,
    'pendente',
    p_payment_method,
    p_troco_para,
    coalesce(p_delivery_type, 'entrega'),
    left(p_notes, 500),
    v_coupon_code,
    v_discount
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- ── 2. Fidelidade: só pedido pago ou entregue ───────────────────
-- Contagem compartilhada pela RPC e pelo trigger. Devolve o vale
-- gerado (se o pedido fechou o 10º) ou null.
create or replace function public.count_loyalty_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_total integer;
  v_gifts jsonb;
  v_gift  jsonb := null;
begin
  select * into v_order from public.orders
   where id = p_order_id
   for update;

  if not found
     or v_order.status not in ('pago', 'entregue')
     or v_order.total < 50
     or coalesce(v_order.loyalty_counted, false) then
    return null;
  end if;

  insert into public.loyalty (device_id, total_orders, gift_cards, updated_at)
  values (v_order.device_id, 0, '[]'::jsonb, now())
  on conflict (device_id) do nothing;

  select total_orders, gift_cards into v_total, v_gifts
    from public.loyalty where device_id = v_order.device_id for update;

  update public.orders set loyalty_counted = true where id = p_order_id;
  v_total := coalesce(v_total, 0) + 1;

  if v_total % 10 = 0 then
    v_gift := jsonb_build_object(
      'code',      'FL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)),
      'valor',     60,  -- vale de um combo básico, definido pelo Felipe em 2026-12-21
      'usado',     false,
      'gerado_em', now()
    );
    v_gifts := coalesce(v_gifts, '[]'::jsonb) || jsonb_build_array(v_gift);
  end if;

  update public.loyalty
     set total_orders = v_total, gift_cards = v_gifts, updated_at = now()
   where device_id = v_order.device_id;

  return v_gift;
end;
$$;

-- RPC do cliente mantém a assinatura, mas agora só conta se o
-- pedido já estiver pago/entregue (antes contava pendente).
create or replace function public.register_loyalty_order(
  p_device_id text,
  p_order_id  uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_gift  jsonb;
  v_total integer;
  v_gifts jsonb;
begin
  if not exists (
    select 1 from public.orders
     where id = p_order_id and device_id = p_device_id
  ) then
    raise exception 'pedido não encontrado para este aparelho';
  end if;

  v_gift := public.count_loyalty_order(p_order_id);

  select total_orders, gift_cards into v_total, v_gifts
    from public.loyalty where device_id = p_device_id;

  return jsonb_build_object(
    'total_orders', coalesce(v_total, 0),
    'gift_cards',   coalesce(v_gifts, '[]'::jsonb),
    'gift_card',    v_gift,
    'needed',       10
  );
end;
$$;

-- Contagem automática: quando o admin marca pago/entregue, conta.
create or replace function public.loyalty_on_order_paid()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('pago', 'entregue')
     and old.status is distinct from new.status then
    perform public.count_loyalty_order(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists trg_loyalty_on_order_paid on public.orders;
create trigger trg_loyalty_on_order_paid
  after update of status on public.orders
  for each row
  execute function public.loyalty_on_order_paid();

-- ── Permissões (mesmas de antes; função interna fica fechada) ───
revoke execute on function public.create_order(text, text, text, text, jsonb, numeric, text, numeric, text, text, text, numeric) from public;
grant  execute on function public.create_order(text, text, text, text, jsonb, numeric, text, numeric, text, text, text, numeric) to anon, authenticated;

revoke execute on function public.register_loyalty_order(text, uuid) from public;
grant  execute on function public.register_loyalty_order(text, uuid) to anon, authenticated;

revoke execute on function public.count_loyalty_order(uuid) from public, anon, authenticated;
revoke execute on function public.loyalty_on_order_paid() from public, anon, authenticated;
