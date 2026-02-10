export type TecnicoLabelInput = {
  id_tec: number;
  nome_tec?: string | null;
};

function normalize(value: string | null | undefined) {
  return String(value ?? "").trim();
}

export function buildTecnicoLabelMap<T extends TecnicoLabelInput>(tecnicos: T[]) {
  const baseNames = tecnicos.map((tecnico) => normalize(tecnico.nome_tec));
  const counts = new Map<string, number>();

  baseNames.forEach((name) => {
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });

  const labelMap = new Map<number, string>();
  tecnicos.forEach((tecnico, index) => {
    const base = baseNames[index] || "Sem nome";
    const needsId = (counts.get(baseNames[index] ?? "") ?? 0) > 1;
    labelMap.set(tecnico.id_tec, needsId ? `${base} (#${tecnico.id_tec})` : base);
  });

  return labelMap;
}

