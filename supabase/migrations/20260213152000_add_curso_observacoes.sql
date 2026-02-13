BEGIN;

ALTER TABLE public.curso
  ADD COLUMN IF NOT EXISTS observacoes text;

UPDATE public.curso
SET observacoes = CONCAT('Cor anterior: ', cor_hex)
WHERE observacoes IS NULL
  AND cor_hex IS NOT NULL
  AND length(trim(cor_hex)) > 0;

COMMIT;