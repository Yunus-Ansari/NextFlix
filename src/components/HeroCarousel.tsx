"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ImageWithFallback } from "@/components/ImageWithFallback";
import Link from "next/link";
import {
  ChevronRight,
  Info,
  Loader2,
  Film,
  Play,
  Sparkles,
  Star,
  Tv,
  Volume2,
  VolumeX,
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
  const [isDesktopViewport, setIsDesktopViewport] = useState(false);
  const [isDesktopHeroVisible, setIsDesktopHeroVisible] = useState(true);
  const [trailerMuted, setTrailerMuted] = useState(true);
  const [infoHovered, setInfoHovered] = useState(false);
  const [trailerFocusedKey, setTrailerFocusedKey] = useState<string | null>(
    null
  );
  const [trailerState, setTrailerState] = useState<{
    slideKey: string;
    key: string | null;
    ready: boolean;
  } | null>(null);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null
  );
  const deckContainerRef = useRef<HTMLDivElement>(null);
  const desktopHeroRef = useRef<HTMLDivElement>(null);
  const trailerIframeRef = useRef<HTMLIFrameElement>(null);
  const trailerRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const trailerCacheRef = useRef<Map<string, string | null>>(new Map());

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

  // Detect desktop viewport (>= 640px) so mobile never loads heavy YouTube trailer iframes
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const update = () => setIsDesktopViewport(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Pause desktop trailer preview whenever scrolled out of view or browser tab is hidden
  useEffect(() => {
    if (!isDesktopViewport) return;
    const el = desktopHeroRef.current;
    if (!el) return;

    let inViewport = true;
    const syncVisibility = () => {
      setIsDesktopHeroVisible(inViewport && !document.hidden);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewport = entry.isIntersecting;
        syncVisibility();
      },
      { threshold: 0.35 }
    );
    observer.observe(el);
    document.addEventListener("visibilitychange", syncVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncVisibility);
    };
  }, [isDesktopViewport]);

  const activeDesktopSlide = count > 0 ? slides[safeDesktopIndex] : undefined;
  const activeSlideKey = activeDesktopSlide
    ? `${getMediaDisplayInfo(activeDesktopSlide).type}-${activeDesktopSlide.id}`
    : "";
  const activeTrailerKey =
    isDesktopViewport &&
    isDesktopHeroVisible &&
    !loading &&
    trailerState?.slideKey === activeSlideKey
      ? trailerState.key
      : null;
  const isTrailerVisible = Boolean(activeTrailerKey && trailerState?.ready);
  const isTrailerFocused =
    isTrailerVisible && trailerFocusedKey === activeSlideKey && !infoHovered;

  // Auto-rotate desktop spotlight every 6.5s only when no trailer is currently playing
  useEffect(() => {
    if (count <= 1 || paused || activeTrailerKey) return;
    const timer = setInterval(() => {
      setTrailerMuted(true);
      setDesktopIndex((prev) => (prev + 1) % count);
    }, 6500);
    return () => clearInterval(timer);
  }, [activeTrailerKey, count, paused]);

  // Lazy-fetch only the active desktop slide's trailer key after 1.5s dwell
  useEffect(() => {
    if (
      !isDesktopViewport ||
      !isDesktopHeroVisible ||
      loading ||
      !activeDesktopSlide ||
      !activeSlideKey
    ) {
      return;
    }

    const slideType = getMediaDisplayInfo(activeDesktopSlide).type;
    const slideId = activeDesktopSlide.id;
    let cancelled = false;

    const timer = setTimeout(() => {
      const cached = trailerCacheRef.current.get(activeSlideKey);
      if (cached !== undefined) {
        if (!cancelled) {
          setTrailerState({ slideKey: activeSlideKey, key: cached, ready: false });
        }
        return;
      }

      fetch(`/api/tmdb/trailer?type=${slideType}&id=${slideId}`)
        .then((res) => (res.ok ? res.json() : { key: null }))
        .then((data: { key?: string | null }) => {
          const k = data?.key ?? null;
          trailerCacheRef.current.set(activeSlideKey, k);
          if (!cancelled) {
            setTrailerState({ slideKey: activeSlideKey, key: k, ready: false });
          }
        })
        .catch(() => {});
    }, 1500);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    activeDesktopSlide,
    activeSlideKey,
    isDesktopHeroVisible,
    isDesktopViewport,
    loading,
  ]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !trailerMuted;
    setTrailerMuted(nextMuted);

    const win = trailerIframeRef.current?.contentWindow;
    if (!win) return;
    try {
      win.postMessage(
        JSON.stringify({
          event: "command",
          func: nextMuted ? "mute" : "unMute",
          args: [],
        }),
        "*"
      );
      if (!nextMuted) {
        win.postMessage(
          JSON.stringify({
            event: "command",
            func: "setVolume",
            args: [100],
          }),
          "*"
        );
      }
    } catch {
      // Ignore cross-origin postMessage errors
    }
  }, [trailerMuted]);

  // Listen to YouTube player state to keep Mute icon synced and advance slide when trailer finishes
  useEffect(() => {
    function handleYoutubeMessage(event: MessageEvent) {
      const origin = (event.origin || "").toLowerCase();
      if (
        !origin.includes("youtube.com") &&
        !origin.includes("youtube-nocookie.com")
      ) {
        return;
      }

      let payload = event.data;
      if (typeof payload === "string") {
        try {
          payload = JSON.parse(payload);
        } catch {
          return;
        }
      }
      if (!payload || typeof payload !== "object") return;

      const data = payload as {
        event?: string;
        info?: number | { muted?: boolean; playerState?: number };
      };

      if (data.event === "infoDelivery" && data.info && typeof data.info === "object") {
        if (typeof data.info.muted === "boolean") {
          setTrailerMuted(data.info.muted);
        }
        if (data.info.playerState === 0 && count > 1) {
          setTrailerMuted(true);
          setDesktopIndex((prev) => (prev + 1) % count);
        }
      } else if (data.event === "onStateChange" && data.info === 0 && count > 1) {
        setTrailerMuted(true);
        setDesktopIndex((prev) => (prev + 1) % count);
      }
    }

    window.addEventListener("message", handleYoutubeMessage);
    return () => window.removeEventListener("message", handleYoutubeMessage);
  }, [count]);

  // Delay revealing the trailer ~2.2s after load so YouTube hides its initial title/control bar
  useEffect(() => {
    return () => {
      if (trailerRevealTimerRef.current) {
        clearTimeout(trailerRevealTimerRef.current);
      }
    };
  }, [activeSlideKey]);

  // After ~5.5 seconds of watching the trailer, shrink left info and clear backdrop gradients (Hotstar style)
  useEffect(() => {
    if (!isTrailerVisible || !activeSlideKey) return;
    const timer = setTimeout(() => {
      setTrailerFocusedKey(activeSlideKey);
    }, 5500);
    return () => clearTimeout(timer);
  }, [activeSlideKey, isTrailerVisible]);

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

  const desktopSlide = activeDesktopSlide!;
  const desktopInfo = getMediaDisplayInfo(desktopSlide);
  const desktopUnreleased = isMediaUnreleased(desktopSlide, todayIso);
  const desktopBackdrop = getTmdbImageUrl(desktopSlide.backdrop_path, "w1280");
  const desktopHref =
    desktopInfo.type === "tv"
      ? `/tv/${desktopSlide.id}`
      : `/movie/${desktopSlide.id}`;
  const desktopWatchHref = `${desktopHref}/watch`;

  return (
    <section data-spatial-hero="true" className="mb-6 sm:mb-8">
      {/* ================= MOBILE: Hotstar-Style Stacked Swipeable Card Deck ================= */}
      <div className="sm:hidden">
        <div
          ref={deckContainerRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          className="relative h-[60svh] min-h-[460px] max-h-[540px] w-full touch-pan-y select-none overflow-hidden rounded-[28px]"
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
            const watchHref = `${href}/watch`;

            const dragProgress = Math.min(1, Math.abs(dragDx) / 140);
            const isFront = offset === 0;
            const isOutgoing = offset === count - 1;

            let transformStr = "translate3d(26px, 0, 0) scale(0.9)";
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
              const x = 16 * (1 - dragProgress);
              const s = 0.95 + 0.05 * dragProgress;
              transformStr = `translate3d(${x}px, 0, 0) scale(${s})`;
              zIndex = 20;
              opacity = 0.85 + 0.15 * dragProgress;
            } else if (offset === 2) {
              const x = 26 - 10 * dragProgress;
              const s = 0.9 + 0.05 * dragProgress;
              transformStr = `translate3d(${x}px, 0, 0) scale(${s})`;
              zIndex = 10;
              opacity = 0.6 + 0.25 * dragProgress;
            } else if (isOutgoing) {
              transformStr =
                lastDirection === 1
                  ? "translate3d(-108%, 0, 0) rotate(-4deg) scale(0.94)"
                  : "translate3d(16px, 0, 0) scale(0.95)";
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
                className={`absolute inset-y-0 ${
                  count > 1 ? "inset-x-3" : "inset-x-0"
                } overflow-hidden rounded-[28px] border border-[var(--border-subtle)] bg-zinc-900 shadow-2xl will-change-transform ${
                  isDragging && (isFront || offset === 1 || offset === 2)
                    ? "transition-none"
                    : "transition-[transform,opacity] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                } ${isFront ? "pointer-events-auto" : "pointer-events-none"}`}
              >
                <ImageWithFallback
                  src={cardImage}
                  alt={info.title}
                  fill
                  priority={idx === 0}
                  sizes="90vw"
                  className="object-cover object-top"
                />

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
                        href={watchHref}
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
          <div className="-mb-3 flex items-center justify-center">
            {slides.map((slide, idx) => {
              const active = idx === safeMobileIndex;
              return (
                <button
                  key={`deck-dot-${slide.id}`}
                  type="button"
                  onClick={() => setMobileIndex(idx)}
                  aria-label={`Show card ${idx + 1}`}
                  aria-current={active}
                  className="flex h-11 w-11 cursor-pointer items-center justify-center"
                >
                  <span
                    className={`h-1.5 w-8 rounded-full transition-colors ${
                      active
                        ? "bg-[var(--accent)]"
                        : "bg-[var(--text-muted)]/40"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= DESKTOP: Hotstar-Style Wide Spotlight + Live Muted Trailer Backdrop ================= */}
      <div
        ref={desktopHeroRef}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative hidden h-[480px] overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-zinc-900 shadow-2xl sm:flex sm:flex-col md:h-[70vh] md:max-h-[640px] md:min-h-[480px]"
      >
        <ImageWithFallback
          src={desktopBackdrop}
          alt={desktopInfo.title}
          fill
          priority
          sizes="100vw"
          className={`object-cover object-center transition duration-700 ${
            loading
              ? "scale-[1.01] opacity-50"
              : isTrailerVisible
              ? "opacity-0"
              : "opacity-100"
          }`}
        />

        {/* Lazy Muted YouTube Backdrop Preview (upper-biased 16:9 framing avoids cutting faces at top) */}
        {activeTrailerKey && (
          <div
            className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-700 ${
              isTrailerVisible ? "opacity-100" : "opacity-0"
            }`}
          >
            <iframe
              ref={trailerIframeRef}
              key={`${activeSlideKey}-${activeTrailerKey}`}
              src={`https://www.youtube.com/embed/${activeTrailerKey}?enablejsapi=1&autoplay=1&mute=1&controls=0&disablekb=1&fs=0&cc_load_policy=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3`}
              title={`${desktopInfo.title} Trailer Preview`}
              onLoad={() => {
                setTrailerMuted(true);
                try {
                  trailerIframeRef.current?.contentWindow?.postMessage(
                    JSON.stringify({ event: "listening", id: 1 }),
                    "*"
                  );
                } catch {
                  // Ignore cross-origin errors
                }

                if (trailerRevealTimerRef.current) {
                  clearTimeout(trailerRevealTimerRef.current);
                }
                const targetKey = activeSlideKey;
                trailerRevealTimerRef.current = setTimeout(() => {
                  setTrailerState((prev) =>
                    prev && prev.slideKey === targetKey
                      ? { ...prev, ready: true }
                      : prev
                  );
                }, 2200);
              }}
              className="absolute left-1/2 top-1/2 aspect-video min-h-[118%] min-w-[118%] -translate-x-1/2 -translate-y-1/2 border-0"
              allow="autoplay; encrypted-media"
              tabIndex={-1}
            />
          </div>
        )}

        {/* Left & Bottom Vignettes clear smoothly once trailer focus mode kicks in */}
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent transition-opacity duration-700 ${
            isTrailerFocused ? "opacity-25" : "opacity-100"
          }`}
        />
        <div
          className={`pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/45 to-black/20 transition-opacity duration-700 ${
            isTrailerFocused ? "opacity-50" : "opacity-100"
          }`}
        />

        {/* Hotstar-Style Mute / Unmute Toggle (top-right when trailer is active) */}
        {isTrailerVisible && !loading && (
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={trailerMuted ? "Unmute trailer" : "Mute trailer"}
            title={trailerMuted ? "Unmute trailer" : "Mute trailer"}
            className="nf-focus-ring absolute right-5 top-5 z-20 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/25 bg-black/60 text-white backdrop-blur-md transition hover:scale-105 hover:border-white/60 hover:bg-black/80"
          >
            {trailerMuted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4 text-[var(--accent)]" />
            )}
          </button>
        )}

        {loading && (
          <div className="absolute right-4 top-4 z-20 flex items-center gap-2 rounded-full border border-white/15 bg-black/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-md">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
            Updating...
          </div>
        )}

        <div className="relative z-10 mt-auto w-full p-6 sm:p-8 lg:p-10">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end lg:gap-6">
            {/* Left Spotlight Info (shrinks & hides description after 3s of trailer playback) */}
            <div
              onMouseEnter={() => setInfoHovered(true)}
              onMouseLeave={() => setInfoHovered(false)}
              onFocusCapture={() => setInfoHovered(true)}
              onBlurCapture={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                  setInfoHovered(false);
                }
              }}
              className="max-w-xl"
            >
              <div
                className={`flex flex-wrap items-center gap-2.5 overflow-hidden text-xs font-semibold transition-all duration-700 ${
                  isTrailerFocused
                    ? "mb-1 max-h-0 opacity-0"
                    : "mb-3 max-h-20 opacity-100"
                }`}
              >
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
                {desktopSlide.vote_average > 0 && (
                  <span className="flex items-center gap-1 rounded-full border border-white/15 bg-black/50 px-2.5 py-1 text-amber-400 backdrop-blur-md">
                    <Star className="h-3.5 w-3.5 fill-amber-400" />
                    {desktopSlide.vote_average.toFixed(1)}
                  </span>
                )}
              </div>

              <h1
                className={`line-clamp-2 origin-bottom-left text-3xl font-extrabold leading-[1.12] tracking-tight text-white transition-transform duration-700 md:text-4xl lg:text-5xl ${
                  isTrailerFocused ? "scale-[0.82]" : "scale-100"
                }`}
              >
                {desktopInfo.title}
              </h1>

              <p
                className={`overflow-hidden text-sm leading-relaxed text-zinc-200 transition-all duration-700 md:text-base ${
                  isTrailerFocused
                    ? "mt-0 max-h-0 opacity-0"
                    : "mt-3 line-clamp-2 max-h-28 opacity-100 md:line-clamp-3"
                }`}
              >
                {desktopSlide.overview}
              </p>

              <div
                className={`flex items-center gap-3 transition-all duration-700 ${
                  isTrailerFocused ? "mt-3" : "mt-6"
                }`}
              >
                {!desktopUnreleased && (
                  <Link
                    href={desktopWatchHref}
                    data-spatial-default="true"
                    className="nf-focus-ring flex min-h-[46px] items-center gap-2 rounded-2xl bg-[var(--accent)] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_28px_-6px_var(--accent-glow)] transition hover:bg-[var(--accent-hover)]"
                  >
                    <Play className="h-4 w-4 fill-white" />
                    Watch Now
                  </Link>
                )}
                <WatchlistButton
                  tmdbId={desktopSlide.id}
                  mediaType={desktopInfo.type}
                  title={desktopInfo.title}
                  posterPath={desktopSlide.poster_path}
                  backdropPath={desktopSlide.backdrop_path}
                  releaseDate={desktopInfo.rawDate || undefined}
                  voteAverage={desktopSlide.vote_average}
                  initialSaved={watchlistKeys?.has(
                    `${desktopInfo.type}-${desktopSlide.id}`
                  )}
                  variant="icon"
                />
                <Link
                  href={desktopHref}
                  className={`nf-focus-ring flex min-h-[46px] items-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white transition ${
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
              <div className="-mx-3.5 -my-3 flex max-w-[calc(100%+1.75rem)] items-center gap-2.5 overflow-x-auto px-3.5 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:shrink-0 lg:self-end">
                {slides.map((slide, idx) => {
                  const thumb = getTmdbImageUrl(slide.backdrop_path, "w300");
                  const slideInfo = getMediaDisplayInfo(slide);
                  const active = idx === safeDesktopIndex;
                  return (
                    <button
                      key={`thumb-${slide.id}`}
                      type="button"
                      onClick={() => {
                        setTrailerMuted(true);
                        setDesktopIndex(idx);
                      }}
                      aria-label={`Select ${slideInfo.title}`}
                      className={`nf-focus-ring relative h-11 w-18 shrink-0 cursor-pointer overflow-hidden rounded-lg border-2 transition focus-visible:z-20 focus-visible:scale-110 focus-visible:border-white focus-visible:opacity-100 ${
                        active
                          ? "scale-105 border-white shadow-lg"
                          : "border-white/25 opacity-65 hover:border-white/70 hover:opacity-100"
                      }`}
                    >
                      <ImageWithFallback
                        src={thumb}
                        alt={slideInfo.title}
                        fill
                        sizes="72px"
                        className="object-cover"
                        fallback={
                          <span className="flex h-full w-full items-center justify-center bg-zinc-800 text-zinc-400">
                            {slideInfo.type === "tv" ? (
                              <Tv className="h-4 w-4" />
                            ) : (
                              <Film className="h-4 w-4" />
                            )}
                          </span>
                        }
                      />
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => {
                    setTrailerMuted(true);
                    setDesktopIndex((prev) => (prev + 1) % count);
                  }}
                  aria-label="Next featured title"
                  className="nf-focus-ring relative flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/20 bg-black/50 text-white backdrop-blur-md transition hover:border-white/60 hover:bg-black/75 focus-visible:z-20 focus-visible:scale-110 focus-visible:border-white focus-visible:bg-black/80"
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
