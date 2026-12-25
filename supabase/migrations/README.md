# Migrations do Supabase — ordem e histórico

As migrations são aplicadas **na mão** pelo Felipe no Supabase
Dashboard → SQL Editor. Merge de PR **não** aplica nada no banco.

## Já aplicadas no banco de produção

1. `20261213_fase0_rls_seguranca.sql` — RLS fechada + RPCs por
   `device_id` (aplicada em 21/12/2026, versão revisada).
2. `20261213_fase1_seed_cardapio.sql` — fonte única de preços.
3. `20261221_admin_promo.sql` — preço promocional por produto
   (aplicada em 21/12/2026).

## Aguardando aplicação manual

- `20261225_seguranca_pedidos.sql` — servidor recalcula total e
  desconto do pedido, limite de pedidos por aparelho e fidelidade
  só em pedido pago/entregue. Aplicar depois do merge do PR de
  segurança (dez/2026), **antes** de ligar o pagamento online.

## Históricas — NÃO reaplicar

- `20260611_security_and_pix.sql` e
  `20260616_fase6_push_and_coupons.sql` são do desenho antigo
  (jun/2026), com políticas abertas que foram substituídas pela
  Fase 0. Ficam no repo só como histórico. **Não rode de novo:**
  reaplicar reabriria o banco.
