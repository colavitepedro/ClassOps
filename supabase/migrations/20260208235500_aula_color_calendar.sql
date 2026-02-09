BEGIN;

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

CREATE INDEX IF NOT EXISTS idx_aula_data_aula ON public.aula (data_aula);

COMMIT;
