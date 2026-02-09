BEGIN;

CREATE OR REPLACE FUNCTION public.create_item_estoque_full(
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
  IF trim(coalesce(p_nome_item, '')) = '' THEN
    RAISE EXCEPTION 'Nome do item é obrigatório.';
  END IF;

  IF trim(coalesce(p_unidade_medida, '')) = '' THEN
    RAISE EXCEPTION 'Unidade de medida é obrigatória.';
  END IF;

  INSERT INTO public.item_estoque (nome_item, unidade_medida, tipo_controle)
  VALUES (trim(p_nome_item), trim(p_unidade_medida), p_tipo_controle)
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
      num_patrimonio
    )
    VALUES (
      v_item_id,
      p_data_compra,
      NULLIF(trim(coalesce(p_modelo, '')), ''),
      NULLIF(trim(coalesce(p_fabricante, '')), ''),
      NULLIF(trim(coalesce(p_status, '')), ''),
      trim(p_num_patrimonio)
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
      coalesce(p_descartavel, true)
    );
  END IF;

  RETURN v_item_id;
END;
$$;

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
    RAISE EXCEPTION 'Usuário sem perfil ativo para movimentação.';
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

REVOKE ALL ON FUNCTION public.create_item_estoque_full(
  text, text, public.tipo_controle_enum, date, text, text, text, text, text, text, date, text, text, text, boolean
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_item_estoque_full(
  text, text, public.tipo_controle_enum, date, text, text, text, text, text, text, date, text, text, text, boolean
) TO authenticated;

REVOKE ALL ON FUNCTION public.register_stock_movement(
  bigint, bigint, public.tipo_movimentacao_enum, numeric, text, bigint, text
) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_stock_movement(
  bigint, bigint, public.tipo_movimentacao_enum, numeric, text, bigint, text
) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
