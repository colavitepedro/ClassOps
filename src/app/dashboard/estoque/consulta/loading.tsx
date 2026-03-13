function SkeletonBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/70 ${className}`}
    />
  );
}

export default function EstoqueConsultaLoading() {
  return (
    <div className="space-y-6">
      <SkeletonBlock className="h-20" />
      <SkeletonBlock className="h-48" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <SkeletonBlock key={index} className="h-28" />
        ))}
      </div>
      <SkeletonBlock className="h-[34rem]" />
    </div>
  );
}
