BEGIN;

-- =========================================================
-- Creator-scoped permissions (non-admin sees/manages only what they created)
-- Admin keeps full access.
--
-- Applies to:
-- - Acadêmico: curso, disciplina, matriz_curricular, professor (+ telefone), turma (+ professor), aula (+ itens)
-- - Estoque: item_estoque (+ especializações), estoque_item, movimentacao_estoque
--
-- Notes:
-- - Existing rows are backfilled to a "default owner" technician to avoid NULLs.
-- - Unique constraints for shared catalogs are adjusted to be per-owner to prevent
--   "invisible duplicates" errors under RLS.
-- =========================================================

-- 1) Add owner columns (id_tec_criador) where needed.
ALTER TABLE public.curso
  ADD COLUMN IF NOT EXISTS id_tec_criador bigint;

ALTER TABLE public.disciplina
  ADD COLUMN IF NOT EXISTS id_tec_criador bigint;

ALTER TABLE public.professor
  ADD COLUMN IF NOT EXISTS id_tec_criador bigint;

ALTER TABLE public.turma
  ADD COLUMN IF NOT EXISTS id_tec_criador bigint;

ALTER TABLE public.aula
  ADD COLUMN IF NOT EXISTS id_tec_criador bigint;

ALTER TABLE public.item_estoque
  ADD COLUMN IF NOT EXISTS id_tec_criador bigint;

-- 2) Foreign keys (idempotent).
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'curso_id_tec_criador_fkey'
  ) THEN
    ALTER TABLE public.curso
      ADD CONSTRAINT curso_id_tec_criador_fkey
      FOREIGN KEY (id_tec_criador) REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'disciplina_id_tec_criador_fkey'
  ) THEN
    ALTER TABLE public.disciplina
      ADD CONSTRAINT disciplina_id_tec_criador_fkey
      FOREIGN KEY (id_tec_criador) REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'professor_id_tec_criador_fkey'
  ) THEN
    ALTER TABLE public.professor
      ADD CONSTRAINT professor_id_tec_criador_fkey
      FOREIGN KEY (id_tec_criador) REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'turma_id_tec_criador_fkey'
  ) THEN
    ALTER TABLE public.turma
      ADD CONSTRAINT turma_id_tec_criador_fkey
      FOREIGN KEY (id_tec_criador) REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'aula_id_tec_criador_fkey'
  ) THEN
    ALTER TABLE public.aula
      ADD CONSTRAINT aula_id_tec_criador_fkey
      FOREIGN KEY (id_tec_criador) REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'item_estoque_id_tec_criador_fkey'
  ) THEN
    ALTER TABLE public.item_estoque
      ADD CONSTRAINT item_estoque_id_tec_criador_fkey
      FOREIGN KEY (id_tec_criador) REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT;
  END IF;
END;
$$;

-- 3) Backfill existing rows to a default owner technician.
DO $$
DECLARE
  v_owner bigint;
BEGIN
  SELECT t.id_tec
  INTO v_owner
  FROM public.tecnico t
  ORDER BY
    t.is_admin DESC,
    (t.auth_user_id IS NOT NULL) DESC,
    t.created_at ASC NULLS LAST,
    t.id_tec ASC
  LIMIT 1;

  UPDATE public.curso
  SET id_tec_criador = COALESCE(id_tec_criador, v_owner)
  WHERE id_tec_criador IS NULL;

  UPDATE public.disciplina
  SET id_tec_criador = COALESCE(id_tec_criador, v_owner)
  WHERE id_tec_criador IS NULL;

  UPDATE public.professor
  SET id_tec_criador = COALESCE(id_tec_criador, v_owner)
  WHERE id_tec_criador IS NULL;

  UPDATE public.turma
  SET id_tec_criador = COALESCE(id_tec_criador, v_owner)
  WHERE id_tec_criador IS NULL;

  UPDATE public.aula
  SET id_tec_criador = COALESCE(id_tec_criador, v_owner)
  WHERE id_tec_criador IS NULL;

  UPDATE public.item_estoque
  SET id_tec_criador = COALESCE(id_tec_criador, v_owner)
  WHERE id_tec_criador IS NULL;
END;
$$;

-- 4) Defaults + NOT NULL when safe.
ALTER TABLE public.curso
  ALTER COLUMN id_tec_criador SET DEFAULT public.current_tecnico_id();

ALTER TABLE public.disciplina
  ALTER COLUMN id_tec_criador SET DEFAULT public.current_tecnico_id();

ALTER TABLE public.professor
  ALTER COLUMN id_tec_criador SET DEFAULT public.current_tecnico_id();

