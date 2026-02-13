import { notFound, redirect } from "next/navigation";

export type FeedbackKind = "error" | "message";

export function withFeedback(path: string, kind: FeedbackKind, message: string) {
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}${kind}=${encodeURIComponent(message)}`;
}

export function redirectWithFeedback(
  path: string,
  kind: FeedbackKind,
  message: string,
): never {
  redirect(withFeedback(path, kind, message));
}

export function asNonEmptyString(value: FormDataEntryValue | null) {
  return String(value ?? "").trim();
}

export function asOptionalString(value: FormDataEntryValue | null) {
  const parsed = asNonEmptyString(value);
  return parsed.length > 0 ? parsed : null;
}

export function asPositiveInt(value: FormDataEntryValue | null, field: string) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`Valor inválido para ${field}.`);
  }

  return parsed;
}

export function asHexColor(
  value: FormDataEntryValue | null,
  field = "cor",
  fallback = "#111111",
) {
  const parsed = asNonEmptyString(value).toUpperCase();

  if (!parsed) {
    return fallback;
  }

  if (!/^#[0-9A-F]{6}$/.test(parsed)) {
    throw new Error(`Valor inválido para ${field}.`);
  }

  return parsed;
}

export function parseIdTokenFromLookup(value: string | null | undefined) {
  const raw = String(value ?? "").trim();
  if (!raw) {
    return null;
  }

  if (/^\d+$/.test(raw)) {
    const parsed = Number(raw);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
  }

  const match = raw.match(/#\s*(\d+)/);
  if (!match) {
    return null;
  }

  const parsed = Number(match[1]);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }

  return parsed;
}

export function parseRouteId(value: string) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    notFound();
  }

  return parsed;
}
