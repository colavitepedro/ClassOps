BEGIN;

-- Aulas: guarantee color column and defaults.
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

-- Professores: e-mail optional.
ALTER TABLE public.professor
  ALTER COLUMN email DROP NOT NULL;

-- Professores: multi-phone support.
CREATE TABLE IF NOT EXISTS public.professor_telefone (
  id_prof bigint NOT NULL REFERENCES public.professor(id_prof) ON DELETE CASCADE,
  telefone text NOT NULL,
  PRIMARY KEY (id_prof, telefone),
  CHECK (length(trim(telefone)) > 0)
);

ALTER TABLE public.professor_telefone ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_professor_telefone_tecnico_all ON public.professor_telefone;
CREATE POLICY p_professor_telefone_tecnico_all
  ON public.professor_telefone
  FOR ALL
  TO authenticated
  USING (public.is_active_tecnico())
  WITH CHECK (public.is_active_tecnico());

CREATE INDEX IF NOT EXISTS idx_professor_telefone_prof
  ON public.professor_telefone (id_prof);

-- Force PostgREST schema refresh so the new column/table are immediately visible.
NOTIFY pgrst, 'reload schema';

COMMIT;
