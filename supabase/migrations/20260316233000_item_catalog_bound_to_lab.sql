BEGIN;

ALTER TABLE public.item_estoque
  ADD COLUMN IF NOT EXISTS id_lab bigint;

ALTER TABLE public.equipamento
  ADD COLUMN IF NOT EXISTS id_lab bigint;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'item_estoque_id_lab_fkey'
  ) THEN
    ALTER TABLE public.item_estoque
      ADD CONSTRAINT item_estoque_id_lab_fkey
      FOREIGN KEY (id_lab) REFERENCES public.laboratorio(id_lab) ON DELETE RESTRICT;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'equipamento_id_lab_fkey'
  ) THEN
    ALTER TABLE public.equipamento
      ADD CONSTRAINT equipamento_id_lab_fkey
      FOREIGN KEY (id_lab) REFERENCES public.laboratorio(id_lab) ON DELETE RESTRICT;
  END IF;
END;
$$;

DROP INDEX IF EXISTS public.ux_item_estoque_owner_nome_tipo;
DROP INDEX IF EXISTS public.ux_item_estoque_lab_nome_tipo;
DROP INDEX IF EXISTS public.ux_item_estoque_lab_owner_nome_tipo;

ALTER TABLE public.item_estoque
  DROP CONSTRAINT IF EXISTS item_estoque_nome_item_tipo_controle_key;

DROP INDEX IF EXISTS public.ux_equipamento_lab_patrimonio;

ALTER TABLE public.equipamento
  DROP CONSTRAINT IF EXISTS equipamento_num_patrimonio_key;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.laboratorio) THEN
    RAISE EXCEPTION 'Nenhum laboratório encontrado para vincular os itens do estoque.';
  END IF;
END;
$$;

CREATE TEMP TABLE tmp_item_lab_usage
ON COMMIT DROP
AS
SELECT DISTINCT
  ei.id_item AS source_item_id,
  e.id_lab
FROM public.estoque_item AS ei
JOIN public.estoque AS e
  ON e.id_estoque = ei.id_estoque
UNION
SELECT DISTINCT
  m.id_item AS source_item_id,
  e.id_lab
FROM public.movimentacao_estoque AS m
JOIN public.estoque AS e
  ON e.id_estoque = m.id_estoque
UNION
SELECT DISTINCT
  ai.id_item AS source_item_id,
  a.id_lab
FROM public.aula_item AS ai
JOIN public.aula AS a
  ON a.id_aula = ai.id_aula;

CREATE TEMP TABLE tmp_item_primary_lab
ON COMMIT DROP
AS
SELECT
  i.id_item AS source_item_id,
  COALESCE(
    (
      SELECT MIN(u.id_lab)
      FROM tmp_item_lab_usage AS u
      WHERE u.source_item_id = i.id_item
    ),
    (
      SELECT l.id_lab
      FROM public.laboratorio AS l
      WHERE l.id_tec_responsavel = i.id_tec_criador
      ORDER BY l.id_lab
      LIMIT 1
    ),
    (
      SELECT g.id_lab
      FROM public.gerencia AS g
      WHERE g.id_tec = i.id_tec_criador
        AND g.ativo = true
      ORDER BY g.dt_inicio DESC NULLS LAST, g.id_lab
      LIMIT 1
    ),
    (
      SELECT g.id_lab
      FROM public.gerencia AS g
      WHERE g.id_tec = i.id_tec_criador
      ORDER BY g.ativo DESC, g.dt_inicio DESC NULLS LAST, g.id_lab
      LIMIT 1
    ),
    (
      SELECT l.id_lab
      FROM public.laboratorio AS l
      ORDER BY l.id_lab
      LIMIT 1
    )
  ) AS primary_lab_id
FROM public.item_estoque AS i;

CREATE TEMP TABLE tmp_item_lab_targets
ON COMMIT DROP
AS
SELECT DISTINCT
  i.id_item AS source_item_id,
  COALESCE(u.id_lab, p.primary_lab_id) AS target_lab_id
FROM public.item_estoque AS i
JOIN tmp_item_primary_lab AS p
  ON p.source_item_id = i.id_item
LEFT JOIN tmp_item_lab_usage AS u
  ON u.source_item_id = i.id_item;

CREATE TEMP TABLE tmp_item_lab_mapping
ON COMMIT DROP
AS
WITH ordered_targets AS (
  SELECT
    t.source_item_id,
    t.target_lab_id,
    p.primary_lab_id,
    ROW_NUMBER() OVER (
      PARTITION BY t.source_item_id
      ORDER BY
        CASE WHEN t.target_lab_id = p.primary_lab_id THEN 0 ELSE 1 END,
        t.target_lab_id
    ) AS rn
  FROM tmp_item_lab_targets AS t
  JOIN tmp_item_primary_lab AS p
    ON p.source_item_id = t.source_item_id
)
SELECT
  ROW_NUMBER() OVER (
    ORDER BY source_item_id, rn, target_lab_id
  ) AS map_id,
  source_item_id,
  target_lab_id,
  primary_lab_id,
  rn = 1 AS use_original,
  NULL::bigint AS target_item_id
FROM ordered_targets;

UPDATE public.item_estoque AS i
SET id_lab = m.target_lab_id
FROM tmp_item_lab_mapping AS m
WHERE m.use_original
  AND m.source_item_id = i.id_item;

UPDATE tmp_item_lab_mapping
SET target_item_id = source_item_id
WHERE use_original;

DO $$
DECLARE
  v_map record;
  v_new_item_id bigint;
