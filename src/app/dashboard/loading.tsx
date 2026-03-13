function SkeletonCard({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-[var(--radius-lg)] border border-[color:var(--color-border)] bg-[color:var(--color-surface)]/70 ${className}`}
    />
  );
}

export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <SkeletonCard className="h-48 p-6" />
      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <SkeletonCard className="h-72 p-6" />
        <div className="space-y-6">
          <SkeletonCard className="h-40 p-6" />
          <SkeletonCard className="h-52 p-6" />
        </div>
      </div>
    </div>
  );
}
