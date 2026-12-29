"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ImageWithFallback } from "@/components/ImageWithFallback";
import Link from "next/link";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Loader2,
  RotateCw,
  Play,
  Star,
  Tv,
  X,
} from "lucide-react";
import { useSelectedSeason } from "@/components/SelectedSeason";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { useHorizontalStrip } from "@/hooks/useHorizontalStrip";
import { getTmdbImageUrl } from "@/lib/media";
import type { SeasonDetails, SeasonSummary } from "@/types/tmdb";

interface TvEpisodesPanelProps {
  tvId: number;
  seasons: SeasonSummary[];
  initialSeason: number;
  initialSeasonDetails: SeasonDetails | null;
  mode: "details" | "watch";
  /** Controlled active playback season/episode (watch mode) */
  activeSeason?: number;
  activeEpisode?: number;
  /** Controlled browsing season (optional override from watch mode) */
  browsingSeason?: number;
  onBrowsingSeasonChange?: (season: number) => void;
  /** Called when an episode card is clicked in watch mode */
  onSelectEpisode?: (season: number, episode: number) => void;
  /** Called whenever a season finishes fetching from TMDB */
  onSeasonLoaded?: (season: number, details: SeasonDetails) => void;
  /** Optional Prev / Next episode controls shown in watch mode */
  hasPrev?: boolean;
  hasNext?: boolean;
  onPrevEpisode?: () => void;
  onNextEpisode?: () => void;
}

/**
 * Shared Season & Episode selector panel used on both:
 * - Series Details page (/tv/[id]): episode cards navigate straight to /tv/[id]/watch
 * - Series Watch page (/tv/[id]/watch): episode cards switch playback live
 */
