"use client";

import { useSearchParams } from "next/navigation";

import { normalizeFeedbackText, resolveVisibleFeedbackMessage } from "@/lib/feedback";

export function AuthFeedbackBanner() {
  const params = useSearchParams();
  const message = resolveVisibleFeedbackMessage(params.get("message"), "always");
  const error = normalizeFeedbackText(params.get("error"));

  if (!message && !error) {
    return null;
  }

  return (
    <div className="mt-5 space-y-2">
      {message ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-fg)] shadow-sm"
        >
          <span className="font-medium text-[color:var(--tone-info-fg)]">
            Confirmação:
          </span>{" "}
          {message}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-[var(--radius-lg)] border border-[color:var(--tone-danger-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-fg)] shadow-sm"
        >
          <span className="font-medium text-[color:var(--tone-danger-fg)]">
            Atenção:
          </span>{" "}
          {error}
        </div>
      ) : null}
    </div>
  );
}
