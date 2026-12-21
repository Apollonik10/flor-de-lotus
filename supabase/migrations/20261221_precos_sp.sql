-- ════════════════════════════════════════════════════════════════
-- Preços de São Paulo na tabela products
-- Flor de Lótus · 2026-12-21
--
-- Fonte: documento de precificação (Precificacao-SP.md, seção 4),
-- preços propostos para SP. Felipe aprovou em 2026-12-21 reajustar
-- a tabela com esses valores. Lótus Supremo R$ 100,00 já era o
-- preço confirmado por ele em 2026-12-07.
--
-- ATENÇÃO: Temaki Lótus, Lótus Supremo e Bento ainda têm custo de
-- camarão subestimado na ficha (pesquisa de camarão pendente);
-- os preços abaixo são os propostos, a revisar quando a cotação
-- fechar. Combos que não estão em products (Combo Certo, Combo 30
-- peças, duplo temaki etc.) NÃO são criados aqui — só reajusta o
-- que já existe no cardápio do banco.
--
-- Seguro rodar de novo (idempotente).
-- ════════════════════════════════════════════════════════════════

update public.products set price = v.preco
  from (values
    -- Combos e promoções (seção 4.1)
    ('40 Variados',        69.90),
    ('Combo Crocante',     69.90),
    ('Combo do Chef',      59.90),
    ('Lótus Delícia',      74.90),
    ('Combo Felicidade',   89.90),
    ('Combo Maravilha',    99.90),
    ('Combo Reserva',     109.90),
    ('Bento',              39.90),
    -- Individuais (seção 4.2)
    ('Temaki',             32.90),
    ('Temaki Lótus',       59.90),
    ('Lótus Supremo',     100.00),
    ('Temaki Haromaki',    32.90),
    ('Hot Dog Roll',       34.90),
    ('Sushi Burger',       39.90),
    -- Porções de 5 unidades
    ('Uramaki',            14.90),
    ('Hossomaki',          14.90),
    ('Arco Íris',          14.90),
    ('Canapé',             14.90),
    ('Hot Roll',           14.90),
    ('Arco Íris Especial', 19.90),
    ('Kani Queijo',        19.90),
    ('Kani Shake',         19.90),
    ('Kani Queijo na Haromaki', 19.90),
    -- Peças avulsas
    ('Dragon',              4.50),
    ('Joy Joy',             4.50),
    ('Nigiri',              4.50),
    ('Nigiri de Camarão Kroc', 4.50),
    ('Mini Temaki',         4.50),
    -- Especiais e acompanhamentos
    ('Sashimi',            34.90),
    ('Carpaccio',          34.90),
    ('Ceviche',            19.90),
    ('Sunomono',           19.90),
    ('Sunomono Especial',  44.90),
    ('Rolinho Haromaki',   19.90),
    ('Bolinhas de Salmão', 19.90),
    ('Canudos de Camarão', 22.90),
    ('Trak Dragon',        44.90),
    ('Roll Supremo',       49.90),
    ('Pizza de Sushi',     39.90)
  ) as v(nome, preco)
 where public.products.name = v.nome;
