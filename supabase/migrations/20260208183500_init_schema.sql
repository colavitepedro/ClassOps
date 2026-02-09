-- =========================================================
-- PROJETO: GERENCIAMENTO DE ESTOQUE + AULAS (FACULDADE)
-- TARGET: SUPABASE (POSTGRES)
-- SCHEMA: public
-- =========================================================

BEGIN;

-- =========================================================
-- 0) TIPOS (ENUMS)
-- =========================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_movimentacao_enum') THEN
    CREATE TYPE tipo_movimentacao_enum AS ENUM ('E', 'S', 'A'); -- entrada, saida, ajuste
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_controle_enum') THEN
    CREATE TYPE tipo_controle_enum AS ENUM ('A', 'B', 'C'); -- equipamento, reagente, consumivel
  END IF;
END$$;

-- =========================================================
-- 1) PESSOAS / LABORATÓRIO
-- =========================================================

CREATE TABLE IF NOT EXISTS public.tecnico (
  id_tec          BIGSERIAL PRIMARY KEY,
  nome_tec        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.tecnico_email (
  id_tec          BIGINT NOT NULL REFERENCES public.tecnico(id_tec) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  PRIMARY KEY (id_tec, email),
  UNIQUE (email)
);

CREATE TABLE IF NOT EXISTS public.tecnico_telefone (
  id_tec          BIGINT NOT NULL REFERENCES public.tecnico(id_tec) ON DELETE CASCADE,
  telefone        TEXT NOT NULL,
  PRIMARY KEY (id_tec, telefone)
);

CREATE TABLE IF NOT EXISTS public.laboratorio (
  id_lab              BIGSERIAL PRIMARY KEY,
  nome_lab            TEXT NOT NULL,
  local_lab           TEXT,
  ramal_lab           TEXT,
  id_tec_responsavel  BIGINT REFERENCES public.tecnico(id_tec) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.lab_email (
  id_lab          BIGINT NOT NULL REFERENCES public.laboratorio(id_lab) ON DELETE CASCADE,
  email           TEXT NOT NULL,
  PRIMARY KEY (id_lab, email)
);

CREATE TABLE IF NOT EXISTS public.gerencia (
  id_tec          BIGINT NOT NULL REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT,
  id_lab          BIGINT NOT NULL REFERENCES public.laboratorio(id_lab) ON DELETE RESTRICT,
  dt_inicio       DATE NOT NULL,
  dt_fim          DATE,
  ativo           BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id_tec, id_lab, dt_inicio),
  CHECK (dt_fim IS NULL OR dt_fim >= dt_inicio)
);

-- =========================================================
-- 2) ACADÊMICO
-- =========================================================

CREATE TABLE IF NOT EXISTS public.curso (
  id_curso        BIGSERIAL PRIMARY KEY,
  nome            TEXT NOT NULL,
  cor_hex         TEXT,
  UNIQUE (nome)
);

CREATE TABLE IF NOT EXISTS public.disciplina (
  id_disciplina   BIGSERIAL PRIMARY KEY,
  nome            TEXT NOT NULL,
  cor_hex         TEXT,
  observacoes     TEXT,
  UNIQUE (nome)
);

CREATE TABLE IF NOT EXISTS public.matriz_curricular (
  id_curso        BIGINT NOT NULL REFERENCES public.curso(id_curso) ON DELETE CASCADE,
  id_disciplina   BIGINT NOT NULL REFERENCES public.disciplina(id_disciplina) ON DELETE CASCADE,
  semestre        INT NOT NULL,
  carga_horaria   INT NOT NULL,
  obrigatoria     BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (id_curso, id_disciplina),
  CHECK (semestre > 0),
  CHECK (carga_horaria > 0)
);

