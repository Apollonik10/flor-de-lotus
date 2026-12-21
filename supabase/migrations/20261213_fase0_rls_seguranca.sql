-- ════════════════════════════════════════════════════════════════
-- Fase 0 — Segurança: fecha o RLS e cria RPCs por device_id
-- Flor de Lótus · 2026-12-13
--
-- COMO APLICAR (Felipe):
--   Supabase Dashboard → SQL Editor → New query → cole este arquivo
--   inteiro → Run. Rode UMA vez. É seguro rodar de novo (idempotente).
--
-- O QUE MUDA:
--   · Antes: qualquer pessoa com a chave pública lia TODOS os pedidos
--     (nome, telefone, endereço) e alterava perfis/fidelidade.
--   · Depois: o cliente anônimo NÃO acessa as tabelas privadas.
--     Ele só chama funções (RPC) que enxergam os dados do próprio
--     aparelho (device_id). O painel admin continua igual.
--
-- REVISÃO 2026-12-21 (banco real): a primeira tentativa de aplicar
-- falhou e fez rollback porque o banco de produção não tinha as
-- tabelas coupons/coupon_usage/push_subscriptions (a migration da
-- Fase 6 nunca foi aplicada lá) e os nomes das policies abertas
-- eram outros. Esta versão cria as tabelas que faltam no desenho
-- original, apaga TODAS as policies existentes das tabelas abaixo
-- (seja qual for o nome) e recria só as fechadas. Nenhum cupom de
-- exemplo é inserido: cupom real quem cria é o Felipe no painel.
--
-- ATENÇÃO: o admin é reconhecido pelo e-mail admin@flordelotus.com
-- (o mesmo fixo no painel). Se um dia trocar o e-mail de login do
-- painel, troque também na função is_admin() abaixo.
-- ════════════════════════════════════════════════════════════════

-- ── Quem é admin ────────────────────────────────────────────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'admin@flordelotus.com';
$$;

-- ── Colunas novas em orders (checkout completo + fidelidade) ────
alter table public.orders add column if not exists delivery_type   text;
alter table public.orders add column if not exists notes           text;
alter table public.orders add column if not exists coupon_code     text;
alter table public.orders add column if not exists discount        numeric default 0;
alter table public.orders add column if not exists loyalty_counted boolean default false;


-- ── Tabelas desenhadas na Fase 6 que nunca existiram no banco real ──
create table if not exists public.coupons (
  id               uuid primary key default gen_random_uuid(),
  code             text unique not null,
  discount_percent integer not null default 0
                     check (discount_percent >= 0 and discount_percent <= 100),
  min_order_value  numeric not null default 0,
  max_uses         integer,
  current_uses     integer not null default 0,
  valid_from       timestamptz default now(),
  valid_until      timestamptz,
  is_active        boolean not null default true,
  created_at       timestamptz default now()
);

create table if not exists public.coupon_usage (
  id         uuid primary key default gen_random_uuid(),
  coupon_id  uuid not null references public.coupons(id) on delete cascade,
  order_id   uuid references public.orders(id) on delete set null,
  device_id  text,
  used_at    timestamptz default now(),
  unique (coupon_id, order_id)
);

create table if not exists public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  device_id  text not null,
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  user_agent text,
  created_at timestamptz default now()
);

create index if not exists idx_coupons_code on public.coupons(code);
create index if not exists idx_push_subscriptions_device on public.push_subscriptions(device_id);

-- Apaga TODAS as policies atuais das tabelas do app (os nomes no
-- banco real eram diferentes dos presumidos: ex. anon_select_orders
-- com using(true) em orders). Depois recriamos só as fechadas.
do $$
declare
  pol record;
begin
  for pol in
    select tablename, policyname from pg_policies
     where schemaname = 'public'
       and tablename in ('orders','profiles','loyalty','payments',
                         'coupons','coupon_usage','push_subscriptions',
                         'products','categories','store_config')
  loop
    execute format('drop policy if exists %I on public.%I',
                   pol.policyname, pol.tablename);
  end loop;
end $$;

