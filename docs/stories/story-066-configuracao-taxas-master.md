# Story-066: Configuração de taxas no painel master (v0.5.0)

- **Status:** InReview

## Critérios de aceite
- [x] Tela `/admin/taxas`, visível só para contas master
- [x] Taxa de ativação editável; o checkout usa o valor salvo, sem novo deploy
- [x] Valor inicial da ativação: R$ 1,00 (teste do pagamento real)
- [x] Taxa de presentes e gravata (porcentagem ou fixa) cadastrável, com aviso de que ainda não é cobrada
- [x] Só master lê e altera as taxas (RLS); sem taxa válida o checkout não cobra

## Fora do escopo
- Cobrança da taxa nos presentes e gravata (split do Mercado Pago)

## File List
- `supabase/migrations/20261218020000_configuracao_taxas.sql` (novo)
- `src/app/(admin)/admin/taxas/` (página, estilos e teste, novos)
- `src/lib/services/taxasService.ts` (novo)
- `src/lib/payments/mercadoPago.ts` e teste
- `src/components/admin/Sidebar.tsx`
- `package.json`, `package-lock.json`
