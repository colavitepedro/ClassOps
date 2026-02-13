BEGIN;

-- =========================================================
-- Strict stock isolation by lab
-- - Access is determined by lab/estoque permission, not item creator.
-- - Keep audit integrity: only admin can mutate/delete historical movements.
-- - Keep item catalog writes owner-scoped, but allow reads when item exists in
--   an accessible lab.
-- =========================================================

-- 1) item_estoque: allow select when item is present in any accessible lab stock.
DROP POLICY IF EXISTS p_item_accessible_lab_read ON public.item_estoque;
CREATE POLICY p_item_accessible_lab_read
  ON public.item_estoque
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin()
    OR id_tec_criador = public.current_tecnico_id()
    OR EXISTS (
      SELECT 1
      FROM public.estoque_item ei
      JOIN public.estoque e ON e.id_estoque = ei.id_estoque
      WHERE ei.id_item = item_estoque.id_item
        AND public.can_access_lab(e.id_lab)
    )
  );

-- 2) estoque_item: strict by estoque/lab access (remove creator dependency).
DROP POLICY IF EXISTS p_estoque_item_owner_scoped ON public.estoque_item;
DROP POLICY IF EXISTS p_estoque_item_all_scoped ON public.estoque_item;
DROP POLICY IF EXISTS p_estoque_item_lab_select ON public.estoque_item;
DROP POLICY IF EXISTS p_estoque_item_lab_insert ON public.estoque_item;
DROP POLICY IF EXISTS p_estoque_item_lab_update ON public.estoque_item;
DROP POLICY IF EXISTS p_estoque_item_lab_delete ON public.estoque_item;

CREATE POLICY p_estoque_item_lab_select
  ON public.estoque_item
  FOR SELECT
  TO authenticated
  USING (public.can_access_estoque(id_estoque));

CREATE POLICY p_estoque_item_lab_insert
  ON public.estoque_item
  FOR INSERT
  TO authenticated
  WITH CHECK (public.can_access_estoque(id_estoque));

CREATE POLICY p_estoque_item_lab_update
  ON public.estoque_item
  FOR UPDATE
  TO authenticated
  USING (public.can_access_estoque(id_estoque))
  WITH CHECK (public.can_access_estoque(id_estoque));

CREATE POLICY p_estoque_item_lab_delete
  ON public.estoque_item
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 3) movimentacao_estoque: strict by estoque/lab access.
DROP POLICY IF EXISTS p_mov_owner_scoped ON public.movimentacao_estoque;
DROP POLICY IF EXISTS p_mov_all_scoped ON public.movimentacao_estoque;
DROP POLICY IF EXISTS p_mov_lab_select ON public.movimentacao_estoque;
DROP POLICY IF EXISTS p_mov_lab_insert ON public.movimentacao_estoque;
DROP POLICY IF EXISTS p_mov_lab_update_admin ON public.movimentacao_estoque;
DROP POLICY IF EXISTS p_mov_lab_delete_admin ON public.movimentacao_estoque;

CREATE POLICY p_mov_lab_select
  ON public.movimentacao_estoque
  FOR SELECT
  TO authenticated
  USING (public.can_access_estoque(id_estoque));

CREATE POLICY p_mov_lab_insert
  ON public.movimentacao_estoque
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.can_access_estoque(id_estoque)
    AND id_tec = public.current_tecnico_id()
  );

CREATE POLICY p_mov_lab_update_admin
  ON public.movimentacao_estoque
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY p_mov_lab_delete_admin
  ON public.movimentacao_estoque
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- 4) RPC: enforce same-lab linkage and explicit access checks.
CREATE OR REPLACE FUNCTION public.register_stock_movement(
  p_id_lab bigint,
  p_id_item bigint,
  p_tipo_movimentacao public.tipo_movimentacao_enum,
  p_qtd numeric,
  p_direcao_ajuste text DEFAULT NULL,
  p_id_aula bigint DEFAULT NULL,
  p_observacao text DEFAULT NULL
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
BEGIN
  IF p_qtd IS NULL OR p_qtd <= 0 THEN
    RAISE EXCEPTION 'Quantidade deve ser maior que zero.';
  END IF;

  SELECT t.id_tec
    INTO v_id_tec
  FROM public.tecnico t
  WHERE t.auth_user_id = auth.uid()
    AND t.ativo = true
  LIMIT 1;

  IF v_id_tec IS NULL THEN
    RAISE EXCEPTION 'Usuario sem perfil ativo para movimentacao.';
  END IF;

  IF NOT public.can_access_lab(p_id_lab) THEN
    RAISE EXCEPTION 'Sem acesso ao laboratorio informado.';
  END IF;

  IF p_id_aula IS NOT NULL THEN
    SELECT a.id_lab
      INTO v_aula_lab
    FROM public.aula a
    WHERE a.id_aula = p_id_aula;

    IF v_aula_lab IS NULL THEN
      RAISE EXCEPTION 'Aula informada nao encontrada ou sem acesso.';
    END IF;

    IF v_aula_lab <> p_id_lab THEN
      RAISE EXCEPTION 'A aula vinculada deve pertencer ao mesmo laboratorio da movimentacao.';
    END IF;
  END IF;

  INSERT INTO public.estoque (id_lab)
  VALUES (p_id_lab)
  ON CONFLICT (id_lab) DO UPDATE SET id_lab = excluded.id_lab
  RETURNING id_estoque INTO v_id_estoque;

  INSERT INTO public.estoque_item (id_estoque, id_item, quantidade_atual)
  VALUES (v_id_estoque, p_id_item, 0)
  ON CONFLICT (id_estoque, id_item) DO NOTHING;

  IF p_tipo_movimentacao = 'A' THEN
    IF p_direcao_ajuste NOT IN ('+', '-') THEN
      RAISE EXCEPTION 'Ajuste exige direcao + ou -.';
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
    observacao
  )
  VALUES (
    v_id_estoque,
    p_id_item,
    v_id_tec,
    p_id_aula,
    p_tipo_movimentacao,
    v_direcao,
    p_qtd,
    NULLIF(trim(coalesce(p_observacao, '')), '')
  )
  RETURNING id_movimentacao INTO v_id_mov;

  RETURN v_id_mov;
END;
$$;

NOTIFY pgrst, 'reload schema';

COMMIT;
