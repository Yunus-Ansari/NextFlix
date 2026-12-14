import { Loader2 } from "lucide-react";

interface SkeletonProps {
  isTv?: boolean;
}

/**
 * Matches the split Details page layout (/movie/[id] and /tv/[id]) so route
 * transitions never flash the legacy combined player view.
 */
export function DetailsPageSkeleton({ isTv = false }: SkeletonProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <div className="h-[61px] border-b border-[var(--border-subtle)] bg-[var(--bg-nav)]" />

      <main className="mx-auto max-w-7xl space-y-8 px-4 pt-6 pb-24 sm:px-6 md:pb-10 lg:px-8">
        <div className="relative flex min-h-[480px] flex-col justify-between overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-8 md:min-h-[540px] lg:min-h-[590px] lg:p-10">
          <div className="h-9 w-36 animate-pulse rounded-full bg-[var(--bg-elevated)]" />

          <div className="grid grid-cols-1 items-end gap-5 pt-40 sm:pt-48 md:grid-cols-[235px_1fr] md:gap-7 md:pt-8 lg:grid-cols-[275px_1fr]">
            <div className="hidden aspect-[2/3] w-full animate-pulse rounded-2xl bg-[var(--bg-elevated)] md:block" />

            <div className="space-y-3 md:space-y-4">
              <div className="flex flex-wrap gap-2">
                <div className="h-6 w-20 animate-pulse rounded-full bg-[var(--accent-soft)]" />
                <div className="h-6 w-14 animate-pulse rounded-full bg-[var(--bg-elevated)]" />
                <div className="h-6 w-32 animate-pulse rounded-full bg-[var(--bg-elevated)]" />
              </div>

              <div className="h-9 w-2/3 animate-pulse rounded-xl bg-[var(--bg-elevated)] sm:h-11" />

              <div className="flex gap-1.5">
                <div className="h-6 w-16 animate-pulse rounded-full bg-[var(--bg-elevated)]" />
                <div className="h-6 w-20 animate-pulse rounded-full bg-[var(--bg-elevated)]" />
                <div className="h-6 w-16 animate-pulse rounded-full bg-[var(--bg-elevated)]" />
              </div>

              <div className="space-y-2">
                <div className="h-4 w-full max-w-2xl animate-pulse rounded bg-[var(--bg-elevated)]" />
                <div className="h-4 w-4/5 max-w-xl animate-pulse rounded bg-[var(--bg-elevated)]" />
              </div>

              <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:items-center">
                <div className="h-11 w-full animate-pulse rounded-2xl bg-[var(--accent-soft)] sm:h-12 sm:w-40" />
                <div className="grid grid-cols-3 gap-2 sm:flex">
                  <div className="h-11 animate-pulse rounded-2xl bg-[var(--bg-elevated)] sm:w-28" />
                  <div className="h-11 animate-pulse rounded-2xl bg-[var(--bg-elevated)] sm:w-28" />
                  <div className="h-11 animate-pulse rounded-2xl bg-[var(--bg-elevated)] sm:w-24" />
                </div>
              </div>
            </div>
          </div>
        </div>

        {isTv && (
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="h-7 w-40 animate-pulse rounded-lg bg-[var(--bg-elevated)]" />
              <div className="h-9 w-32 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-44 animate-pulse rounded-2xl bg-[var(--bg-elevated)]"
                />
              ))}
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div className="h-7 w-44 animate-pulse rounded-lg bg-[var(--bg-elevated)]" />
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4 md:grid-cols-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[2/3] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              />
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * Matches the distraction-free Watch page layout (/movie/[id]/watch and
 * /tv/[id]/watch) including mobile top-navbar hiding and 16:9 stage.
 */
export function WatchPageSkeleton({ isTv = false }: SkeletonProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-app)]">
      <div className="hidden h-[61px] border-b border-[var(--border-subtle)] bg-[var(--bg-nav)] md:block" />

      <main className="mx-auto max-w-7xl space-y-5 px-4 pt-0 pb-24 sm:space-y-6 sm:px-6 md:pt-4 md:pb-10 lg:px-8">
        <div
          style={{ paddingTop: "env(safe-area-inset-top)" }}
          className="-mx-4 overflow-hidden border-y border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl sm:mx-0 sm:rounded-2xl sm:border"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3 py-2.5 sm:px-4">
            <div className="h-10 w-20 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
            <div className="flex items-center gap-2">
              <div className="h-10 w-32 animate-pulse rounded-xl bg-[var(--bg-elevated)]" />
              <div className="h-10 w-10 animate-pulse rounded-xl bg-[var(--bg-elevated)] sm:w-24" />
            </div>
          </div>

          <div className="mx-auto w-full max-w-[calc(82vh*16/9)] bg-black">
            <div className="relative w-full pt-[56.25%]">
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <Loader2 className="h-9 w-9 animate-spin text-[var(--accent)]" />
                <p className="text-xs font-semibold text-zinc-300 sm:text-sm">
                  {isTv ? "Loading episode player..." : "Loading player..."}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
          <div className="space-y-3">
            <div className="h-6 w-56 animate-pulse rounded-lg bg-[var(--bg-elevated)]" />
            <div className="h-4 w-full max-w-2xl animate-pulse rounded bg-[var(--bg-elevated)]" />
            <div className="flex flex-wrap gap-2 pt-1">
              <div className="h-10 w-28 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
              <div className="h-10 w-24 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
              <div className="h-10 w-24 animate-pulse rounded-2xl bg-[var(--bg-elevated)]" />
            </div>
          </div>
        </div>

        {isTv && (
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:p-6">
            <div className="mb-3 h-6 w-36 animate-pulse rounded-lg bg-[var(--bg-elevated)]" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-40 animate-pulse rounded-2xl bg-[var(--bg-elevated)]"
                />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
