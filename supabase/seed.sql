BEGIN;

INSERT INTO public.tecnico (
  id_tec,
  nome_tec,
  ativo,
  is_admin,
  auth_user_id
)
VALUES (
  1,
  'Técnico Seed',
  TRUE,
  TRUE,
  NULL
)
ON CONFLICT (id_tec) DO UPDATE
SET
  nome_tec = EXCLUDED.nome_tec,
  ativo = EXCLUDED.ativo,
  is_admin = EXCLUDED.is_admin,
  auth_user_id = EXCLUDED.auth_user_id;

INSERT INTO public.tecnico_email (id_tec, email)
VALUES (1, 'seed@classops.local')
ON CONFLICT (email) DO UPDATE
SET id_tec = EXCLUDED.id_tec;

INSERT INTO public.laboratorio (
  id_lab,
  nome_lab,
  local_lab,
  ramal_lab,
  id_tec_responsavel
)
VALUES (
  1,
  'Laboratório Integrado 01',
  'Bloco B - Sala 204',
  '2104',
  1
)
ON CONFLICT (id_lab) DO UPDATE
SET
  nome_lab = EXCLUDED.nome_lab,
  local_lab = EXCLUDED.local_lab,
  ramal_lab = EXCLUDED.ramal_lab,
  id_tec_responsavel = EXCLUDED.id_tec_responsavel;

INSERT INTO public.gerencia (id_tec, id_lab, dt_inicio, dt_fim, ativo)
VALUES (1, 1, DATE '2026-01-01', NULL, TRUE)
ON CONFLICT (id_tec, id_lab, dt_inicio) DO UPDATE
SET
  dt_fim = EXCLUDED.dt_fim,
  ativo = EXCLUDED.ativo;

INSERT INTO public.curso (id_curso, nome, cor_hex, id_tec_criador)
VALUES (1, 'Análises Clínicas', '#1F6FEB', 1)
ON CONFLICT (id_curso) DO UPDATE
SET
  nome = EXCLUDED.nome,
  cor_hex = EXCLUDED.cor_hex,
  id_tec_criador = EXCLUDED.id_tec_criador;

INSERT INTO public.disciplina (
  id_disciplina,
  nome,
  cor_hex,
  observacoes,
  id_tec_criador
)
VALUES (
  1,
  'Química Experimental',
  '#0F766E',
  'Seed determinística para validação de estoque e aulas.',
  1
)
ON CONFLICT (id_disciplina) DO UPDATE
SET
  nome = EXCLUDED.nome,
  cor_hex = EXCLUDED.cor_hex,
  observacoes = EXCLUDED.observacoes,
  id_tec_criador = EXCLUDED.id_tec_criador;

INSERT INTO public.professor (id_prof, nome, email, id_tec_criador)
VALUES (1, 'Ana Beatriz Ribeiro', 'ana.ribeiro@classops.local', 1)
ON CONFLICT (id_prof) DO UPDATE
SET
  nome = EXCLUDED.nome,
  email = EXCLUDED.email,
  id_tec_criador = EXCLUDED.id_tec_criador;

INSERT INTO public.turma (
  id_turma,
  id_disciplina,
  id_curso,
  ano,
  semestre_letivo,
  turno,
  codigo_turma,
  id_tec_criador,
  cor_hex
)
VALUES (
  1,
  1,
  1,
  2026,
  1,
  'Noturno',
  'QEX-01',
  1,
  '#1F6FEB'
)
ON CONFLICT (id_turma) DO UPDATE
SET
  id_disciplina = EXCLUDED.id_disciplina,
  id_curso = EXCLUDED.id_curso,
  ano = EXCLUDED.ano,
  semestre_letivo = EXCLUDED.semestre_letivo,
  turno = EXCLUDED.turno,
  codigo_turma = EXCLUDED.codigo_turma,
  id_tec_criador = EXCLUDED.id_tec_criador,
  cor_hex = EXCLUDED.cor_hex;

INSERT INTO public.turma_professor (id_turma, id_prof, papel)
VALUES (1, 1, 'Titular')
ON CONFLICT (id_turma, id_prof) DO UPDATE
SET papel = EXCLUDED.papel;

INSERT INTO public.aula (
  id_aula,
  id_turma,
  id_lab,
  id_tec_criador,
  data_aula,
  inicio_aula,
  fim_aula,
  observacoes,
  cor_hex
)
VALUES
  (
    1,
    1,
    1,
    1,
    DATE '2026-03-16',
    TIME '14:00:00',
    TIME '16:00:00',
    'Aula seed para fluxo de materiais.',
    '#1F6FEB'
  ),
  (
    2,
    1,
    1,
    1,
    DATE '2026-03-20',
    TIME '19:00:00',
    TIME '21:00:00',
    'Aula futura seed para dashboard.',
    '#1F6FEB'
  ),
  (
    3,
    1,
    1,
    1,
    DATE '2026-03-10',
    TIME '08:00:00',
    TIME '10:00:00',
    'Aula concluída seed para dashboard.',
    '#1F6FEB'
  )
