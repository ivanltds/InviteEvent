-- Migration: 20261218000000_fix_team_invites_public_read
-- A policy "Convites Equipe: Leitura Pública por Token" não filtrava por
-- token: liberava a leitura de TODOS os convites de equipe pendentes.
-- O fluxo de aceite não precisa dela: usa as RPCs SECURITY DEFINER
-- obter_info_convite_equipe e aceitar_convite_equipe, que exigem o token.

-- Aborta (sem alterar nada) se as RPCs não existirem, porque sem elas o
-- aceite de convites dependeria da policy removida abaixo.
DO $$
BEGIN
  IF to_regprocedure('public.obter_info_convite_equipe(text)') IS NULL
     OR to_regprocedure('public.aceitar_convite_equipe(text)') IS NULL THEN
    RAISE EXCEPTION 'RPCs de convite de equipe ausentes: aplique 20260923010000 antes.';
  END IF;
END $$;

DROP POLICY IF EXISTS "Convites Equipe: Leitura Pública por Token" ON public.evento_convites_equipe;

-- Proprietários seguem cobertos por "Gestão por Proprietários". Master
-- mantém a leitura. O papel 'organizador' fica de fora de propósito: ler o
-- token de um convite de owner permitiria elevar o próprio papel.
DROP POLICY IF EXISTS "Convites Equipe: Leitura Master" ON public.evento_convites_equipe;
CREATE POLICY "Convites Equipe: Leitura Master" ON public.evento_convites_equipe
  FOR SELECT TO authenticated
  USING (public.check_is_master());

-- Os tokens pendentes podem ter sido expostos: expira todos. Os donos
-- precisam gerar e reenviar novos links.
UPDATE public.evento_convites_equipe
SET expira_em = now()
WHERE usado_em IS NULL AND expira_em > now();