CREATE TABLE IF NOT EXISTS public.professor (
  id_prof         BIGSERIAL PRIMARY KEY,
  nome            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.turma (
  id_turma        BIGSERIAL PRIMARY KEY,
  id_disciplina   BIGINT NOT NULL REFERENCES public.disciplina(id_disciplina) ON DELETE RESTRICT,
  id_curso        BIGINT NOT NULL REFERENCES public.curso(id_curso) ON DELETE RESTRICT,
  ano             INT NOT NULL,
  semestre_letivo INT NOT NULL CHECK (semestre_letivo IN (1,2)),
  turno           TEXT,
  codigo_turma    TEXT NOT NULL DEFAULT '',
  UNIQUE (id_disciplina, id_curso, ano, semestre_letivo, codigo_turma)
);

CREATE TABLE IF NOT EXISTS public.turma_professor (
  id_turma        BIGINT NOT NULL REFERENCES public.turma(id_turma) ON DELETE CASCADE,
  id_prof         BIGINT NOT NULL REFERENCES public.professor(id_prof) ON DELETE RESTRICT,
  papel           TEXT,
  PRIMARY KEY (id_turma, id_prof)
);

CREATE TABLE IF NOT EXISTS public.aula (
  id_aula         BIGSERIAL PRIMARY KEY,
  id_turma        BIGINT NOT NULL REFERENCES public.turma(id_turma) ON DELETE RESTRICT,
  id_lab          BIGINT NOT NULL REFERENCES public.laboratorio(id_lab) ON DELETE RESTRICT,
  data_aula       DATE NOT NULL,
  inicio_aula     TIME NOT NULL,
  fim_aula        TIME NOT NULL,
  observacoes     TEXT,
  CHECK (fim_aula > inicio_aula)
);

-- =========================================================
-- 3) ESTOQUE
-- =========================================================

CREATE TABLE IF NOT EXISTS public.estoque (
  id_estoque       BIGSERIAL PRIMARY KEY,
  id_lab           BIGINT NOT NULL REFERENCES public.laboratorio(id_lab) ON DELETE RESTRICT,
  data_atualizacao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (id_lab) -- 1 estoque por laboratório
);

CREATE TABLE IF NOT EXISTS public.item_estoque (
  id_item         BIGSERIAL PRIMARY KEY,
  nome_item       TEXT NOT NULL,
  unidade_medida  TEXT NOT NULL,
  tipo_controle   tipo_controle_enum NOT NULL,
  UNIQUE (nome_item, tipo_controle)
);

CREATE TABLE IF NOT EXISTS public.estoque_item (
  id_estoque        BIGINT NOT NULL REFERENCES public.estoque(id_estoque) ON DELETE CASCADE,
  id_item           BIGINT NOT NULL REFERENCES public.item_estoque(id_item) ON DELETE RESTRICT,
  quantidade_atual  NUMERIC(18,4) NOT NULL DEFAULT 0,
  PRIMARY KEY (id_estoque, id_item),
  CHECK (quantidade_atual >= 0)
);

-- =========================================================
-- 4) ESPECIALIZAÇÕES (T/D): EQUIPAMENTO, REAGENTE, CONSUMÍVEL
-- =========================================================

CREATE TABLE IF NOT EXISTS public.equipamento (
  id_item         BIGINT PRIMARY KEY REFERENCES public.item_estoque(id_item) ON DELETE CASCADE,
  data_compra     DATE,
  modelo          TEXT,
  fabricante      TEXT,
  status          TEXT,
  num_patrimonio  TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.reagente (
  id_item         BIGINT PRIMARY KEY REFERENCES public.item_estoque(id_item) ON DELETE CASCADE,
  forma_fisica    TEXT,
  risco           TEXT,
  data_validade   DATE NOT NULL,
  ncm             TEXT,
  cas             TEXT
);

CREATE TABLE IF NOT EXISTS public.consumivel (
  id_item         BIGINT PRIMARY KEY REFERENCES public.item_estoque(id_item) ON DELETE CASCADE,
  tipo_consumivel TEXT,
  descartavel     BOOLEAN NOT NULL DEFAULT TRUE
);

-- =========================================================
-- 5) AULA_ITEM (planejado/usado) - opcional e integrado
-- =========================================================

CREATE TABLE IF NOT EXISTS public.aula_item (
  id_aula        BIGINT NOT NULL REFERENCES public.aula(id_aula) ON DELETE CASCADE,
  id_item        BIGINT NOT NULL REFERENCES public.item_estoque(id_item) ON DELETE RESTRICT,
  qtd_planejada  NUMERIC(18,4) NOT NULL DEFAULT 0,
  qtd_usada      NUMERIC(18,4) NOT NULL DEFAULT 0,
  PRIMARY KEY (id_aula, id_item),
  CHECK (qtd_planejada >= 0),
  CHECK (qtd_usada >= 0)
);

