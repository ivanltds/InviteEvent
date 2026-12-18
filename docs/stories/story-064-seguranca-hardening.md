# Story-064: Correções de segurança (v0.3.16)

- **Status:** InReview
- **Origem:** revisão de segurança de 18/12/2026, pedida pelo dono do produto

## Critérios de aceite
- [x] Convites de equipe pendentes só podem ser lidos pelo `owner` do evento e por master
- [x] O cliente de servidor com sessão nunca usa a `service_role`; só o chat da landing usa o cliente administrativo
- [x] `media/sign` só assina para organizadores do evento
- [x] `og/convite` só carrega fotos de domínios permitidos; as demais geram cartão sem foto
- [x] `landing-chat` tem limite por IP e teto diário
- [x] Login legado (`/api/auth/login`) removido
- [x] Cabeçalhos de segurança ativos e CSP em modo só de relatório

## Pendências fora do código
- [ ] Aplicar `20261218000000_fix_team_invites_public_read.sql` em produção (expira os convites de equipe pendentes)
- [ ] Trocar a senha do banco, que consta no histórico público do Git
- [ ] Remover `ADMIN_PASSWORD` da Vercel, se ainda existir

## File List
- `supabase/migrations/20261218000000_fix_team_invites_public_read.sql` (novo)
- `src/lib/supabase-server.ts`
- `src/lib/services/landingChatService.ts` e teste
- `src/lib/utils/cardPhoto.ts`, `src/lib/utils/rateLimit.ts` e testes (novos)
- `src/app/api/landing-chat/route.ts` e teste
- `src/app/api/media/sign/route.ts` e teste (novo)
- `src/app/api/og/convite/route.tsx`
- `src/app/api/public/presentes/fomo/route.ts`
- `src/app/api/auth/login/route.ts` (removido)
- `src/components/landing/LandingChatWidget.tsx`
- `next.config.ts`, `package.json`, `package-lock.json`
