import { Loader2 } from "lucide-react";

export default function TvLoading() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6 lg:px-8">
      <div className="h-10 w-36 animate-pulse rounded-xl bg-[var(--bg-surface)]" />

      {/* Player Skeleton */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="h-14 border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60" />
        <div className="relative w-full bg-black pt-[56.25%]">
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-[var(--accent)]" />
            <p className="text-sm font-semibold text-zinc-300">
              Loading series & episodes...
            </p>
          </div>
        </div>
      </div>

      {/* Episodes Skeleton */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
        <div className="mb-4 h-7 w-40 animate-pulse rounded-lg bg-[var(--bg-elevated)]" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-52 animate-pulse rounded-xl bg-[var(--bg-elevated)]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