-- ════════════════════════════════════════════════════════════════
-- POLICIES — remove as abertas e cria as fechadas
-- ════════════════════════════════════════════════════════════════

-- orders: só admin. Cliente cria/consulta via RPC.
alter table public.orders enable row level security;
drop policy if exists "anon pode criar pedido"          on public.orders;
drop policy if exists "anon ve apenas seus pedidos"     on public.orders;
drop policy if exists "admin ve todos os pedidos"       on public.orders;
drop policy if exists "admin atualiza pedidos"          on public.orders;
drop policy if exists "admin deleta pedidos"            on public.orders;
drop policy if exists "orders_admin_all"                on public.orders;
create policy "orders_admin_all" on public.orders
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- profiles: só admin. Cliente grava via RPC upsert_profile.
alter table public.profiles enable row level security;
drop policy if exists "anon gerencia proprio perfil" on public.profiles;
drop policy if exists "profiles_admin_all"           on public.profiles;
create policy "profiles_admin_all" on public.profiles
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- loyalty: só admin. Cliente consulta/registra via RPC (servidor calcula).
alter table public.loyalty enable row level security;
drop policy if exists "anon gerencia propria fidelidade" on public.loyalty;
drop policy if exists "loyalty_admin_all"                on public.loyalty;
create policy "loyalty_admin_all" on public.loyalty
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- payments: só admin lê.
alter table public.payments enable row level security;
drop policy if exists "admin ve pagamentos"  on public.payments;
drop policy if exists "payments_admin_all"   on public.payments;
create policy "payments_admin_all" on public.payments
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- coupons: só admin. Cliente valida via RPC apply_coupon.
alter table public.coupons enable row level security;
drop policy if exists "anon le cupons ativos" on public.coupons;
drop policy if exists "admin gerencia cupons" on public.coupons;
drop policy if exists "coupons_admin_all"     on public.coupons;
create policy "coupons_admin_all" on public.coupons
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- coupon_usage: só admin. Cliente registra via RPC use_coupon.
alter table public.coupon_usage enable row level security;
drop policy if exists "anon le uso de cupons"      on public.coupon_usage;
drop policy if exists "anon registra uso de cupom" on public.coupon_usage;
drop policy if exists "coupon_usage_admin_all"     on public.coupon_usage;
create policy "coupon_usage_admin_all" on public.coupon_usage
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- push_subscriptions: só admin. Cliente inscreve via RPC.
alter table public.push_subscriptions enable row level security;
drop policy if exists "anon gerencia push"          on public.push_subscriptions;
drop policy if exists "push_subscriptions_admin_all" on public.push_subscriptions;
create policy "push_subscriptions_admin_all" on public.push_subscriptions
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- products / categories / store_config: leitura pública (cardápio e
-- status da loja), escrita só admin. Blocos defensivos: só mexem se
-- a tabela existir (a criação delas não está nas migrations do repo).
do $$
begin
  if to_regclass('public.products') is not null then
    execute 'alter table public.products enable row level security';
    execute 'drop policy if exists "products_anon_select" on public.products';
    execute 'drop policy if exists "products_admin_all" on public.products';
    execute 'create policy "products_anon_select" on public.products
               for select to anon, authenticated
               using (coalesce(is_active, true) = true)';
    execute 'create policy "products_admin_all" on public.products
               for all to authenticated
               using (public.is_admin()) with check (public.is_admin())';
    execute 'grant select on public.products to anon';
  end if;

  if to_regclass('public.categories') is not null then
    execute 'alter table public.categories enable row level security';
    execute 'drop policy if exists "categories_anon_select" on public.categories';
    execute 'drop policy if exists "categories_admin_all" on public.categories';
    execute 'create policy "categories_anon_select" on public.categories
               for select to anon, authenticated using (true)';
    execute 'create policy "categories_admin_all" on public.categories
               for all to authenticated
               using (public.is_admin()) with check (public.is_admin())';
    execute 'grant select on public.categories to anon';
  end if;

  if to_regclass('public.store_config') is not null then
    execute 'alter table public.store_config enable row level security';
    execute 'drop policy if exists "store_config_anon_select" on public.store_config';
    execute 'drop policy if exists "store_config_admin_all" on public.store_config';
    execute 'create policy "store_config_anon_select" on public.store_config
               for select to anon, authenticated using (true)';
    execute 'create policy "store_config_admin_all" on public.store_config
               for all to authenticated
               using (public.is_admin()) with check (public.is_admin())';
    execute 'grant select on public.store_config to anon';
  end if;
