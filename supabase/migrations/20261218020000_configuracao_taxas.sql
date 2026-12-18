-- Migration: 20261218020000_configuracao_taxas
-- Taxas da plataforma, editáveis pelo master em /admin/taxas.
-- Linha única (id = 1). O checkout lê pelo servidor (service_role).

CREATE TABLE IF NOT EXISTS public.configuracao_taxas (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  taxa_ativacao numeric(10,2) NOT NULL CHECK (taxa_ativacao BETWEEN 1 AND 1000),
  presentes_tipo text NOT NULL DEFAULT 'percentual' CHECK (presentes_tipo IN ('percentual', 'fixo')),
  presentes_valor numeric(10,2) NOT NULL DEFAULT 0 CHECK (presentes_valor >= 0),
  atualizado_em timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT presentes_valor_limite CHECK (
    presentes_valor <= CASE presentes_tipo WHEN 'percentual' THEN 50 ELSE 1000 END
  )
);

ALTER TABLE public.configuracao_taxas ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.configuracao_taxas FROM anon, authenticated;
GRANT SELECT, UPDATE ON public.configuracao_taxas TO authenticated;
GRANT ALL ON public.configuracao_taxas TO service_role;

DROP POLICY IF EXISTS "Taxas: Leitura Master" ON public.configuracao_taxas;
CREATE POLICY "Taxas: Leitura Master" ON public.configuracao_taxas
  FOR SELECT TO authenticated USING (public.check_is_master());

DROP POLICY IF EXISTS "Taxas: Edição Master" ON public.configuracao_taxas;
CREATE POLICY "Taxas: Edição Master" ON public.configuracao_taxas
  FOR UPDATE TO authenticated
  USING (public.check_is_master()) WITH CHECK (public.check_is_master());

INSERT INTO public.configuracao_taxas (id, taxa_ativacao) VALUES (1, 1.00)
ON CONFLICT (id) DO NOTHING;