-- =========================================================
-- 6) MOVIMENTAÇÕES (audit trail + ajuste +/-)
-- =========================================================

CREATE TABLE IF NOT EXISTS public.movimentacao_estoque (
  id_movimentacao   BIGSERIAL PRIMARY KEY,
  id_estoque        BIGINT NOT NULL,
  id_item           BIGINT NOT NULL,
  id_tec            BIGINT NOT NULL REFERENCES public.tecnico(id_tec) ON DELETE RESTRICT,
  id_aula           BIGINT REFERENCES public.aula(id_aula) ON DELETE SET NULL,
  tipo_movimentacao tipo_movimentacao_enum NOT NULL,
  direcao_ajuste    CHAR(1),
  data_movimentacao TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  qtd_movimentacao  NUMERIC(18,4) NOT NULL,
  observacao        TEXT,

  CHECK (qtd_movimentacao > 0),

  CHECK (
    (tipo_movimentacao = 'A' AND direcao_ajuste IN ('+','-'))
    OR
    (tipo_movimentacao <> 'A' AND direcao_ajuste IS NULL)
  ),

  CONSTRAINT fk_mov_estoque_item
    FOREIGN KEY (id_estoque, id_item)
    REFERENCES public.estoque_item(id_estoque, id_item)
    ON DELETE RESTRICT
);

-- =========================================================
-- 7) TRIGGERS: (A) T/D (Total e Disjunta) (B) Saldo
-- =========================================================

-- 7A) Disjunção + coerência tipo_controle x filha
CREATE OR REPLACE FUNCTION public.trg_check_tipo_filho()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_tipo tipo_controle_enum;
BEGIN
  SELECT tipo_controle INTO v_tipo
  FROM public.item_estoque
  WHERE id_item = NEW.id_item;

  IF TG_TABLE_NAME = 'equipamento' AND v_tipo <> 'A' THEN
    RAISE EXCEPTION 'Item % não é tipo A (equipamento). Tipo atual: %', NEW.id_item, v_tipo;
  ELSIF TG_TABLE_NAME = 'reagente' AND v_tipo <> 'B' THEN
    RAISE EXCEPTION 'Item % não é tipo B (reagente). Tipo atual: %', NEW.id_item, v_tipo;
  ELSIF TG_TABLE_NAME = 'consumivel' AND v_tipo <> 'C' THEN
    RAISE EXCEPTION 'Item % não é tipo C (consumível). Tipo atual: %', NEW.id_item, v_tipo;
  END IF;

  IF TG_TABLE_NAME <> 'equipamento' AND EXISTS (SELECT 1 FROM public.equipamento e WHERE e.id_item = NEW.id_item) THEN
    RAISE EXCEPTION 'Item % já cadastrado como equipamento. Especialização é disjunta.', NEW.id_item;
  END IF;

  IF TG_TABLE_NAME <> 'reagente' AND EXISTS (SELECT 1 FROM public.reagente r WHERE r.id_item = NEW.id_item) THEN
    RAISE EXCEPTION 'Item % já cadastrado como reagente. Especialização é disjunta.', NEW.id_item;
  END IF;

  IF TG_TABLE_NAME <> 'consumivel' AND EXISTS (SELECT 1 FROM public.consumivel c WHERE c.id_item = NEW.id_item) THEN
    RAISE EXCEPTION 'Item % já cadastrado como consumível. Especialização é disjunta.', NEW.id_item;
  END IF;

  RETURN NEW;
END$$;

DROP TRIGGER IF EXISTS check_tipo_equipamento ON public.equipamento;
CREATE TRIGGER check_tipo_equipamento
BEFORE INSERT OR UPDATE ON public.equipamento
FOR EACH ROW EXECUTE FUNCTION public.trg_check_tipo_filho();

DROP TRIGGER IF EXISTS check_tipo_reagente ON public.reagente;
CREATE TRIGGER check_tipo_reagente
BEFORE INSERT OR UPDATE ON public.reagente
FOR EACH ROW EXECUTE FUNCTION public.trg_check_tipo_filho();

