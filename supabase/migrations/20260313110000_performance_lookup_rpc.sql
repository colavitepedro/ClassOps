BEGIN;

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_item_estoque_nome_trgm
  ON public.item_estoque USING gin (nome_item gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_laboratorio_nome_trgm
  ON public.laboratorio USING gin (nome_lab gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_professor_nome_trgm
  ON public.professor USING gin (nome gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_curso_nome_trgm
  ON public.curso USING gin (nome gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_disciplina_nome_trgm
  ON public.disciplina USING gin (nome gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_tecnico_nome_trgm
  ON public.tecnico USING gin (nome_tec gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_mov_aula_data
  ON public.movimentacao_estoque (id_aula, data_movimentacao DESC);
CREATE INDEX IF NOT EXISTS idx_mov_data_desc
  ON public.movimentacao_estoque (data_movimentacao DESC);
CREATE INDEX IF NOT EXISTS idx_estoque_item_item
  ON public.estoque_item (id_item);
CREATE INDEX IF NOT EXISTS idx_estoque_lab
  ON public.estoque (id_lab);
CREATE INDEX IF NOT EXISTS idx_aula_data_lab_turma_inicio
  ON public.aula (data_aula, id_lab, id_turma, inicio_aula);
CREATE INDEX IF NOT EXISTS idx_professor_telefone_lookup
  ON public.professor_telefone (id_prof, telefone);

DROP FUNCTION IF EXISTS public.lookup_turmas(text, integer);
CREATE OR REPLACE FUNCTION public.lookup_turmas(
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 20
)
RETURNS TABLE (
  id_turma bigint,
  codigo_turma text,
  ano integer,
  semestre_letivo integer,
  turno text,
  disciplina_nome text,
  professor_nome text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      t.id_turma,
      t.codigo_turma,
      t.ano,
      t.semestre_letivo,
      t.turno,
      d.nome AS disciplina_nome,
      prof.nome AS professor_nome
    FROM public.turma AS t
    JOIN public.disciplina AS d
      ON d.id_disciplina = t.id_disciplina
    LEFT JOIN LATERAL (
      SELECT p.nome
      FROM public.turma_professor AS tp
      JOIN public.professor AS p
        ON p.id_prof = tp.id_prof
      WHERE tp.id_turma = t.id_turma
      ORDER BY p.nome
      LIMIT 1
    ) AS prof ON TRUE
  )
  SELECT
    base.id_turma,
    base.codigo_turma,
    base.ano,
    base.semestre_letivo,
    base.turno,
    base.disciplina_nome,
    base.professor_nome
  FROM base
  WHERE
    COALESCE(TRIM(p_query), '') = ''
    OR CONCAT_WS(
      ' ',
      base.codigo_turma,
      base.ano,
      base.semestre_letivo,
      base.turno,
      base.disciplina_nome,
      base.professor_nome,
      base.id_turma
    ) ILIKE '%' || TRIM(p_query) || '%'
  ORDER BY base.ano DESC, base.semestre_letivo DESC, base.codigo_turma NULLS LAST, base.id_turma DESC
  LIMIT GREATEST(COALESCE(p_limit, 20), 1);
$$;

DROP FUNCTION IF EXISTS public.lookup_laboratorios(text, integer);
CREATE OR REPLACE FUNCTION public.lookup_laboratorios(
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 20
)
RETURNS TABLE (
  id_lab bigint,
  nome_lab text,
  local_lab text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    l.id_lab,
    l.nome_lab,
    l.local_lab
  FROM public.laboratorio AS l
  WHERE
    COALESCE(TRIM(p_query), '') = ''
    OR CONCAT_WS(' ', l.nome_lab, l.local_lab, l.ramal_lab, l.id_lab) ILIKE '%' || TRIM(p_query) || '%'
  ORDER BY l.nome_lab, l.id_lab
  LIMIT GREATEST(COALESCE(p_limit, 20), 1);
$$;

DROP FUNCTION IF EXISTS public.lookup_itens(text, integer, bigint, boolean);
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
    SELECT e.id_estoque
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
    (p_lab_id IS NOT NULL) AS tem_no_laboratorio
  FROM public.item_estoque AS i
  LEFT JOIN selected_stock AS ss ON TRUE
  LEFT JOIN public.estoque_item AS ei
    ON ss.id_estoque IS NOT NULL
   AND ei.id_estoque = ss.id_estoque
   AND ei.id_item = i.id_item
  WHERE
    (NOT COALESCE(p_only_movable, FALSE) OR i.tipo_controle <> 'A')
    AND (
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(' ', i.nome_item, i.unidade_medida, i.tipo_controle, i.id_item) ILIKE '%' || TRIM(p_query) || '%'
    )
    AND (
      p_lab_id IS NULL
      OR ei.id_item IS NOT NULL
    )
  ORDER BY i.nome_item, i.id_item
  LIMIT GREATEST(COALESCE(p_limit, 20), 1);
$$;

DROP FUNCTION IF EXISTS public.lookup_aulas(text, integer, bigint);
CREATE OR REPLACE FUNCTION public.lookup_aulas(
  p_query text DEFAULT NULL,
  p_limit integer DEFAULT 20,
  p_lab_id bigint DEFAULT NULL
)
RETURNS TABLE (
  id_aula bigint,
  data_aula date,
  inicio_aula time,
  fim_aula time,
  id_turma bigint,
  codigo_turma text,
  ano integer,
  semestre_letivo integer,
  turno text,
  disciplina_nome text,
  professor_nome text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      a.id_aula,
      a.data_aula,
      a.inicio_aula,
      a.fim_aula,
      t.id_turma,
      t.codigo_turma,
      t.ano,
      t.semestre_letivo,
      t.turno,
      d.nome AS disciplina_nome,
      prof.nome AS professor_nome
    FROM public.aula AS a
    JOIN public.turma AS t
      ON t.id_turma = a.id_turma
    JOIN public.disciplina AS d
      ON d.id_disciplina = t.id_disciplina
    LEFT JOIN LATERAL (
      SELECT p.nome
      FROM public.turma_professor AS tp
      JOIN public.professor AS p
        ON p.id_prof = tp.id_prof
      WHERE tp.id_turma = t.id_turma
      ORDER BY p.nome
      LIMIT 1
    ) AS prof ON TRUE
    WHERE p_lab_id IS NULL OR a.id_lab = p_lab_id
  )
  SELECT
    base.id_aula,
    base.data_aula,
    base.inicio_aula,
    base.fim_aula,
    base.id_turma,
    base.codigo_turma,
    base.ano,
    base.semestre_letivo,
    base.turno,
    base.disciplina_nome,
    base.professor_nome
  FROM base
  WHERE
    COALESCE(TRIM(p_query), '') = ''
    OR CONCAT_WS(
      ' ',
      TO_CHAR(base.data_aula, 'DD/MM/YYYY'),
      base.inicio_aula,
      base.fim_aula,
      base.codigo_turma,
      base.ano,
      base.semestre_letivo,
      base.turno,
      base.disciplina_nome,
      base.professor_nome,
      base.id_aula
    ) ILIKE '%' || TRIM(p_query) || '%'
  ORDER BY base.data_aula DESC, base.inicio_aula DESC, base.id_aula DESC
  LIMIT GREATEST(COALESCE(p_limit, 20), 1);
$$;

DROP FUNCTION IF EXISTS public.list_laboratorios(text, integer, integer);
CREATE OR REPLACE FUNCTION public.list_laboratorios(
  p_query text DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_lab bigint,
  nome_lab text,
  local_lab text,
  ramal_lab text,
  id_tec_responsavel bigint,
  tecnico_nome text,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      l.id_lab,
      l.nome_lab,
      l.local_lab,
      l.ramal_lab,
      l.id_tec_responsavel,
      t.nome_tec AS tecnico_nome
    FROM public.laboratorio AS l
    LEFT JOIN public.tecnico AS t
      ON t.id_tec = l.id_tec_responsavel
    WHERE
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(' ', l.nome_lab, l.local_lab, l.ramal_lab, t.nome_tec) ILIKE '%' || TRIM(p_query) || '%'
  )
  SELECT
    base.*,
    COUNT(*) OVER() AS total_count
  FROM base
  ORDER BY base.nome_lab, base.id_lab
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

DROP FUNCTION IF EXISTS public.list_professores(text, integer, integer);
DROP FUNCTION IF EXISTS public.list_cursos(text, integer, integer);
CREATE OR REPLACE FUNCTION public.list_cursos(
  p_query text DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_curso bigint,
  nome text,
  observacoes text,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      c.id_curso,
      c.nome,
      c.observacoes
    FROM public.curso AS c
    WHERE
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(' ', c.nome, c.observacoes, c.id_curso) ILIKE '%' || TRIM(p_query) || '%'
  )
  SELECT
    base.*,
    COUNT(*) OVER() AS total_count
  FROM base
  ORDER BY base.nome, base.id_curso
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

DROP FUNCTION IF EXISTS public.list_disciplinas(text, integer, integer);
CREATE OR REPLACE FUNCTION public.list_disciplinas(
  p_query text DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_disciplina bigint,
  nome text,
  observacoes text,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      d.id_disciplina,
      d.nome,
      d.observacoes
    FROM public.disciplina AS d
    WHERE
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(' ', d.nome, d.observacoes, d.id_disciplina) ILIKE '%' || TRIM(p_query) || '%'
  )
  SELECT
    base.*,
    COUNT(*) OVER() AS total_count
  FROM base
  ORDER BY base.nome, base.id_disciplina
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

DROP FUNCTION IF EXISTS public.list_professores(text, integer, integer);
CREATE OR REPLACE FUNCTION public.list_professores(
  p_query text DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_prof bigint,
  nome text,
  email text,
  telefones text,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      p.id_prof,
      p.nome,
      p.email,
      COALESCE(
        (
          SELECT STRING_AGG(pt.telefone, ', ' ORDER BY pt.telefone)
          FROM public.professor_telefone AS pt
          WHERE pt.id_prof = p.id_prof
        ),
        ''
      ) AS telefones
    FROM public.professor AS p
    WHERE
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(
        ' ',
        p.nome,
        p.email,
        (
          SELECT STRING_AGG(pt.telefone, ' ' ORDER BY pt.telefone)
          FROM public.professor_telefone AS pt
          WHERE pt.id_prof = p.id_prof
        )
      ) ILIKE '%' || TRIM(p_query) || '%'
  )
  SELECT
    base.*,
    COUNT(*) OVER() AS total_count
  FROM base
  ORDER BY base.nome, base.id_prof
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

DROP FUNCTION IF EXISTS public.list_tecnicos(text, integer, integer);
CREATE OR REPLACE FUNCTION public.list_tecnicos(
  p_query text DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_tec bigint,
  nome_tec text,
  ativo boolean,
  is_admin boolean,
  auth_user_id uuid,
  email text,
  telefone text,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      t.id_tec,
      t.nome_tec,
      t.ativo,
      t.is_admin,
      t.auth_user_id,
      (
        SELECT MIN(te.email)
        FROM public.tecnico_email AS te
        WHERE te.id_tec = t.id_tec
      ) AS email,
      (
        SELECT MIN(tt.telefone)
        FROM public.tecnico_telefone AS tt
        WHERE tt.id_tec = t.id_tec
      ) AS telefone
    FROM public.tecnico AS t
    WHERE
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(
        ' ',
        t.nome_tec,
        (
          SELECT STRING_AGG(te.email, ' ' ORDER BY te.email)
          FROM public.tecnico_email AS te
          WHERE te.id_tec = t.id_tec
        ),
        (
          SELECT STRING_AGG(tt.telefone, ' ' ORDER BY tt.telefone)
          FROM public.tecnico_telefone AS tt
          WHERE tt.id_tec = t.id_tec
        )
      ) ILIKE '%' || TRIM(p_query) || '%'
  )
  SELECT
    base.*,
    COUNT(*) OVER() AS total_count
  FROM base
  ORDER BY base.nome_tec, base.id_tec
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

DROP FUNCTION IF EXISTS public.list_turmas(text, integer, integer);
CREATE OR REPLACE FUNCTION public.list_turmas(
  p_query text DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_turma bigint,
  codigo_turma text,
  ano integer,
  semestre_letivo integer,
  turno text,
  cor_hex text,
  curso_nome text,
  disciplina_nome text,
  professor_nome text,
  professor_id bigint,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      t.id_turma,
      t.codigo_turma,
      t.ano,
      t.semestre_letivo,
      t.turno,
      COALESCE(t.cor_hex, '#111111') AS cor_hex,
      c.nome AS curso_nome,
      d.nome AS disciplina_nome,
      prof.id_prof AS professor_id,
      prof.nome AS professor_nome
    FROM public.turma AS t
    JOIN public.curso AS c
      ON c.id_curso = t.id_curso
    JOIN public.disciplina AS d
      ON d.id_disciplina = t.id_disciplina
    LEFT JOIN LATERAL (
      SELECT p.id_prof, p.nome
      FROM public.turma_professor AS tp
      JOIN public.professor AS p
        ON p.id_prof = tp.id_prof
      WHERE tp.id_turma = t.id_turma
      ORDER BY p.nome
      LIMIT 1
    ) AS prof ON TRUE
    WHERE
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(
        ' ',
        t.codigo_turma,
        t.ano,
        t.semestre_letivo,
        t.turno,
        c.nome,
        d.nome,
        prof.nome,
        t.id_turma
      ) ILIKE '%' || TRIM(p_query) || '%'
  )
  SELECT
    base.id_turma,
    base.codigo_turma,
    base.ano,
    base.semestre_letivo,
    base.turno,
    base.cor_hex,
    base.curso_nome,
    base.disciplina_nome,
    base.professor_nome,
    base.professor_id,
    COUNT(*) OVER() AS total_count
  FROM base
  ORDER BY base.id_turma DESC
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

DROP FUNCTION IF EXISTS public.list_aulas_agenda(date, date, bigint, bigint, text, text, date, integer);
CREATE OR REPLACE FUNCTION public.list_aulas_agenda(
  p_start_date date,
  p_end_date date,
  p_turma_id bigint DEFAULT NULL,
  p_lab_id bigint DEFAULT NULL,
  p_query text DEFAULT NULL,
  p_status text DEFAULT 'todas',
  p_today date DEFAULT CURRENT_DATE,
  p_now_minutes integer DEFAULT 0
)
RETURNS TABLE (
  id_aula bigint,
  data_aula date,
  inicio_aula time,
  fim_aula time,
  cor_hex text,
  observacoes text,
  id_turma bigint,
  codigo_turma text,
  ano integer,
  semestre_letivo integer,
  turno text,
  disciplina_nome text,
  professor_nome text,
  id_lab bigint,
  nome_lab text,
  is_finalizada boolean
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH base AS (
    SELECT
      a.id_aula,
      a.data_aula,
      a.inicio_aula,
      a.fim_aula,
      COALESCE(a.cor_hex, '#111111') AS cor_hex,
      a.observacoes,
      t.id_turma,
      t.codigo_turma,
      t.ano,
      t.semestre_letivo,
      t.turno,
      d.nome AS disciplina_nome,
      prof.nome AS professor_nome,
      l.id_lab,
      l.nome_lab,
      (
        a.data_aula < p_today
        OR (
          a.data_aula = p_today
          AND (EXTRACT(HOUR FROM a.fim_aula)::integer * 60 + EXTRACT(MINUTE FROM a.fim_aula)::integer) <= COALESCE(p_now_minutes, 0)
        )
      ) AS is_finalizada
    FROM public.aula AS a
    JOIN public.turma AS t
      ON t.id_turma = a.id_turma
    JOIN public.disciplina AS d
      ON d.id_disciplina = t.id_disciplina
    JOIN public.laboratorio AS l
      ON l.id_lab = a.id_lab
    LEFT JOIN LATERAL (
      SELECT p.nome
      FROM public.turma_professor AS tp
      JOIN public.professor AS p
        ON p.id_prof = tp.id_prof
      WHERE tp.id_turma = t.id_turma
      ORDER BY p.nome
      LIMIT 1
    ) AS prof ON TRUE
    WHERE
      a.data_aula >= p_start_date
      AND a.data_aula < p_end_date
      AND (p_turma_id IS NULL OR a.id_turma = p_turma_id)
      AND (p_lab_id IS NULL OR a.id_lab = p_lab_id)
  )
  SELECT
    base.*
  FROM base
  WHERE
    (
      COALESCE(TRIM(p_query), '') = ''
      OR CONCAT_WS(
        ' ',
        base.codigo_turma,
        base.ano,
        base.semestre_letivo,
        base.turno,
        base.disciplina_nome,
        base.professor_nome,
        base.nome_lab,
        base.observacoes,
        base.id_aula
      ) ILIKE '%' || TRIM(p_query) || '%'
    )
    AND (
      COALESCE(TRIM(p_status), '') = ''
      OR p_status = 'todas'
      OR (p_status = 'finalizadas' AND base.is_finalizada)
      OR (p_status = 'nao_finalizadas' AND NOT base.is_finalizada)
    )
  ORDER BY base.data_aula, base.inicio_aula, base.id_aula;
$$;

DROP FUNCTION IF EXISTS public.list_estoque_consulta(text, text, bigint, text, text, integer, integer);
DROP FUNCTION IF EXISTS public.get_dashboard_aulas_snapshot(date, date, date, integer);
CREATE OR REPLACE FUNCTION public.get_dashboard_aulas_snapshot(
  p_today date DEFAULT CURRENT_DATE,
  p_month_start date DEFAULT CURRENT_DATE,
  p_month_end date DEFAULT CURRENT_DATE,
  p_limit integer DEFAULT 6
)
RETURNS TABLE (
  aulas_hoje_count bigint,
  aulas_futuras_count bigint,
  aulas_mes_count bigint,
  id_aula bigint,
  data_aula date,
  inicio_aula time,
  fim_aula time,
  id_turma bigint,
  codigo_turma text,
  ano integer,
  semestre_letivo integer,
  turno text,
  disciplina_nome text,
  professor_nome text,
  id_lab bigint,
  nome_lab text
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH counts AS (
    SELECT
      COUNT(*) FILTER (WHERE a.data_aula = p_today) AS aulas_hoje_count,
      COUNT(*) FILTER (WHERE a.data_aula > p_today) AS aulas_futuras_count,
      COUNT(*) FILTER (
        WHERE a.data_aula >= p_month_start
          AND a.data_aula < p_month_end
      ) AS aulas_mes_count
    FROM public.aula AS a
  ),
  next_rows AS (
    SELECT
      a.id_aula,
      a.data_aula,
      a.inicio_aula,
      a.fim_aula,
      t.id_turma,
      t.codigo_turma,
      t.ano,
      t.semestre_letivo,
      t.turno,
      d.nome AS disciplina_nome,
      prof.nome AS professor_nome,
      l.id_lab,
      l.nome_lab
    FROM public.aula AS a
    JOIN public.turma AS t
      ON t.id_turma = a.id_turma
    JOIN public.disciplina AS d
      ON d.id_disciplina = t.id_disciplina
    JOIN public.laboratorio AS l
      ON l.id_lab = a.id_lab
    LEFT JOIN LATERAL (
      SELECT p.nome
      FROM public.turma_professor AS tp
      JOIN public.professor AS p
        ON p.id_prof = tp.id_prof
      WHERE tp.id_turma = t.id_turma
      ORDER BY p.nome
      LIMIT 1
    ) AS prof ON TRUE
    WHERE a.data_aula >= p_today
    ORDER BY a.data_aula, a.inicio_aula, a.id_aula
    LIMIT GREATEST(COALESCE(p_limit, 6), 1)
  )
  SELECT
    counts.aulas_hoje_count,
    counts.aulas_futuras_count,
    counts.aulas_mes_count,
    next_rows.id_aula,
    next_rows.data_aula,
    next_rows.inicio_aula,
    next_rows.fim_aula,
    next_rows.id_turma,
    next_rows.codigo_turma,
    next_rows.ano,
    next_rows.semestre_letivo,
    next_rows.turno,
    next_rows.disciplina_nome,
    next_rows.professor_nome,
    next_rows.id_lab,
    next_rows.nome_lab
  FROM counts
  LEFT JOIN next_rows ON TRUE
  ORDER BY next_rows.data_aula NULLS LAST, next_rows.inicio_aula NULLS LAST, next_rows.id_aula NULLS LAST;
$$;

DROP FUNCTION IF EXISTS public.list_estoque_consulta(text, text, bigint, text, text, integer, integer);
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
  WITH labs AS (
    SELECT e.id_estoque, l.id_lab, l.nome_lab
    FROM public.estoque AS e
    JOIN public.laboratorio AS l
      ON l.id_lab = e.id_lab
    WHERE p_lab_id IS NULL OR e.id_lab = p_lab_id
  ),
  filtered_items AS (
    SELECT
      i.id_item,
      i.id_tec_criador,
      i.nome_item,
      i.unidade_medida,
      i.tipo_controle
    FROM public.item_estoque AS i
    WHERE
      (COALESCE(TRIM(p_tipo), '') = '' OR p_tipo = 'all' OR i.tipo_controle::text = p_tipo)
      AND (
        COALESCE(TRIM(p_query), '') = ''
        OR CONCAT_WS(' ', i.nome_item, i.unidade_medida, i.tipo_controle, i.id_item) ILIKE '%' || TRIM(p_query) || '%'
      )
  ),
  rows_source AS (
    SELECT
      fi.id_item,
      fi.id_tec_criador,
      fi.nome_item,
      fi.unidade_medida,
      fi.tipo_controle,
      labs.id_lab,
      labs.nome_lab,
      COALESCE(ei.quantidade_atual, 0)::numeric AS quantidade_atual
    FROM filtered_items AS fi
    CROSS JOIN labs
    LEFT JOIN public.estoque_item AS ei
      ON ei.id_estoque = labs.id_estoque
     AND ei.id_item = fi.id_item

    UNION ALL

    SELECT
      fi.id_item,
      fi.id_tec_criador,
      fi.nome_item,
      fi.unidade_medida,
      fi.tipo_controle,
      NULL::bigint AS id_lab,
      NULL::text AS nome_lab,
      0::numeric AS quantidade_atual
    FROM filtered_items AS fi
    WHERE NOT EXISTS (SELECT 1 FROM labs)
  ),
  filtered_rows AS (
    SELECT *
    FROM rows_source
    WHERE
      p_saldo IS NULL
      OR p_saldo = 'all'
      OR (p_saldo = 'positive' AND quantidade_atual > 0)
      OR (p_saldo = 'zero' AND quantidade_atual = 0)
  )
  SELECT
    filtered_rows.*,
    COUNT(*) OVER() AS total_count
  FROM filtered_rows
  ORDER BY
    CASE WHEN p_ordem = 'saldo_desc' THEN filtered_rows.quantidade_atual END DESC NULLS LAST,
    CASE WHEN p_ordem = 'saldo_asc' THEN filtered_rows.quantidade_atual END ASC NULLS LAST,
    filtered_rows.nome_item,
    filtered_rows.nome_lab NULLS LAST,
    filtered_rows.id_item
  LIMIT GREATEST(COALESCE(p_page_size, 30), 1)
  OFFSET (GREATEST(COALESCE(p_page, 1), 1) - 1) * GREATEST(COALESCE(p_page_size, 30), 1);
$$;

DROP FUNCTION IF EXISTS public.get_estoque_dashboard_metrics(date);
CREATE OR REPLACE FUNCTION public.get_estoque_dashboard_metrics(
  p_month_start date DEFAULT CURRENT_DATE
)
RETURNS TABLE (
  item_count bigint,
  labs_count bigint,
  movimentacoes_mes bigint,
  saldo_total numeric
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    (SELECT COUNT(*) FROM public.item_estoque) AS item_count,
    (SELECT COUNT(*) FROM public.estoque) AS labs_count,
    (
      SELECT COUNT(*)
      FROM public.movimentacao_estoque AS m
      WHERE m.data_movimentacao >= p_month_start::timestamptz
    ) AS movimentacoes_mes,
    (
      SELECT COALESCE(SUM(ei.quantidade_atual), 0)
      FROM public.estoque_item AS ei
    ) AS saldo_total;
$$;

DROP FUNCTION IF EXISTS public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer);
CREATE OR REPLACE FUNCTION public.list_movimentacoes_estoque(
  p_query text DEFAULT NULL,
  p_tipo text DEFAULT NULL,
  p_lab_id bigint DEFAULT NULL,
  p_item_id bigint DEFAULT NULL,
  p_aula text DEFAULT 'all',
  p_data_inicio date DEFAULT NULL,
  p_data_fim date DEFAULT NULL,
  p_page integer DEFAULT 1,
  p_page_size integer DEFAULT 30
)
RETURNS TABLE (
  id_movimentacao bigint,
  data_movimentacao timestamptz,
  tipo_movimentacao public.tipo_movimentacao_enum,
  direcao_ajuste char(1),
  qtd_movimentacao numeric,
  observacao text,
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
      AND (
        p_aula IS NULL
        OR p_aula = 'all'
        OR (p_aula = 'with' AND m.id_aula IS NOT NULL)
        OR (p_aula = 'without' AND m.id_aula IS NULL)
      )
      AND (p_data_inicio IS NULL OR m.data_movimentacao >= (p_data_inicio::timestamptz))
      AND (p_data_fim IS NULL OR m.data_movimentacao <= (p_data_fim::timestamptz + INTERVAL '1 day' - INTERVAL '1 millisecond'))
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
          m.id_movimentacao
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

COMMIT;
