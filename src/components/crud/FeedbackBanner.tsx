interface FeedbackBannerProps {
  error?: string;
  message?: string;
}

export function FeedbackBanner({ error, message }: FeedbackBannerProps) {
  if (!error && !message) {
    return null;
  }

  return (
    <div className="space-y-3">
      {message ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-[var(--radius-lg)] border border-[color:var(--color-success)]/30 bg-[color:var(--color-success)]/10 px-4 py-3 text-sm text-[color:var(--color-success)]"
        >
          {message}
        </div>
      ) : null}
      {error ? (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-[var(--radius-lg)] border border-[color:var(--color-danger)]/30 bg-[color:var(--color-danger)]/10 px-4 py-3 text-sm text-[color:var(--color-danger)]"
        >
          {error}
        </div>
      ) : null}
    </div>
  );
}