DROP TRIGGER IF EXISTS check_tipo_consumivel ON public.consumivel;
CREATE TRIGGER check_tipo_consumivel
BEFORE INSERT OR UPDATE ON public.consumivel
FOR EACH ROW EXECUTE FUNCTION public.trg_check_tipo_filho();

-- Impede mudar tipo_controle se já existe filha conflitante
CREATE OR REPLACE FUNCTION public.trg_block_tipo_change_if_child()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.tipo_controle <> OLD.tipo_controle THEN
    IF EXISTS (SELECT 1 FROM public.equipamento e WHERE e.id_item = NEW.id_item) AND NEW.tipo_controle <> 'A' THEN
      RAISE EXCEPTION 'Não pode mudar tipo_controle do item %: existe registro em equipamento.', NEW.id_item;
    END IF;
    IF EXISTS (SELECT 1 FROM public.reagente r WHERE r.id_item = NEW.id_item) AND NEW.tipo_controle <> 'B' THEN
      RAISE EXCEPTION 'Não pode mudar tipo_controle do item %: existe registro em reagente.', NEW.id_item;
    END IF;
    IF EXISTS (SELECT 1 FROM public.consumivel c WHERE c.id_item = NEW.id_item) AND NEW.tipo_controle <> 'C' THEN
      RAISE EXCEPTION 'Não pode mudar tipo_controle do item %: existe registro em consumível.', NEW.id_item;
    END IF;
  END IF;
  RETURN NEW;
END$$;

DROP TRIGGER IF EXISTS block_tipo_change ON public.item_estoque;
CREATE TRIGGER block_tipo_change
BEFORE UPDATE OF tipo_controle ON public.item_estoque
FOR EACH ROW EXECUTE FUNCTION public.trg_block_tipo_change_if_child();

-- Totalidade (DEFERRABLE): no COMMIT, item deve ter filha correspondente ao tipo
CREATE OR REPLACE FUNCTION public.trg_check_totalidade_item_commit()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_tipo tipo_controle_enum;
  v_exists BOOLEAN;
BEGIN
  SELECT tipo_controle INTO v_tipo
  FROM public.item_estoque
  WHERE id_item = NEW.id_item;

  IF v_tipo = 'A' THEN
    SELECT EXISTS(SELECT 1 FROM public.equipamento WHERE id_item = NEW.id_item) INTO v_exists;
  ELSIF v_tipo = 'B' THEN
    SELECT EXISTS(SELECT 1 FROM public.reagente WHERE id_item = NEW.id_item) INTO v_exists;
  ELSE
    SELECT EXISTS(SELECT 1 FROM public.consumivel WHERE id_item = NEW.id_item) INTO v_exists;
  END IF;

  IF NOT v_exists THEN
    RAISE EXCEPTION 'Totalidade violada: item % do tipo % sem registro na tabela filha correspondente.', NEW.id_item, v_tipo;
  END IF;

  RETURN NEW;
END$$;

DROP TRIGGER IF EXISTS enforce_totalidade_item ON public.item_estoque;
CREATE CONSTRAINT TRIGGER enforce_totalidade_item
AFTER INSERT OR UPDATE OF tipo_controle ON public.item_estoque
DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION public.trg_check_totalidade_item_commit();

-- 7B) Saldo: aplica movimentação e bloqueia negativo
CREATE OR REPLACE FUNCTION public.trg_apply_movimentacao_saldo()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_delta NUMERIC(18,4);
  v_saldo_atual NUMERIC(18,4);
