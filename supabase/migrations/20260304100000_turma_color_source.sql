BEGIN;

ALTER TABLE public.turma
  ADD COLUMN IF NOT EXISTS cor_hex text;

-- Pick one representative color per turma from existing aulas:
-- 1) most frequent color, 2) tie-breaker by most recent aula id.
WITH ranked_colors AS (
  SELECT
    a.id_turma,
    a.cor_hex,
    COUNT(*) AS color_count,
    MAX(a.id_aula) AS newest_aula_id,
    ROW_NUMBER() OVER (
      PARTITION BY a.id_turma
      ORDER BY COUNT(*) DESC, MAX(a.id_aula) DESC
    ) AS rn
  FROM public.aula a
  WHERE a.cor_hex IS NOT NULL
  GROUP BY a.id_turma, a.cor_hex
)
UPDATE public.turma t
SET cor_hex = rc.cor_hex
FROM ranked_colors rc
WHERE rc.id_turma = t.id_turma
  AND rc.rn = 1
  AND (t.cor_hex IS NULL OR length(trim(t.cor_hex)) = 0);

UPDATE public.turma
SET cor_hex = '#111111'
WHERE cor_hex IS NULL OR length(trim(cor_hex)) = 0;

UPDATE public.turma
SET cor_hex = upper(cor_hex)
WHERE cor_hex <> upper(cor_hex);

ALTER TABLE public.turma
  ALTER COLUMN cor_hex SET DEFAULT '#111111',
  ALTER COLUMN cor_hex SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'turma_cor_hex_format_chk'
  ) THEN
    ALTER TABLE public.turma
      ADD CONSTRAINT turma_cor_hex_format_chk
      CHECK (cor_hex ~ '^#[0-9A-Fa-f]{6}$');
  END IF;
END;
$$;

-- Bring existing aulas to the turma color chosen above.
UPDATE public.aula a
SET cor_hex = t.cor_hex
FROM public.turma t
WHERE t.id_turma = a.id_turma
  AND a.cor_hex IS DISTINCT FROM t.cor_hex;

CREATE OR REPLACE FUNCTION public.trg_aula_sync_cor_from_turma()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_turma_cor text;
BEGIN
  SELECT cor_hex
    INTO v_turma_cor
  FROM public.turma
  WHERE id_turma = NEW.id_turma;

  NEW.cor_hex := COALESCE(v_turma_cor, '#111111');
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_aula_sync_cor_from_turma_biur ON public.aula;
CREATE TRIGGER trg_aula_sync_cor_from_turma_biur
BEFORE INSERT OR UPDATE OF id_turma, cor_hex
ON public.aula
FOR EACH ROW
EXECUTE FUNCTION public.trg_aula_sync_cor_from_turma();

CREATE OR REPLACE FUNCTION public.trg_turma_propagate_cor_to_aulas()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.cor_hex IS DISTINCT FROM OLD.cor_hex THEN
    UPDATE public.aula
    SET cor_hex = NEW.cor_hex
    WHERE id_turma = NEW.id_turma
      AND cor_hex IS DISTINCT FROM NEW.cor_hex;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_turma_propagate_cor_to_aulas_au ON public.turma;
CREATE TRIGGER trg_turma_propagate_cor_to_aulas_au
AFTER UPDATE OF cor_hex
ON public.turma
FOR EACH ROW
EXECUTE FUNCTION public.trg_turma_propagate_cor_to_aulas();

COMMIT;