BEGIN
  FOR v_map IN
    SELECT map_id, source_item_id, target_lab_id
    FROM tmp_item_lab_mapping
    WHERE use_original = false
    ORDER BY source_item_id, target_lab_id
  LOOP
    INSERT INTO public.item_estoque (
      nome_item,
      unidade_medida,
      tipo_controle,
      id_tec_criador,
      id_lab
    )
    SELECT
      i.nome_item,
      i.unidade_medida,
      i.tipo_controle,
      i.id_tec_criador,
      v_map.target_lab_id
    FROM public.item_estoque AS i
    WHERE i.id_item = v_map.source_item_id
    RETURNING id_item INTO v_new_item_id;

    UPDATE tmp_item_lab_mapping
    SET target_item_id = v_new_item_id
    WHERE map_id = v_map.map_id;

    INSERT INTO public.equipamento (
      id_item,
      data_compra,
      modelo,
      fabricante,
      status,
      num_patrimonio,
      id_lab
    )
    SELECT
      v_new_item_id,
      e.data_compra,
      e.modelo,
      e.fabricante,
      e.status,
      e.num_patrimonio,
      v_map.target_lab_id
    FROM public.equipamento AS e
    WHERE e.id_item = v_map.source_item_id;

    INSERT INTO public.reagente (
      id_item,
      forma_fisica,
      risco,
      data_validade,
      ncm,
      cas
    )
    SELECT
      v_new_item_id,
      r.forma_fisica,
      r.risco,
      r.data_validade,
      r.ncm,
      r.cas
    FROM public.reagente AS r
    WHERE r.id_item = v_map.source_item_id;

    INSERT INTO public.consumivel (
      id_item,
      tipo_consumivel,
      descartavel
    )
    SELECT
      v_new_item_id,
      c.tipo_consumivel,
      c.descartavel
    FROM public.consumivel AS c
    WHERE c.id_item = v_map.source_item_id;
  END LOOP;
END;
$$;

INSERT INTO public.estoque_item (
  id_estoque,
  id_item,
  quantidade_atual
)
SELECT
  ei.id_estoque,
  m.target_item_id,
  ei.quantidade_atual
FROM public.estoque_item AS ei
JOIN public.estoque AS e
  ON e.id_estoque = ei.id_estoque
JOIN tmp_item_lab_mapping AS m
  ON m.source_item_id = ei.id_item
 AND m.target_lab_id = e.id_lab
WHERE m.target_item_id IS NOT NULL
  AND m.target_item_id <> m.source_item_id
ON CONFLICT (id_estoque, id_item) DO UPDATE
SET quantidade_atual = EXCLUDED.quantidade_atual;

UPDATE public.movimentacao_estoque AS mov
SET id_item = m.target_item_id
FROM tmp_item_lab_mapping AS m,
     public.estoque AS e
WHERE e.id_estoque = mov.id_estoque
  AND mov.id_item = m.source_item_id
  AND e.id_lab = m.target_lab_id
  AND mov.id_item <> m.target_item_id;

UPDATE public.aula_item AS ai
SET id_item = m.target_item_id
FROM tmp_item_lab_mapping AS m,
     public.aula AS a
WHERE a.id_aula = ai.id_aula
  AND ai.id_item = m.source_item_id
  AND a.id_lab = m.target_lab_id
  AND ai.id_item <> m.target_item_id;

DELETE FROM public.estoque_item AS ei
USING public.estoque AS e,
      tmp_item_lab_mapping AS m
WHERE e.id_estoque = ei.id_estoque
  AND ei.id_item = m.source_item_id
  AND e.id_lab = m.target_lab_id
  AND m.target_item_id IS NOT NULL
  AND m.target_item_id <> m.source_item_id;

UPDATE public.equipamento AS e
SET id_lab = i.id_lab
FROM public.item_estoque AS i
WHERE i.id_item = e.id_item
  AND e.id_lab IS DISTINCT FROM i.id_lab;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.item_estoque
    WHERE id_lab IS NULL
  ) THEN
    RAISE EXCEPTION 'Ainda existem itens de estoque sem laboratório vinculado.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.equipamento
    WHERE id_lab IS NULL
  ) THEN
    RAISE EXCEPTION 'Ainda existem equipamentos sem laboratório vinculado.';
  END IF;
END;
$$;

ALTER TABLE public.item_estoque
  ALTER COLUMN id_lab SET NOT NULL;

ALTER TABLE public.equipamento
  ALTER COLUMN id_lab SET NOT NULL;

CREATE INDEX IF NOT EXISTS idx_item_estoque_lab
  ON public.item_estoque (id_lab);

CREATE INDEX IF NOT EXISTS idx_item_estoque_lab_tipo
  ON public.item_estoque (id_lab, tipo_controle);

CREATE INDEX IF NOT EXISTS idx_item_estoque_owner_lab
  ON public.item_estoque (id_tec_criador, id_lab);

CREATE UNIQUE INDEX IF NOT EXISTS ux_item_estoque_lab_owner_nome_tipo
  ON public.item_estoque (id_lab, id_tec_criador, lower(nome_item), tipo_controle);

CREATE INDEX IF NOT EXISTS idx_equipamento_lab
  ON public.equipamento (id_lab);

CREATE UNIQUE INDEX IF NOT EXISTS ux_equipamento_lab_patrimonio
  ON public.equipamento (id_lab, lower(num_patrimonio));

CREATE OR REPLACE FUNCTION public.trg_block_item_lab_change_if_in_use()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id_lab IS DISTINCT FROM OLD.id_lab THEN
    IF EXISTS (
      SELECT 1
      FROM public.estoque_item
      WHERE id_item = OLD.id_item
    )
    OR EXISTS (
      SELECT 1
      FROM public.movimentacao_estoque
      WHERE id_item = OLD.id_item
    )
    OR EXISTS (
      SELECT 1
      FROM public.aula_item
      WHERE id_item = OLD.id_item
    ) THEN
      RAISE EXCEPTION 'Não é possível trocar o laboratório de um item que já possui saldo, movimentação ou vínculo com aula.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_block_item_lab_change_if_in_use ON public.item_estoque;
CREATE TRIGGER trg_block_item_lab_change_if_in_use
BEFORE UPDATE OF id_lab
ON public.item_estoque
FOR EACH ROW
EXECUTE FUNCTION public.trg_block_item_lab_change_if_in_use();