ON CONFLICT (id_aula) DO UPDATE
SET
  id_turma = EXCLUDED.id_turma,
  id_lab = EXCLUDED.id_lab,
  id_tec_criador = EXCLUDED.id_tec_criador,
  data_aula = EXCLUDED.data_aula,
  inicio_aula = EXCLUDED.inicio_aula,
  fim_aula = EXCLUDED.fim_aula,
  observacoes = EXCLUDED.observacoes,
  cor_hex = EXCLUDED.cor_hex;

INSERT INTO public.estoque (id_estoque, id_lab)
VALUES (1, 1)
ON CONFLICT (id_estoque) DO UPDATE
SET id_lab = EXCLUDED.id_lab;

INSERT INTO public.item_estoque (
  id_item,
  nome_item,
  unidade_medida,
  tipo_controle,
  id_tec_criador
)
VALUES
  (1, 'Álcool etílico 70%', 'L', 'B', 1),
  (2, 'Luva nitrílica', 'un', 'C', 1),
  (3, 'Micropipeta 20-200 uL', 'un', 'A', 1)
ON CONFLICT (id_item) DO UPDATE
SET
  nome_item = EXCLUDED.nome_item,
  unidade_medida = EXCLUDED.unidade_medida,
  tipo_controle = EXCLUDED.tipo_controle,
  id_tec_criador = EXCLUDED.id_tec_criador;

INSERT INTO public.reagente (
  id_item,
  forma_fisica,
  risco,
  data_validade,
  ncm,
  cas
)
VALUES (
  1,
  'Líquido',
  'Inflamável',
  DATE '2027-12-31',
  '2207.20.19',
  '64-17-5'
)
ON CONFLICT (id_item) DO UPDATE
SET
  forma_fisica = EXCLUDED.forma_fisica,
  risco = EXCLUDED.risco,
  data_validade = EXCLUDED.data_validade,
  ncm = EXCLUDED.ncm,
  cas = EXCLUDED.cas;

INSERT INTO public.consumivel (id_item, tipo_consumivel, descartavel)
VALUES (2, 'EPI', TRUE)
ON CONFLICT (id_item) DO UPDATE
SET
  tipo_consumivel = EXCLUDED.tipo_consumivel,
  descartavel = EXCLUDED.descartavel;

INSERT INTO public.equipamento (
  id_item,
  data_compra,
  modelo,
  fabricante,
  status,
  num_patrimonio
)
VALUES (
  3,
  DATE '2025-02-10',
  'P200',
  'LabPro',
  'Operacional',
  'PAT-0003'
)
ON CONFLICT (id_item) DO UPDATE
SET
  data_compra = EXCLUDED.data_compra,
  modelo = EXCLUDED.modelo,
  fabricante = EXCLUDED.fabricante,
  status = EXCLUDED.status,
  num_patrimonio = EXCLUDED.num_patrimonio;

INSERT INTO public.estoque_item (id_estoque, id_item, quantidade_atual)
VALUES
  (1, 1, 100),
  (1, 2, 250),
  (1, 3, 4)
ON CONFLICT (id_estoque, id_item) DO UPDATE
SET quantidade_atual = EXCLUDED.quantidade_atual;

INSERT INTO public.aula_item (id_aula, id_item, qtd_planejada, qtd_usada)
VALUES (1, 1, 0, 0)
ON CONFLICT (id_aula, id_item) DO UPDATE
SET
  qtd_planejada = EXCLUDED.qtd_planejada,
  qtd_usada = EXCLUDED.qtd_usada;

SELECT setval('public.tecnico_id_tec_seq', GREATEST((SELECT COALESCE(MAX(id_tec), 1) FROM public.tecnico), 1), true);
SELECT setval('public.laboratorio_id_lab_seq', GREATEST((SELECT COALESCE(MAX(id_lab), 1) FROM public.laboratorio), 1), true);
SELECT setval('public.curso_id_curso_seq', GREATEST((SELECT COALESCE(MAX(id_curso), 1) FROM public.curso), 1), true);
SELECT setval('public.disciplina_id_disciplina_seq', GREATEST((SELECT COALESCE(MAX(id_disciplina), 1) FROM public.disciplina), 1), true);
SELECT setval('public.professor_id_prof_seq', GREATEST((SELECT COALESCE(MAX(id_prof), 1) FROM public.professor), 1), true);
SELECT setval('public.turma_id_turma_seq', GREATEST((SELECT COALESCE(MAX(id_turma), 1) FROM public.turma), 1), true);
SELECT setval('public.aula_id_aula_seq', GREATEST((SELECT COALESCE(MAX(id_aula), 1) FROM public.aula), 1), true);
SELECT setval('public.estoque_id_estoque_seq', GREATEST((SELECT COALESCE(MAX(id_estoque), 1) FROM public.estoque), 1), true);
SELECT setval('public.item_estoque_id_item_seq', GREATEST((SELECT COALESCE(MAX(id_item), 1) FROM public.item_estoque), 1), true);
SELECT setval('public.movimentacao_estoque_id_movimentacao_seq', GREATEST((SELECT COALESCE(MAX(id_movimentacao), 1) FROM public.movimentacao_estoque), 1), true);

COMMIT;