BEGIN
  IF NEW.tipo_movimentacao = 'E' THEN
    v_delta := NEW.qtd_movimentacao;

  ELSIF NEW.tipo_movimentacao = 'S' THEN
    v_delta := -NEW.qtd_movimentacao;

  ELSE -- 'A'
    IF NEW.direcao_ajuste = '+' THEN
      v_delta := NEW.qtd_movimentacao;
    ELSIF NEW.direcao_ajuste = '-' THEN
      v_delta := -NEW.qtd_movimentacao;
    ELSE
      RAISE EXCEPTION 'Ajuste exige direcao_ajuste (+ ou -).';
    END IF;
  END IF;

  SELECT quantidade_atual
  INTO v_saldo_atual
  FROM public.estoque_item
  WHERE id_estoque = NEW.id_estoque
    AND id_item = NEW.id_item
  FOR UPDATE;

  IF v_saldo_atual + v_delta < 0 THEN
    RAISE EXCEPTION
      'Saldo insuficiente | estoque=% item=% saldo=% delta=%',
      NEW.id_estoque, NEW.id_item, v_saldo_atual, v_delta;
  END IF;

  UPDATE public.estoque_item
  SET quantidade_atual = quantidade_atual + v_delta
  WHERE id_estoque = NEW.id_estoque
    AND id_item = NEW.id_item;

  UPDATE public.estoque
  SET data_atualizacao = NOW()
  WHERE id_estoque = NEW.id_estoque;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS apply_mov_saldo ON public.movimentacao_estoque;
CREATE TRIGGER apply_mov_saldo
AFTER INSERT ON public.movimentacao_estoque
FOR EACH ROW
EXECUTE FUNCTION public.trg_apply_movimentacao_saldo();

-- =========================================================
-- 8) ÍNDICES (performance)
-- =========================================================
CREATE INDEX IF NOT EXISTS idx_mov_estoque_data ON public.movimentacao_estoque (id_estoque, data_movimentacao DESC);
CREATE INDEX IF NOT EXISTS idx_mov_item_data    ON public.movimentacao_estoque (id_item, data_movimentacao DESC);
CREATE INDEX IF NOT EXISTS idx_aula_turma_data  ON public.aula (id_turma, data_aula);
CREATE INDEX IF NOT EXISTS idx_aula_lab_data    ON public.aula (id_lab, data_aula);

-- =========================================================
-- 9) RLS (Supabase) + POLICIES "market-friendly"
-- =========================================================
-- Nota: Em produção, você normalmente restringe mais.
-- Aqui: authenticated pode ler/escrever; anon só leitura em tabelas "catálogo".

-- Habilita RLS
ALTER TABLE public.tecnico             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tecnico_email       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tecnico_telefone    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.laboratorio         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_email           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gerencia            ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.curso               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disciplina          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matriz_curricular   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.professor           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turma               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turma_professor     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aula                ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.estoque             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.item_estoque        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.estoque_item        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipamento         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reagente            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumivel          ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.aula_item           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.movimentacao_estoque ENABLE ROW LEVEL SECURITY;

-- Remove policies antigas (idempotência)
DO $$
DECLARE
  pol RECORD;
BEGIN
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND policyname LIKE 'p_%'
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I;', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END$$;

-- Helpers (authenticated full)
-- Técnico / Lab
CREATE POLICY p_tecnico_all ON public.tecnico
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_tecnico_email_all ON public.tecnico_email
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_tecnico_tel_all ON public.tecnico_telefone
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_laboratorio_all ON public.laboratorio
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_lab_email_all ON public.lab_email
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_gerencia_all ON public.gerencia
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- Acadêmico
CREATE POLICY p_curso_all ON public.curso
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_disciplina_all ON public.disciplina
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_matriz_all ON public.matriz_curricular
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_professor_all ON public.professor
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_turma_all ON public.turma
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_turma_prof_all ON public.turma_professor
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_aula_all ON public.aula
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- Estoque
CREATE POLICY p_estoque_all ON public.estoque
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_item_all ON public.item_estoque
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_estoque_item_all ON public.estoque_item
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_equip_all ON public.equipamento
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_reag_all ON public.reagente
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_cons_all ON public.consumivel
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_aula_item_all ON public.aula_item
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

CREATE POLICY p_mov_all ON public.movimentacao_estoque
  FOR ALL TO authenticated
  USING (true) WITH CHECK (true);

-- ANON: leitura somente de tabelas "catálogo" (ajuste conforme seu app)
CREATE POLICY p_curso_read_anon ON public.curso
  FOR SELECT TO anon
  USING (true);

CREATE POLICY p_disciplina_read_anon ON public.disciplina
  FOR SELECT TO anon
  USING (true);

CREATE POLICY p_item_read_anon ON public.item_estoque
  FOR SELECT TO anon
  USING (true);

COMMIT;