CREATE OR REPLACE FUNCTION public.trg_sync_equipamento_lab_from_item()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_item_lab bigint;
BEGIN
  SELECT i.id_lab
    INTO v_item_lab
  FROM public.item_estoque AS i
  WHERE i.id_item = NEW.id_item;

  IF v_item_lab IS NULL THEN
    RAISE EXCEPTION 'Não foi possível identificar o laboratório do item %.', NEW.id_item;
  END IF;

  NEW.id_lab := v_item_lab;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_equipamento_lab_from_item ON public.equipamento;
CREATE TRIGGER trg_sync_equipamento_lab_from_item
BEFORE INSERT OR UPDATE
ON public.equipamento
FOR EACH ROW
EXECUTE FUNCTION public.trg_sync_equipamento_lab_from_item();

CREATE OR REPLACE FUNCTION public.trg_sync_equipamento_lab_after_item_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id_lab IS DISTINCT FROM OLD.id_lab THEN
    UPDATE public.equipamento
    SET id_lab = NEW.id_lab
    WHERE id_item = NEW.id_item;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sync_equipamento_lab_after_item_update ON public.item_estoque;
CREATE TRIGGER trg_sync_equipamento_lab_after_item_update
AFTER UPDATE OF id_lab
ON public.item_estoque
FOR EACH ROW
EXECUTE FUNCTION public.trg_sync_equipamento_lab_after_item_update();

CREATE OR REPLACE FUNCTION public.trg_assert_estoque_item_lab_match()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_item_lab bigint;
  v_estoque_lab bigint;
BEGIN
  SELECT i.id_lab
    INTO v_item_lab
  FROM public.item_estoque AS i
  WHERE i.id_item = NEW.id_item;

  SELECT e.id_lab
    INTO v_estoque_lab
  FROM public.estoque AS e
  WHERE e.id_estoque = NEW.id_estoque;

  IF v_item_lab IS NULL OR v_estoque_lab IS NULL THEN
    RAISE EXCEPTION 'Item ou estoque informado não foi encontrado.';
  END IF;

  IF v_item_lab <> v_estoque_lab THEN
    RAISE EXCEPTION 'O item % pertence ao laboratório %, mas o estoque informado pertence ao laboratório %.', NEW.id_item, v_item_lab, v_estoque_lab;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assert_estoque_item_lab_match ON public.estoque_item;
CREATE TRIGGER trg_assert_estoque_item_lab_match
BEFORE INSERT OR UPDATE
ON public.estoque_item
FOR EACH ROW
EXECUTE FUNCTION public.trg_assert_estoque_item_lab_match();

CREATE OR REPLACE FUNCTION public.trg_assert_movimentacao_item_lab_match()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_item_lab bigint;
  v_item_tipo public.tipo_controle_enum;
  v_estoque_lab bigint;
  v_aula_lab bigint;
BEGIN
  SELECT i.id_lab, i.tipo_controle
    INTO v_item_lab, v_item_tipo
  FROM public.item_estoque AS i
  WHERE i.id_item = NEW.id_item;

  SELECT e.id_lab
    INTO v_estoque_lab
  FROM public.estoque AS e
  WHERE e.id_estoque = NEW.id_estoque;

  IF v_item_lab IS NULL OR v_estoque_lab IS NULL THEN
    RAISE EXCEPTION 'Item ou estoque informado não foi encontrado.';
  END IF;

  IF v_item_lab <> v_estoque_lab THEN
    RAISE EXCEPTION 'A movimentação deve usar um item do mesmo laboratório do estoque informado.';
  END IF;

  IF v_item_tipo = 'A' THEN
    RAISE EXCEPTION 'Equipamentos não permitem movimentação de saldo.';
  END IF;

  IF NEW.id_aula IS NOT NULL THEN
    SELECT a.id_lab
      INTO v_aula_lab
    FROM public.aula AS a
    WHERE a.id_aula = NEW.id_aula;

    IF v_aula_lab IS NULL THEN
      RAISE EXCEPTION 'A aula vinculada não foi encontrada.';
    END IF;

    IF v_aula_lab <> v_item_lab THEN
      RAISE EXCEPTION 'O item informado pertence ao laboratório %, mas a aula pertence ao laboratório %.', v_item_lab, v_aula_lab;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assert_movimentacao_item_lab_match ON public.movimentacao_estoque;
CREATE TRIGGER trg_assert_movimentacao_item_lab_match
BEFORE INSERT OR UPDATE
ON public.movimentacao_estoque
FOR EACH ROW
EXECUTE FUNCTION public.trg_assert_movimentacao_item_lab_match();

CREATE OR REPLACE FUNCTION public.trg_assert_aula_item_lab_match()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_item_lab bigint;
  v_item_tipo public.tipo_controle_enum;
  v_aula_lab bigint;
BEGIN
  SELECT i.id_lab, i.tipo_controle
    INTO v_item_lab, v_item_tipo
  FROM public.item_estoque AS i
  WHERE i.id_item = NEW.id_item;

  SELECT a.id_lab
    INTO v_aula_lab
  FROM public.aula AS a
  WHERE a.id_aula = NEW.id_aula;

  IF v_item_lab IS NULL OR v_aula_lab IS NULL THEN
    RAISE EXCEPTION 'Aula ou item informado não foi encontrado.';
  END IF;

  IF v_item_lab <> v_aula_lab THEN
    RAISE EXCEPTION 'O item % pertence ao laboratório %, mas a aula pertence ao laboratório %.', NEW.id_item, v_item_lab, v_aula_lab;
  END IF;

  IF v_item_tipo = 'A'
     AND (COALESCE(NEW.qtd_planejada, 0) > 0 OR COALESCE(NEW.qtd_usada, 0) > 0) THEN
    RAISE EXCEPTION 'Equipamentos não podem ser consumidos em aula.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assert_aula_item_lab_match ON public.aula_item;
CREATE TRIGGER trg_assert_aula_item_lab_match
BEFORE INSERT OR UPDATE
ON public.aula_item
FOR EACH ROW
EXECUTE FUNCTION public.trg_assert_aula_item_lab_match();

