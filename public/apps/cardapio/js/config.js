'use strict';

/* ═══════════════════════════════════════════════════
   config.js — Configuração central da loja
   Fase 1 (2026-12-13): um lugar só para identidade,
   contato e pendências da reabertura em São Paulo.

   PENDÊNCIAS (Fase 2 — decisão do Felipe):
   · whatsapp: número novo de SP ainda não existe.
     Enquanto for null, os pedidos ficam desativados
     com aviso de fechado/mudança (nunca apontar para
     o número antigo apagado).
   · deliveryFee: taxa de entrega ainda não definida.
   · Horário de SP: fica no painel admin (store_config),
     não aqui — o selo aberto/fechado lê de lá.
═══════════════════════════════════════════════════ */

export const STORE = {
  name:         'Flor de Lótus Culinária Oriental',
  city:         'São Paulo',
  neighborhood: 'Vila Mara',
  address:      'Rua Caruru da Bahia, 49 — Vila Mara, São Paulo/SP',
  cep:          '08081-440',
  email:        'florlotusoriental@gmail.com',
  instagram:    '@flordelotusc.oriental',
  instagramUrl: 'https://www.instagram.com/flordelotusc.oriental',

  // TODO Fase 2: preencher com o número novo (só dígitos, DDI+DDD,
  // ex.: '5511999999999'). Null = pedidos desativados com aviso.
  whatsapp: null,

  // TODO Fase 2: taxa de entrega (R$) quando definida.
  deliveryFee: null,

  closedNotice: 'Fechado no momento — de mudança para São Paulo, reabrimos em breve.',
};

/** Pedidos só funcionam com WhatsApp configurado. */
export function ordersEnabled() {
  return Boolean(STORE.whatsapp);
}

/** Link wa.me com mensagem pronta, ou null sem número configurado. */
export function whatsappLink(text) {
  if (!STORE.whatsapp) return null;
  return `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`;
}
