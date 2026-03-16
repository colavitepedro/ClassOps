BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'origem_movimentacao_enum'
  ) THEN
    CREATE TYPE public.origem_movimentacao_enum AS ENUM ('manual', 'aula_sync');
  END IF;
END
$$;

ALTER TABLE public.movimentacao_estoque
  ADD COLUMN IF NOT EXISTS origem_movimentacao public.origem_movimentacao_enum NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS aula_snapshot jsonb;

CREATE OR REPLACE FUNCTION public.build_aula_snapshot(p_id_aula bigint)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    CASE
      WHEN a.id_aula IS NULL THEN NULL
      ELSE jsonb_build_object(
        'id_aula', a.id_aula,
        'data_aula', a.data_aula,
        'inicio_aula', a.inicio_aula,
        'fim_aula', a.fim_aula,
        'id_lab', l.id_lab,
        'nome_lab', l.nome_lab,
        'id_turma', t.id_turma,
        'codigo_turma', t.codigo_turma,
        'ano', t.ano,
        'semestre_letivo', t.semestre_letivo,
        'turno', t.turno,
        'disciplina_nome', d.nome,
        'label', concat_ws(
          ' | ',
          concat_ws(
            ' ',
            NULLIF(t.codigo_turma, ''),
            CASE
              WHEN t.ano IS NOT NULL AND t.semestre_letivo IS NOT NULL
                THEN concat('(', t.ano, '.', t.semestre_letivo, ')')
              ELSE NULL
            END,
            NULLIF(d.nome, '')
          ),
          NULLIF(l.nome_lab, '')
        )
      )
    END
  FROM public.aula AS a
  JOIN public.laboratorio AS l
    ON l.id_lab = a.id_lab
  JOIN public.turma AS t
    ON t.id_turma = a.id_turma
  LEFT JOIN public.disciplina AS d
    ON d.id_disciplina = t.id_disciplina
  WHERE a.id_aula = p_id_aula;
$$;

UPDATE public.movimentacao_estoque AS m
SET
  origem_movimentacao = COALESCE(m.origem_movimentacao, 'manual'),
  aula_snapshot = COALESCE(m.aula_snapshot, public.build_aula_snapshot(m.id_aula))
WHERE m.id_aula IS NOT NULL
   OR m.origem_movimentacao IS NULL
   OR m.aula_snapshot IS NULL;

CREATE OR REPLACE FUNCTION public.trg_movimentacao_fill_aula_snapshot()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.id_aula IS NOT NULL THEN
    NEW.aula_snapshot := COALESCE(public.build_aula_snapshot(NEW.id_aula), NEW.aula_snapshot);
  END IF;

  IF NEW.origem_movimentacao IS NULL THEN
    NEW.origem_movimentacao := 'manual';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_movimentacao_fill_aula_snapshot_biur ON public.movimentacao_estoque;
CREATE TRIGGER trg_movimentacao_fill_aula_snapshot_biur
BEFORE INSERT OR UPDATE OF id_aula, origem_movimentacao
ON public.movimentacao_estoque
FOR EACH ROW
EXECUTE FUNCTION public.trg_movimentacao_fill_aula_snapshot();

CREATE OR REPLACE FUNCTION public.trg_capture_aula_snapshot_before_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE public.movimentacao_estoque
  SET aula_snapshot = COALESCE(public.build_aula_snapshot(OLD.id_aula), aula_snapshot)
  WHERE id_aula = OLD.id_aula;

  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_capture_aula_snapshot_before_delete ON public.aula;
CREATE TRIGGER trg_capture_aula_snapshot_before_delete
BEFORE DELETE
ON public.aula
FOR EACH ROW
EXECUTE FUNCTION public.trg_capture_aula_snapshot_before_delete();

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
  JOIN public.item_estoque AS i
    ON i.id_item = ai.id_item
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

CREATE OR REPLACE FUNCTION public.aula_has_pending_stock_sync(p_id_aula bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.list_aula_item_operacional(p_id_aula) AS item
    WHERE ABS(COALESCE(item.divergencia, 0)) > 0.0001
       OR (item.tipo_controle = 'A' AND COALESCE(item.qtd_usada, 0) > 0)
  );
$$;

CREATE OR REPLACE FUNCTION public.aula_has_stock_sync_history(p_id_aula bigint)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.movimentacao_estoque AS m
    WHERE m.id_aula = p_id_aula
      AND m.origem_movimentacao = 'aula_sync'
  );
$$;

CREATE OR REPLACE FUNCTION public.trg_guard_aula_stock_consistency()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF public.aula_has_pending_stock_sync(OLD.id_aula) THEN
      RAISE EXCEPTION 'A aula possui materiais com sincronização pendente de estoque.';
    END IF;
    RETURN OLD;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.id_lab <> OLD.id_lab THEN
    IF public.aula_has_pending_stock_sync(OLD.id_aula) OR public.aula_has_stock_sync_history(OLD.id_aula) THEN
      RAISE EXCEPTION 'Não altere o laboratório de uma aula com histórico ou pendência de sincronização de estoque.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_aula_stock_consistency_bud ON public.aula;
CREATE TRIGGER trg_guard_aula_stock_consistency_bu
BEFORE UPDATE OF id_lab
ON public.aula
FOR EACH ROW
EXECUTE FUNCTION public.trg_guard_aula_stock_consistency();

DROP TRIGGER IF EXISTS trg_guard_aula_stock_consistency_bd ON public.aula;
CREATE TRIGGER trg_guard_aula_stock_consistency_bd
BEFORE DELETE
ON public.aula
FOR EACH ROW
EXECUTE FUNCTION public.trg_guard_aula_stock_consistency();

