-- ════════════════════════════════════════════════════════════════
-- Fase 1 — Fonte única de preços: seed do cardápio no Supabase
-- Flor de Lótus · 2026-12-13
--
-- COMO APLICAR: Supabase Dashboard → SQL Editor → cole → Run.
-- Rode DEPOIS da migration da Fase 0. Seguro rodar de novo.
--
-- O QUE FAZ:
--   · Completa categories/products com o cardápio atual (mesmos
--     preços de hoje — preços de SP são Fase 2, pelo painel).
--   · NÃO sobrescreve produto que já existe (só insere o que
--     falta), para não apagar edição feita no painel.
--   · Corrige grafias antigas nas descrições já gravadas
--     (Gramaki/Aramaki → Uramaki, Combo Reserva 58 peças).
-- Depois disto, admin e cliente leem a MESMA tabela: mudou o
-- preço no painel, muda no cardápio do cliente.
-- ════════════════════════════════════════════════════════════════

-- REVISÃO 2026-12-21 (banco real): products.id/categories.id são
-- text (slug) sem default e flavors/tags são jsonb; a versão
-- anterior quebrava nesses tipos. No banco real os 39 produtos e
-- as 3 categorias já existem, então os inserts viram no-op e só
-- as correções de texto fazem efeito.
--
-- Colunas que o cardápio do cliente lê (cria se faltarem)
alter table public.categories add column if not exists description text;
alter table public.products   add column if not exists flavors     jsonb   default '[]'::jsonb;
alter table public.products   add column if not exists tags        jsonb   default '[]'::jsonb;
alter table public.products   add column if not exists is_featured boolean default false;
alter table public.products   add column if not exists is_promo    boolean default false;

-- Correções de texto em produtos já existentes
update public.products set description = replace(description, 'Gramaki', 'Uramaki')
 where description like '%Gramaki%';
update public.products set description = replace(description, 'Aramaki', 'Uramaki')
 where description like '%Aramaki%';
update public.products set description = replace(description, 'Hot Haromaki', 'Hot Roll')
 where description like '%Hot Haromaki%';
update public.products
   set description = replace(description,
     '12 Uramaki, 7 Hossomaki, 12 Arco Íris, 5 Joy Joy, 7 Kani Queijo e 14 Hot Roll',
     '12 Uramaki, 8 Hossomaki, 12 Arco Íris, 5 Joy Joy, 7 Kani Queijo e 14 Hot Roll')
 where name = 'Combo Reserva';

-- Categorias (insere só as que faltam)

insert into public.categories (id, name, icon, description, sort_order)
select 'tradicionais', 'Tradicionais', 'fa-spa', 'Clássicos da culinária japonesa artesanal, feitos na hora com ingredientes frescos', 1
 where not exists (select 1 from public.categories where name = 'Tradicionais');

insert into public.categories (id, name, icon, description, sort_order)
select 'especiais', 'Especiais', 'fa-star', 'Criações exclusivas do Sushi Man — peças únicas que não encontrará em nenhum outro lugar', 2
 where not exists (select 1 from public.categories where name = 'Especiais');

insert into public.categories (id, name, icon, description, sort_order)
select 'combinados', 'Combinados', 'fa-box-open', 'Seleções especiais para compartilhar — cada combinado é uma experiência gastronômica completa', 3
 where not exists (select 1 from public.categories where name = 'Combinados');


