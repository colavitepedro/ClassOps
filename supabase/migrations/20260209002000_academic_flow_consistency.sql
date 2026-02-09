BEGIN;

-- Keep a single professor reference per turma to match the application flow.
WITH ranked AS (
  SELECT
    ctid,
    id_turma,
    ROW_NUMBER() OVER (PARTITION BY id_turma ORDER BY id_prof) AS rn
  FROM public.turma_professor
)
DELETE FROM public.turma_professor t
USING ranked r
WHERE t.ctid = r.ctid
  AND r.rn > 1;

ALTER TABLE public.turma_professor
  ALTER COLUMN papel SET DEFAULT 'Titular';

CREATE UNIQUE INDEX IF NOT EXISTS ux_turma_professor_id_turma
  ON public.turma_professor (id_turma);

-- Strengthen defaults and checks used by the new flow.
ALTER TABLE public.turma
  ALTER COLUMN codigo_turma SET DEFAULT 'A';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'turma_codigo_turma_not_blank_chk'
  ) THEN
    ALTER TABLE public.turma
      ADD CONSTRAINT turma_codigo_turma_not_blank_chk
      CHECK (length(trim(codigo_turma)) > 0);
  END IF;
END;
$$;

-- Ensure aula color column exists with robust validation.
ALTER TABLE public.aula
  ADD COLUMN IF NOT EXISTS cor_hex text;

UPDATE public.aula
SET cor_hex = '#111111'
WHERE cor_hex IS NULL;

ALTER TABLE public.aula
  ALTER COLUMN cor_hex SET DEFAULT '#111111',
  ALTER COLUMN cor_hex SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'aula_cor_hex_format_chk'
  ) THEN
    ALTER TABLE public.aula
      ADD CONSTRAINT aula_cor_hex_format_chk
      CHECK (cor_hex ~ '^#[0-9A-Fa-f]{6}$');
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_aula_data_horario
  ON public.aula (data_aula, inicio_aula, fim_aula);

CREATE INDEX IF NOT EXISTS idx_turma_chave_busca
  ON public.turma (id_disciplina, id_curso, ano, semestre_letivo);

COMMIT;
