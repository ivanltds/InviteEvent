# Story-065: Mercado Pago na taxa de ativação (v0.4.0)

- **Status:** InReview
- **Substitui:** integração Stripe da STORY-043

## Critérios de aceite
- [x] Taxa única de R$ 29,99 pelo Checkout Pro, com PIX e cartão (sem boleto)
- [x] O evento só é ativado após consulta do pagamento na API (status, valor e moeda)
- [x] Webhook com assinatura validada; a volta do checkout também confirma o pagamento
- [x] Evento já ativo não é cobrado de novo
- [x] Organizador não consegue ativar o evento direto pelo banco
- [x] Presentes: sem chave PIX cadastrada, não gera cobrança (antes usava a chave de outra pessoa)

## Pendências fora do código
- [ ] Cadastrar `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET` na Vercel
- [ ] Cadastrar o webhook `/api/webhooks/mercadopago` (evento Pagamentos) no Mercado Pago
- [ ] Aplicar `20261218010000_protect_event_activation.sql` em produção
- [ ] Pagamento real de ponta a ponta

## Fora do escopo
- Presentes e gravata pelo Mercado Pago (split): aguarda decisão do produto

## File List
- `src/lib/payments/mercadoPago.ts` e teste (novos)
- `src/app/api/checkout/route.ts` e teste; `src/app/api/checkout/retorno/route.ts` (novo)
- `src/app/api/webhooks/mercadopago/route.ts` e teste (novos); `src/app/api/webhooks/stripe/route.ts` (removido)
- `supabase/migrations/20261218010000_protect_event_activation.sql` (novo)
- `src/app/(admin)/admin/dashboard/page.tsx`, `src/app/(public)/presentes/page.tsx`
- `src/components/gifts/PaymentSelector.tsx`, `tests/e2e/event_activation.spec.ts`
- `scripts/check-stripe.js` (removido), `next.config.ts`, `package.json`, `package-lock.json`, `.env.example`, `README.md`
