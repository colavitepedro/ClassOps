import {
  resolveVisibleFeedbackMessage,
  normalizeFeedbackText,
  type FeedbackMessageMode,
} from "@/lib/feedback";

interface FeedbackBannerProps {
  error?: string;
  message?: string;
  messageMode?: FeedbackMessageMode;
}

export function FeedbackBanner({
  error,
  message,
  messageMode = "critical",
}: FeedbackBannerProps) {
  const visibleError = normalizeFeedbackText(error);
  const visibleMessage = resolveVisibleFeedbackMessage(message, messageMode);

  if (!visibleError && !visibleMessage) {
    return null;
  }

  return (
    <div className="space-y-2">
      {visibleMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[var(--radius-lg)] border border-[color:var(--tone-info-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-fg)] shadow-sm"
        >
          <span className="font-medium text-[color:var(--tone-info-fg)]">
            Confirmação importante:
          </span>{" "}
          {visibleMessage}
        </div>
      ) : null}
      {visibleError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-[var(--radius-lg)] border border-[color:var(--tone-danger-border)] bg-[color:var(--color-surface)] px-4 py-3 text-sm text-[color:var(--color-fg)] shadow-sm"
        >
          <span className="font-medium text-[color:var(--tone-danger-fg)]">
            Atenção:
          </span>{" "}
          {visibleError}
        </div>
      ) : null}
    </div>
  );
}
