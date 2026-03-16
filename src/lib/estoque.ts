export type StockTab = "overview" | "movements" | "balances";

export type StockLabValue = number | "all";

export type StockLabOption = {
  id_lab: number;
  nome_lab: string;
  local_lab: string | null;
};

type StockHrefInput = {
  tab?: StockTab;
  lab?: StockLabValue | null;
  params?: Record<
    string,
    string | number | boolean | null | undefined
  >;
};

const stockPath = "/dashboard/estoque";

export function parseStockTab(value: string | null | undefined): StockTab {
  if (value === "movements" || value === "balances") {
    return value;
  }

  return "overview";
}

export function parseStockLabValue(
  value: string | null | undefined,
): StockLabValue | null {
  const raw = String(value ?? "").trim();
  if (!raw) {
    return null;
  }

  if (raw === "all") {
    return "all";
  }

  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

export function parsePositivePage(value: string | null | undefined) {
  const parsed = Number(value ?? "1");
  if (!Number.isInteger(parsed) || parsed <= 1) {
    return 1;
  }
  return parsed;
}

export function getStockLabLabel(
  laboratorio: StockLabOption | null | undefined,
) {
  if (!laboratorio) {
    return "Laboratório";
  }

  if (laboratorio.local_lab?.trim()) {
    return `${laboratorio.nome_lab} · ${laboratorio.local_lab.trim()}`;
  }

  return laboratorio.nome_lab;
}

export function buildStockHref({ tab, lab, params }: StockHrefInput) {
  const searchParams = new URLSearchParams();

  if (tab) {
    searchParams.set("tab", tab);
  }

  if (lab === "all") {
    searchParams.set("lab", "all");
  } else if (typeof lab === "number" && lab > 0) {
    searchParams.set("lab", String(lab));
  }

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value === null || value === undefined) {
      return;
    }

    const normalized = String(value).trim();
    if (!normalized) {
      return;
    }

    searchParams.set(key, normalized);
  });

  return searchParams.size > 0
    ? `${stockPath}?${searchParams.toString()}`
    : stockPath;
}

export function buildStockQueryFromEntries(
  entries: Record<string, string | null | undefined>,
  overrides?: Record<string, string | null | undefined>,
) {
  const searchParams = new URLSearchParams();

  Object.entries(entries).forEach(([key, value]) => {
    if (!value) {
      return;
    }

    searchParams.set(key, value);
  });

  Object.entries(overrides ?? {}).forEach(([key, value]) => {
    if (!value) {
      searchParams.delete(key);
      return;
    }

    searchParams.set(key, value);
  });

  return searchParams.size > 0
    ? `${stockPath}?${searchParams.toString()}`
    : stockPath;
}