DROP POLICY IF EXISTS p_item_read_anon ON public.item_estoque;
DROP POLICY IF EXISTS p_item_all ON public.item_estoque;
DROP POLICY IF EXISTS p_item_read ON public.item_estoque;
DROP POLICY IF EXISTS p_item_admin_write ON public.item_estoque;
DROP POLICY IF EXISTS p_item_owner_all ON public.item_estoque;
DROP POLICY IF EXISTS p_item_accessible_lab_read ON public.item_estoque;
DROP POLICY IF EXISTS p_item_lab_select ON public.item_estoque;
DROP POLICY IF EXISTS p_item_lab_insert ON public.item_estoque;
DROP POLICY IF EXISTS p_item_lab_update ON public.item_estoque;
DROP POLICY IF EXISTS p_item_lab_delete ON public.item_estoque;

CREATE POLICY p_item_lab_select
  ON public.item_estoque
  FOR SELECT
  TO authenticated
  USING (public.can_access_lab(id_lab));

CREATE POLICY p_item_lab_insert
  ON public.item_estoque
  FOR INSERT
  TO authenticated
  WITH CHECK (public.can_access_lab(id_lab));

CREATE POLICY p_item_lab_update
  ON public.item_estoque
  FOR UPDATE
  TO authenticated
  USING (public.can_access_lab(id_lab))
  WITH CHECK (public.can_access_lab(id_lab));

CREATE POLICY p_item_lab_delete
  ON public.item_estoque
  FOR DELETE
  TO authenticated
  USING (public.can_access_lab(id_lab));

DROP POLICY IF EXISTS p_equip_all ON public.equipamento;
DROP POLICY IF EXISTS p_equip_read ON public.equipamento;
DROP POLICY IF EXISTS p_equip_admin_write ON public.equipamento;
DROP POLICY IF EXISTS p_equip_owner_all ON public.equipamento;
DROP POLICY IF EXISTS p_equip_lab_all ON public.equipamento;

CREATE POLICY p_equip_lab_all
  ON public.equipamento
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque AS i
      WHERE i.id_item = equipamento.id_item
        AND public.can_access_lab(i.id_lab)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque AS i
      WHERE i.id_item = equipamento.id_item
        AND public.can_access_lab(i.id_lab)
    )
  );

DROP POLICY IF EXISTS p_reag_all ON public.reagente;
DROP POLICY IF EXISTS p_reag_read ON public.reagente;
DROP POLICY IF EXISTS p_reag_admin_write ON public.reagente;
DROP POLICY IF EXISTS p_reag_owner_all ON public.reagente;
DROP POLICY IF EXISTS p_reag_lab_all ON public.reagente;

CREATE POLICY p_reag_lab_all
  ON public.reagente
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque AS i
      WHERE i.id_item = reagente.id_item
        AND public.can_access_lab(i.id_lab)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque AS i
      WHERE i.id_item = reagente.id_item
        AND public.can_access_lab(i.id_lab)
    )
  );

DROP POLICY IF EXISTS p_cons_all ON public.consumivel;
DROP POLICY IF EXISTS p_cons_read ON public.consumivel;
DROP POLICY IF EXISTS p_cons_admin_write ON public.consumivel;
DROP POLICY IF EXISTS p_cons_owner_all ON public.consumivel;
DROP POLICY IF EXISTS p_cons_lab_all ON public.consumivel;

CREATE POLICY p_cons_lab_all
  ON public.consumivel
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque AS i
      WHERE i.id_item = consumivel.id_item
        AND public.can_access_lab(i.id_lab)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.item_estoque AS i
      WHERE i.id_item = consumivel.id_item
        AND public.can_access_lab(i.id_lab)
    )
  );

DROP POLICY IF EXISTS p_aula_item_all ON public.aula_item;
DROP POLICY IF EXISTS p_aula_item_all_scoped ON public.aula_item;
DROP POLICY IF EXISTS p_aula_item_owner_scoped ON public.aula_item;
DROP POLICY IF EXISTS p_aula_item_lab_scoped ON public.aula_item;

CREATE POLICY p_aula_item_lab_scoped
  ON public.aula_item
  FOR ALL
  TO authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.aula AS a
      JOIN public.item_estoque AS i
        ON i.id_item = aula_item.id_item
      WHERE a.id_aula = aula_item.id_aula
        AND a.id_lab = i.id_lab
        AND public.can_access_lab(a.id_lab)
    )
  )
  WITH CHECK (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.aula AS a
      JOIN public.item_estoque AS i
        ON i.id_item = aula_item.id_item
      WHERE a.id_aula = aula_item.id_aula
        AND a.id_lab = i.id_lab
        AND public.can_access_lab(a.id_lab)
    )
  );

DROP FUNCTION IF EXISTS public.create_item_estoque_full(
  text, text, public.tipo_controle_enum, date, text, text, text, text, text, text, date, text, text, text, boolean
);
DROP FUNCTION IF EXISTS public.create_item_estoque_full(
  bigint, text, text, public.tipo_controle_enum, date, text, text, text, text, text, text, date, text, text, text, boolean
);