ALTER TABLE public.turma
  ALTER COLUMN id_tec_criador SET DEFAULT public.current_tecnico_id();

ALTER TABLE public.aula
  ALTER COLUMN id_tec_criador SET DEFAULT public.current_tecnico_id();

ALTER TABLE public.item_estoque
  ALTER COLUMN id_tec_criador SET DEFAULT public.current_tecnico_id();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.curso WHERE id_tec_criador IS NULL) THEN
    EXECUTE 'ALTER TABLE public.curso ALTER COLUMN id_tec_criador SET NOT NULL';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.disciplina WHERE id_tec_criador IS NULL) THEN
    EXECUTE 'ALTER TABLE public.disciplina ALTER COLUMN id_tec_criador SET NOT NULL';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.professor WHERE id_tec_criador IS NULL) THEN
    EXECUTE 'ALTER TABLE public.professor ALTER COLUMN id_tec_criador SET NOT NULL';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.turma WHERE id_tec_criador IS NULL) THEN
    EXECUTE 'ALTER TABLE public.turma ALTER COLUMN id_tec_criador SET NOT NULL';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.aula WHERE id_tec_criador IS NULL) THEN
    EXECUTE 'ALTER TABLE public.aula ALTER COLUMN id_tec_criador SET NOT NULL';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.item_estoque WHERE id_tec_criador IS NULL) THEN
    EXECUTE 'ALTER TABLE public.item_estoque ALTER COLUMN id_tec_criador SET NOT NULL';
  END IF;
END;
$$;

-- 5) Uniques: make catalogs unique per owner (avoid global uniqueness under RLS).
ALTER TABLE public.curso DROP CONSTRAINT IF EXISTS curso_nome_key;
CREATE UNIQUE INDEX IF NOT EXISTS ux_curso_owner_nome
  ON public.curso (id_tec_criador, lower(nome));

ALTER TABLE public.disciplina DROP CONSTRAINT IF EXISTS disciplina_nome_key;
CREATE UNIQUE INDEX IF NOT EXISTS ux_disciplina_owner_nome
  ON public.disciplina (id_tec_criador, lower(nome));

ALTER TABLE public.professor DROP CONSTRAINT IF EXISTS professor_email_key;
CREATE UNIQUE INDEX IF NOT EXISTS ux_professor_owner_email
  ON public.professor (id_tec_criador, lower(email))
  WHERE email IS NOT NULL;

ALTER TABLE public.item_estoque DROP CONSTRAINT IF EXISTS item_estoque_nome_item_tipo_controle_key;
CREATE UNIQUE INDEX IF NOT EXISTS ux_item_estoque_owner_nome_tipo
  ON public.item_estoque (id_tec_criador, lower(nome_item), tipo_controle);

CREATE INDEX IF NOT EXISTS idx_curso_owner ON public.curso (id_tec_criador);
CREATE INDEX IF NOT EXISTS idx_disciplina_owner ON public.disciplina (id_tec_criador);
CREATE INDEX IF NOT EXISTS idx_professor_owner ON public.professor (id_tec_criador);
CREATE INDEX IF NOT EXISTS idx_turma_owner ON public.turma (id_tec_criador);
CREATE INDEX IF NOT EXISTS idx_aula_owner ON public.aula (id_tec_criador);
CREATE INDEX IF NOT EXISTS idx_item_estoque_owner ON public.item_estoque (id_tec_criador);

-- 6) RLS Policies (replace admin-only catalog writes with creator-scoped access).

-- curso
DROP POLICY IF EXISTS p_curso_read ON public.curso;
DROP POLICY IF EXISTS p_curso_admin_write ON public.curso;
CREATE POLICY p_curso_owner_all
  ON public.curso
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR id_tec_criador = public.current_tecnico_id())
  WITH CHECK (public.is_admin() OR id_tec_criador = public.current_tecnico_id());

-- disciplina
DROP POLICY IF EXISTS p_disciplina_read ON public.disciplina;
DROP POLICY IF EXISTS p_disciplina_admin_write ON public.disciplina;
CREATE POLICY p_disciplina_owner_all
  ON public.disciplina
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR id_tec_criador = public.current_tecnico_id())
  WITH CHECK (public.is_admin() OR id_tec_criador = public.current_tecnico_id());

