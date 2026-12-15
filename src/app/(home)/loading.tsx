import { Loader2 } from "lucide-react";

export default function HomeLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Skeleton */}
      <div className="relative h-[280px] w-full animate-pulse overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] sm:h-[380px] md:h-[420px]">
        <div className="flex h-full items-center justify-center">
          <div className="flex items-center gap-2.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" />
            Loading NextFlix...
          </div>
        </div>
      </div>

      {/* Filter Bar Skeleton */}
      <div className="h-32 w-full animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]" />

      {/* Grid Skeleton */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {Array.from({ length: 10 }).map((_, idx) => (
          <div
            key={idx}
            className="aspect-[2/3] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
          />
        ))}
      </div>
    </div>
  );
}
