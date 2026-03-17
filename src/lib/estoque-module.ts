import { buildTurmaBaseLabel } from "@/lib/turma-label";

export type OverviewRow = {
  item_count: number;
  labs_count: number;
  movimentacoes_mes: number;
  saldo_total: number | string;
  itens_sem_saldo: number;
  itens_criticos: number;
  id_item: number | null;
  nome_item: string | null;
  unidade_medida: string | null;
  tipo_controle: "A" | "B" | "C" | null;
  id_lab: number | null;
  nome_lab: string | null;
  quantidade_atual: number | string | null;
  alerta_tipo: string | null;
};

export type MovementRow = {
  id_movimentacao: number;
  data_movimentacao: string;
  tipo_movimentacao: "E" | "S" | "A";
  direcao_ajuste: string | null;
  qtd_movimentacao: number | string;
  observacao: string | null;
  origem_movimentacao: "manual" | "aula_sync";
  aula_snapshot: {
    label?: string | null;
  } | null;
  tecnico_nome: string | null;
  id_aula: number | null;
  aula_data: string | null;
  aula_inicio: string | null;
  id_turma: number | null;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  id_lab: number | null;
  nome_lab: string | null;
  id_item: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  total_count: number;
};

export type BalanceRow = {
  id_item: number;
  id_tec_criador: number;
  nome_item: string;
  unidade_medida: string;
  tipo_controle: "A" | "B" | "C";
  id_lab: number | null;
  nome_lab: string | null;
  quantidade_atual: number | string;
  total_count: number;
};

export type PendingSyncRow = {
  id_aula: number;
  id_lab: number;
  nome_lab: string;
  data_aula: string;
  inicio_aula: string;
  nome_item: string;
  unidade_medida: string;
  qtd_pendente: number | string;
  qtd_usada: number | string;
  qtd_sincronizada: number | string;
  id_turma: number | null;
  codigo_turma: string | null;
  ano: number | null;
  semestre_letivo: number | null;
  turno: string | null;
  disciplina_nome: string | null;
  total_count: number;
};

export type MovementTypeFilter = "all" | "E" | "S" | "A";
export type MovementOriginFilter = "all" | "manual" | "aula_sync";
export type BalanceTypeFilter = "all" | "A" | "B" | "C";
export type BalanceStockFilter = "all" | "positive" | "zero";
export type BalanceOrderFilter = "nome" | "saldo_desc" | "saldo_asc";

export function monthStartIso() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
}

export function formatDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
  }).format(new Date(`${value}T00:00:00`));
}

export function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 4,
  }).format(value);
}

export function itemTypeTag(tipo: "A" | "B" | "C") {
  if (tipo === "A") {
    return {
      label: "Equipamento",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    };
  }

  if (tipo === "B") {
    return {
      label: "Reagente",
      className:
        "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
    };
  }

  return {
    label: "Consumível",
    className:
      "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
  };
}

export function movementTag(tipo: "E" | "S" | "A", direcao: string | null) {
  if (tipo === "E") {
    return {
      label: "Entrada",
      className:
        "border-[color:var(--tone-success-border)] bg-[color:var(--tone-success-bg)] text-[color:var(--tone-success-fg)]",
    };
  }

  if (tipo === "S") {
    return {
      label: "Saída",
      className:
        "border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] text-[color:var(--tone-danger-fg)]",
    };
  }

  return {
    label: `Ajuste ${direcao ?? ""}`.trim(),
    className:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
  };
}

export function originTag(origem: "manual" | "aula_sync") {
  if (origem === "aula_sync") {
    return {
      label: "Sincronização da aula",
      className:
        "border-[color:var(--tone-info-border)] bg-[color:var(--tone-info-bg)] text-[color:var(--tone-info-fg)]",
    };
  }

  return {
    label: "Manual",
    className:
      "border-[color:var(--color-border)] bg-[color:var(--color-surface-muted)] text-[color:var(--color-muted)]",
  };
}

export function alertTag(alertType: string | null) {
  if (alertType === "zero") {
    return {
      label: "Sem saldo",
      className:
        "border-[color:var(--tone-danger-border)] bg-[color:var(--tone-danger-bg)] text-[color:var(--tone-danger-fg)]",
    };
  }

  return {
    label: "Saldo crítico",
    className:
      "border-[color:var(--tone-warning-border)] bg-[color:var(--tone-warning-bg)] text-[color:var(--tone-warning-fg)]",
  };
}

export function parseMovementType(value: string | undefined): MovementTypeFilter {
  if (value === "E" || value === "S" || value === "A") {
    return value;
  }

  return "all";
}

export function parseMovementOrigin(
  value: string | undefined,
): MovementOriginFilter {
  if (value === "manual" || value === "aula_sync") {
    return value;
  }

  return "all";
}

export function parseBalanceType(value: string | undefined): BalanceTypeFilter {
  if (value === "A" || value === "B" || value === "C") {
    return value;
  }

  return "all";
}

export function parseBalanceStock(
  value: string | undefined,
): BalanceStockFilter {
  if (value === "positive" || value === "zero") {
    return value;
  }

  return "all";
}

export function parseBalanceOrder(
  value: string | undefined,
): BalanceOrderFilter {
  if (value === "saldo_desc" || value === "saldo_asc") {
    return value;
  }

  return "nome";
}

export function parseIsoDate(value: string | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  return value;
}

export function resolveAulaLabel(row: MovementRow) {
  if (row.id_turma && row.codigo_turma) {
    return buildTurmaBaseLabel({
      codigo_turma: row.codigo_turma,
      ano: row.ano,
      semestre_letivo: row.semestre_letivo,
      turno: row.turno,
      disciplina: { nome: row.disciplina_nome },
      turma_professor: null,
    });
  }

  return row.aula_snapshot?.label ?? "Sem vínculo";
}
