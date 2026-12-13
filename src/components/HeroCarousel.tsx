"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ChevronRight,
  Info,
  Loader2,
  Play,
  Sparkles,
  Star,
} from "lucide-react";
import { WatchlistButton } from "@/components/WatchlistButton";
import {
  formatReleaseDate,
  getMediaDisplayInfo,
  getTmdbImageUrl,
  isMediaUnreleased,
} from "@/lib/media";
import type { MediaItem } from "@/types/tmdb";

interface HeroCarouselProps {
  slides: MediaItem[];
  todayIso: string;
  browseType: "all" | "movie" | "tv" | "upcoming";
  loading?: boolean;
  watchlistKeys?: Set<string>;
}

export function HeroCarousel({
  slides,
  todayIso,
  browseType,
  loading = false,
  watchlistKeys,
}: HeroCarouselProps) {
  const [desktopIndex, setDesktopIndex] = useState(0);
  const [mobileIndex, setMobileIndex] = useState(0);
  const [dragDx, setDragDx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [lastDirection, setLastDirection] = useState<-1 | 1>(1);
  const [paused, setPaused] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const deckContainerRef = useRef<HTMLDivElement>(null);

  const count = slides.length;
  const safeDesktopIndex = count > 0 ? desktopIndex % count : 0;
  const safeMobileIndex = count > 0 ? mobileIndex % count : 0;

  // Prevent browser horizontal viewport pan/overscroll while swiping the mobile deck
  useEffect(() => {
    const deck = deckContainerRef.current;
    if (!deck) return;

    function onNativeTouchMove(e: TouchEvent) {
      const start = touchStartRef.current;
      if (!start || e.touches.length === 0) return;
      const dx = e.touches[0].clientX - start.x;
      const dy = e.touches[0].clientY - start.y;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 8) {
        e.preventDefault();
      }
    }

    deck.addEventListener("touchmove", onNativeTouchMove, { passive: false });
    return () => deck.removeEventListener("touchmove", onNativeTouchMove);
  }, []);

  // Auto-rotate desktop spotlight every 6.5s when not hovered
  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = setInterval(() => {
      setDesktopIndex((prev) => (prev + 1) % count);
    }, 6500);
    return () => clearInterval(timer);
  }, [count, paused]);

  if (count === 0) return null;

  function stepMobile(delta: -1 | 1) {
    setLastDirection(delta);
    setMobileIndex((prev) => (prev + delta + count) % count);
  }

  function handleTouchStart(e: React.TouchEvent<HTMLDivElement>) {
    if (count <= 1) return;
    const touch = e.touches[0];
    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    };
    setIsDragging(true);
  }

  function handleTouchMove(e: React.TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    if (!start) return;
    const dx = e.touches[0].clientX - start.x;
    const dy = e.touches[0].clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy)) {
      setDragDx(Math.max(-160, Math.min(160, dx)));
    }
  }

  function handleTouchEnd() {
    const start = touchStartRef.current;
    const elapsed = start ? Date.now() - start.time : 999;
    const isQuickFlick = elapsed < 250 && Math.abs(dragDx) > 22;

    if (dragDx < -42 || (isQuickFlick && dragDx < 0)) {
      stepMobile(1);
    } else if (dragDx > 42 || (isQuickFlick && dragDx > 0)) {
      stepMobile(-1);
    }
    touchStartRef.current = null;
    setDragDx(0);
    setIsDragging(false);
  }

  const activeDesktopSlide = slides[safeDesktopIndex];
  const desktopInfo = getMediaDisplayInfo(activeDesktopSlide);
  const desktopUnreleased = isMediaUnreleased(activeDesktopSlide, todayIso);
  const desktopBackdrop = getTmdbImageUrl(
    activeDesktopSlide.backdrop_path,
    "w1280"
  );
  const desktopHref =
    desktopInfo.type === "tv"
      ? `/tv/${activeDesktopSlide.id}`
      : `/movie/${activeDesktopSlide.id}`;

  return (
    <section className="mb-6 sm:mb-8">
      {/* ================= MOBILE: Hotstar-Style Stacked Swipeable Card Deck ================= */}
      <div className="sm:hidden">
        <div
          ref={deckContainerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="relative h-[420px] w-full touch-pan-y select-none overflow-hidden rounded-[28px] pr-7"
        >
          {slides.map((slide, idx) => {
            const offset = (idx - safeMobileIndex + count) % count;
            if (offset > 2 && offset < count - 1) return null;

            const info = getMediaDisplayInfo(slide);
            const unreleased = isMediaUnreleased(slide, todayIso);
            const cardImage =
              getTmdbImageUrl(slide.poster_path, "w780") ||
              getTmdbImageUrl(slide.backdrop_path, "w780");
            const href =
              info.type === "tv" ? `/tv/${slide.id}` : `/movie/${slide.id}`;

            const dragProgress = Math.min(1, Math.abs(dragDx) / 140);
            const isFront = offset === 0;
            const isOutgoing = offset === count - 1;

            let transformStr = "translate3d(24px, 0, 0) scale(0.9)";
            let zIndex = 10;
            let opacity = 0.6;

            if (isFront) {
              const tilt = dragDx * 0.035;
              transformStr = `translate3d(${dragDx}px, 0, 0) rotate(${tilt}deg) scale(${
                1 - dragProgress * 0.03
              })`;
              zIndex = 30;
              opacity = 1 - dragProgress * 0.15;
            } else if (offset === 1) {
              const x = 14 * (1 - dragProgress);
              const s = 0.95 + 0.05 * dragProgress;
              transformStr = `translate3d(${x}px, 0, 0) scale(${s})`;
              zIndex = 20;
              opacity = 0.85 + 0.15 * dragProgress;
            } else if (offset === 2) {
              const x = 24 - 10 * dragProgress;
              const s = 0.9 + 0.05 * dragProgress;
              transformStr = `translate3d(${x}px, 0, 0) scale(${s})`;
              zIndex = 10;
              opacity = 0.6 + 0.25 * dragProgress;
            } else if (isOutgoing) {
              transformStr =
                lastDirection === 1
                  ? "translate3d(-108%, 0, 0) rotate(-4deg) scale(0.94)"
                  : "translate3d(14px, 0, 0) scale(0.95)";
              zIndex = lastDirection === 1 ? 25 : 0;
              opacity = 0;
            }

            return (
              <div
                key={`deck-${slide.media_type ?? "media"}-${slide.id}`}
                style={{
                  transform: transformStr,
                  zIndex,
                  opacity,
                }}
                className={`absolute inset-y-0 left-0 right-7 overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-zinc-900 shadow-2xl will-change-transform ${
                  isDragging && (isFront || offset === 1 || offset === 2)
                    ? "transition-none"
                    : "transition-[transform,opacity] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                } ${isFront ? "pointer-events-auto" : "pointer-events-none"}`}
              >
                {cardImage && (
                  <Image
                    src={cardImage}
                    alt={info.title}
                    fill
                    priority={idx === 0}
                    sizes="90vw"
                    className="object-cover object-top"
                  />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/45 to-transparent" />

                <div className="relative z-10 flex h-full flex-col justify-end p-5">
                  <div className="mb-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-white">
                      {unreleased ? "Coming Soon" : "Featured"}
                    </span>
                    <span className="text-zinc-200">
                      {unreleased ? formatReleaseDate(info.rawDate) : info.year}{" "}
                      · {info.type === "tv" ? "Series" : "Movie"}
                    </span>
                    {slide.vote_average > 0 && (
                      <span className="flex items-center gap-0.5 text-amber-400">
                        <Star className="h-3 w-3 fill-amber-400" />
                        {slide.vote_average.toFixed(1)}
                      </span>
                    )}
                  </div>

                  <h2 className="line-clamp-2 text-2xl font-extrabold leading-tight tracking-tight text-white">
                    {info.title}
                  </h2>

                  <div className="mt-3.5 flex items-center gap-2.5">
                    {!unreleased ? (
                      <Link
                        href={href}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition active:scale-[0.98]"
                      >
                        <Play className="h-4 w-4 fill-white" />
                        Watch Now
                      </Link>
                    ) : (
                      <Link
                        href={href}
                        className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-white shadow-[0_10px_24px_-6px_var(--accent-glow)] transition active:scale-[0.98]"
                      >
                        <Info className="h-4 w-4" />
                        View Details
                      </Link>
                    )}

                    <WatchlistButton
                      tmdbId={slide.id}
                      mediaType={info.type}
                      title={info.title}
                      posterPath={slide.poster_path}
                      backdropPath={slide.backdrop_path}
                      releaseDate={info.rawDate || undefined}
                      voteAverage={slide.vote_average}
                      initialSaved={watchlistKeys?.has(
                        `${info.type}-${slide.id}`
                      )}
                      variant="icon"
                    />

                    <Link
                      href={href}
                      aria-label={`Details for ${info.title}`}
                      className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-black/55 text-white backdrop-blur-md transition active:scale-95"
                    >
                      <Info className="h-4 w-4" />
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Deck Pagination Dots */}
        {count > 1 && (
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {slides.map((slide, idx) => {
              const active = idx === safeMobileIndex;
              return (
                <button
                  key={`deck-dot-${slide.id}`}
                  type="button"
                  onClick={() => setMobileIndex(idx)}
                  aria-label={`Show card ${idx + 1}`}
                  className={`h-1.5 cursor-pointer rounded-full transition-all ${
                    active
                      ? "w-5 bg-[var(--accent)]"
                      : "w-1.5 bg-[var(--text-muted)]/40"
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* ================= DESKTOP: Hotstar-Style Wide Spotlight + Bottom-Right Thumbnails ================= */}
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative hidden h-[420px] overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-zinc-900 shadow-2xl sm:block md:h-[470px]"
      >
        {desktopBackdrop && (
          <Image
            src={desktopBackdrop}
            alt={desktopInfo.title}
            fill
            priority
            sizes="100vw"
            className={`object-cover object-center transition duration-500 ${
              loading ? "scale-[1.01] opacity-50" : "opacity-100"
            }`}
          />
        )}

        <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/15" />

        {loading && (
          <div className="absolute right-4 top-4 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
            Updating...
          </div>
        )}

        <div className="relative z-10 flex h-full flex-col justify-end p-8 lg:p-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            {/* Left Spotlight Info */}
            <div className="max-w-xl">
              <div className="mb-3 flex flex-wrap items-center gap-2.5 text-xs font-semibold">
                <span className="flex items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 py-1 text-white shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                  {desktopUnreleased
                    ? "Coming Soon"
                    : browseType === "movie"
                    ? "Featured Movie"
                    : browseType === "tv"
                    ? "Featured Series"
                    : "Trending Now"}
                </span>
                <span className="rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-zinc-200 backdrop-blur-md">
                  {desktopInfo.type === "tv" ? "TV Series" : "Movie"} ·{" "}
                  {desktopUnreleased
                    ? formatReleaseDate(desktopInfo.rawDate)
                    : desktopInfo.year}
                </span>
                {activeDesktopSlide.vote_average > 0 && (
                  <span className="flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-amber-400 backdrop-blur-md">
                    <Star className="h-3.5 w-3.5 fill-amber-400" />
                    {activeDesktopSlide.vote_average.toFixed(1)}
                  </span>
                )}
              </div>

              <h1 className="line-clamp-2 text-3xl font-extrabold tracking-tight text-white md:text-4xl lg:text-5xl">
                {desktopInfo.title}
              </h1>

              <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-zinc-200 md:line-clamp-3 md:text-base">
                {activeDesktopSlide.overview}
              </p>

              <div className="mt-6 flex items-center gap-3">
                {!desktopUnreleased && (
                  <Link
                    href={desktopHref}
                    className="flex min-h-[46px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_28px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Watch Now
                  </Link>
                )}
                <WatchlistButton
                  tmdbId={activeDesktopSlide.id}
                  mediaType={desktopInfo.type}
                  title={desktopInfo.title}
                  posterPath={activeDesktopSlide.poster_path}
                  backdropPath={activeDesktopSlide.backdrop_path}
                  releaseDate={desktopInfo.rawDate || undefined}
                  voteAverage={activeDesktopSlide.vote_average}
                  initialSaved={watchlistKeys?.has(
                    `${desktopInfo.type}-${activeDesktopSlide.id}`
                  )}
                  variant="icon"
                />
                <Link
                  href={desktopHref}
                  className={`flex min-h-[46px] items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white transition ${
                    desktopUnreleased
                      ? "bg-[var(--accent)] font-bold shadow-[0_10px_28px_-6px_var(--accent-glow)] hover:bg-[var(--accent-hover)]"
                      : "border border-white/25 bg-white/10 backdrop-blur-md hover:bg-white/20"
                  }`}
                >
                  <Info className="h-4 w-4" />
                  {desktopUnreleased ? "View Details" : "Details"}
                </Link>
              </div>
            </div>

            {/* Bottom-Right Miniature Thumbnail Switcher (Hotstar Desktop style) */}
            {count > 1 && (
              <div className="flex items-center gap-2 self-end">
                {slides.map((slide, idx) => {
                  const thumb = getTmdbImageUrl(slide.backdrop_path, "w300");
                  const slideInfo = getMediaDisplayInfo(slide);
                  const active = idx === safeDesktopIndex;
                  return (
                    <button
                      key={`thumb-${slide.id}`}
                      type="button"
                      onClick={() => setDesktopIndex(idx)}
                      aria-label={`Select ${slideInfo.title}`}
                      className={`relative h-11 w-18 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition ${
                        active
                          ? "scale-105 border-white shadow-lg"
                          : "border-white/25 opacity-65 hover:border-white/70 hover:opacity-100"
                      }`}
                    >
                      {thumb && (
                        <Image
                          src={thumb}
                          alt={slideInfo.title}
                          fill
                          sizes="72px"
                          className="object-cover"
                        />
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() =>
                    setDesktopIndex((prev) => (prev + 1) % count)
                  }
                  aria-label="Next featured title"
                  className="flex h-11 w-8 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:border-white/60 hover:bg-black/75"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
