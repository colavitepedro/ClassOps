BEGIN;

-- =========================================================
-- Admin / Permissões
-- =========================================================

ALTER TABLE public.tecnico
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

-- Enforce: apenas 1 admin no sistema.
CREATE UNIQUE INDEX IF NOT EXISTS ux_tecnico_single_admin
  ON public.tecnico ((is_admin))
  WHERE is_admin;

-- Se não existir admin ainda, promove o primeiro técnico autenticado (determinístico).
UPDATE public.tecnico t
SET is_admin = true
WHERE t.id_tec = (
  SELECT t2.id_tec
  FROM public.tecnico t2
  WHERE t2.ativo = true
    AND t2.auth_user_id IS NOT NULL
  ORDER BY t2.created_at ASC NULLS LAST, t2.id_tec ASC
  LIMIT 1
)
AND NOT EXISTS (SELECT 1 FROM public.tecnico WHERE is_admin = true);

CREATE OR REPLACE FUNCTION public.is_admin(p_user_id uuid DEFAULT auth.uid())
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
      AND t.is_admin = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.current_tecnico_id(p_user_id uuid DEFAULT auth.uid())
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.id_tec
  FROM public.tecnico t
  WHERE t.auth_user_id = p_user_id
    AND t.ativo = true
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION public.current_tecnico_id(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_tecnico_id(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_access_lab(p_id_lab bigint, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_admin(p_user_id)
    OR EXISTS (
      SELECT 1
      FROM public.laboratorio l
      WHERE l.id_lab = p_id_lab
        AND l.id_tec_responsavel = public.current_tecnico_id(p_user_id)
    )
    OR EXISTS (
      SELECT 1
      FROM public.gerencia g
      WHERE g.id_lab = p_id_lab
        AND g.id_tec = public.current_tecnico_id(p_user_id)
        AND g.ativo = true
        AND g.dt_inicio <= current_date
        AND (g.dt_fim IS NULL OR g.dt_fim >= current_date)
    );
$$;

REVOKE ALL ON FUNCTION public.can_access_lab(bigint, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_lab(bigint, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_access_aula(p_id_aula bigint, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.aula a
    WHERE a.id_aula = p_id_aula
      AND public.can_access_lab(a.id_lab, p_user_id)
  );
$$;

REVOKE ALL ON FUNCTION public.can_access_aula(bigint, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_aula(bigint, uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.can_access_estoque(p_id_estoque bigint, p_user_id uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.estoque e
    WHERE e.id_estoque = p_id_estoque
      AND public.can_access_lab(e.id_lab, p_user_id)
  );
$$;

REVOKE ALL ON FUNCTION public.can_access_estoque(bigint, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_access_estoque(bigint, uuid) TO authenticated;

-- =========================================================
-- Bootstrap: quando um auth.users nasce, cria técnico + (primeiro vira admin)
-- =========================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nome text;
  v_id_tec bigint;
  v_make_admin boolean;
BEGIN
  v_nome := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'nome_tec', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Tecnico'
  );

  v_make_admin := NOT EXISTS (SELECT 1 FROM public.tecnico WHERE is_admin = true);

  BEGIN
    INSERT INTO public.tecnico (nome_tec, auth_user_id, ativo, is_admin)
    VALUES (v_nome, NEW.id, true, v_make_admin)
    ON CONFLICT (auth_user_id) DO UPDATE
      SET nome_tec = EXCLUDED.nome_tec
    RETURNING id_tec INTO v_id_tec;
  EXCEPTION
    WHEN unique_violation THEN
      -- Se dois signups concorrem, o índice de admin único pode bloquear:
      INSERT INTO public.tecnico (nome_tec, auth_user_id, ativo, is_admin)
      VALUES (v_nome, NEW.id, true, false)
      ON CONFLICT (auth_user_id) DO UPDATE
        SET nome_tec = EXCLUDED.nome_tec
      RETURNING id_tec INTO v_id_tec;
    WHEN OTHERS THEN
      -- Nunca falhar o insert em auth.users por causa do profile público.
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

-- =========================================================
-- Proteções (evitar escalada de privilégio)
-- =========================================================

CREATE OR REPLACE FUNCTION public.trg_tecnico_prevent_priv_escalation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF NEW.is_admin IS DISTINCT FROM OLD.is_admin THEN
      RAISE EXCEPTION 'Não é permitido alterar permissões de administrador.';
    END IF;

    IF NEW.ativo IS DISTINCT FROM OLD.ativo THEN
      RAISE EXCEPTION 'Não é permitido alterar o status (ativo/inativo).';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tecnico_prevent_priv_escalation ON public.tecnico;
CREATE TRIGGER tecnico_prevent_priv_escalation
BEFORE UPDATE OF is_admin, ativo ON public.tecnico
FOR EACH ROW
EXECUTE FUNCTION public.trg_tecnico_prevent_priv_escalation();

-- =========================================================
-- RLS: garantir habilitado
-- =========================================================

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
ALTER TABLE public.professor_telefone   ENABLE ROW LEVEL SECURITY;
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

-- Remove policies antigas (idempotência)
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END;
$$;

-- =========================================================
-- Policies
-- =========================================================

-- Técnico: admin vê tudo, usuário vê apenas o próprio registro.
CREATE POLICY p_tecnico_select
  ON public.tecnico
  FOR SELECT
  TO authenticated
  USING (public.is_admin() OR auth_user_id = auth.uid());

CREATE POLICY p_tecnico_insert
  ON public.tecnico
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_admin() AND auth_user_id IS NOT NULL)
    OR
    (auth.uid() = auth_user_id AND is_admin = false)
  );

CREATE POLICY p_tecnico_update
  ON public.tecnico
  FOR UPDATE
  TO authenticated
  USING (public.is_admin() OR auth_user_id = auth.uid())
  WITH CHECK (
    public.is_admin()
    OR
    (auth_user_id = auth.uid() AND is_admin = false)
  );

CREATE POLICY p_tecnico_delete
  ON public.tecnico
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Contatos do técnico: admin ou dono do id_tec.
CREATE POLICY p_tecnico_email_all
  ON public.tecnico_email
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR public.can_insert_tecnico_email(id_tec))
  WITH CHECK (public.is_admin() OR public.can_insert_tecnico_email(id_tec));

CREATE POLICY p_tecnico_telefone_all
  ON public.tecnico_telefone
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tecnico t
      WHERE t.id_tec = tecnico_telefone.id_tec
        AND t.auth_user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tecnico t
      WHERE t.id_tec = tecnico_telefone.id_tec
        AND t.auth_user_id = auth.uid()
    )
  );

-- Laboratório: admin ou labs vinculados ao usuário (responsável ou gerência ativa).
CREATE POLICY p_laboratorio_all_scoped
  ON public.laboratorio
  FOR ALL
  TO authenticated
  USING (public.can_access_lab(id_lab))
  WITH CHECK (
    public.is_admin()
    OR id_tec_responsavel = public.current_tecnico_id()
  );

CREATE POLICY p_lab_email_all_scoped
  ON public.lab_email
  FOR ALL
  TO authenticated
  USING (public.can_access_lab(id_lab))
  WITH CHECK (public.can_access_lab(id_lab));

-- Gerência: admin gerencia tudo; técnico só enxerga vínculos próprios.
CREATE POLICY p_gerencia_select_self
  ON public.gerencia
  FOR SELECT
  TO authenticated
  USING (public.is_admin() OR id_tec = public.current_tecnico_id());

CREATE POLICY p_gerencia_admin_write
  ON public.gerencia
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY p_gerencia_admin_update
  ON public.gerencia
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_gerencia_admin_delete
  ON public.gerencia
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Catálogos acadêmicos: todos podem ler, apenas admin escreve.
CREATE POLICY p_curso_read
  ON public.curso
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_curso_admin_write
  ON public.curso
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_disciplina_read
  ON public.disciplina
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_disciplina_admin_write
  ON public.disciplina
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_matriz_read
  ON public.matriz_curricular
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_matriz_admin_write
  ON public.matriz_curricular
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_professor_read
  ON public.professor
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_professor_admin_write
  ON public.professor
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_professor_telefone_read
  ON public.professor_telefone
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_professor_telefone_admin_write
  ON public.professor_telefone
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_turma_read
  ON public.turma
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_turma_admin_write
  ON public.turma
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_turma_prof_read
  ON public.turma_professor
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_turma_prof_admin_write
  ON public.turma_professor
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Aulas: escopo por laboratório.
CREATE POLICY p_aula_all_scoped
  ON public.aula
  FOR ALL
  TO authenticated
  USING (public.can_access_lab(id_lab))
  WITH CHECK (public.can_access_lab(id_lab));

-- Estoque por laboratório.
CREATE POLICY p_estoque_all_scoped
  ON public.estoque
  FOR ALL
  TO authenticated
  USING (public.can_access_lab(id_lab))
  WITH CHECK (public.can_access_lab(id_lab));

CREATE POLICY p_estoque_item_all_scoped
  ON public.estoque_item
  FOR ALL
  TO authenticated
  USING (public.can_access_estoque(id_estoque))
  WITH CHECK (public.can_access_estoque(id_estoque));

-- Catálogo de itens: todos leem, apenas admin escreve.
CREATE POLICY p_item_read
  ON public.item_estoque
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_item_admin_write
  ON public.item_estoque
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_equip_read
  ON public.equipamento
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_equip_admin_write
  ON public.equipamento
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_reag_read
  ON public.reagente
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_reag_admin_write
  ON public.reagente
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_cons_read
  ON public.consumivel
  FOR SELECT
  TO authenticated
  USING (public.is_active_tecnico());

CREATE POLICY p_cons_admin_write
  ON public.consumivel
  FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Itens planejados/usados por aula: escopo por laboratório via aula.
CREATE POLICY p_aula_item_all_scoped
  ON public.aula_item
  FOR ALL
  TO authenticated
  USING (public.can_access_aula(id_aula))
  WITH CHECK (public.can_access_aula(id_aula));

-- Movimentações: escopo por estoque (laboratório) + id_tec do usuário (não permitir "forjar" técnico).
CREATE POLICY p_mov_all_scoped
  ON public.movimentacao_estoque
  FOR ALL
  TO authenticated
  USING (public.can_access_estoque(id_estoque))
  WITH CHECK (
    public.can_access_estoque(id_estoque)
    AND (public.is_admin() OR id_tec = public.current_tecnico_id())
  );

-- Força refresh do schema no PostgREST (coluna is_admin e funções).
NOTIFY pgrst, 'reload schema';

COMMIT;

