"use client";

import { ImageWithFallback } from "@/components/ImageWithFallback";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Film,
  History,
  Play,
  PlayCircle,
  Tv,
} from "lucide-react";
import type { ContinueWatchingItem } from "@/hooks/useBecauseYouWatched";
import { useHorizontalStrip } from "@/hooks/useHorizontalStrip";
import { getTmdbImageUrl } from "@/lib/media";

interface ContinueWatchingRowProps {
  items: ContinueWatchingItem[];
}

function formatRemainingTime(remainingSeconds: number): string {
  if (remainingSeconds < 60) return `${Math.max(1, Math.round(remainingSeconds))}s left`;
  const totalMinutes = Math.round(remainingSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes}m left`;
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`;
}

export function ContinueWatchingRow({ items }: ContinueWatchingRowProps) {
  const activeItems = items.filter((item) => {
    if (
      typeof item.durationSeconds === "number" &&
      item.durationSeconds > 0 &&
      typeof item.progressSeconds === "number" &&
      item.progressSeconds > 0
    ) {
      return item.progressSeconds / item.durationSeconds < 0.92;
    }
    return true;
  });

  const {
    stripRef,
    canScrollLeft,
    canScrollRight,
    updateArrowState,
    onMouseDown,
    onClickCapture,
    scrollByDirection,
  } = useHorizontalStrip(activeItems.length);

  if (activeItems.length === 0) return null;

  return (
    <section className="my-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
          <PlayCircle className="h-5 w-5 shrink-0 text-[var(--accent)]" />
          <span>Continue Watching</span>
        </h2>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/history"
            className="flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            <History className="h-3.5 w-3.5 text-[var(--accent)]" />
            <span className="sm:hidden">History</span>
            <span className="hidden sm:inline">Full History</span>
          </Link>

          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByDirection(-1)}
              disabled={!canScrollLeft}
              aria-label="Scroll Continue Watching left"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDirection(1)}
              disabled={!canScrollRight}
              aria-label="Scroll Continue Watching right"
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Sleek Hotstar-style 16:9 Resume Cards (clean image + bottom-left play + caption below) */}
      <div
        ref={stripRef}
        onScroll={updateArrowState}
        onMouseDown={onMouseDown}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className="nf-shelf-track -mx-4 -mt-7 -mb-3 flex cursor-grab select-none gap-3.5 overflow-x-auto pl-4 pr-0.5 pt-10 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing after:block after:w-px after:shrink-0 sm:-mx-6 sm:gap-4 sm:pl-6 sm:pr-2 lg:-mx-8 lg:pl-8 lg:pr-4"
      >
        {activeItems.map((item) => {
          const isTv = item.mediaType === "tv";
          const hasDuration =
            typeof item.durationSeconds === "number" && item.durationSeconds > 0;
          const rawProgress =
            typeof item.progressSeconds === "number" && item.progressSeconds >= 0
              ? item.progressSeconds
              : 0;
          const hasRealProgress = hasDuration && rawProgress > 0;
          const progressPercent = hasRealProgress
            ? Math.min(100, Math.max(4, Math.round((rawProgress / item.durationSeconds!) * 100)))
            : 0;
          const isFinished = hasRealProgress && progressPercent >= 92;
          const resumeSec =
            hasRealProgress && !isFinished && rawProgress >= 10
              ? Math.floor(rawProgress)
              : undefined;

          const baseHref = isTv
            ? `/tv/${item.tmdbId}/watch?s=${item.season ?? 1}&e=${item.episode ?? 1}`
            : `/movie/${item.tmdbId}/watch`;
          const href = resumeSec
            ? `${baseHref}${isTv ? "&" : "?"}t=${resumeSec}`
            : baseHref;

          const imageUrl =
            getTmdbImageUrl(item.backdropPath, "w780") ||
            getTmdbImageUrl(item.posterPath, "w500");

          const timeLeftLabel = hasRealProgress
            ? isFinished
              ? "Watched"
              : formatRemainingTime(Math.max(0, item.durationSeconds! - rawProgress))
            : null;

          const baseMeta = isTv
            ? `${item.isNextEpisode ? "Up Next · " : ""}S${item.season ?? 1} E${
                item.episode ?? 1
              }${item.episodeTitle ? ` · ${item.episodeTitle}` : ""}`
            : isFinished
            ? "Watch Again"
            : "Resume Movie";

          const resumeMeta =
            timeLeftLabel && !isFinished
              ? `${baseMeta} · ${timeLeftLabel}`
              : baseMeta;

          return (
            <Link
              key={`cw-${item.mediaType}-${item.tmdbId}`}
              href={href}
              draggable={false}
              className="nf-focus-group group relative flex w-[228px] shrink-0 flex-col focus-visible:z-20 focus-visible:outline-none sm:w-[272px]"
            >
              <div className="nf-card-focus-child relative aspect-video w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-zinc-900 shadow-lg transition duration-200 ease-out group-hover:-translate-y-1 group-hover:border-[var(--accent)]/60 group-hover:shadow-[0_16px_32px_-12px_var(--accent-glow)]">
                <ImageWithFallback
                  src={imageUrl}
                  alt={item.title}
                  fill
                  draggable={false}
                  sizes="(max-width: 640px) 228px, 272px"
                  className="object-cover transition duration-500 group-hover:scale-105"
                  fallback={
                    <div className="flex h-full w-full items-center justify-center text-zinc-500">
                      {isTv ? (
                        <Tv className="h-8 w-8" />
                      ) : (
                        <Film className="h-8 w-8" />
                      )}
                    </div>
                  }
                />

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

                {/* Clean bottom-left Play button like Hotstar Continue Watching */}
                <span className="pointer-events-none absolute bottom-3 left-3 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-black shadow-md transition duration-300 group-hover:scale-110 group-hover:bg-[var(--accent)] group-hover:text-white">
                  <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                </span>

                {/* Progress bar along bottom (real percentage when saved, subtle starter tick otherwise) */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1 bg-white/25">
                  <div
                    className={`h-full rounded-r-full transition-[width] duration-300 ${
                      hasRealProgress
                        ? "bg-[var(--accent)]"
                        : "bg-[var(--accent)]/60"
                    }`}
                    style={{
                      width: `${
                        hasRealProgress
                          ? isFinished
                            ? 100
                            : progressPercent
                          : 6
                      }%`,
                    }}
                  />
                </div>
              </div>

              <div className="mt-2 px-0.5">
                <h3 className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)] transition group-hover:text-[var(--accent)]">
                  {item.title}
                </h3>
                <p className="mt-0.5 line-clamp-1 text-xs text-[var(--text-muted)]">
                  {resumeMeta}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
