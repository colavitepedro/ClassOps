export type TurmaLabelInput = {
  id_turma: number;
  codigo_turma: string | null;
  ano?: number | null;
  semestre_letivo?: number | null;
  turno?: string | null;
  disciplina?: { nome?: string | null } | null;
  turma_professor?:
    | Array<{ professor?: { nome?: string | null } | null }>
    | null;
};

export type TurmaLabelOptions = {
  includeProfessor?: boolean;
};

function normalize(value: string | null | undefined) {
  return String(value ?? "").trim();
}

export function buildTurmaBaseLabel(
  turma: Omit<TurmaLabelInput, "id_turma">,
  options: TurmaLabelOptions = {},
) {
  const disciplina = normalize(turma.disciplina?.nome) || "Sem disciplina";
  const codigoRaw = normalize(turma.codigo_turma);
  const codigo = codigoRaw ? `Turma ${codigoRaw}` : "Turma";

  const hasAno = typeof turma.ano === "number" && Number.isFinite(turma.ano);
  const hasSemestre =
    typeof turma.semestre_letivo === "number" &&
    Number.isFinite(turma.semestre_letivo);
  const term = hasAno && hasSemestre ? `${turma.ano}/${turma.semestre_letivo}` : "";

  const turno = normalize(turma.turno);
  const professor = options.includeProfessor
    ? normalize(turma.turma_professor?.[0]?.professor?.nome) || "Sem professor"
    : "";

  let label = `${disciplina} | ${codigo}`;
  if (term) label += ` (${term})`;
  if (turno) label += ` | ${turno}`;
  if (options.includeProfessor) label += ` | ${professor}`;

  return label;
}

export function buildTurmaLabelMap<T extends TurmaLabelInput>(
  turmas: T[],
  options: TurmaLabelOptions = {},
) {
  const baseLabels = turmas.map((turma) => buildTurmaBaseLabel(turma, options));
  const counts = new Map<string, number>();

  baseLabels.forEach((label) => {
    counts.set(label, (counts.get(label) ?? 0) + 1);
  });

  const labelMap = new Map<number, string>();
  turmas.forEach((turma, index) => {
    const base = baseLabels[index];
    const needsId = (counts.get(base) ?? 0) > 1;
    labelMap.set(turma.id_turma, needsId ? `#${turma.id_turma} - ${base}` : base);
  });

  return labelMap;
}