-- matriz_curricular (scoped by curso+disciplina ownership)
DROP POLICY IF EXISTS p_matriz_read ON public.matriz_curricular;
DROP POLICY IF EXISTS p_matriz_admin_write ON public.matriz_curricular;
CREATE POLICY p_matriz_owner_all
  ON public.matriz_curricular
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM public.curso c
        WHERE c.id_curso = matriz_curricular.id_curso
          AND c.id_tec_criador = public.current_tecnico_id()
      )
      AND EXISTS (
        SELECT 1
        FROM public.disciplina d
        WHERE d.id_disciplina = matriz_curricular.id_disciplina
          AND d.id_tec_criador = public.current_tecnico_id()
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM public.curso c
        WHERE c.id_curso = matriz_curricular.id_curso
          AND c.id_tec_criador = public.current_tecnico_id()
      )
      AND EXISTS (
        SELECT 1
        FROM public.disciplina d
        WHERE d.id_disciplina = matriz_curricular.id_disciplina
          AND d.id_tec_criador = public.current_tecnico_id()
      )
    )
  );

-- professor
DROP POLICY IF EXISTS p_professor_read ON public.professor;
DROP POLICY IF EXISTS p_professor_admin_write ON public.professor;
CREATE POLICY p_professor_owner_all
  ON public.professor
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR id_tec_criador = public.current_tecnico_id())
  WITH CHECK (public.is_admin() OR id_tec_criador = public.current_tecnico_id());

-- professor_telefone (scoped by professor ownership)
DROP POLICY IF EXISTS p_professor_telefone_read ON public.professor_telefone;
DROP POLICY IF EXISTS p_professor_telefone_admin_write ON public.professor_telefone;
DROP POLICY IF EXISTS p_professor_telefone_tecnico_all ON public.professor_telefone;
CREATE POLICY p_professor_telefone_owner_all
  ON public.professor_telefone
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.professor p
      WHERE p.id_prof = professor_telefone.id_prof
        AND p.id_tec_criador = public.current_tecnico_id()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.professor p
      WHERE p.id_prof = professor_telefone.id_prof
        AND p.id_tec_criador = public.current_tecnico_id()
    )
  );

-- turma
DROP POLICY IF EXISTS p_turma_read ON public.turma;
DROP POLICY IF EXISTS p_turma_admin_write ON public.turma;
CREATE POLICY p_turma_owner_all
  ON public.turma
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR id_tec_criador = public.current_tecnico_id())
  WITH CHECK (
    public.is_admin()
    OR (
      id_tec_criador = public.current_tecnico_id()
      AND EXISTS (
        SELECT 1
        FROM public.curso c
        WHERE c.id_curso = turma.id_curso
          AND c.id_tec_criador = public.current_tecnico_id()
      )
      AND EXISTS (
        SELECT 1
        FROM public.disciplina d
        WHERE d.id_disciplina = turma.id_disciplina
          AND d.id_tec_criador = public.current_tecnico_id()
      )
    )
  );

-- turma_professor (scoped by turma+professor ownership)
DROP POLICY IF EXISTS p_turma_prof_read ON public.turma_professor;
DROP POLICY IF EXISTS p_turma_prof_admin_write ON public.turma_professor;
CREATE POLICY p_turma_prof_owner_all
  ON public.turma_professor
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM public.turma t
        WHERE t.id_turma = turma_professor.id_turma
          AND t.id_tec_criador = public.current_tecnico_id()
      )
      AND EXISTS (
        SELECT 1
        FROM public.professor p
        WHERE p.id_prof = turma_professor.id_prof
          AND p.id_tec_criador = public.current_tecnico_id()
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM public.turma t
        WHERE t.id_turma = turma_professor.id_turma
          AND t.id_tec_criador = public.current_tecnico_id()
      )
      AND EXISTS (
        SELECT 1
        FROM public.professor p
        WHERE p.id_prof = turma_professor.id_prof
          AND p.id_tec_criador = public.current_tecnico_id()
      )
    )
  );

-- aula (scoped by creator + lab access + turma ownership)
DROP POLICY IF EXISTS p_aula_all_scoped ON public.aula;
CREATE POLICY p_aula_owner_all_scoped
  ON public.aula
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR (
      id_tec_criador = public.current_tecnico_id()
      AND public.can_access_lab(id_lab)
      AND EXISTS (
        SELECT 1
        FROM public.turma t
        WHERE t.id_turma = aula.id_turma
          AND t.id_tec_criador = public.current_tecnico_id()
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      id_tec_criador = public.current_tecnico_id()
      AND public.can_access_lab(id_lab)
      AND EXISTS (
        SELECT 1
        FROM public.turma t
        WHERE t.id_turma = aula.id_turma
          AND t.id_tec_criador = public.current_tecnico_id()
      )
    )
  );

