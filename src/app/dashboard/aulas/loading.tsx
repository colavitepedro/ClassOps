function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/70 ${className}`}
    />
  );
}

export default function AulasLoading() {
  return (
    <div className="space-y-6">
      <SkeletonBlock className="h-20" />
      <SkeletonBlock className="h-56" />
      <SkeletonBlock className="h-[28rem]" />
      <SkeletonBlock className="h-80" />
    </div>
  );
}
