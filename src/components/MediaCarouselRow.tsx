"use client";

import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MediaCard } from "@/components/MediaCard";
import { useHorizontalStrip } from "@/hooks/useHorizontalStrip";
import type { MediaItem } from "@/types/tmdb";

interface MediaCarouselRowProps {
  title: string;
  eyebrow?: string;
  subtitle?: string;
  icon?: ReactNode;
  items: MediaItem[];
  todayIso: string;
  keyPrefix: string;
  actionLabel?: string;
  mobileActionLabel?: string;
  onAction?: () => void;
}

/**
 * Reusable horizontal carousel row for MediaCard shelves (Trending, Upcoming,
 * Because You Watched) supporting mouse wheel, click-and-drag, and arrow buttons.
 */
export function MediaCarouselRow({
  title,
  eyebrow,
  subtitle,
  icon,
  items,
  todayIso,
  keyPrefix,
  actionLabel,
  mobileActionLabel,
  onAction,
}: MediaCarouselRowProps) {
  const {
    stripRef,
    canScrollLeft,
    canScrollRight,
    updateArrowState,
    onMouseDown,
    onClickCapture,
    scrollByDirection,
  } = useHorizontalStrip(items.length);

  if (items.length === 0) return null;

  return (
    <section className="my-8">
      <div className="mb-4 flex items-start justify-between gap-3 sm:items-center">
        <div className="min-w-0">
          {eyebrow && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
              {icon}
              <span>{eyebrow}</span>
            </p>
          )}
          <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            {!eyebrow && icon}
            <span className="truncate">{title}</span>
          </h2>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[var(--text-muted)]">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="cursor-pointer whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              {mobileActionLabel ? (
                <>
                  <span className="sm:hidden">{mobileActionLabel}</span>
                  <span className="hidden sm:inline">{actionLabel}</span>
                </>
              ) : (
                actionLabel
              )}
            </button>
          )}

          <div className="hidden items-center gap-1.5 sm:flex">
            <button
              type="button"
              onClick={() => scrollByDirection(-1)}
              disabled={!canScrollLeft}
              aria-label={`Scroll ${title} left`}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDirection(1)}
              disabled={!canScrollRight}
              aria-label={`Scroll ${title} right`}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={stripRef}
        onScroll={updateArrowState}
        onMouseDown={onMouseDown}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className="flex cursor-grab select-none gap-3.5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing sm:gap-4"
      >
        {items.map((item) => (
          <div
            key={`${keyPrefix}-${item.media_type ?? "media"}-${item.id}`}
            className="w-[155px] shrink-0 sm:w-[190px]"
          >
            <MediaCard item={item} todayIso={todayIso} />
          </div>
        ))}
      </div>
    </section>
  );
}