CREATE OR REPLACE FUNCTION public.create_item_estoque_full(
  p_id_lab bigint,
  p_nome_item text,
  p_unidade_medida text,
  p_tipo_controle public.tipo_controle_enum,
  p_data_compra date DEFAULT NULL,
  p_modelo text DEFAULT NULL,
  p_fabricante text DEFAULT NULL,
  p_status text DEFAULT NULL,
  p_num_patrimonio text DEFAULT NULL,
  p_forma_fisica text DEFAULT NULL,
  p_risco text DEFAULT NULL,
  p_data_validade date DEFAULT NULL,
  p_ncm text DEFAULT NULL,
  p_cas text DEFAULT NULL,
  p_tipo_consumivel text DEFAULT NULL,
  p_descartavel boolean DEFAULT true
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_item_id bigint;
BEGIN
  IF p_id_lab IS NULL OR p_id_lab <= 0 THEN
    RAISE EXCEPTION 'Laboratório é obrigatório para cadastrar o item.';
  END IF;

  IF NOT public.can_access_lab(p_id_lab) THEN
    RAISE EXCEPTION 'Sem acesso ao laboratório informado.';
  END IF;

  IF trim(coalesce(p_nome_item, '')) = '' THEN
    RAISE EXCEPTION 'Nome do item é obrigatório.';
  END IF;

  IF trim(coalesce(p_unidade_medida, '')) = '' THEN
    RAISE EXCEPTION 'Unidade de medida é obrigatória.';
  END IF;

  INSERT INTO public.item_estoque (
    nome_item,
    unidade_medida,
    tipo_controle,
    id_lab
  )
  VALUES (
    trim(p_nome_item),
    trim(p_unidade_medida),
    p_tipo_controle,
    p_id_lab
  )
  RETURNING id_item INTO v_item_id;

  IF p_tipo_controle = 'A' THEN
    IF trim(coalesce(p_num_patrimonio, '')) = '' THEN
      RAISE EXCEPTION 'Número de patrimônio é obrigatório para equipamento.';
    END IF;

    INSERT INTO public.equipamento (
      id_item,
      data_compra,
      modelo,
      fabricante,
      status,
      num_patrimonio,
      id_lab
    )
    VALUES (
      v_item_id,
      p_data_compra,
      NULLIF(trim(coalesce(p_modelo, '')), ''),
      NULLIF(trim(coalesce(p_fabricante, '')), ''),
      NULLIF(trim(coalesce(p_status, '')), ''),
      trim(p_num_patrimonio),
      p_id_lab
    );
  ELSIF p_tipo_controle = 'B' THEN
    IF p_data_validade IS NULL THEN
      RAISE EXCEPTION 'Data de validade é obrigatória para reagente.';
    END IF;

    INSERT INTO public.reagente (
      id_item,
      forma_fisica,
      risco,
      data_validade,
      ncm,
      cas
    )
    VALUES (
      v_item_id,
      NULLIF(trim(coalesce(p_forma_fisica, '')), ''),
      NULLIF(trim(coalesce(p_risco, '')), ''),
      p_data_validade,
      NULLIF(trim(coalesce(p_ncm, '')), ''),
      NULLIF(trim(coalesce(p_cas, '')), '')
    );
  ELSE
    INSERT INTO public.consumivel (
      id_item,
      tipo_consumivel,
      descartavel
    )
    VALUES (
      v_item_id,
      NULLIF(trim(coalesce(p_tipo_consumivel, '')), ''),
      COALESCE(p_descartavel, true)
    );
  END IF;

  RETURN v_item_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_aula_item_operacional(p_id_aula bigint)
RETURNS TABLE (
  id_item bigint,
  nome_item text,
  unidade_medida text,
  tipo_controle public.tipo_controle_enum,
  qtd_planejada numeric,
  qtd_usada numeric,
  qtd_sincronizada numeric,
  saldo_atual_lab numeric,
  divergencia numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH aula_base AS (
    SELECT a.id_aula, a.id_lab
    FROM public.aula AS a
    WHERE a.id_aula = p_id_aula
  ),
  stock_lab AS (
    SELECT e.id_estoque
    FROM public.estoque AS e
    JOIN aula_base AS ab
      ON ab.id_lab = e.id_lab
    LIMIT 1
  ),
  synced AS (
    SELECT
      m.id_item,
      COALESCE(
        SUM(
          CASE
            WHEN m.tipo_movimentacao = 'S' THEN m.qtd_movimentacao
            WHEN m.tipo_movimentacao = 'A' AND m.direcao_ajuste = '+' THEN -m.qtd_movimentacao
            WHEN m.tipo_movimentacao = 'A' AND m.direcao_ajuste = '-' THEN m.qtd_movimentacao
            WHEN m.tipo_movimentacao = 'E' THEN -m.qtd_movimentacao
            ELSE 0
          END
        ),
        0
      )::numeric AS qtd_sincronizada
    FROM public.movimentacao_estoque AS m
    WHERE m.id_aula = p_id_aula
      AND m.origem_movimentacao = 'aula_sync'
    GROUP BY m.id_item
  )
  SELECT
    ai.id_item,
    i.nome_item,
    i.unidade_medida,
    i.tipo_controle,
    ai.qtd_planejada::numeric,
    ai.qtd_usada::numeric,
    COALESCE(s.qtd_sincronizada, 0)::numeric AS qtd_sincronizada,
    COALESCE(ei.quantidade_atual, 0)::numeric AS saldo_atual_lab,
    (ai.qtd_usada::numeric - COALESCE(s.qtd_sincronizada, 0)::numeric)::numeric AS divergencia
  FROM public.aula_item AS ai
  JOIN aula_base AS ab
    ON ab.id_aula = ai.id_aula
  JOIN public.item_estoque AS i
    ON i.id_item = ai.id_item
   AND i.id_lab = ab.id_lab
  LEFT JOIN synced AS s
    ON s.id_item = ai.id_item
  LEFT JOIN stock_lab AS sl
    ON TRUE
  LEFT JOIN public.estoque_item AS ei
    ON ei.id_estoque = sl.id_estoque
   AND ei.id_item = ai.id_item
  WHERE ai.id_aula = p_id_aula
  ORDER BY i.nome_item, ai.id_item;
$$;

CREATE OR REPLACE FUNCTION public.lookup_itens(
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 20,
  p_lab_id bigint DEFAULT NULL,
  p_only_movable boolean DEFAULT FALSE
)
RETURNS TABLE (
  id_item bigint,
  nome_item text,
  unidade_medida text,
  tipo_controle public.tipo_controle_enum,
  tem_no_laboratorio boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH selected_stock AS (
    SELECT e.id_estoque, e.id_lab
    FROM public.estoque AS e
    WHERE p_lab_id IS NOT NULL
      AND e.id_lab = p_lab_id
    LIMIT 1
  )
  SELECT
    i.id_item,
    i.nome_item,
    i.unidade_medida,
    i.tipo_controle,
    COALESCE(ei.id_item IS NOT NULL, false) AS tem_no_laboratorio
  FROM public.item_estoque AS i
  LEFT JOIN selected_stock AS ss
    ON ss.id_lab = i.id_lab
  LEFT JOIN public.estoque_item AS ei
    ON ei.id_estoque = ss.id_estoque
   AND ei.id_item = i.id_item
  WHERE
    (p_lab_id IS NULL OR i.id_lab = p_lab_id)
    AND (NOT COALESCE(p_only_movable, false) OR i.tipo_controle <> 'A')
    AND (
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(' ', i.nome_item, i.unidade_medida, i.tipo_controle, i.id_item) ILIKE '%' || TRIM(p_query) || '%'
    )
  ORDER BY i.nome_item, i.id_item
  LIMIT GREATEST(COALESCE(p_limit, 20), 1);
$$;

CREATE OR REPLACE FUNCTION public.list_estoque_consulta(
  p_query text DEFAULT NULL,
  p_tipo text DEFAULT NULL,
  p_lab_id bigint DEFAULT NULL,
  p_saldo text DEFAULT 'all',
  p_ordem text DEFAULT 'nome',
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_item bigint,
  id_tec_criador bigint,
  nome_item text,
  unidade_medida text,
  tipo_controle public.tipo_controle_enum,
  id_lab bigint,
  nome_lab text,
  quantidade_atual numeric,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH scope_items AS (
    SELECT
      i.id_item,
      i.id_tec_criador,
      i.nome_item,
      i.unidade_medida,
      i.tipo_controle,
      i.id_lab,
      l.nome_lab
    FROM public.item_estoque AS i
    JOIN public.laboratorio AS l
      ON l.id_lab = i.id_lab
    WHERE
      (p_lab_id IS NULL OR i.id_lab = p_lab_id)
      AND (COALESCE(TRIM(p_tipo), '') = '' OR p_tipo = 'all' OR i.tipo_controle::text = p_tipo)
      AND (
        COALESCE(TRIM(p_query), '') = ''
        OR CONCAT_WS(' ', i.nome_item, i.unidade_medida, i.tipo_controle, i.id_item) ILIKE '%' || TRIM(p_query) || '%'
      )
  ),
  scope_stock AS (
    SELECT
      e.id_lab,
      ei.id_item,
      COALESCE(ei.quantidade_atual, 0)::numeric AS quantidade_atual
    FROM public.estoque_item AS ei
    JOIN public.estoque AS e
      ON e.id_estoque = ei.id_estoque
  ),
  filtered_rows AS (
    SELECT
      si.id_item,
      si.id_tec_criador,
      si.nome_item,
      si.unidade_medida,
      si.tipo_controle,
      si.id_lab,
      si.nome_lab,
      COALESCE(ss.quantidade_atual, 0)::numeric AS quantidade_atual
    FROM scope_items AS si
    LEFT JOIN scope_stock AS ss
      ON ss.id_item = si.id_item
     AND ss.id_lab = si.id_lab
    WHERE
      p_saldo IS NULL
      OR p_saldo = 'all'
      OR (p_saldo = 'positive' AND COALESCE(ss.quantidade_atual, 0) > 0)
      OR (p_saldo = 'zero' AND COALESCE(ss.quantidade_atual, 0) = 0)
  )
  SELECT
    filtered_rows.*,
    COUNT(*) OVER() AS total_count
  FROM filtered_rows
  ORDER BY
    CASE WHEN p_ordem = 'saldo_desc' THEN filtered_rows.quantidade_atual END DESC NULLS LAST,
    CASE WHEN p_ordem = 'saldo_asc' THEN filtered_rows.quantidade_atual END ASC NULLS LAST,
    filtered_rows.nome_item,
    filtered_rows.id_item
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

CREATE OR REPLACE FUNCTION public.get_estoque_overview(
  p_lab_id bigint DEFAULT NULL,
  p_month_start date DEFAULT CURRENT_DATE,
  p_alert_limit integer DEFAULT 8,
  p_low_stock_threshold numeric DEFAULT 5
)
RETURNS TABLE (
  item_count bigint,
  labs_count bigint,
  movimentacoes_mes bigint,
  saldo_total numeric,
  itens_sem_saldo bigint,
  itens_criticos bigint,
  id_item bigint,
  nome_item text,
  unidade_medida text,
  tipo_controle public.tipo_controle_enum,
  id_lab bigint,
  nome_lab text,
  quantidade_atual numeric,
  alerta_tipo text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH scope_items AS (
    SELECT
      i.id_item,
      i.nome_item,
      i.unidade_medida,
      i.tipo_controle,
      i.id_lab,
      l.nome_lab,
      COALESCE(ei.quantidade_atual, 0)::numeric AS quantidade_atual
    FROM public.item_estoque AS i
    JOIN public.laboratorio AS l
      ON l.id_lab = i.id_lab
    LEFT JOIN public.estoque AS e
      ON e.id_lab = i.id_lab
    LEFT JOIN public.estoque_item AS ei
      ON ei.id_estoque = e.id_estoque
     AND ei.id_item = i.id_item
    WHERE p_lab_id IS NULL OR i.id_lab = p_lab_id
  ),
  summary AS (
    SELECT
      COUNT(scope_items.id_item)::bigint AS item_count,
      COUNT(DISTINCT scope_items.id_lab)::bigint AS labs_count,
      COALESCE(SUM(scope_items.quantidade_atual), 0)::numeric AS saldo_total,
      COUNT(*) FILTER (
        WHERE scope_items.tipo_controle <> 'A'
          AND scope_items.quantidade_atual <= 0
      )::bigint AS itens_sem_saldo,
      COUNT(*) FILTER (
        WHERE scope_items.tipo_controle <> 'A'
          AND scope_items.quantidade_atual > 0
          AND scope_items.quantidade_atual <= COALESCE(p_low_stock_threshold, 5)
      )::bigint AS itens_criticos
    FROM scope_items
  ),
  movimento_summary AS (
    SELECT COUNT(*)::bigint AS movimentacoes_mes
    FROM public.movimentacao_estoque AS m
    JOIN public.estoque AS e
      ON e.id_estoque = m.id_estoque
    WHERE (p_lab_id IS NULL OR e.id_lab = p_lab_id)
      AND m.data_movimentacao >= p_month_start::timestamptz
  ),
  alerts AS (
    SELECT
      scope_items.id_item,
      scope_items.nome_item,
      scope_items.unidade_medida,
      scope_items.tipo_controle,
      scope_items.id_lab,
      scope_items.nome_lab,
      scope_items.quantidade_atual,
      CASE
        WHEN scope_items.quantidade_atual <= 0 THEN 'zero'
        ELSE 'baixo'
      END AS alerta_tipo,
      ROW_NUMBER() OVER (
        ORDER BY
          CASE
            WHEN scope_items.quantidade_atual <= 0 THEN 0
            ELSE 1
          END,
          scope_items.quantidade_atual,
          scope_items.nome_item,
          scope_items.id_lab
      ) AS rn
    FROM scope_items
    WHERE scope_items.tipo_controle <> 'A'
      AND (
        scope_items.quantidade_atual <= 0
        OR scope_items.quantidade_atual <= COALESCE(p_low_stock_threshold, 5)
      )
  )
  SELECT
    summary.item_count,
    summary.labs_count,
    movimento_summary.movimentacoes_mes,
    summary.saldo_total,
    summary.itens_sem_saldo,
    summary.itens_criticos,
    alerts.id_item,
    alerts.nome_item,
    alerts.unidade_medida,
    alerts.tipo_controle,
    alerts.id_lab,
    alerts.nome_lab,
    alerts.quantidade_atual,
    alerts.alerta_tipo
  FROM summary
  CROSS JOIN movimento_summary
  LEFT JOIN alerts
    ON alerts.rn <= GREATEST(COALESCE(p_alert_limit, 8), 1)
  ORDER BY
    CASE alerts.alerta_tipo
      WHEN 'zero' THEN 0
      WHEN 'baixo' THEN 1
      ELSE 2
    END,
    alerts.quantidade_atual NULLS LAST,
    alerts.nome_item NULLS LAST,
    alerts.id_lab NULLS LAST;
$$;

CREATE OR REPLACE FUNCTION public.register_stock_movement(
  p_id_lab bigint,
  p_id_item bigint,
  p_tipo_movimentacao public.tipo_movimentacao_enum,
  p_qtd numeric,
  p_direcao_ajuste text DEFAULT NULL,
  p_id_aula bigint DEFAULT NULL,
  p_observacao text DEFAULT NULL,
  p_origem_movimentacao public.origem_movimentacao_enum DEFAULT 'manual'
)
RETURNS bigint
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_id_estoque bigint;
  v_id_tec bigint;
  v_direcao char(1);
  v_id_mov bigint;
  v_aula_lab bigint;
  v_item_lab bigint;
  v_item_nome text;
  v_item_tipo public.tipo_controle_enum;
  v_snapshot jsonb;
BEGIN
  IF p_qtd IS NULL OR p_qtd <= 0 THEN
    RAISE EXCEPTION 'Quantidade deve ser maior que zero.';
  END IF;

  SELECT t.id_tec
    INTO v_id_tec
  FROM public.tecnico AS t
  WHERE t.auth_user_id = auth.uid()
    AND t.ativo = true
  LIMIT 1;

  IF v_id_tec IS NULL THEN
    RAISE EXCEPTION 'Usuário sem perfil ativo para movimentação.';
  END IF;

  IF NOT public.can_access_lab(p_id_lab) THEN
    RAISE EXCEPTION 'Sem acesso ao laboratório informado.';
  END IF;

  SELECT i.id_lab, i.nome_item, i.tipo_controle
    INTO v_item_lab, v_item_nome, v_item_tipo
  FROM public.item_estoque AS i
  WHERE i.id_item = p_id_item;

  IF v_item_lab IS NULL THEN
    RAISE EXCEPTION 'Item de estoque não encontrado.';
  END IF;

  IF v_item_lab <> p_id_lab THEN
    RAISE EXCEPTION 'O item "%" pertence ao laboratório % e não pode ser usado no laboratório %.', v_item_nome, v_item_lab, p_id_lab;
  END IF;

  IF v_item_tipo = 'A' THEN
    RAISE EXCEPTION 'Equipamentos não permitem movimentação de saldo.';
  END IF;

  IF p_id_aula IS NOT NULL THEN
    SELECT a.id_lab
      INTO v_aula_lab
    FROM public.aula AS a
    WHERE a.id_aula = p_id_aula;

    IF v_aula_lab IS NULL THEN
      RAISE EXCEPTION 'Aula informada não encontrada ou sem acesso.';
    END IF;

    IF v_aula_lab <> p_id_lab THEN
      RAISE EXCEPTION 'A aula vinculada deve pertencer ao mesmo laboratório da movimentação.';
    END IF;

    v_snapshot := public.build_aula_snapshot(p_id_aula);
  ELSE
    v_snapshot := NULL;
  END IF;

  INSERT INTO public.estoque (id_lab)
  VALUES (p_id_lab)
  ON CONFLICT (id_lab) DO UPDATE
    SET id_lab = EXCLUDED.id_lab
  RETURNING id_estoque INTO v_id_estoque;

  INSERT INTO public.estoque_item (id_estoque, id_item, quantidade_atual)
  VALUES (v_id_estoque, p_id_item, 0)
  ON CONFLICT (id_estoque, id_item) DO NOTHING;

  IF p_tipo_movimentacao = 'A' THEN
    IF p_direcao_ajuste NOT IN ('+', '-') THEN
      RAISE EXCEPTION 'Ajuste exige direção + ou -.';
    END IF;
    v_direcao := p_direcao_ajuste::char(1);
  ELSE
    v_direcao := NULL;
  END IF;

  INSERT INTO public.movimentacao_estoque (
    id_estoque,
    id_item,
    id_tec,
    id_aula,
    tipo_movimentacao,
    direcao_ajuste,
    qtd_movimentacao,
    observacao,
    origem_movimentacao,
    aula_snapshot
  )
  VALUES (
    v_id_estoque,
    p_id_item,
    v_id_tec,
    p_id_aula,
    p_tipo_movimentacao,
    v_direcao,
    p_qtd,
    NULLIF(trim(coalesce(p_observacao, '')), ''),
    COALESCE(p_origem_movimentacao, 'manual'),
    v_snapshot
  )
  RETURNING id_movimentacao INTO v_id_mov;

  RETURN v_id_mov;
END;
$$;

CREATE OR REPLACE FUNCTION public.list_movimentacoes_estoque(
  p_query text DEFAULT NULL,
  p_tipo text DEFAULT NULL,
  p_lab_id bigint DEFAULT NULL,
  p_item_id bigint DEFAULT NULL,
  p_aula text DEFAULT 'all',
  p_data_inicio date DEFAULT NULL,
  p_data_fim date DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30,
  p_id_aula bigint DEFAULT NULL,
  p_origem text DEFAULT NULL
)
RETURNS TABLE (
  id_movimentacao bigint,
  data_movimentacao timestamptz,
  tipo_movimentacao public.tipo_movimentacao_enum,
  direcao_ajuste char(1),
  qtd_movimentacao numeric,
  observacao text,
  origem_movimentacao public.origem_movimentacao_enum,
  aula_snapshot jsonb,
  tecnico_nome text,
  id_aula bigint,
  aula_data date,
  aula_inicio time,
  id_turma bigint,
  codigo_turma text,
  ano integer,
  semestre_letivo integer,
  turno text,
  disciplina_nome text,
  id_lab bigint,
  nome_lab text,
  id_item bigint,
  nome_item text,
  unidade_medida text,
  tipo_controle public.tipo_controle_enum,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      m.id_movimentacao,
      m.data_movimentacao,
      m.tipo_movimentacao,
      m.direcao_ajuste,
      m.qtd_movimentacao,
      m.observacao,
      m.origem_movimentacao,
      m.aula_snapshot,
      tec.nome_tec AS tecnico_nome,
      a.id_aula,
      a.data_aula AS aula_data,
      a.inicio_aula AS aula_inicio,
      t.id_turma,
      t.codigo_turma,
      t.ano,
      t.semestre_letivo,
      t.turno,
      d.nome AS disciplina_nome,
      lab.id_lab,
      lab.nome_lab,
      item.id_item,
      item.nome_item,
      item.unidade_medida,
      item.tipo_controle
    FROM public.movimentacao_estoque AS m
    JOIN public.tecnico AS tec
      ON tec.id_tec = m.id_tec
    JOIN public.estoque AS e
      ON e.id_estoque = m.id_estoque
    JOIN public.laboratorio AS lab
      ON lab.id_lab = e.id_lab
    JOIN public.item_estoque AS item
      ON item.id_item = m.id_item
     AND item.id_lab = lab.id_lab
    LEFT JOIN public.aula AS a
      ON a.id_aula = m.id_aula
    LEFT JOIN public.turma AS t
      ON t.id_turma = a.id_turma
    LEFT JOIN public.disciplina AS d
      ON d.id_disciplina = t.id_disciplina
    WHERE
      (COALESCE(TRIM(p_tipo), '') = '' OR p_tipo = 'all' OR m.tipo_movimentacao::text = p_tipo)
      AND (COALESCE(TRIM(p_origem), '') = '' OR p_origem = 'all' OR m.origem_movimentacao::text = p_origem)
      AND (p_lab_id IS NULL OR lab.id_lab = p_lab_id)
      AND (p_item_id IS NULL OR m.id_item = p_item_id)
      AND (p_id_aula IS NULL OR m.id_aula = p_id_aula)
      AND (
        p_aula IS NULL
        OR p_aula = 'all'
        OR (p_aula = 'with' AND (m.id_aula IS NOT NULL OR m.aula_snapshot IS NOT NULL))
        OR (p_aula = 'without' AND m.id_aula IS NULL AND m.aula_snapshot IS NULL)
      )
      AND (p_data_inicio IS NULL OR m.data_movimentacao >= p_data_inicio::timestamptz)
      AND (
        p_data_fim IS NULL
        OR m.data_movimentacao <= (p_data_fim::timestamptz + INTERVAL '1 day' - INTERVAL '1 millisecond')
      )
      AND (
        COALESCE(TRIM(p_query), '') = ''
        OR CONCAT_WS(
          ' ',
          item.nome_item,
          item.unidade_medida,
          lab.nome_lab,
          tec.nome_tec,
          t.codigo_turma,
          d.nome,
          m.observacao,
          m.id_movimentacao,
          m.origem_movimentacao,
          m.aula_snapshot ->> 'label'
        ) ILIKE '%' || TRIM(p_query) || '%'
      )
  )
  SELECT
    base.*,
    COUNT(*) OVER() AS total_count
  FROM base
  ORDER BY base.data_movimentacao DESC, base.id_movimentacao DESC
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

REVOKE ALL ON FUNCTION public.create_item_estoque_full(
  bigint, text, text, public.tipo_controle_enum, date, text, text, text, text, text, text, date, text, text, text, boolean
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_aula_item_operacional(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lookup_itens(text, integer, bigint, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_estoque_consulta(text, text, bigint, text, text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_estoque_overview(bigint, date, integer, numeric) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_stock_movement(
  bigint, bigint, public.tipo_movimentacao_enum, numeric, text, bigint, text, public.origem_movimentacao_enum
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.create_item_estoque_full(
  bigint, text, text, public.tipo_controle_enum, date, text, text, text, text, text, text, date, text, text, text, boolean
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_aula_item_operacional(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_itens(text, integer, bigint, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_estoque_consulta(text, text, bigint, text, text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_estoque_overview(bigint, date, integer, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_stock_movement(
  bigint, bigint, public.tipo_movimentacao_enum, numeric, text, bigint, text, public.origem_movimentacao_enum
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
