BEGIN;

DROP FUNCTION IF EXISTS public.get_dashboard_aulas_daily_counts(date, date);
CREATE OR REPLACE FUNCTION public.get_dashboard_aulas_daily_counts(
  p_month_start date DEFAULT CURRENT_DATE,
  p_month_end date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  day_date date,
  aulas_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH calendar AS (
    SELECT generate_series(
      p_month_start::timestamp,
      (p_month_end::timestamp - INTERVAL '1 day'),
      INTERVAL '1 day'
    )::date AS day_date
  ),
  counts AS (
    SELECT a.data_aula AS day_date, COUNT(*)::bigint AS aulas_count
    FROM public.aula AS a
    WHERE a.data_aula >= p_month_start
      AND a.data_aula < p_month_end
    GROUP BY a.data_aula
  )
  SELECT
    calendar.day_date,
    COALESCE(counts.aulas_count, 0)::bigint AS aulas_count
  FROM calendar
  LEFT JOIN counts
    ON counts.day_date = calendar.day_date
  ORDER BY calendar.day_date;
$$;

DROP FUNCTION IF EXISTS public.get_dashboard_movimentacao_daily_counts(date, date);
CREATE OR REPLACE FUNCTION public.get_dashboard_movimentacao_daily_counts(
  p_month_start date DEFAULT CURRENT_DATE,
  p_month_end date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  day_date date,
  movimentacoes_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH calendar AS (
    SELECT generate_series(
      p_month_start::timestamp,
      (p_month_end::timestamp - INTERVAL '1 day'),
      INTERVAL '1 day'
    )::date AS day_date
  ),
  counts AS (
    SELECT
      m.data_movimentacao::date AS day_date,
      COUNT(*)::bigint AS movimentacoes_count
    FROM public.movimentacao_estoque AS m
    WHERE m.data_movimentacao >= p_month_start::timestamptz
      AND m.data_movimentacao < p_month_end::timestamptz
    GROUP BY m.data_movimentacao::date
  )
  SELECT
    calendar.day_date,
    COALESCE(counts.movimentacoes_count, 0)::bigint AS movimentacoes_count
  FROM calendar
  LEFT JOIN counts
    ON counts.day_date = calendar.day_date
  ORDER BY calendar.day_date;
$$;

DROP FUNCTION IF EXISTS public.get_dashboard_movimentacao_summary(date, date);
CREATE OR REPLACE FUNCTION public.get_dashboard_movimentacao_summary(
  p_month_start date DEFAULT CURRENT_DATE,
  p_month_end date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  total_count bigint,
  entradas_count bigint,
  saidas_count bigint,
  ajustes_count bigint,
  entradas_qtd numeric,
  saidas_qtd numeric,
  ajustes_qtd numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    COUNT(*)::bigint AS total_count,
    COUNT(*) FILTER (WHERE m.tipo_movimentacao = 'E')::bigint AS entradas_count,
    COUNT(*) FILTER (WHERE m.tipo_movimentacao = 'S')::bigint AS saidas_count,
    COUNT(*) FILTER (WHERE m.tipo_movimentacao = 'A')::bigint AS ajustes_count,
    COALESCE(SUM(m.qtd_movimentacao) FILTER (WHERE m.tipo_movimentacao = 'E'), 0) AS entradas_qtd,
    COALESCE(SUM(m.qtd_movimentacao) FILTER (WHERE m.tipo_movimentacao = 'S'), 0) AS saidas_qtd,
    COALESCE(SUM(m.qtd_movimentacao) FILTER (WHERE m.tipo_movimentacao = 'A'), 0) AS ajustes_qtd
  FROM public.movimentacao_estoque AS m
  WHERE m.data_movimentacao >= p_month_start::timestamptz
    AND m.data_movimentacao < p_month_end::timestamptz;
$$;

DROP FUNCTION IF EXISTS public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer);
DROP FUNCTION IF EXISTS public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint);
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
  p_id_aula bigint DEFAULT NULL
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

REVOKE ALL ON FUNCTION public.get_dashboard_aulas_daily_counts(date, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_dashboard_movimentacao_daily_counts(date, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_dashboard_movimentacao_summary(date, date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.get_dashboard_aulas_daily_counts(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_movimentacao_daily_counts(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_movimentacao_summary(date, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer, bigint) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