-- item_estoque
DROP POLICY IF EXISTS p_item_read ON public.item_estoque;
DROP POLICY IF EXISTS p_item_admin_write ON public.item_estoque;
CREATE POLICY p_item_owner_all
  ON public.item_estoque
  FOR ALL
  TO authenticated
  USING (public.is_admin() OR id_tec_criador = public.current_tecnico_id())
  WITH CHECK (public.is_admin() OR id_tec_criador = public.current_tecnico_id());

-- equipment/reagente/consumivel (scoped by item ownership)
DROP POLICY IF EXISTS p_equip_read ON public.equipamento;
DROP POLICY IF EXISTS p_equip_admin_write ON public.equipamento;
CREATE POLICY p_equip_owner_all
  ON public.equipamento
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque i
      WHERE i.id_item = equipamento.id_item
        AND i.id_tec_criador = public.current_tecnico_id()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque i
      WHERE i.id_item = equipamento.id_item
        AND i.id_tec_criador = public.current_tecnico_id()
    )
  );

DROP POLICY IF EXISTS p_reag_read ON public.reagente;
DROP POLICY IF EXISTS p_reag_admin_write ON public.reagente;
CREATE POLICY p_reag_owner_all
  ON public.reagente
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque i
      WHERE i.id_item = reagente.id_item
        AND i.id_tec_criador = public.current_tecnico_id()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque i
      WHERE i.id_item = reagente.id_item
        AND i.id_tec_criador = public.current_tecnico_id()
    )
  );

DROP POLICY IF EXISTS p_cons_read ON public.consumivel;
DROP POLICY IF EXISTS p_cons_admin_write ON public.consumivel;
CREATE POLICY p_cons_owner_all
  ON public.consumivel
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque i
      WHERE i.id_item = consumivel.id_item
        AND i.id_tec_criador = public.current_tecnico_id()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque i
      WHERE i.id_item = consumivel.id_item
        AND i.id_tec_criador = public.current_tecnico_id()
    )
  );

-- estoque_item (scoped by lab access + item ownership)
DROP POLICY IF EXISTS p_estoque_item_all_scoped ON public.estoque_item;
CREATE POLICY p_estoque_item_owner_scoped
  ON public.estoque_item
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR (
      public.can_access_estoque(id_estoque)
      AND EXISTS (
        SELECT 1
        FROM public.item_estoque i
        WHERE i.id_item = estoque_item.id_item
          AND i.id_tec_criador = public.current_tecnico_id()
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      public.can_access_estoque(id_estoque)
      AND EXISTS (
        SELECT 1
        FROM public.item_estoque i
        WHERE i.id_item = estoque_item.id_item
          AND i.id_tec_criador = public.current_tecnico_id()
      )
    )
  );

-- aula_item (scoped by aula creator + item ownership)
DROP POLICY IF EXISTS p_aula_item_all_scoped ON public.aula_item;
CREATE POLICY p_aula_item_owner_scoped
  ON public.aula_item
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM public.aula a
        WHERE a.id_aula = aula_item.id_aula
          AND a.id_tec_criador = public.current_tecnico_id()
          AND public.can_access_lab(a.id_lab)
      )
      AND EXISTS (
        SELECT 1
        FROM public.item_estoque i
        WHERE i.id_item = aula_item.id_item
          AND i.id_tec_criador = public.current_tecnico_id()
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      EXISTS (
        SELECT 1
        FROM public.aula a
        WHERE a.id_aula = aula_item.id_aula
          AND a.id_tec_criador = public.current_tecnico_id()
          AND public.can_access_lab(a.id_lab)
      )
      AND EXISTS (
        SELECT 1
        FROM public.item_estoque i
        WHERE i.id_item = aula_item.id_item
          AND i.id_tec_criador = public.current_tecnico_id()
      )
    )
  );

-- movimentacao_estoque (scoped by lab access + item ownership + id_tec)
DROP POLICY IF EXISTS p_mov_all_scoped ON public.movimentacao_estoque;
CREATE POLICY p_mov_owner_scoped
  ON public.movimentacao_estoque
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR (
      public.can_access_estoque(id_estoque)
      AND id_tec = public.current_tecnico_id()
      AND EXISTS (
        SELECT 1
        FROM public.item_estoque i
        WHERE i.id_item = movimentacao_estoque.id_item
          AND i.id_tec_criador = public.current_tecnico_id()
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      public.can_access_estoque(id_estoque)
      AND (public.is_admin() OR id_tec = public.current_tecnico_id())
      AND EXISTS (
        SELECT 1
        FROM public.item_estoque i
        WHERE i.id_item = movimentacao_estoque.id_item
          AND i.id_tec_criador = public.current_tecnico_id()
      )
    )
  );

-- Force PostgREST schema refresh so new columns and policies are visible.
NOTIFY pgrst, 'reload schema';

COMMIT;

