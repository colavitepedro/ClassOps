BEGIN;

DO $$
DECLARE
  rec record;
  v_max bigint;
BEGIN
  FOR rec IN
    SELECT c.table_schema, c.table_name, c.column_name
    FROM information_schema.columns c
    WHERE c.table_schema = 'public'
      AND c.column_default LIKE 'nextval(%'
      AND c.table_name IN (
        'tecnico',
        'laboratorio',
        'curso',
        'disciplina',
        'professor',
        'turma',
        'aula',
        'estoque',
        'item_estoque',
        'movimentacao_estoque'
      )
  LOOP
    EXECUTE format(
      'SELECT max(%I) FROM %I.%I',
      rec.column_name,
      rec.table_schema,
      rec.table_name
    )
    INTO v_max;

    -- Empty tables: next id will be 1.
    -- Non-empty tables: next id will be max(id) + 1.
    EXECUTE format(
      'SELECT setval(pg_get_serial_sequence(%L, %L), %s, %s)',
      rec.table_schema || '.' || rec.table_name,
      rec.column_name,
      COALESCE(v_max, 1)::text,
      CASE WHEN v_max IS NULL THEN 'false' ELSE 'true' END
    );
  END LOOP;
END
$$;

COMMIT;