-- Produtos (insere só os que faltam, pelo nome)

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Uramaki'), 1, 12), 'Uramaki', 10.0, 'O clássico arroz por fora, enrolado com maestria. Combinação perfeita de sabor e textura com recheio fresco à escolha.',
       '5 unidades', '/assets/images/uramaki.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['vegano', 'sem gluten']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Uramaki');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Hossomaki'), 1, 12), 'Hossomaki', 10.0, 'Rolinho fino envolto em alga nori crocante com recheio simples e delicado. Equilíbrio perfeito entre arroz e sabor.',
       '5 unidades', '/assets/images/hossomaki.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['vegano', 'sem gluten']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Hossomaki');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Arco Íris'), 1, 12), 'Arco Íris', 10.0, 'Uramaki coberto com fatias coloridas de diferentes peixes, criando um visual impressionante e sabor marcante.',
       '5 unidades', '/assets/images/arco-iris.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), true, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Arco Íris');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Canapé'), 1, 12), 'Canapé', 10.0, 'Base crocante de arroz frito coroada com peixe fresco e finalização especial. Uma explosão de texturas a cada mordida.',
       '5 unidades', '/assets/images/canape.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Canapé');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Hot Roll'), 1, 12), 'Hot Roll', 10.0, 'Uramaki empanado na farinha panko e frito até dourar. Crocante por fora, cremoso por dentro — irresistível.',
       '5 unidades', '/assets/images/hot.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), true, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Hot Roll');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Kani Queijo'), 1, 12), 'Kani Queijo', 15.0, 'Combinação clássica de kani com cream cheese gratinado. Cremoso, suave e absolutamente viciante.',
       '5 unidades', '/assets/images/kane-keijo.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Kani Queijo');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Joy Joy'), 1, 12), 'Joy Joy', 3.0, 'Peça individual recheada e finalizada com toque especial da casa. Pequena mas com muito sabor.',
       '1 unidade', '/assets/images/joy.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Joy Joy');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Dragon'), 1, 12), 'Dragon', 3.0, 'Peça inspirada no dragão oriental — recheio potente coberto com fatia de abacate e finalização flamejada.',
       '1 unidade', '/assets/images/dragon.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Dragon');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Nigiri'), 1, 12), 'Nigiri', 3.0, 'Base oval de arroz temperado coroada com fatia generosa de peixe fresco. Simplicidade que encanta.',
       '1 unidade', '/assets/images/nigiri.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão', 'sem gluten']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Nigiri');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Mini Temaki'), 1, 12), 'Mini Temaki', 3.0, 'Cone de alga nori em versão mini, recheado com arroz e ingrediente à escolha. Prático e delicioso.',
       '1 unidade', '/assets/images/minitemaki.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Mini Temaki');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Nigiri de Camarão Kroc'), 1, 12), 'Nigiri de Camarão Kroc', 3.0, 'Nigiri diferenciado com camarão empanado e maçaricado. Textura crocante com sabor adocicado do camarão fresco.',
       '1 unidade', '/assets/images/nigiri-krok.png', c.id,
       to_jsonb(array['Camarão']::text[]), to_jsonb(array['camarão']::text[]), true, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Nigiri de Camarão Kroc');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Arco Íris Especial'), 1, 12), 'Arco Íris Especial', 15.0, 'Versão premium do Arco Íris com ingredientes selecionados e apresentação ainda mais elaborada.',
       '5 unidades', '/assets/images/arco-iris-especial.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Arco Íris Especial');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Kani Shake'), 1, 12), 'Kani Shake', 15.0, 'A dupla perfeita: kani e salmão em uramaki cremoso com cream cheese e cebolinha.',
       '5 unidades', '/assets/images/kane-shake.png', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Kani Shake');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Sashimi'), 1, 12), 'Sashimi', 30.0, 'Fatias finas de peixe fresco servidas sem arroz. Pureza máxima de sabor — elegância japonesa em sua essência.',
       '5 unidades', '/assets/images/sashimi.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão']::text[]), to_jsonb(array['salmão', 'sem gluten']::text[]), true, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Sashimi');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Carpaccio'), 1, 12), 'Carpaccio', 30.0, 'Finas fatias de salmão sobre base crocante, finalizadas com azeite, alcaparras e limão siciliano.',
       '10 unidades', '/assets/images/carpaccio.png', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Carpaccio');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Temaki'), 1, 12), 'Temaki', 25.0, 'Cone de alga nori crocante recheado generosamente com arroz, peixe fresco e cream cheese.',
       '1 unidade', '/assets/images/temaki.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Temaki');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Temaki Haromaki'), 1, 12), 'Temaki Haromaki', 25.0, 'Temaki diferenciado com camada adicional de massa haromaki, que traz crocância extra a cada mordida.',
       '1 unidade', '/assets/images/temaki-haro.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Temaki Haromaki');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Bento'), 1, 12), 'Bento', 35.0, 'Caixa completa com variedade de peças tradicionais. Ideal para uma refeição completa e satisfatória.',
       'Prato completo', '/assets/images/bento.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão', 'sem gluten']::text[]), true, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Bento');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Ceviche'), 1, 12), 'Ceviche', 15.0, 'Peixe fresco marinado no limão, pimenta dedo-de-moça, coentro e cebola roxa. Refrescante e aromático.',
       'Porção', '/assets/images/ceviche.png', c.id,
       to_jsonb(array['Camarão']::text[]), to_jsonb(array['camarão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Ceviche');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Sunomono'), 1, 12), 'Sunomono', 15.0, 'Salada japonesa de pepino em conserva com molho agridoce. Acompanhamento perfeito e refrescante.',
       'Porção', '/assets/images/sunomono.png', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['sem gluten']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Sunomono');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Hot Dog Roll'), 1, 12), 'Hot Dog Roll', 28.0, 'Fusão criativa entre o hot dog e o sushi. Recheio generoso dentro de um cone crocante e irresistível.',
       '1 unidade', '/assets/images/hot-dog.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Hot Dog Roll');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Sushi Burger'), 1, 12), 'Sushi Burger', 30.0, 'Hambúrguer japonês — dois discos de arroz prensado fazem o pão, com recheio especial entre eles.',
       '1 unidade', '/assets/images/burger.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), true, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Sushi Burger');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Kani Queijo na Haromaki'), 1, 12), 'Kani Queijo na Haromaki', 15.0, 'Kani com cream cheese envolvido na crocante massa haromaki. A versão elevada de um clássico amado.',
       '5 unidades', '/assets/images/kane-haro.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Kani Queijo na Haromaki');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Bolinhas de Salmão'), 1, 12), 'Bolinhas de Salmão', 15.0, 'Bolas de arroz com recheio de salmão temperado, envoltas em gergelim e finalização maçaricada.',
       '5 unidades', '/assets/images/bolinho.jpg', c.id,
       to_jsonb(array['Salmão']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Bolinhas de Salmão');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Rolinho Haromaki'), 1, 12), 'Rolinho Haromaki', 15.0, 'Rolinhos crocantes de massa haromaki recheados generosamente. Crocância incomparável com sabor marcante.',
       '4 unidades', '/assets/images/rolinho.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Rolinho Haromaki');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Canudos de Camarão'), 1, 12), 'Canudos de Camarão', 18.0, 'Canudos de massa crocante recheados com camarão temperado e cream cheese. Entrada perfeita para o pedido.',
       '4 unidades', '/assets/images/canudo.png', c.id,
       to_jsonb(array['Camarão']::text[]), to_jsonb(array['camarão']::text[]), false, true
  from public.categories c
 where c.name = 'Tradicionais'
   and not exists (select 1 from public.products where name = 'Canudos de Camarão');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Lótus Supremo'), 1, 12), 'Lótus Supremo', 100.0, 'A peça mais icônica da casa. Elaborada com ingredientes premium e montagem artesanal pelo Sushi Man. Uma experiência única.',
       'Peça especial', '/assets/images/supremo.png', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), true, true
  from public.categories c
 where c.name = 'Especiais'
   and not exists (select 1 from public.products where name = 'Lótus Supremo');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Temaki Lótus'), 1, 12), 'Temaki Lótus', 50.0, 'O temaki assinado da casa. Cone generoso com ingredientes exclusivos e finalização especial que surpreende a cada mordida.',
       '1 unidade', '/assets/images/temaki-lotus.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), true, true
  from public.categories c
 where c.name = 'Especiais'
   and not exists (select 1 from public.products where name = 'Temaki Lótus');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Trak Dragon'), 1, 12), 'Trak Dragon', 40.0, 'Uramaki com camarão empanado, cream cheese e cobertura de abacate. Visual dramático e sabor marcante — um clássico da casa.',
       'Peça especial', '/assets/images/trak-dragon.png', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), true, true
  from public.categories c
 where c.name = 'Especiais'
   and not exists (select 1 from public.products where name = 'Trak Dragon');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Roll Supremo'), 1, 12), 'Roll Supremo', 40.0, 'Sete peças especiais cuidadosamente montadas com ingredientes selecionados. O melhor que o cardápio especial pode oferecer.',
       '7 unidades', '/assets/images/holl-supremo.png', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), false, true
  from public.categories c
 where c.name = 'Especiais'
   and not exists (select 1 from public.products where name = 'Roll Supremo');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Sunomono Especial'), 1, 12), 'Sunomono Especial', 40.0, 'Versão premium do sunomono clássico, com ingredientes adicionais e apresentação que eleva a experiência.',
       'Porção especial', '/assets/images/sunomono-especial.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['sem gluten']::text[]), false, true
  from public.categories c
 where c.name = 'Especiais'
   and not exists (select 1 from public.products where name = 'Sunomono Especial');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Pizza de Sushi'), 1, 12), 'Pizza de Sushi', 35.0, 'Criação exclusiva: base de arroz crocante no formato de pizza, coberta com peixe fresco, cream cheese e finalizações especiais.',
       'Porção especial', '/assets/images/pizza.jpg', c.id,
       to_jsonb(array['Salmão', 'Camarão', 'Kani']::text[]), to_jsonb(array['salmão']::text[]), true, true
  from public.categories c
 where c.name = 'Especiais'
   and not exists (select 1 from public.products where name = 'Pizza de Sushi');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('40 Variados'), 1, 12), '40 Variados', 50.0, 'Um combinado com 40 peças tradicionais da culinária japonesa onde o frescor e a qualidade são realçados. Inclui: 6 Uramaki, 7 Hossomaki, 6 Arco Íris, 7 Canapé e 14 Hot Roll.',
       '40 peças', '/assets/images/combos/40variados.jpg', c.id,
       '[]'::jsonb, '[]'::jsonb, false, true
  from public.categories c
 where c.name = 'Combinados'
   and not exists (select 1 from public.products where name = '40 Variados');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Combo Crocante'), 1, 12), 'Combo Crocante', 50.0, '40 peças empanadas em farinha panko que traz toda a crocância da fritura. Inclui: 28 Hot Roll tradicionais e 12 Canapés Hot Roll.',
       '40 peças', '/assets/images/combos/crocante.jpg', c.id,
       '[]'::jsonb, '[]'::jsonb, false, true
  from public.categories c
 where c.name = 'Combinados'
   and not exists (select 1 from public.products where name = 'Combo Crocante');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Combo Reserva'), 1, 12), 'Combo Reserva', 90.0, 'Ótima opção para comer a dois, com boa variação de peças fresquinhas. Inclui: 12 Uramaki, 8 Hossomaki, 12 Arco Íris, 5 Joy Joy, 7 Kani Queijo e 14 Hot Roll.',
       '58 peças', '/assets/images/combos/reserva.jpg', c.id,
       '[]'::jsonb, '[]'::jsonb, true, true
  from public.categories c
 where c.name = 'Combinados'
   and not exists (select 1 from public.products where name = 'Combo Reserva');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Combo Felicidade'), 1, 12), 'Combo Felicidade', 80.0, 'Peças únicas de salmão para realçar o maravilhoso sabor desse peixe. Inclui: 6 Uramaki, 4 Nigiri, 4 Joy Joy, 3 Sashimi, 14 Hot Roll e 1 Temaki.',
       '31 peças + 1 Temaki', '/assets/images/combos/felicidade.png', c.id,
       '[]'::jsonb, '[]'::jsonb, true, true
  from public.categories c
 where c.name = 'Combinados'
   and not exists (select 1 from public.products where name = 'Combo Felicidade');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Combo do Chef'), 1, 12), 'Combo do Chef', 50.0, 'Elaborado pelo Sushi Man Felipe Garcia com o melhor da Flor de Lótus. Inclui: 6 Uramaki, 6 Arco Íris, 4 Nigiri Kroc de Camarão, 2 Joy Joy, 1 Rolinho e 8 Hot Roll Especial.',
       '26 peças + 1 Rolinho', '/assets/images/combos/chef.jpg', c.id,
       '[]'::jsonb, '[]'::jsonb, true, true
  from public.categories c
 where c.name = 'Combinados'
   and not exists (select 1 from public.products where name = 'Combo do Chef');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Combo Maravilha'), 1, 12), 'Combo Maravilha', 80.0, 'Delícias cremosas e crocantes. Inclui: 10 Uramaki, 6 Arco Íris, 12 Kani Queijo, 6 Kani Queijo na Haromaki, 12 Hot Roll e 5 Canapé.',
       '51 peças', '/assets/images/combos/maravilha.png', c.id,
       '[]'::jsonb, '[]'::jsonb, false, true
  from public.categories c
 where c.name = 'Combinados'
   and not exists (select 1 from public.products where name = 'Combo Maravilha');

insert into public.products
  (id, name, price, description, portion, image_url, category_id,
   flavors, tags, is_featured, is_active)
select 'seed-' || substr(md5('Lótus Delícia'), 1, 12), 'Lótus Delícia', 60.0, 'Um combo que reverencia o nigiri — maçaricado ou natural, cai bem a qualquer hora. Inclui: 6 Uramaki, 6 Arco Íris, 12 Nigiri e 14 Hot Roll.',
       '38 peças', '/assets/images/combos/delicia.jpg', c.id,
       '[]'::jsonb, '[]'::jsonb, false, true
  from public.categories c
 where c.name = 'Combinados'
   and not exists (select 1 from public.products where name = 'Lótus Delícia');
