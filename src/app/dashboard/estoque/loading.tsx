function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/70 ${className}`}
    />
  );
}

export default function EstoqueLoading() {
  return (
    <div className="space-y-6">
      <SkeletonBlock className="h-20" />
      <SkeletonBlock className="h-40" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {Array.from({ length: 5 }).map((_, index) => (
          <SkeletonBlock key={index} className="h-28" />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <SkeletonBlock className="h-80" />
        <SkeletonBlock className="h-96" />
      </div>
      <SkeletonBlock className="h-96" />
      <SkeletonBlock className="h-96" />
    </div>
  );
}
