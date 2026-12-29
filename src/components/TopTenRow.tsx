"use client";

import { useState } from "react";
import { ImageWithFallback } from "@/components/ImageWithFallback";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Film, Flame, Star, Tv } from "lucide-react";
import { useHorizontalStrip } from "@/hooks/useHorizontalStrip";
import { getMediaDisplayInfo, getTmdbImageUrl } from "@/lib/media";
import type { MediaItem } from "@/types/tmdb";

interface TopTenRowProps {
  allItems: MediaItem[];
  movieItems: MediaItem[];
  tvItems: MediaItem[];
  activeBrowseType: "all" | "movie" | "tv" | "upcoming";
}

type TopTenTab = "all" | "movie" | "tv";

export function TopTenRow({
  allItems,
  movieItems,
  tvItems,
  activeBrowseType,
}: TopTenRowProps) {
  const [selectedTab, setSelectedTab] = useState<TopTenTab | null>(null);

  const showTabs = activeBrowseType !== "movie" && activeBrowseType !== "tv";
  const effectiveTab: TopTenTab = showTabs
    ? selectedTab ?? "all"
    : activeBrowseType;

  const headingTitle =
    effectiveTab === "movie"
      ? "Top 10 Movies Today"
      : effectiveTab === "tv"
      ? "Top 10 Shows Today"
      : "Top 10 Today";

  const items =
    effectiveTab === "movie"
      ? movieItems
      : effectiveTab === "tv"
      ? tvItems
      : allItems;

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
    <section className="mb-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="flex items-center gap-2 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
            <Flame className="h-5 w-5 text-[var(--accent)]" />
            {headingTitle}
          </h2>

          {/* Quick switcher shown on Discover ("All") view; locked on Movies/TV tabs */}
          {showTabs && (
            <div className="flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "movie", label: "Movies" },
                  { id: "tv", label: "Shows" },
                ] as const
              ).map((tab) => {
                const active = effectiveTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSelectedTab(tab.id)}
                    className={`min-h-11 min-w-11 cursor-pointer rounded-full px-3.5 text-xs font-semibold transition ${
                      active
                        ? "bg-[var(--accent)] text-white shadow-sm"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Carousel Arrows */}
        <div className="hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => scrollByDirection(-1)}
            disabled={!canScrollLeft}
            aria-label="Scroll Top 10 left"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollByDirection(1)}
            disabled={!canScrollRight}
            aria-label="Scroll Top 10 right"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hotstar/Netflix-style Ranked Carousel (wheel, drag & arrow scrollable) */}
      <div
        ref={stripRef}
        onScroll={updateArrowState}
        onMouseDown={onMouseDown}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
        className="nf-shelf-track -mx-4 -mt-7 -mb-3 flex cursor-grab select-none gap-4 overflow-x-auto pl-4 pr-0 pt-10 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing after:block after:w-px after:shrink-0 sm:-mx-6 sm:gap-5 sm:pl-6 sm:pr-1 lg:-mx-8 lg:pl-8 lg:pr-3"
      >
        {items.slice(0, 10).map((item, idx) => {
          const rank = idx + 1;
          const { title, year, type } = getMediaDisplayInfo(item);
          const posterUrl = getTmdbImageUrl(item.poster_path, "w500");
          const href = type === "tv" ? `/tv/${item.id}` : `/movie/${item.id}`;
          const rating = item.vote_average ? item.vote_average.toFixed(1) : null;

          const isTen = rank === 10;

          return (
            <Link
              key={`top10-${effectiveTab}-${item.id}`}
              href={href}
              draggable={false}
              className={`nf-focus-group group relative flex shrink-0 flex-col focus-visible:z-20 focus-visible:outline-none ${
                isTen
                  ? "w-[192px] sm:w-[232px]"
                  : "w-[176px] sm:w-[212px]"
              }`}
            >
              {/* Poster + Rank Numeral layer (strictly separate from the title below) */}
              <div
                className={`relative ${
                  isTen ? "pl-14 sm:pl-[72px]" : "pl-10 sm:pl-[52px]"
                }`}
              >
                {/* Rank Numeral positioned BEHIND poster (z-0), blending with --bg-app */}
                <span
                  aria-hidden="true"
                  style={{
                    color: "var(--bg-app)",
                    WebkitTextStroke: "2px var(--text-muted)",
                  }}
                  className={`pointer-events-none absolute bottom-1 left-0 z-0 select-none font-black leading-[0.82] opacity-85 transition duration-300 group-hover:opacity-100 group-focus-visible:opacity-100 ${
                    isTen
                      ? "text-[66px] tracking-[-0.12em] sm:text-[86px]"
                      : "text-[88px] tracking-tight sm:text-[112px]"
                  }`}
                >
                  {rank}
                </span>

                {/* Poster Card in FRONT of the number (z-10) */}
                <div className="nf-card-focus-child relative z-10 aspect-[2/3] w-full overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-zinc-800 shadow-lg transition duration-200 ease-out group-hover:-translate-y-1 group-hover:border-[var(--accent)]/60 group-hover:shadow-[0_16px_32px_-12px_var(--accent-glow)]">
                  <ImageWithFallback
                    src={posterUrl}
                    alt={`#${rank} ${title}`}
                    fill
                    draggable={false}
                    sizes="(max-width: 640px) 140px, 168px"
                    className="object-cover transition duration-500 group-hover:scale-105"
                    fallback={
                      <div className="flex h-full w-full items-center justify-center text-zinc-400">
                        {type === "tv" ? (
                          <Tv className="h-8 w-8" />
                        ) : (
                          <Film className="h-8 w-8" />
                        )}
                      </div>
                    }
                  />

                  {rating && (
                    <span className="pointer-events-none absolute right-2.5 top-2.5 flex items-center gap-1 rounded-lg bg-black/75 px-2 py-0.5 text-[10px] font-semibold text-amber-400 backdrop-blur-md">
                      <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                      {rating}
                    </span>
                  )}
                </div>
              </div>

              {/* Title & Metadata Footer (clear of rank numeral) */}
              <div
                className={`mt-2.5 ${
                  isTen ? "pl-14 sm:pl-[72px]" : "pl-10 sm:pl-[52px]"
                }`}
              >
                <p className="line-clamp-1 text-xs font-semibold text-[var(--text-primary)] transition group-hover:text-[var(--accent)] sm:text-sm">
                  {title}
                </p>
                <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  {type === "tv" ? "Series" : "Movie"} · {year}
                </p>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
