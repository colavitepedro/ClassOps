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

  INSERT INTO public.tecnico (nome_tec, auth_user_id, ativo)
  VALUES (v_nome, NEW.id, true)
  ON CONFLICT (auth_user_id) DO UPDATE
    SET nome_tec = EXCLUDED.nome_tec
  RETURNING id_tec INTO v_id_tec;

  IF NEW.email IS NOT NULL THEN
    INSERT INTO public.tecnico_email (id_tec, email)
    VALUES (v_id_tec, lower(NEW.email))
    ON CONFLICT (email) DO NOTHING;
  END IF;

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
      INSERT INTO public.tecnico_email (id_tec, email)
      VALUES (v_id_tec, lower(NEW.email))
      ON CONFLICT (email) DO NOTHING;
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

ALTER TABLE public.tecnico              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tecnico_email        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tecnico_telefone     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.laboratorio          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_email            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gerencia             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.curso                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplina           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matriz_curricular    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professor            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turma                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turma_professor      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aula                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estoque              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_estoque         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estoque_item         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipamento          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reagente             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumivel           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aula_item            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacao_estoque ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname LIKE 'p_%'
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON %I.%I;',
      pol.policyname,
      pol.schemaname,
      pol.tablename
    );
  END LOOP;
END;
$$;

DO $$
DECLARE
  tbl text;
  tables text[] := ARRAY[
    'tecnico',
    'tecnico_email',
    'tecnico_telefone',
    'laboratorio',
    'lab_email',
    'gerencia',
    'curso',
    'disciplina',
    'matriz_curricular',
    'professor',
    'turma',
    'turma_professor',
    'aula',
    'estoque',
    'item_estoque',
    'estoque_item',
    'equipamento',
    'reagente',
    'consumivel',
    'aula_item',
    'movimentacao_estoque'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE POLICY p_%I_tecnico_all ON public.%I FOR ALL TO authenticated USING (public.is_active_tecnico()) WITH CHECK (public.is_active_tecnico());',
      tbl,
      tbl
    );
  END LOOP;
END;
$$;

COMMIT;