export function TvEpisodesPanel({
  tvId,
  seasons,
  initialSeason,
  initialSeasonDetails,
  mode,
  activeSeason,
  activeEpisode,
  browsingSeason: controlledBrowsingSeason,
  onBrowsingSeasonChange,
  onSelectEpisode,
  onSeasonLoaded,
  hasPrev = false,
  hasNext = false,
  onPrevEpisode,
  onNextEpisode,
}: TvEpisodesPanelProps) {
  const orderedSeasons = useMemo(() => {
    const regular = seasons
      .filter((s) => s.season_number > 0)
      .sort((a, b) => a.season_number - b.season_number);
    const specials = seasons.filter((s) => s.season_number === 0);
    return [...regular, ...specials];
  }, [seasons]);

  const [internalBrowsingSeason, setInternalBrowsingSeason] =
    useState(initialSeason);
  const browsingSeason = controlledBrowsingSeason ?? internalBrowsingSeason;

  const setBrowsingSeason = useCallback(
    (next: number) => {
      if (onBrowsingSeasonChange) {
        onBrowsingSeasonChange(next);
      } else {
        setInternalBrowsingSeason(next);
      }
    },
    [onBrowsingSeasonChange]
  );

  const [seasonCache, setSeasonCache] = useState<Record<number, SeasonDetails>>(
    () =>
      initialSeasonDetails
        ? { [initialSeason]: initialSeasonDetails }
        : {}
  );
  const seasonCacheRef = useRef(seasonCache);
  useEffect(() => {
    seasonCacheRef.current = seasonCache;
  }, [seasonCache]);

  const [failedSeason, setFailedSeason] = useState<number | null>(null);
  const selectedSeason = useSelectedSeason();
  const [mobileSeasonOpen, setMobileSeasonOpen] = useState(false);

  const {
    stripRef: desktopStripRef,
    canScrollLeft,
    canScrollRight,
    updateArrowState: updateDesktopArrowState,
    onMouseDown: handleDesktopMouseDown,
    onClickCapture: handleDesktopClickCapture,
    scrollByDirection: scrollDesktopStrip,
  } = useHorizontalStrip(orderedSeasons.length);

  const activeDesktopPillRef = useRef<HTMLButtonElement | null>(null);
  const mobileSeasonListRef = useRef<HTMLDivElement>(null);
  const activeMobileSeasonRef = useRef<HTMLButtonElement | null>(null);

  useBodyScrollLock(mobileSeasonOpen);

  useEffect(() => {
    if (!mobileSeasonOpen) return;

    const list = mobileSeasonListRef.current;
    const activeEl = activeMobileSeasonRef.current;
    if (list && activeEl) {
      list.scrollTop =
        activeEl.offsetTop - list.clientHeight / 2 + activeEl.clientHeight / 2;
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileSeasonOpen(false);
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileSeasonOpen]);

  // Center active season pill horizontally inside desktop slider
  useEffect(() => {
    const strip = desktopStripRef.current;
    const pill = activeDesktopPillRef.current;
    if (!strip || !pill) return;

    const targetLeft =
      pill.offsetLeft - strip.clientWidth / 2 + pill.clientWidth / 2;
    strip.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }, [browsingSeason, desktopStripRef]);

  // Fetch the season being browsed, whether it was picked here or by the player's Next Ep
  useEffect(() => {
    if (seasonCacheRef.current[browsingSeason]) return;
    if (failedSeason === browsingSeason) return;
    let cancelled = false;
    fetch(`/api/tmdb/tv/${tvId}/season/${browsingSeason}`)
      .then((res) =>
        res.ok ? (res.json() as Promise<SeasonDetails>) : Promise.reject()
      )
      .then((data) => {
        if (cancelled) return;
        setSeasonCache((prev) => ({ ...prev, [browsingSeason]: data }));
        onSeasonLoaded?.(browsingSeason, data);
      })
      .catch(() => {
        if (!cancelled) setFailedSeason(browsingSeason);
      });
    return () => {
      cancelled = true;
    };
  }, [browsingSeason, failedSeason, onSeasonLoaded, tvId]);

  function handleSeasonBrowse(seasonNumber: number) {
    // Picking a season again also retries one that failed to load
    setFailedSeason(null);
    setBrowsingSeason(seasonNumber);
    selectedSeason?.setSeason(seasonNumber);
  }

  const browsedSeasonDetails = seasonCache[browsingSeason];
  const episodes = browsedSeasonDetails?.episodes ?? [];
  const seasonFailed = !browsedSeasonDetails && failedSeason === browsingSeason;
  const loadingSeason = !browsedSeasonDetails && !seasonFailed;
  // The series info already has the count, so it can show before the episodes load
  const episodeCount =
    browsedSeasonDetails?.episodes.length ??
    seasons.find((s) => s.season_number === browsingSeason)?.episode_count;

  return (
    <div className="nf-glass rounded-[24px] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-[var(--text-primary)]">
              Episodes
            </h3>
            {mode === "watch" &&
              activeSeason !== undefined &&
              activeEpisode !== undefined &&
              browsingSeason !== activeSeason && (
                <button
                  type="button"
                  onClick={() => setBrowsingSeason(activeSeason)}
                  className="cursor-pointer rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--accent-text)] transition hover:border-[var(--accent)]"
                >
                  Playing S{activeSeason} E{activeEpisode}
                </button>
              )}
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            {browsingSeason === 0 ? "Specials" : `Season ${browsingSeason}`}
            {episodeCount !== undefined &&
              ` · ${episodeCount} ${episodeCount === 1 ? "Episode" : "Episodes"}`}
          </p>
        </div>

        {mode === "watch" && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!hasPrev}
              onClick={onPrevEpisode}
              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[38px]"
            >
              <ChevronLeft className="h-4 w-4" />
              Prev Ep
            </button>

            <button
              type="button"
              disabled={!hasNext}
              onClick={onNextEpisode}
              className="flex min-h-[40px] cursor-pointer items-center justify-center gap-1 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-[38px]"
            >
              Next Ep
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Mobile: Minimal Netflix-style "Season X v" trigger */}
      {orderedSeasons.length > 1 && (
        <div className="mt-3.5 sm:hidden">
          <button
            type="button"
            onClick={() => setMobileSeasonOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={mobileSeasonOpen}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-bold text-[var(--text-primary)] transition active:scale-[0.98]"
          >
            <span>
              {browsingSeason === 0 ? "Specials" : `Season ${browsingSeason}`}
            </span>
            <ChevronDown className="h-4 w-4 text-[var(--text-muted)]" />
          </button>
        </div>
      )}

      {/* Desktop: Mouse-scrollable & draggable horizontal season slider */}
      {orderedSeasons.length > 1 && (
        <div className="mt-4 hidden items-center gap-2 sm:flex">
          <button
            type="button"
            onClick={() => scrollDesktopStrip(-1)}
            disabled={!canScrollLeft}
            aria-label="Scroll seasons left"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30 disabled:hover:border-[var(--border-subtle)] disabled:hover:text-[var(--text-primary)]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div
            ref={desktopStripRef}
            onScroll={updateDesktopArrowState}
            onMouseDown={handleDesktopMouseDown}
            onClickCapture={handleDesktopClickCapture}
            onDragStart={(e) => e.preventDefault()}
            className="-my-2 flex flex-1 cursor-grab select-none items-center gap-2 overflow-x-auto px-3 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden active:cursor-grabbing"
          >
            {orderedSeasons.map((season) => {
              const isActive = season.season_number === browsingSeason;
              return (
                <button
                  key={season.id}
                  ref={isActive ? activeDesktopPillRef : undefined}
                  type="button"
                  onClick={() => handleSeasonBrowse(season.season_number)}
                  className={`nf-focus-ring flex min-h-[38px] shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-semibold transition focus-visible:relative focus-visible:z-10 ${
                    isActive
                      ? "bg-[var(--accent)] text-white shadow-md shadow-[var(--accent-glow)]"
                      : "border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:border-[var(--accent)]/60 hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span>
                    {season.season_number === 0
                      ? "Specials"
                      : `Season ${season.season_number}`}
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                    }`}
                  >
                    {season.episode_count}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => scrollDesktopStrip(1)}
            disabled={!canScrollRight}
            aria-label="Scroll seasons right"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-default disabled:opacity-30 disabled:hover:border-[var(--border-subtle)] disabled:hover:text-[var(--text-primary)]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Mobile Full-Screen Netflix-Style Season Picker Overlay */}
      {mobileSeasonOpen && orderedSeasons.length > 1 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select season"
          className="fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-md sm:hidden"
        >
          <div
            ref={mobileSeasonListRef}
            onClick={() => setMobileSeasonOpen(false)}
            className="flex-1 overflow-y-auto overscroll-contain px-6 pb-28 pt-20"
          >
            <div className="flex min-h-full flex-col items-center justify-center gap-6">
              {orderedSeasons.map((season) => {
                const isActive = season.season_number === browsingSeason;
                return (
                  <button
                    key={season.id}
                    ref={isActive ? activeMobileSeasonRef : undefined}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMobileSeasonOpen(false);
                      handleSeasonBrowse(season.season_number);
                    }}
                    className={`cursor-pointer px-6 py-1.5 text-center transition ${
                      isActive
                        ? "text-2xl font-bold tracking-tight text-white"
                        : "text-lg font-medium text-white/55 hover:text-white/90"
                    }`}
                  >
                    {season.season_number === 0
                      ? "Specials"
                      : `Season ${season.season_number}`}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pointer-events-none fixed inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-black via-black/85 to-transparent pb-8 pt-10">
            <button
              type="button"
              onClick={() => setMobileSeasonOpen(false)}
              aria-label="Close season selector"
              className="pointer-events-auto flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-white text-black shadow-2xl transition active:scale-95"
            >
              <X className="h-6 w-6" strokeWidth={2.2} />
            </button>
          </div>
        </div>
      )}

      {/* Episodes Grid */}
      {loadingSeason ? (
        <div className="mt-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading{" "}
            {browsingSeason === 0 ? "specials" : `Season ${browsingSeason} episodes`}
            ...
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/70"
              />
            ))}
          </div>
        </div>
      ) : seasonFailed ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 py-10 text-center text-sm text-[var(--text-muted)]"
        >
          These episodes couldn&apos;t be loaded.
          <button
            type="button"
            onClick={() => setFailedSeason(null)}
            className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 text-xs font-semibold text-[var(--text-primary)] transition hover:border-[var(--accent)]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Try again
          </button>
        </div>
      ) : episodes.length === 0 ? (
        <div className="py-10 text-center text-sm text-[var(--text-muted)]">
          No episode information found for this season on TMDB.
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {episodes.map((ep) => {
            const isPlaying =
              mode === "watch" &&
              browsingSeason === activeSeason &&
              ep.episode_number === activeEpisode;
            const stillUrl = getTmdbImageUrl(ep.still_path, "w500");

            const cardClass = `group flex cursor-pointer flex-col overflow-hidden rounded-2xl border text-left transition ${
              isPlaying
                ? "border-[var(--accent)] bg-[var(--accent-soft)] ring-1 ring-[var(--accent)]"
                : "border-[var(--border-subtle)] bg-[var(--bg-elevated)]/60 hover:border-[var(--accent)]"
            }`;

            const innerContent = (
              <>
                <div className="relative aspect-video w-full overflow-hidden bg-zinc-800">
                  <ImageWithFallback
                    src={stillUrl}
                    alt={ep.name}
                    fill
                    sizes="(max-width: 768px) 100vw, 33vw"
                    className="object-cover transition duration-300 group-hover:scale-105"
                    fallback={
                      <div className="flex h-full w-full items-center justify-center text-zinc-500">
                        <Tv className="h-8 w-8" />
                      </div>
                    }
                  />

                  <div className="absolute top-2.5 left-2.5 rounded-lg bg-black/75 px-2 py-0.5 text-xs font-bold text-white backdrop-blur-md">
                    E{ep.episode_number}
                  </div>

                  {isPlaying ? (
                    <div className="absolute right-2.5 bottom-2.5 flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2 py-0.5 text-[11px] font-semibold text-white shadow">
                      <Play className="h-3 w-3 fill-white" />
                      Now Playing
                    </div>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-lg">
                        <Play className="ml-0.5 h-4 w-4 fill-white" />
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="line-clamp-1 text-sm font-semibold text-[var(--text-primary)]">
                      {ep.episode_number}. {ep.name}
                    </h4>
                    {ep.vote_average > 0 && (
                      <span className="flex shrink-0 items-center gap-1 text-xs text-amber-500">
                        <Star className="h-3 w-3 fill-amber-500" />
                        {ep.vote_average.toFixed(1)}
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                    {ep.overview || "No episode description available."}
                  </p>

                  <div className="mt-auto flex items-center gap-3 pt-2.5 text-[11px] text-[var(--text-muted)]">
                    {ep.runtime && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {ep.runtime}m
                      </span>
                    )}
                    {ep.air_date && <span>{ep.air_date}</span>}
                  </div>
                </div>
              </>
            );

            if (mode === "details") {
              return (
                <Link
                  key={ep.id}
                  href={`/tv/${tvId}/watch?s=${browsingSeason}&e=${ep.episode_number}`}
                  className={cardClass}
                >
                  {innerContent}
                </Link>
              );
            }

            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => onSelectEpisode?.(browsingSeason, ep.episode_number)}
                className={cardClass}
              >
                {innerContent}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