DROP FUNCTION IF EXISTS public.register_stock_movement(
  bigint, bigint, public.tipo_movimentacao_enum, numeric, text, bigint, text
);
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

CREATE OR REPLACE FUNCTION public.sync_aula_stock_usage(p_id_aula bigint)
RETURNS TABLE (
  id_item bigint,
  delta_aplicado numeric,
  movimento_gerado bigint,
  acao text
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_aula record;
  v_row record;
  v_delta numeric;
  v_movement_id bigint;
BEGIN
  SELECT a.id_aula, a.id_lab
    INTO v_aula
  FROM public.aula AS a
  WHERE a.id_aula = p_id_aula;

  IF v_aula.id_aula IS NULL THEN
    RAISE EXCEPTION 'Aula não encontrada.';
  END IF;

  IF NOT public.can_access_lab(v_aula.id_lab) THEN
    RAISE EXCEPTION 'Sem acesso ao laboratório da aula informada.';
  END IF;

  FOR v_row IN
    SELECT *
    FROM public.list_aula_item_operacional(p_id_aula)
    ORDER BY nome_item, id_item
  LOOP
    IF v_row.tipo_controle = 'A' THEN
      IF COALESCE(v_row.qtd_usada, 0) > 0 OR COALESCE(v_row.qtd_sincronizada, 0) > 0 THEN
        RAISE EXCEPTION 'Equipamentos não podem ser sincronizados com saldo de estoque.';
      END IF;
      CONTINUE;
    END IF;

    v_delta := COALESCE(v_row.divergencia, 0);

    IF ABS(v_delta) <= 0.0001 THEN
      CONTINUE;
    END IF;

    IF v_delta > 0 THEN
      v_movement_id := public.register_stock_movement(
        v_aula.id_lab,
        v_row.id_item,
        'S',
        v_delta,
        NULL,
        p_id_aula,
        format('Sincronização da aula #%s para o item %s.', p_id_aula, v_row.nome_item),
        'aula_sync'
      );

      id_item := v_row.id_item;
      delta_aplicado := v_delta;
      movimento_gerado := v_movement_id;
      acao := 'saida';
      RETURN NEXT;
    ELSE
      v_movement_id := public.register_stock_movement(
        v_aula.id_lab,
        v_row.id_item,
        'A',
        ABS(v_delta),
        '+',
        p_id_aula,
        format('Compensação de sincronização da aula #%s para o item %s.', p_id_aula, v_row.nome_item),
        'aula_sync'
      );

      id_item := v_row.id_item;
      delta_aplicado := ABS(v_delta);
      movimento_gerado := v_movement_id;
      acao := 'compensacao';
      RETURN NEXT;
    END IF;
  END LOOP;

  DELETE FROM public.aula_item AS ai
  WHERE ai.id_aula = p_id_aula
    AND ai.qtd_planejada = 0
    AND ai.qtd_usada = 0
    AND NOT EXISTS (
      SELECT 1
      FROM public.list_aula_item_operacional(p_id_aula) AS item
      WHERE item.id_item = ai.id_item
        AND ABS(COALESCE(item.qtd_sincronizada, 0)) > 0.0001
    );

  RETURN;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_mov_aula_item_origem_data
  ON public.movimentacao_estoque (id_aula, id_item, origem_movimentacao, data_movimentacao DESC);
CREATE INDEX IF NOT EXISTS idx_mov_origem_data
  ON public.movimentacao_estoque (origem_movimentacao, data_movimentacao DESC);
CREATE INDEX IF NOT EXISTS idx_aula_item_aula_item
  ON public.aula_item (id_aula, id_item);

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
    (ei.id_item IS NOT NULL) AS tem_no_laboratorio
  FROM public.item_estoque AS i
  LEFT JOIN selected_stock AS ss
    ON TRUE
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
      OR NOT COALESCE(p_only_movable, FALSE)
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
    ) AS prof
      ON TRUE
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
    ) AS prof
      ON TRUE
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
  LEFT JOIN next_rows
    ON TRUE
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
      AND (
        p_aula IS NULL
        OR p_aula = 'all'
        OR (p_aula = 'with' AND (m.id_aula IS NOT NULL OR m.aula_snapshot IS NOT NULL))
        OR (p_aula = 'without' AND m.id_aula IS NULL AND m.aula_snapshot IS NULL)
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

REVOKE ALL ON FUNCTION public.build_aula_snapshot(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_aula_item_operacional(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.aula_has_pending_stock_sync(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.aula_has_stock_sync_history(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_stock_movement(
  bigint, bigint, public.tipo_movimentacao_enum, numeric, text, bigint, text, public.origem_movimentacao_enum
) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.sync_aula_stock_usage(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lookup_itens(text, integer, bigint, boolean) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.lookup_aulas(text, integer, bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_dashboard_aulas_snapshot(date, date, date, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_estoque_consulta(text, text, bigint, text, text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_estoque_dashboard_metrics(date) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.list_aula_item_operacional(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.aula_has_pending_stock_sync(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.aula_has_stock_sync_history(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.register_stock_movement(
  bigint, bigint, public.tipo_movimentacao_enum, numeric, text, bigint, text, public.origem_movimentacao_enum
) TO authenticated;
GRANT EXECUTE ON FUNCTION public.sync_aula_stock_usage(bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_itens(text, integer, bigint, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION public.lookup_aulas(text, integer, bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_aulas_snapshot(date, date, date, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_estoque_consulta(text, text, bigint, text, text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_estoque_dashboard_metrics(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;
