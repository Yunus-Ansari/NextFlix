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
  highlighted?: boolean;
  badgeText?: string;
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
  highlighted = false,
  badgeText,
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
    <section
      className={
        highlighted
          ? "nf-shelf-perf relative my-8 overflow-hidden rounded-[28px] border border-[var(--accent)]/35 bg-gradient-to-br from-[var(--accent-soft)] via-[var(--bg-surface)]/80 to-transparent p-4 shadow-[0_20px_50px_-24px_var(--accent-glow)] sm:p-6"
          : "nf-shelf-perf my-8"
      }
    >
      <div className="mb-4 flex items-start justify-between gap-3 sm:items-center">
        <div className="min-w-0">
          {eyebrow && (
            <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-muted)]">
              {icon}
              <span>{eyebrow}</span>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
              {!eyebrow && icon}
              <span className="truncate">{title}</span>
            </h2>
            {badgeText && (
              <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white shadow-[0_4px_14px_-2px_var(--accent-glow)]">
                {badgeText}
              </span>
            )}
          </div>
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
              className="min-h-11 cursor-pointer whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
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
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDirection(1)}
              disabled={!canScrollRight}
              aria-label={`Scroll ${title} right`}
              className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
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
        className={`nf-shelf-track -mx-4 -mt-7 -mb-3 flex cursor-grab select-none gap-3.5 overflow-x-auto pl-4 pr-0.5 pt-10 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing after:block after:w-px after:shrink-0 sm:-mx-6 sm:gap-4 sm:pl-6 sm:pr-2 ${
          highlighted ? "" : "lg:-mx-8 lg:pl-8 lg:pr-4"
        }`}
      >
        {items.map((item) => (
          <div
            key={`${keyPrefix}-${item.media_type ?? "media"}-${item.id}`}
            className="w-[155px] shrink-0 sm:w-[190px]"
          >
            <MediaCard
              item={item}
              todayIso={todayIso}
              sizes="(max-width: 639px) 155px, 190px"
            />
          </div>
        ))}
      </div>
    </section>
  );
}