end $$;

-- Cinto e suspensório: tira qualquer acesso direto do anônimo às
-- tabelas privadas (o RLS já bloqueia; isto é a segunda trava).
revoke all on public.orders             from anon;
revoke all on public.profiles           from anon;
revoke all on public.loyalty            from anon;
revoke all on public.payments           from anon;
revoke all on public.coupons            from anon;
revoke all on public.coupon_usage       from anon;
revoke all on public.push_subscriptions from anon;
revoke insert, update, delete on public.products     from anon;
revoke insert, update, delete on public.categories   from anon;
revoke insert, update, delete on public.store_config from anon;

-- Admin (authenticated + is_admin via RLS) precisa dos grants de tabela.
grant select, insert, update, delete on
  public.orders, public.profiles, public.loyalty, public.payments,
  public.coupons, public.coupon_usage, public.push_subscriptions,
  public.products, public.categories, public.store_config
to authenticated;


-- ════════════════════════════════════════════════════════════════
-- RPCs DO CLIENTE (security definer, escopo = device_id)
-- ════════════════════════════════════════════════════════════════

-- Criar pedido e devolver o id (sem expor a tabela).
create or replace function public.create_order(
  p_device_id      text,
  p_client_name    text,
  p_client_phone   text,
  p_client_address text,
  p_items          jsonb,
  p_total          numeric,
  p_payment_method text,
  p_troco_para     numeric default null,
  p_delivery_type  text    default 'entrega',
  p_notes          text    default null,
  p_coupon_code    text    default null,
  p_discount       numeric default 0
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_device_id is null or length(p_device_id) < 8 or length(p_device_id) > 64 then
    raise exception 'device_id inválido';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'pedido sem itens';
  end if;
  if p_total is null or p_total <= 0 then
    raise exception 'total inválido';
  end if;
  if coalesce(p_payment_method, '') not in ('debito', 'credito', 'pix', 'dinheiro', 'cartao') then
    raise exception 'forma de pagamento inválida';
  end if;
  if coalesce(p_delivery_type, 'entrega') not in ('entrega', 'retirada') then
    raise exception 'tipo de entrega inválido';
  end if;

  insert into public.orders (
    device_id, client_name, client_phone, client_address,
    items, total, whatsapp_sent, status,
    payment_method, troco_para, delivery_type, notes,
    coupon_code, discount
  ) values (
    p_device_id,
    left(coalesce(p_client_name, ''), 120),
    left(coalesce(p_client_phone, ''), 30),
    left(coalesce(p_client_address, ''), 300),
    p_items,
    p_total,
    true,
    'pendente',
    p_payment_method,
    p_troco_para,
    coalesce(p_delivery_type, 'entrega'),
    left(p_notes, 500),
    nullif(left(coalesce(p_coupon_code, ''), 40), ''),
    coalesce(p_discount, 0)
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Status do PRÓPRIO pedido (id + device_id precisam bater).
create or replace function public.get_order_status(
  p_order_id  uuid,
  p_device_id text
)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select status from public.orders
   where id = p_order_id and device_id = p_device_id;
$$;

-- Salvar/atualizar o perfil do próprio aparelho.
create or replace function public.upsert_profile(
  p_device_id text,
  p_name      text,
  p_phone     text,
  p_address   text,
  p_allergies jsonb,
  p_notes     text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_device_id is null or length(p_device_id) < 8 or length(p_device_id) > 64 then
    raise exception 'device_id inválido';
  end if;

  insert into public.profiles (device_id, name, phone, address, allergies, notes, updated_at)
  values (
    p_device_id,
    left(coalesce(p_name, ''), 120),
    left(coalesce(p_phone, ''), 30),
    left(coalesce(p_address, ''), 300),
    -- profiles.allergies é text[] no banco real; o cliente manda jsonb.
    coalesce(
      (select array_agg(left(x, 60))
         from jsonb_array_elements_text(coalesce(p_allergies, '[]'::jsonb)) as x),
      '{}'::text[]),
    left(coalesce(p_notes, ''), 500),
    now()
  )
  on conflict (device_id) do update set
    name       = excluded.name,
    phone      = excluded.phone,
    address    = excluded.address,
    allergies  = excluded.allergies,
    notes      = excluded.notes,
    updated_at = now();
end;
$$;

-- Fidelidade do próprio aparelho (contador guardado no servidor).
create or replace function public.get_loyalty(p_device_id text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_orders', coalesce(l.total_orders, 0),
    'gift_cards',   coalesce(l.gift_cards, '[]'::jsonb),
    'needed',       10
  )
  from (select 1) as dummy
  left join public.loyalty l on l.device_id = p_device_id;
$$;

-- Registrar pedido na fidelidade: o SERVIDOR confere o pedido
-- (dono, valor ≥ R$50, ainda não contado) e gera o gift card.
-- O navegador não consegue mais forjar gift card pelo localStorage.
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
  v_order  public.orders%rowtype;
  v_total  integer;
  v_gifts  jsonb;
  v_gift   jsonb := null;
begin
  select * into v_order from public.orders
   where id = p_order_id and device_id = p_device_id
   for update;

  if not found then
    raise exception 'pedido não encontrado para este aparelho';
  end if;

  insert into public.loyalty (device_id, total_orders, gift_cards, updated_at)
  values (p_device_id, 0, '[]'::jsonb, now())
  on conflict (device_id) do nothing;

  select total_orders, gift_cards into v_total, v_gifts
    from public.loyalty where device_id = p_device_id for update;

  -- Só conta pedido ≥ R$50 e uma única vez.
  if v_order.total >= 50 and not coalesce(v_order.loyalty_counted, false) then
    update public.orders set loyalty_counted = true where id = p_order_id;
    v_total := coalesce(v_total, 0) + 1;

    if v_total % 10 = 0 then
      v_gift := jsonb_build_object(
        'code',      'FL-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
        'valor',     60,  -- valor de um combo basico (40 variados / combo do chef), definido pelo Felipe em 2026-12-21
        'usado',     false,
        'gerado_em', now()
      );
      v_gifts := coalesce(v_gifts, '[]'::jsonb) || jsonb_build_array(v_gift);
    end if;

    update public.loyalty
       set total_orders = v_total, gift_cards = v_gifts, updated_at = now()
     where device_id = p_device_id;
  end if;

  return jsonb_build_object(
    'total_orders', coalesce(v_total, 0),
    'gift_cards',   coalesce(v_gifts, '[]'::jsonb),
    'gift_card',    v_gift,
    'needed',       10
  );
end;
$$;

-- Inscrição de push do próprio aparelho.
create or replace function public.register_push_subscription(
  p_device_id  text,
  p_endpoint   text,
  p_p256dh     text,
  p_auth       text,
  p_user_agent text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_device_id is null or length(p_device_id) < 8 or length(p_device_id) > 64 then
    raise exception 'device_id inválido';
  end if;
  if p_endpoint is null or length(p_endpoint) > 1000 then
    raise exception 'endpoint inválido';
  end if;

  insert into public.push_subscriptions (device_id, endpoint, p256dh, auth, user_agent)
  values (p_device_id, p_endpoint, p_p256dh, p_auth, left(p_user_agent, 500))
  on conflict (endpoint) do update set
    device_id  = excluded.device_id,
    p256dh     = excluded.p256dh,
    auth       = excluded.auth,
    user_agent = excluded.user_agent;
end;
$$;

create or replace function public.remove_push_subscription(
  p_endpoint  text,
  p_device_id text
)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_subscriptions
   where endpoint = p_endpoint and device_id = p_device_id;
$$;

-- Cupons: validar continua via RPC; registrar uso agora exige um
-- pedido real do próprio aparelho com aquele cupom (antes qualquer
-- um queimava usos de cupom sem pedir nada).
drop function if exists public.apply_coupon(text, text, numeric);

create or replace function public.apply_coupon(p_coupon_code text, p_order_total numeric)
returns table (valid boolean, discount_percent integer, discount_value numeric, message text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon record;
begin
  if coalesce(trim(p_coupon_code), '') = ''
     or p_order_total is null or p_order_total <= 0 then
    return query select false, 0, 0::numeric, 'Cupom inválido ou expirado'::text;
    return;
  end if;

  select * into v_coupon from public.coupons
   where code = upper(p_coupon_code)
     and is_active = true
     and (valid_from is null or valid_from <= now())
     and (valid_until is null or valid_until >= now())
     and (max_uses is null or current_uses < max_uses)
     and p_order_total >= min_order_value;

  if not found then
    return query select false, 0, 0::numeric, 'Cupom inválido ou expirado'::text;
    return;
  end if;

  return query select
    true,
    v_coupon.discount_percent,
    round(p_order_total * v_coupon.discount_percent / 100, 2),
    'Cupom aplicado com sucesso!'::text;
end;
$$;

-- A assinatura antiga use_coupon(text, uuid) é substituída por esta
-- com device_id; remove a antiga para não sobrar porta aberta.
drop function if exists public.use_coupon(text, uuid);
drop function if exists public.use_coupon(uuid, text, uuid);

create or replace function public.use_coupon(
  p_coupon_code text,
  p_order_id    uuid,
  p_device_id   text
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_coupon_id uuid;
  v_inserted  integer;
begin
  -- O pedido precisa existir, ser deste aparelho e ter usado o cupom.
  if not exists (
    select 1 from public.orders
     where id = p_order_id
       and device_id = p_device_id
       and upper(coalesce(coupon_code, '')) = upper(p_coupon_code)
  ) then
    return false;
  end if;

  select id into v_coupon_id from public.coupons
   where code = upper(p_coupon_code) and is_active = true
     and (max_uses is null or current_uses < max_uses)
   for update;

  if v_coupon_id is null then
    return false;
  end if;

  -- Idempotente: o mesmo pedido nunca conta o cupom duas vezes.
  insert into public.coupon_usage (coupon_id, order_id, device_id)
  values (v_coupon_id, p_order_id, p_device_id)
  on conflict (coupon_id, order_id) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    update public.coupons
       set current_uses = current_uses + 1
     where id = v_coupon_id;
  end if;

  return true;
end;
$$;

-- ── Permissões das funções: só anon/authenticated executam ──────
revoke execute on function public.is_admin() from public;
revoke execute on function public.create_order(text, text, text, text, jsonb, numeric, text, numeric, text, text, text, numeric) from public;
revoke execute on function public.get_order_status(uuid, text) from public;
revoke execute on function public.upsert_profile(text, text, text, text, jsonb, text) from public;
revoke execute on function public.get_loyalty(text) from public;
revoke execute on function public.register_loyalty_order(text, uuid) from public;
revoke execute on function public.register_push_subscription(text, text, text, text, text) from public;
revoke execute on function public.remove_push_subscription(text, text) from public;
revoke execute on function public.apply_coupon(text, numeric) from public;
revoke execute on function public.use_coupon(text, uuid, text) from public;

grant execute on function public.create_order(text, text, text, text, jsonb, numeric, text, numeric, text, text, text, numeric) to anon, authenticated;
grant execute on function public.get_order_status(uuid, text) to anon, authenticated;
grant execute on function public.upsert_profile(text, text, text, text, jsonb, text) to anon, authenticated;
grant execute on function public.get_loyalty(text) to anon, authenticated;
grant execute on function public.register_loyalty_order(text, uuid) to anon, authenticated;
grant execute on function public.register_push_subscription(text, text, text, text, text) to anon, authenticated;
grant execute on function public.remove_push_subscription(text, text) to anon, authenticated;
grant execute on function public.apply_coupon(text, numeric) to anon, authenticated;
grant execute on function public.use_coupon(text, uuid, text) to anon, authenticated;
