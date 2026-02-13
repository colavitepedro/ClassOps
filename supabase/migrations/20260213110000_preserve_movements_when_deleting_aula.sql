BEGIN;

DO $$
DECLARE
  fk_name text;
BEGIN
  FOR fk_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'movimentacao_estoque'
      AND c.contype = 'f'
      AND c.confrelid = 'public.aula'::regclass
  LOOP
    EXECUTE format('ALTER TABLE public.movimentacao_estoque DROP CONSTRAINT %I', fk_name);
  END LOOP;
END
$$;

ALTER TABLE public.movimentacao_estoque
  ADD CONSTRAINT movimentacao_estoque_id_aula_fkey
  FOREIGN KEY (id_aula)
  REFERENCES public.aula(id_aula)
  ON DELETE SET NULL;

COMMENT ON CONSTRAINT movimentacao_estoque_id_aula_fkey ON public.movimentacao_estoque
  IS 'Keep stock movement history when linked class is deleted.';

NOTIFY pgrst, 'reload schema';

COMMIT;
