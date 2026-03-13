export function parsePositiveIntParam(
  value: string | null | undefined,
  fallback: number,
) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

export function normalizePage(
  value: string | null | undefined,
  fallback = 1,
) {
  return parsePositiveIntParam(value, fallback);
}

export function normalizePageSize(
  value: string | null | undefined,
  fallback: number,
  max = 100,
) {
  return Math.min(parsePositiveIntParam(value, fallback), max);
}

export function getTotalCountFromRows<
  TRow extends {
    total_count?: number | string | null;
  },
>(rows: TRow[] | null | undefined) {
  const first = rows?.[0]?.total_count;
  const parsed = Number(first ?? 0);

  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

export function getTotalPages(totalCount: number, pageSize: number) {
  return Math.max(1, Math.ceil(totalCount / pageSize));
}
