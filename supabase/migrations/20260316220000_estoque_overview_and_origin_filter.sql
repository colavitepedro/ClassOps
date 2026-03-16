BEGIN;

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
  WITH scope_labs AS (
    SELECT l.id_lab, l.nome_lab
    FROM public.laboratorio AS l
    WHERE p_lab_id IS NULL OR l.id_lab = p_lab_id
  ),
  scope_estoque AS (
    SELECT
      sl.id_lab,
      sl.nome_lab,
      e.id_estoque
    FROM scope_labs AS sl
    LEFT JOIN public.estoque AS e
      ON e.id_lab = sl.id_lab
  ),
  scope_items AS (
    SELECT
      se.id_lab,
      se.nome_lab,
      i.id_item,
      i.nome_item,
      i.unidade_medida,
      i.tipo_controle,
      COALESCE(ei.quantidade_atual, 0)::numeric AS quantidade_atual
    FROM scope_estoque AS se
    JOIN public.estoque_item AS ei
      ON ei.id_estoque = se.id_estoque
    JOIN public.item_estoque AS i
      ON i.id_item = ei.id_item
  ),
  summary AS (
    SELECT
      COUNT(DISTINCT scope_items.id_item)::bigint AS item_count,
      COUNT(DISTINCT scope_labs.id_lab)::bigint AS labs_count,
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
    FROM scope_labs
    LEFT JOIN scope_items
      ON scope_items.id_lab = scope_labs.id_lab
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

DROP FUNCTION IF EXISTS public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint);
DROP FUNCTION IF EXISTS public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint, text);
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
    JOIN public.item_estoque AS item
      ON item.id_item = m.id_item
    JOIN public.estoque AS e
      ON e.id_estoque = m.id_estoque
    JOIN public.laboratorio AS lab
      ON lab.id_lab = e.id_lab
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
      AND (p_data_inicio IS NULL OR m.data_movimentacao >= (p_data_inicio::timestamptz))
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

REVOKE ALL ON FUNCTION public.get_estoque_overview(bigint, date, integer, numeric) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint, text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_estoque_overview(bigint, date, integer, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
