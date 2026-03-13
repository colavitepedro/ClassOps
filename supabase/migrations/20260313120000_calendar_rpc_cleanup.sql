BEGIN;

DROP FUNCTION IF EXISTS public.lookup_itens(text, integer, bigint, boolean);
DROP FUNCTION IF EXISTS public.lookup_aulas(text, integer, bigint);
DROP FUNCTION IF EXISTS public.list_laboratorios(text, integer, integer);
DROP FUNCTION IF EXISTS public.list_cursos(text, integer, integer);
DROP FUNCTION IF EXISTS public.list_disciplinas(text, integer, integer);
DROP FUNCTION IF EXISTS public.list_professores(text, integer, integer);
DROP FUNCTION IF EXISTS public.list_tecnicos(text, integer, integer);
DROP FUNCTION IF EXISTS public.list_turmas(text, integer, integer);
DROP FUNCTION IF EXISTS public.get_dashboard_aulas_snapshot(date, date, date, integer);
DROP FUNCTION IF EXISTS public.list_estoque_consulta(text, text, bigint, text, text, integer, integer);
DROP FUNCTION IF EXISTS public.get_estoque_dashboard_metrics(date);
DROP FUNCTION IF EXISTS public.list_movimentacoes_estoque(text, text, bigint, bigint, text, date, date, integer, integer);

DROP INDEX IF EXISTS public.idx_item_estoque_nome_trgm;
DROP INDEX IF EXISTS public.idx_curso_nome_trgm;
DROP INDEX IF EXISTS public.idx_tecnico_nome_trgm;
DROP INDEX IF EXISTS public.idx_mov_aula_data;
DROP INDEX IF EXISTS public.idx_mov_data_desc;
DROP INDEX IF EXISTS public.idx_estoque_item_item;
DROP INDEX IF EXISTS public.idx_estoque_lab;
DROP INDEX IF EXISTS public.idx_professor_telefone_lookup;

COMMIT;
