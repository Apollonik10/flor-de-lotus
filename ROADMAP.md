# 🌸 Flor de Lótus — Roadmap & Changelog

## ✅ Sessão 1 — 22/06/2025 (Correções de Deploy)

### Problemas identificados
- **GitHub Pages**: imagens não carregavam (placeholders) — caminhos absolutos quebrados no subdiretório `/flor-de-lotus/`
- **Vercel**: JavaScript não renderizava nada (cardápio, menus, carrinho) — caminhos de fetch incorretos

### Causa raiz
O site usa a estrutura `/apps/cardapio/` com imports relativos. No GitHub Pages, a URL base inclui o nome do repositório (`/flor-de-lotus/`), quebrando qualquer caminho que comece com `/` (raiz absoluta). A Vercel por sua vez exigia trailing slash na rota de diretório para resolver módulos ES corretamente.

### Correções aplicadas

| Arquivo | O que foi corrigido |
|---------|---------------------|
| `public/index.html` | Caminhos de assets e redirecionamento dinâmico com `basePath` |
| `public/apps/cardapio/index.html` | Script de trailing slash adicionado |
| `public/apps/cardapio/js/api.js` | `basePath` dinâmico para fetch do `menu.json` e caminhos de imagem |
| `public/apps/cardapio/js/render.js` | Renderização de imagens com `basePath` correto e fallback |
| `public/apps/cardapio/js/sw.js` | Registro do Service Worker com `basePath` |
| `public/service-worker.js` | Bump para versão `v20` + atualização de `PRECACHE_PATHS` |

### Infraestrutura
- Chave SSH `ed25519` gerada no Termux
- Remote trocado de HTTPS → SSH (`git@github.com:Apollonik10/flor-de-lotus.git`)
- Commit `9e3bcd0` criado e enviado via `git push origin main`

---

## ✅ Sessão 2 — 23/06/2026 (Correções de Renderização na Vercel)

### Problemas identificados e corrigidos

| Arquivo | Problema | Correção |
|---------|----------|----------|
| `vercel.json` | `outputDirectory` e `framework` ausentes — Vercel não sabia servir a pasta `public/` | Adicionado `"outputDirectory": "public"` e `"framework": null` |
| `public/apps/cardapio/js/render.js` | `...` literal no template HTML da função `renderCard` (linha 177) — aparecia como texto no DOM e quebrava todos os cards | Removido o `...` indevido |
| `public/apps/cardapio/js/services/menuService.js` | Re-exportava `fetchMenuFallback` que é uma função **privada** em `api.js` — causava erro de módulo ES e bloqueava toda a inicialização do app | Removida a re-exportação inválida |

### Causa raiz da tela em branco
O app foi hospedado como **"Other"** na Vercel **sem** definir `outputDirectory`, portanto a Vercel tentava servir a raiz do repo (onde só existem `backend/`, `supabase/`, `vercel.json` etc.) em vez de `public/`. Combinado com o erro de módulo ES em `menuService.js`, o JavaScript nem chegava a inicializar.

### Segurança
- `.env` confirmado como **não rastreado** pelo git (já estava no `.gitignore`)
- Tokens de Vercel, GitHub, OpenAI, Gemini, Grok, DeepSeek e Supabase nunca foram commitados ✓

### Infraestrutura
- Commit `06694cc` — correções aplicadas
- Commit `4dbaf68` — ROADMAP atualizado
- **Deploy validado pelo usuário em 23/06/2026 ✅ — app totalmente funcional na Vercel**

---

## 🔜 Próximos passos

- [x] ~~Verificar deploy na Vercel após push~~ — **confirmado funcional ✅**
- [x] ~~Limpar cache do Service Worker~~ — **validado ✅**
- [x] ~~Adicionar animações e melhorias visuais no cardápio~~ — **feito (dez/2026)**
- [x] ~~Implementar sistema de pedidos / WhatsApp integration~~ — **feito (dez/2026); pedidos bloqueados até o número novo**
- [x] ~~Adicionar painel admin~~ — **feito (dez/2026), com dashboard e promoções**
- [x] ~~PWA: melhorar offline experience~~ — **feito (dez/2026), instalável**
- [x] ~~Testes em dispositivos móveis (Android/iOS)~~ — **feito (dez/2026)**
- [ ] **Fase 5:** Pagamentos PIX (Efí Bank)
- [ ] **Fase 6:** Notificações Push (base pronta, envio pendente) & ~~Cupons de Desconto~~ **feito**

---

## ✅ Atualização — 22/12/2026 (PRs #1–#12 mergeados em dez/2026)

### Feito
- [x] Identidade São Paulo/Vila Mara (site fechado no momento, de mudança)
- [x] Segurança Supabase: RLS fechada, tabelas de cupons e push criadas, 89 pedidos intactos, 39 produtos com preços de São Paulo
- [x] Sistema de pedidos com checkout completo e status acompanhável pelo cliente
- [x] Painel admin com dashboard (Chart.js, Hoje/7/30 dias), aba Promoções com CRUD de cupons, preço promocional de/por e edição rápida de preço
- [x] Cupons com compartilhamento pelo WhatsApp
- [x] Vitrine de favoritos, upsell no carrinho ("Peça também") e repetir pedido
- [x] Fidelidade: pedido a partir de R$ 50 conta, no 10º o cliente ganha vale de R$ 60
- [x] PWA instalável (Android, iOS e desktop), screenshots e Open Graph
- [x] Fotos dos pratos em WebP com lazy loading: 48 MB → 2,5 MB
- [x] Animações visuais e tela de carregamento com o mascote pulando com sushi
- [x] Hero da landing corrigido no desktop e no mobile
- [x] Teste como cliente no celular aprovado

### Pendente
- [ ] **Fase 5:** Pix automático pela Efí (decisão do Felipe; hoje o Pix é manual)
- [ ] Notificações push: base no banco pronta, envio ainda não ligado
- [ ] Decisões de reabertura: número novo de WhatsApp, taxa de entrega e bairros, horários em São Paulo, data de reabertura e preços finais após as cotações
- [ ] Botão para baixar o cardápio em PDF (adiado até corrigir os preços dos PDFs)
- [ ] `.env` do notebook apontando para outro projeto Supabase
- [ ] (Opcional) Refazer as screenshots do PWA após a reabertura
- [ ] (Opcional, PR separado) Apagar as fotos originais pesadas dos pratos
