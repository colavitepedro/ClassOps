BEGIN;

-- Allow multiple admins: remove the unique constraint/index that enforced a single admin.
-- Some environments may have created this as a table CONSTRAINT (which owns an index).
ALTER TABLE public.tecnico DROP CONSTRAINT IF EXISTS ux_tecnico_single_admin;

DROP INDEX IF EXISTS public.ux_tecnico_single_admin;

-- Safety: never leave the system without at least one ACTIVE admin.
CREATE OR REPLACE FUNCTION public.trg_tecnico_prevent_last_active_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_other_active_admin boolean;
  v_was_active_admin boolean;
  v_will_be_active_admin boolean;
BEGIN
  v_was_active_admin := (OLD.is_admin = true AND OLD.ativo = true);
  v_will_be_active_admin := (NEW.is_admin = true AND NEW.ativo = true);

  IF v_was_active_admin AND NOT v_will_be_active_admin THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.tecnico t
      WHERE t.id_tec <> OLD.id_tec
        AND t.is_admin = true
        AND t.ativo = true
    )
    INTO v_other_active_admin;

    IF NOT v_other_active_admin THEN
      RAISE EXCEPTION 'Não é permitido remover/desativar o último administrador ativo do sistema.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tecnico_prevent_last_active_admin ON public.tecnico;
CREATE TRIGGER tecnico_prevent_last_active_admin
BEFORE UPDATE OF is_admin, ativo ON public.tecnico
FOR EACH ROW
EXECUTE FUNCTION public.trg_tecnico_prevent_last_active_admin();

COMMIT;
