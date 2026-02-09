BEGIN;

ALTER TABLE public.tecnico
  ADD COLUMN IF NOT EXISTS auth_user_id uuid,
  ADD COLUMN IF NOT EXISTS ativo boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS ux_tecnico_auth_user_id
  ON public.tecnico (auth_user_id)
  WHERE auth_user_id IS NOT NULL;

UPDATE public.tecnico t
SET auth_user_id = u.id
FROM auth.users u
JOIN public.tecnico_email te ON lower(te.email) = lower(u.email)
WHERE t.auth_user_id IS NULL
  AND te.id_tec = t.id_tec;

CREATE OR REPLACE FUNCTION public.is_active_tecnico(p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tecnico t
    WHERE t.auth_user_id = p_user_id
      AND t.ativo = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_tecnico(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_tecnico(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.can_insert_tecnico_email(p_id_tec bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tecnico t
    WHERE t.id_tec = p_id_tec
      AND t.auth_user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.can_insert_tecnico_email(bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_insert_tecnico_email(bigint) TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nome text;
  v_id_tec bigint;
BEGIN
  v_nome := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'nome_tec', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Tecnico'
  );

  BEGIN
    INSERT INTO public.tecnico (nome_tec, auth_user_id, ativo)
    VALUES (v_nome, NEW.id, true)
    ON CONFLICT (auth_user_id) DO UPDATE
      SET nome_tec = EXCLUDED.nome_tec
    RETURNING id_tec INTO v_id_tec;
  EXCEPTION WHEN OTHERS THEN
    -- Never fail auth.users insert because of public profile bootstrap.
    RETURN NEW;
  END;

  BEGIN
    IF NEW.email IS NOT NULL THEN
      INSERT INTO public.tecnico_email (id_tec, email)
      VALUES (v_id_tec, lower(NEW.email))
      ON CONFLICT (email) DO NOTHING;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_auth_user_email_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id_tec bigint;
BEGIN
  IF NEW.email IS DISTINCT FROM OLD.email AND NEW.email IS NOT NULL THEN
    SELECT t.id_tec
      INTO v_id_tec
    FROM public.tecnico t
    WHERE t.auth_user_id = NEW.id
    LIMIT 1;

    IF v_id_tec IS NOT NULL THEN
      BEGIN
        INSERT INTO public.tecnico_email (id_tec, email)
        VALUES (v_id_tec, lower(NEW.email))
        ON CONFLICT (email) DO NOTHING;
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_auth_user();

DROP TRIGGER IF EXISTS on_auth_user_email_updated ON auth.users;
CREATE TRIGGER on_auth_user_email_updated
AFTER UPDATE OF email ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_auth_user_email_update();

DROP POLICY IF EXISTS p_tecnico_self_insert ON public.tecnico;
CREATE POLICY p_tecnico_self_insert ON public.tecnico
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = auth_user_id);

DROP POLICY IF EXISTS p_tecnico_email_self_insert ON public.tecnico_email;
CREATE POLICY p_tecnico_email_self_insert ON public.tecnico_email
  FOR INSERT TO authenticated
  WITH CHECK (public.can_insert_tecnico_email(id_tec));

COMMIT;
