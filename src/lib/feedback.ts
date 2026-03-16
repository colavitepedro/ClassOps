const criticalMessagePatterns = [
  /senha/i,
  /login/i,
  /conta/i,
  /sincron/i,
  /bloquead/i,
  /restrit/i,
  /exclu[ií]d/i,
  /desativad/i,
  /reativad/i,
  /preservad/i,
] as const;

export type FeedbackMessageMode = "hidden" | "critical" | "always";

export function normalizeFeedbackText(value: string | null | undefined) {
  const normalized = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();

  return normalized.length > 0 ? normalized : null;
}

export function isCriticalSystemMessage(value: string | null | undefined) {
  const text = normalizeFeedbackText(value);
  if (!text) {
    return false;
  }

  return criticalMessagePatterns.some((pattern) => pattern.test(text));
}

export function resolveVisibleFeedbackMessage(
  value: string | null | undefined,
  mode: FeedbackMessageMode,
) {
  const text = normalizeFeedbackText(value);

  if (!text || mode === "hidden") {
    return null;
  }

  if (mode === "always" || isCriticalSystemMessage(text)) {
    return text;
  }

  return null;
}
