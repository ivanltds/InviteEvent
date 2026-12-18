-- Migration: 20261218010000_protect_event_activation
-- A policy "Eventos: Gestão" permite ao organizador atualizar qualquer
-- coluna do próprio evento, inclusive is_active e payment_status: dava
-- para ativar o evento sem pagar. Agora só o servidor (service_role),
-- conexões diretas ao banco e contas master alteram esses campos.

CREATE OR REPLACE FUNCTION public.proteger_ativacao_evento()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF COALESCE(auth.role(), '') NOT IN ('anon', 'authenticated') OR public.check_is_master() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.is_active := false;
    NEW.payment_status := 'pending';
  ELSIF NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status THEN
    RAISE EXCEPTION 'A ativação do evento só pode ser feita pelo pagamento.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_ativacao_evento ON public.eventos;
CREATE TRIGGER trg_proteger_ativacao_evento
  BEFORE INSERT OR UPDATE ON public.eventos
  FOR EACH ROW EXECUTE FUNCTION public.proteger_ativacao_evento();
